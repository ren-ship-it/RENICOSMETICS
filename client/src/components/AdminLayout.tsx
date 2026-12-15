import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  BarChart3,
  MessageSquare,
  Mail,
  Settings,
  Menu,
  X,
  ChevronDown,
  AlertTriangle,
  Bell,
  ExternalLink,
  Sparkles,
  FileText,
  Tag,
  ShieldCheck,
  Image,
  Star,
  HelpCircle,
  Repeat,
  RotateCcw,
  Gift,
  Send,
  Crown,
  TrendingUp,
  Wand2,
  ShoppingBag,
  Database,
  ListChecks,
  LogOut,
  Search,
  ArrowUpRight,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import AdminBrand from "./AdminBrand";
import AdminSidekickPanel from "./AdminSidekickPanel";
import { AdminWorkspaceProvider, useAdminWorkspace } from "./AdminWorkspaceContext";
import "@/admin.css";
interface NavItem {
  label: string;
  href: string;
  icon: any;
  devOnly?: boolean;
  keywords?: string[];
}

interface NavGroup {
  label: string;
  icon: any;
  items: NavItem[];
  defaultOpen?: boolean;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Operations",
    icon: ShoppingCart,
    defaultOpen: true,
    items: [
      { label: "Home", href: "/admin", icon: LayoutDashboard, keywords: ["overview", "dashboard"] },
      { label: "Operations", href: "/admin/operations", icon: ListChecks },
      { label: "Orders", href: "/admin/orders", icon: ShoppingCart },
      { label: "Products", href: "/admin/products", icon: Package, keywords: ["catalogue", "inventory"] },
      { label: "Customers", href: "/admin/customers", icon: Users },
      { label: "Returns", href: "/admin/returns", icon: RotateCcw },
      { label: "Batches", href: "/admin/batches", icon: Package, keywords: ["inventory", "production"] },
    ],
  },
  {
    label: "Store controls",
    icon: FileText,
    defaultOpen: false,
    items: [
      { label: "Content", href: "/admin/content", icon: FileText },
      { label: "FAQ", href: "/admin/faq", icon: HelpCircle },
      { label: "Reviews", href: "/admin/reviews", icon: Star },
      { label: "Media", href: "/admin/media", icon: Image },
      { label: "Q&A", href: "/admin/qa", icon: HelpCircle },
      { label: "Merchandising", href: "/admin/merchandising", icon: ShoppingBag },
    ],
  },
  {
    label: "Customer growth",
    icon: Mail,
    defaultOpen: false,
    items: [
      { label: "Messages", href: "/admin/messages", icon: MessageSquare },
      { label: "Subscribers", href: "/admin/subscribers", icon: Mail },
      { label: "Campaigns", href: "/admin/campaigns", icon: Send },
      { label: "Subscriptions", href: "/admin/subscriptions", icon: Repeat },
      { label: "Gift Cards", href: "/admin/gift-cards", icon: Gift },
      { label: "Discounts", href: "/admin/discounts", icon: Tag },
      { label: "Memberships", href: "/admin/memberships", icon: Crown },
      { label: "Waitlist", href: "/admin/waitlist", icon: Bell },
    ],
  },
  {
    label: "Analytics",
    icon: BarChart3,
    defaultOpen: false,
    items: [
      { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
      {
        label: "Price History",
        href: "/admin/price-history",
        icon: TrendingUp,
      },
      {
        label: "Experiments",
        href: "/admin/experiments",
        icon: Wand2,
        devOnly: true,
      },
    ],
  },
  {
    label: "Sidekick & insights",
    icon: Sparkles,
    defaultOpen: false,
    items: [
      { label: "Sidekick workspace", href: "/admin/copilot", icon: Sparkles, keywords: ["ai", "assistant", "copilot"] },
      { label: "Intelligence", href: "/admin/intelligence", icon: BarChart3 },
      { label: "Review queue", href: "/admin/ai-proposals", icon: Wand2, keywords: ["ai proposals", "approvals"] },
    ],
  },
  {
    label: "System & AI",
    icon: Settings,
    defaultOpen: false,
    items: [
      { label: "Settings", href: "/admin/settings", icon: Settings },
      { label: "Brand context", href: "/admin/brand-context", icon: Database, keywords: ["ai configuration", "voice", "claims"] },
      { label: "AI configuration", href: "/admin/ai-settings", icon: Sparkles, keywords: ["brand context", "ai settings"] },
      { label: "Team Controls", href: "/admin/team", icon: Users },
      { label: "Security", href: "/admin/security", icon: ShieldCheck },
      { label: "Launch readiness", href: "/admin/launch", icon: ShieldCheck },
      { label: "Chat logs", href: "/admin/chat-logs", icon: MessageSquare },
      {
        label: "Stress Test",
        href: "/admin/stress-test",
        icon: AlertTriangle,
        devOnly: true,
      },
    ],
  },
];

