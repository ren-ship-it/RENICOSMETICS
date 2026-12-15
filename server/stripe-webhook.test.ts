import express from "express";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createServer, type Server } from "node:http";
import Stripe from "stripe";
const mock = vi.hoisted(() => ({
  settle: vi.fn(),
  release: vi.fn(),
  drain: vi.fn(),
}));
vi.mock("./commerce/checkout", () => ({
  settleCheckout: mock.settle,
  releaseCheckout: mock.release,
}));
vi.mock("./commerce/worker", () => ({ drainCommerceOutbox: mock.drain }));
vi.mock("./_core/stripe", async () => {
  const { default: Stripe } = await import("stripe");
  return { getStripe: () => new Stripe("sk_test_local_test_only") };
});
import { registerStripeWebhook } from "./stripeWebhook";
describe("Signed Stripe webhook HTTP transport", () => {
  const secret = "whsec_local_test_only";
  const oldSecret = process.env.STRIPE_WEBHOOK_SECRET;
  let server: Server, origin: string;
  beforeAll(async () => {
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const app = express();
    registerStripeWebhook(app);
    server = createServer(app);
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${(server.address() as any).port}`;
  });
  afterAll(async () => {
    if (oldSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
    else process.env.STRIPE_WEBHOOK_SECRET = oldSecret;
    await new Promise<void>((resolve, reject) =>
      server.close(e => (e ? reject(e) : resolve()))
    );
  });
  beforeEach(() => {
    mock.settle.mockReset().mockResolvedValue(undefined);
    mock.release.mockReset().mockResolvedValue(undefined);
    mock.drain.mockReset().mockResolvedValue(undefined);
  });
  async function send(type = "checkout.session.completed", valid = true) {
    const payload = JSON.stringify({
      id: "evt_test",
      type,
      data: { object: { id: "cs_test", payment_status: "paid" } },
    });
    const signature = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret: valid ? secret : "wrong",
    });
    return fetch(origin + "/api/stripe/webhook", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signature,
      },
      body: payload,
    });
  }
  it("rejects an invalid signature before performing any writes", async () => {
    expect((await send(undefined, false)).status).toBe(400);
    expect(mock.settle).not.toHaveBeenCalled();
  });
  it("returns 503 when persistence fails so Stripe can retry", async () => {
    mock.settle.mockRejectedValueOnce(new Error("database unavailable"));
    expect((await send()).status).toBe(503);
    expect(mock.drain).not.toHaveBeenCalled();
  });
  it("acknowledges a committed order even when email delivery must retry", async () => {
    mock.drain.mockRejectedValueOnce(new Error("mail offline"));
    expect((await send()).status).toBe(200);
    expect(mock.settle).toHaveBeenCalledTimes(1);
  });
  it("routes expiration to idempotent reservation release", async () => {
    expect((await send("checkout.session.expired")).status).toBe(200);
    expect(mock.release).toHaveBeenCalledTimes(1);
    expect(mock.settle).not.toHaveBeenCalled();
  });
});
