import { Link, Outlet } from "react-router-dom";
import { useAuth } from "@/context/useAuth";

/** Clean SaaS navigation header for public routes (landing + login). */
export function PublicLayout() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-2 font-semibold tracking-tight text-slate-900"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white"
              aria-hidden="true"
            >
              M
            </span>
            <span className="text-base">MailSweep</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
              AI
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex" aria-label="Primary">
            <a href="/#product" className="transition-colors hover:text-slate-900">
              Product
            </a>
            <a href="/#how-it-works" className="transition-colors hover:text-slate-900">
              How it works
            </a>
            <a href="/#security" className="transition-colors hover:text-slate-900">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn btn-primary text-sm">
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost text-sm">
                  Sign in
                </Link>
                <Link to="/login" className="btn btn-primary text-sm">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
