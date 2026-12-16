import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

// R4-10: the heartbeat route is registered before the app-wide JSON parser. A scheduler that
// sends {"job": ...} in the body (rather than ?job=) must still be understood.
const SECRET = "synthetic-heartbeat-secret-for-route-test-000000";
let server: Server; let base = "";
beforeAll(async () => {
  vi.resetModules();
  process.env.HEARTBEAT_SECRET = SECRET;
  const { registerHeartbeatRoutes } = await import("./heartbeat");
  const app = express();
  registerHeartbeatRoutes(app);
  server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server?.close(); delete process.env.HEARTBEAT_SECRET; });

describe("heartbeat route", () => {
  it("reads the job from a JSON body as well as the query string, and still requires the secret", async () => {
    const post = (path: string, body: unknown, secret = SECRET) => fetch(base + path, { method: "POST", headers: { "content-type": "application/json", "x-heartbeat-secret": secret }, body: JSON.stringify(body) });
    const fromBody = await post("/api/heartbeat", { job: "no_such_job" });
    expect(await fromBody.text()).not.toMatch(/Missing job parameter/);
    const fromQuery = await post("/api/heartbeat?job=no_such_job", {});
    expect(await fromQuery.text()).not.toMatch(/Missing job parameter/);
    expect((await post("/api/heartbeat", {})).status).toBe(400);
    expect((await post("/api/heartbeat", { job: "no_such_job" }, "wrong-secret-wrong-secret-wrong-secret-00")).status).toBe(401);
  });
});
