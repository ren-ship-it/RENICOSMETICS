import { trpc } from "@/lib/trpc";
import { UNAUTHED_ERR_MSG } from "@shared/const";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import { useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import superjson from "superjson";
import App from "./App";
import "./index.css";
function AreaProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => {
    const client = new QueryClient();
    const handle = (error: unknown) => {
      if (
        error instanceof TRPCClientError &&
        error.message === UNAUTHED_ERR_MSG &&
        location.pathname.startsWith("/admin")
      )
        location.href = "/admin/login";
    };
    client.getQueryCache().subscribe(event => {
      if (event.type === "updated" && event.action.type === "error")
        handle(event.query.state.error);
    });
    client.getMutationCache().subscribe(event => {
      if (event.type === "updated" && event.action.type === "error")
        handle(event.mutation.state.error);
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
    <AreaProviders key={area}>
      <App />
    </AreaProviders>
  );
}
createRoot(document.getElementById("root")!).render(<Application />);
