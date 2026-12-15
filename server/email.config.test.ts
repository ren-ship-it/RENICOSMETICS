vi.mock("./email/webhook",()=>({deliverySuppressed:vi.fn().mockResolvedValue(false)}));
import { afterEach, describe, expect, it, vi } from "vitest";
import { ENV } from "./_core/env";
import { deliveryTimeoutSignal, isEmailConfigured, sendEmail } from "./email";
const originalKey=ENV.resendApiKey;
afterEach(()=>{ENV.resendApiKey=originalKey;vi.unstubAllGlobals();vi.useRealTimers();});
describe("Email delivery configuration",()=>{
 const message={to:"test@example.test",subject:"Test",html:"<p>Test</p>",text:"Test"};
 it("does not report success or call the provider without configuration",async()=>{
   ENV.resendApiKey="";const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
   expect(isEmailConfigured()).toBe(false);expect(await sendEmail(message)).toBe(false);expect(fetch).not.toHaveBeenCalled();
 });
 it("sends the provider idempotency key for durable notifications",async()=>{
   ENV.resendApiKey="test-only-key";const fetch=vi.fn().mockResolvedValue({ok:true});vi.stubGlobal("fetch",fetch);
   expect(isEmailConfigured()).toBe(true);expect(await sendEmail({...message,idempotencyKey:"paid:test"})).toBe(true);
   expect(fetch.mock.calls[0][1].headers["Idempotency-Key"]).toBe("paid:test");
 });
 it("returns failure for provider rejection",async()=>{
   ENV.resendApiKey="test-only-key";vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:false,status:503,text:async()=>"Unavailable"}));
   expect(await sendEmail(message)).toBe(false);
 });
 it("returns failure for a network exception",async()=>{
   ENV.resendApiKey="test-only-key";vi.stubGlobal("fetch",vi.fn().mockRejectedValue(new Error("offline")));
   expect(await sendEmail(message)).toBe(false);
  });
  it("does not depend on AbortSignal.timeout in older runtimes",async()=>{
   ENV.resendApiKey="test-only-key";const fetch=vi.fn().mockResolvedValue({ok:true});vi.stubGlobal("fetch",fetch);
   const originalTimeout=(AbortSignal as unknown as {timeout?: unknown}).timeout;
   try{
    (AbortSignal as unknown as {timeout?: unknown}).timeout=undefined;
    expect(await sendEmail(message)).toBe(true);expect(fetch).toHaveBeenCalledOnce();
   }finally{(AbortSignal as unknown as {timeout?: unknown}).timeout=originalTimeout;}
  });
  it("aborts a pending delivery after the configured duration",()=>{
   vi.useFakeTimers();const timeout=deliveryTimeoutSignal(15);
   expect(timeout.signal.aborted).toBe(false);vi.advanceTimersByTime(15);expect(timeout.signal.aborted).toBe(true);timeout.cancel();
  });
});
