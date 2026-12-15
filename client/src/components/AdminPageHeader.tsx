import { Link } from "wouter";
import { ArrowLeft, ChevronRight } from "lucide-react";

interface Breadcrumb {
  label: string;
  href?: string;
}

interface AdminPageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: Breadcrumb[];
  backHref?: string;
  backLabel?: string;
  actions?: React.ReactNode;
}

/**
 * Shared page header for all admin pages.
 * Provides consistent breadcrumb trail, back button, title, description, and action slot.
 * Spec §3: every nested admin page must have a back button and breadcrumb.
 */
export default function AdminPageHeader({
  title,
  description,
  breadcrumbs,
  backHref,
  backLabel,
  actions,
}: AdminPageHeaderProps) {
  const defaultBreadcrumbs: Breadcrumb[] = [
    { label: "Dashboard", href: "/admin" },
    ...(breadcrumbs ?? []),
    { label: title },
  ];

  return (
    <div className="mb-6">
      {/* Breadcrumb trail */}
      <nav className="flex items-center gap-1 text-xs text-gray-600 mb-3 flex-wrap">
        {defaultBreadcrumbs.map((crumb, i) => (
          <span key={i} className="flex items-center gap-1">
            {i > 0 && (
              <ChevronRight size={12} className="text-gray-600 flex-shrink-0" />
            )}
            {crumb.href ? (
              <Link
                href={crumb.href}
                className="hover:text-gray-700 transition-colors"
              >
                {crumb.label}
              </Link>
            ) : (
              <span className="text-gray-700">{crumb.label}</span>
            )}
          </span>
        ))}
      </nav>

      {/* Title row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {backHref && (
            <Link href={backHref}>
              <button
                className="flex items-center justify-center w-8 h-8 rounded-sm bg-[#EAEADF]/5 hover:bg-[#EAEADF]/10 text-gray-600 hover:text-[#2D2C2C] transition-all flex-shrink-0"
                title={backLabel ?? "Back"}
                aria-label={backLabel ?? "Back"}
              >
                <ArrowLeft size={16} />
              </button>
            </Link>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-3xl sm:text-4xl font-normal text-[#2D2C2C] leading-tight">
              {title}
            </h1>
            {description && (
              <p className="text-sm text-gray-600 mt-0.5 leading-snug">
                {description}
              </p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>
        )}
      </div>
    </div>
  );
}
