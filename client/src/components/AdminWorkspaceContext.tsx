import { createContext, useContext, useMemo, useState } from "react";

export type AdminSidekickContext = {
  kind: "overview" | "order" | "product" | "customer" | "operations" | "content" | "analytics";
  recordId?: number;
  label?: string;
};

type AdminWorkspaceContextValue = {
  sidekickContext: AdminSidekickContext;
  setSidekickContext: (context: AdminSidekickContext) => void;
};

const AdminWorkspaceContext = createContext<AdminWorkspaceContextValue | null>(null);

export function AdminWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [sidekickContext, setSidekickContext] = useState<AdminSidekickContext>({ kind: "overview" });
  const value = useMemo(
    () => ({ sidekickContext, setSidekickContext }),
    [sidekickContext],
  );

  return <AdminWorkspaceContext.Provider value={value}>{children}</AdminWorkspaceContext.Provider>;
}

export function useAdminWorkspace() {
  const context = useContext(AdminWorkspaceContext);
  if (!context) {
    throw new Error("useAdminWorkspace must be used inside AdminWorkspaceProvider");
  }
  return context;
}
