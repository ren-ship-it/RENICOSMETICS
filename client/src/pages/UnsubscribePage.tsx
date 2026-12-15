import { useState } from "react";
import { trpc } from "@/lib/trpc";
export default function UnsubscribePage() {
  const token = new URLSearchParams(window.location.search).get("token");
  const [email, setEmail] = useState("");
  const unsubscribe = trpc.marketing.unsubscribe.useMutation();
  const request = trpc.marketing.requestLink.useMutation();
  return (
    <main id="main-content" tabIndex={-1} className="max-w-xl mx-auto px-6 py-20 text-[#2D2C2C]">
      <a href="/" className="tracking-widest text-sm">
        RENI COSMETICS
      </a>
      <h1 className="text-3xl mt-8 mb-4">Email preferences</h1>
      {unsubscribe.isSuccess ? (
        <p role="status">
          You are unsubscribed from optional Reni emails. Essential order and
          account-security messages will continue.
        </p>
      ) : token ? (
        <>
          <p className="mb-5">
            Stop promotional emails and optional product notifications. You do
            not need an account.
          </p>
          <button
            className="bg-[#2D2C2C] text-white px-5 py-3"
            disabled={unsubscribe.isPending}
            onClick={() => unsubscribe.mutate({ token })}
          >
            {unsubscribe.isPending ? "Saving…" : "Unsubscribe"}
          </button>
          {unsubscribe.error && (
            <p role="alert">
              {unsubscribe.error.message}{" "}
              <a href="/unsubscribe" className="underline">
                Request a new link
              </a>
            </p>
          )}
        </>
      ) : (
        <form
          onSubmit={e => {
            e.preventDefault();
            request.mutate({ email });
          }}
        >
          <p className="mb-4">
            Enter your email to receive a secure unsubscribe link. This does not
            subscribe you to anything.
          </p>
          <label className="block">
            Email address
            <input
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="border p-3 w-full my-2"
            />
          </label>
          <button
            className="bg-[#2D2C2C] text-white px-5 py-3"
            disabled={request.isPending}
          >
            Send preference link
          </button>
          {request.isSuccess && (
            <p role="status" className="mt-4">
              Check your inbox for your preference link.
            </p>
          )}
          {request.error && <p role="alert">{request.error.message}</p>}
        </form>
      )}
    </main>
  );
}