function Navigation({
  allowedPages,
  location,
  onNavigate,
  pendingOrders,
  lowStock,
  unread,
}: {
  allowedPages: string[];
  location: string;
  onNavigate: () => void;
  /** null = count unknown (stats unavailable); never rendered as zero. */
  pendingOrders: number | null;
  lowStock: number | null;
  unread: number | null;
}) {
  return (
    <nav aria-label="Admin navigation" className="admin-navigation">
      {NAV_GROUPS.map(group=>({...group,items:group.items.filter(item=>allowedPages.includes(item.href))})).filter(group=>group.items.length>0).map(group => (
        <details
          key={group.label}
          open={
            group.defaultOpen ||
            group.items.some(item => item.href === location)
          }
        >
          <summary>
            {group.label}
            <ChevronDown size={13} />
          </summary>
          {group.items
            .filter(item => !item.devOnly || !import.meta.env.PROD)
            .map(item => {
              const Icon = item.icon;
              const active = location === item.href;
              const count =
                item.href === "/admin/orders"
                  ? pendingOrders
                  : item.href === "/admin/products"
                    ? lowStock
                    : item.href === "/admin/messages"
                      ? unread
                      : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="admin-nav-item"
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {count === null
                    ? <span className="admin-count" title="Count unavailable" aria-label="Count unavailable" data-count-state="unknown">–</span>
                    : count > 0 && <span className="admin-count">{count}</span>}
                </Link>
              );
            })}
        </details>
      ))}
    </nav>
  );
}
function AdminLayoutContent({
  children,
  sidekickPanel,
}: {
  children: React.ReactNode;
  sidekickPanel: boolean;
}) {
  const [location] = useLocation();
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [logoutError, setLogoutError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const enabled = user?.role === "admin";
  const stats = trpc.admin.stats.useQuery(undefined, {
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    else if (!open && dialog.current?.open) dialog.current?.close();
  }, [open]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const activeNav = NAV_GROUPS
    .map(group => ({ group, item: group.items.find(item => item.href === location) }))
    .find(match => match.item);
  const pageLabel = activeNav?.item?.label ?? "Administration";
  const pageGroup = activeNav?.group.label;
  const { setSidekickContext } = useAdminWorkspace();
  useEffect(() => {
    const kind = location === "/admin/orders"
      ? "order"
      : location === "/admin/products"
        ? "product"
        : location === "/admin/customers"
          ? "customer"
          : location === "/admin/operations"
            ? "operations"
            : location === "/admin/analytics" || location === "/admin/intelligence"
              ? "analytics"
              : location === "/admin/content" || location === "/admin/faq" || location === "/admin/media"
                ? "content"
                : "overview";
    setSidekickContext({ kind });
  }, [location, setSidekickContext]);
  const signOut = async () => {
    try {
      setLogoutError(false);
      await logout();
      window.location.assign("/admin/login");
    } catch {
      setLogoutError(true);
    }
  };
  const navigation = (
    <Navigation
      allowedPages={user?.allowedAdminPages ?? []}
      location={location}
      onNavigate={() => setOpen(false)}
      pendingOrders={stats.data ? stats.data.pendingOrders : null}
      lowStock={stats.data ? stats.data.lowStockCount : null}
      unread={stats.data ? stats.data.unreadMessages : null}
    />
  );
  const commandMatches = NAV_GROUPS
    .flatMap(group => group.items)
    .filter(item => user?.allowedAdminPages?.includes(item.href))
    .filter(item => !item.devOnly || !import.meta.env.PROD)
    .filter(item => {
      const query = commandQuery.trim().toLowerCase();
      return item.label.toLowerCase().includes(query) || item.keywords?.some(keyword => keyword.includes(query));
    });
  if (loading)
    return (
      <div className="admin-shell admin-loading" role="status">
        Loading your workspace…
      </div>
    );
  if (!enabled)
    return (
      <div className="admin-shell admin-loading">
        <Link href="/admin/login">Sign in to Reni administration</Link>
      </div>
    );
  return (
    <div className="admin-shell">
      <a href="#admin-main" className="admin-skip">
        Skip to content
      </a>
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-brand-link">
          <AdminBrand variant="light" />
          <span className="admin-eyebrow">Operations workspace</span>
        </Link>
        {navigation}
        <div className="admin-sidebar-footer">
          <p>{user.name || "Administrator"}</p>
          <span className="admin-role-badge">{user.staffRole?.replaceAll("_", " ") ?? "administrator"}</span>
          <button onClick={signOut}>
            <LogOut size={15} />
            Sign out
          </button>
          {logoutError && <p role="alert">Could not sign out. Please retry.</p>}
        </div>
      </aside>
      <dialog
        ref={dialog}
        className="admin-mobile-dialog"
        aria-label="Admin navigation"
        onCancel={() => setOpen(false)}
        onClick={e => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <div className="admin-mobile-inner">
          <div className="admin-mobile-brand">
            <AdminBrand variant="light" />
            <button
              onClick={() => setOpen(false)}
              aria-label="Close navigation"
            >
              <X size={20} />
            </button>
          </div>
          {navigation}
          <button className="admin-button-secondary" onClick={signOut}>
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </dialog>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <div>
            <button
              className="admin-menu-button"
              onClick={() => setOpen(true)}
              aria-label="Open navigation"
              aria-expanded={open}
            >
              <Menu size={21} />
            </button>
            <span className="admin-eyebrow">Workspace{pageGroup ? ` / ${pageGroup}` : ""} / {pageLabel}</span>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-topbar-role">{user.staffRole?.replaceAll("_", " ") ?? "administrator"}</span>
            <button className="admin-command-trigger" onClick={() => setCommandOpen(true)} aria-label="Search workspace">
              <Search size={14} /> <span>Search</span><kbd>⌘K</kbd>
            </button>
            {user.allowedAdminPages?.includes("/admin/copilot") ? (
              <Link href="/admin/copilot" className="admin-sidekick-trigger"><Sparkles size={14} /> Sidekick</Link>
            ) : null}
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="admin-store-link"
            >
              View store
              <ExternalLink size={14} />
            </Link>
          </div>
        </header>
        {commandOpen ? (
          <div className="admin-command-backdrop" role="presentation" onMouseDown={() => setCommandOpen(false)}>
            <section className="admin-command" role="dialog" aria-modal="true" aria-label="Search workspace" onMouseDown={event => event.stopPropagation()}>
              <label htmlFor="admin-command-input" className="admin-command-label">Search workspace</label>
              <input
                id="admin-command-input"
                autoFocus
                value={commandQuery}
                onChange={event => setCommandQuery(event.target.value)}
                onKeyDown={event => { if (event.key === "Escape") setCommandOpen(false); }}
                placeholder="Pages and workflows"
              />
              <div className="admin-command-results">
                {commandMatches.length ? commandMatches.map(item => {
                  const Icon = item.icon;
                  return <Link key={item.href} href={item.href} className="admin-command-item" onClick={() => { setCommandOpen(false); setCommandQuery(""); }}><Icon size={15} /><span>{item.label}</span><ArrowUpRight size={13} /></Link>;
                }) : <p className="admin-command-empty">No permitted workspace matches.</p>}
              </div>
            </section>
          </div>
        ) : null}
        <main id="admin-main" className="admin-main" tabIndex={-1}>
          <div className="admin-workspace-grid">
            <div className="admin-page-content">{children}</div>
            {sidekickPanel ? <AdminSidekickPanel /> : null}
          </div>
        </main>
        <footer className="admin-workspace-footer">
          RENI COSMETICS<span>Made with intention. Managed with care.</span>
        </footer>
      </div>
    </div>
  );
}

export default function AdminLayout({ children, sidekickPanel = true }: { children: React.ReactNode; sidekickPanel?: boolean }) {
  return <AdminWorkspaceProvider><AdminLayoutContent sidekickPanel={sidekickPanel}>{children}</AdminLayoutContent></AdminWorkspaceProvider>;
}
