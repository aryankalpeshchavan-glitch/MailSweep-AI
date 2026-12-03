import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "@/context/useAuth";
import { Icon, type IconName } from "@/components/Icon";
import { cn } from "@/lib/cn";

const NAV: Array<{ to: string; label: string; icon: IconName; end?: boolean }> = [
  { to: "/dashboard", label: "Overview", icon: "dashboard" },
  { to: "/recommendations", label: "Recommendations", icon: "list" },
  { to: "/analysis", label: "Analysis & Cleanup", icon: "science" },
  { to: "/reports", label: "Reports", icon: "description" },
  { to: "/audit", label: "Audit Log", icon: "history" },
  { to: "/settings", label: "Settings", icon: "settings" },
];

export function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const { displayName, logout, status } = useAuth();
  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const gmailEmail = status?.gmail_connection?.email;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-slate-900 md:flex-row">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded bg-blue-600 text-xs font-bold text-white">
            M
          </span>
          <span className="font-semibold text-slate-900">MailSweep AI</span>
        </div>
        <button
          type="button"
          className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
        >
          <Icon name={mobileOpen ? "close" : "menu"} />
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-b border-slate-200 bg-white px-3 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )
                }
              >
                <Icon name={item.icon} className="shrink-0 text-[1.2rem]" />
                <span>{item.label}</span>
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                void logout();
              }}
              className="mt-2 flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <Icon name="logout" className="shrink-0 text-[1.2rem]" />
              <span>Sign out</span>
            </button>
          </nav>
        </div>
      )}

      {/* Desktop side nav rail */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 md:flex",
          expanded ? "w-60" : "w-[72px]"
        )}
        aria-label="Primary"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white"
              aria-hidden="true"
            >
              M
            </span>
            <span
              className={cn(
                "truncate text-base font-semibold tracking-tight text-slate-900",
                !expanded && "hidden"
              )}
            >
              MailSweep
            </span>
          </div>
          <button
            type="button"
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? "Collapse navigation" : "Expand navigation"}
          >
            <Icon name="menu" className="text-[1.25rem]" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-2.5 py-4">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  expanded ? "justify-start" : "justify-center",
                  isActive
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )
              }
            >
              <Icon name={item.icon} className="shrink-0 text-[1.2rem]" />
              {expanded && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className={cn("flex items-center gap-3", !expanded && "justify-center")}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700">
              {(displayName ?? "?").charAt(0).toUpperCase()}
            </div>
            {expanded && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">
                  {displayName ?? "User"}
                </p>
                {gmailEmail && (
                  <p className="truncate text-xs text-slate-500">{gmailEmail}</p>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className={cn(
              "mt-3 flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900",
              !expanded && "justify-center"
            )}
          >
            <Icon name="logout" className="text-base" />
            {expanded && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
