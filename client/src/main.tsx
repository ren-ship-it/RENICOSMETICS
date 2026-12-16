import { trpc } from "@/lib/trpc";
import { UNAUTHED_ERR_MSG } from "@shared/const";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import { useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import superjson from "superjson";
import App from "./App";
import { toast } from "sonner";
import { ADMIN_QUERY_DEFAULTS, isRateLimited, shouldShowRateLimitNotice, STOREFRONT_QUERY_DEFAULTS } from "@/lib/requestPolicy";
import "./index.css";
function AreaProviders({ area, children }: { area: "admin" | "storefront"; children: ReactNode }) {
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      defaultOptions: { queries: area === "admin" ? ADMIN_QUERY_DEFAULTS : STOREFRONT_QUERY_DEFAULTS },
    });
    const handle = (error: unknown, source: "query" | "mutation") => {
      // Background queries have no screen of their own to explain a 429; mutations report it where the action was taken.
      if (source === "query" && isRateLimited(error) && shouldShowRateLimitNotice()) {
        toast.message(area === "admin" ? "Too many requests just now" : "The shop is very busy right now", {
          description: area === "admin"
            ? "Wait a minute, then retry. Nothing you saved has been lost."
            : "Please wait a minute and try again. Your cart is saved on this device.",
        });
      }
      if (
        error instanceof TRPCClientError &&
        error.message === UNAUTHED_ERR_MSG &&
        location.pathname.startsWith("/admin")
      )
        location.href = "/admin/login";
    };
    client.getQueryCache().subscribe(event => {
      if (event.type === "updated" && event.action.type === "error")
        handle(event.query.state.error, "query");
    });
    client.getMutationCache().subscribe(event => {
      if (event.type === "updated" && event.action.type === "error")
        handle(event.mutation.state.error, "mutation");
    });
    return client;
  });
  const [client] = useState(() =>
    trpc.createClient({
      links: [
        httpLink({
          url: "/api/trpc",
          transformer: superjson,
          fetch(input, init) {
            return globalThis.fetch(input, { ...init, credentials: "include" });
          },
        }),
      ],
    })
  );
  return (
    <trpc.Provider client={client} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </trpc.Provider>
  );
}
function Application() {
  const [location] = useLocation();
  const area =
    location === "/admin" || location.startsWith("/admin/")
      ? "admin"
      : "storefront";
  // A new provider/cache on crossing areas prevents staff results leaking into customer UI state.
  return (
    <AreaProviders key={area} area={area}>
      <App />
    </AreaProviders>
  );
}
createRoot(document.getElementById("root")!).render(<Application />);
