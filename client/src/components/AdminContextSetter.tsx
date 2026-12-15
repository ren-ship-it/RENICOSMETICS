import { useEffect } from "react";
import { type AdminSidekickContext, useAdminWorkspace } from "./AdminWorkspaceContext";

export default function AdminContextSetter({ context }: { context: AdminSidekickContext }) {
  const { setSidekickContext } = useAdminWorkspace();
  const { kind, recordId, label } = context;
  useEffect(() => {
    setSidekickContext({ kind, recordId, label });
  }, [kind, recordId, label, setSidekickContext]);
  return null;
}
