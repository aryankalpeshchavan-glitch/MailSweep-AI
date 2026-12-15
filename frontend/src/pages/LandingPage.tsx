import { Link } from "react-router-dom";
import { buildGoogleLoginUrl } from "@/api/endpoints";
import { useAuth } from "@/context/useAuth";
import { Icon } from "@/components/Icon";

const FEATURES = [
  {
    title: "Intelligent email classification",
    description:
      "Deterministic-first rules categorize promotions, newsletters, social alerts, automated notifications, receipts, invoices, and security notices.",
  },
  {
    title: "Sender and domain analysis",
    description:
      "Surface your highest-volume senders, recurring mailing lists, and grouped threads so you can see where inbox clutter originates.",
  },
  {
    title: "Explainable cleanup recommendations",
    description:
      "Every Keep, Review, or Move to Trash recommendation includes the exact signals and rules that produced it.",
  },
  {
    title: "Confidence and risk assessment",
    description:
      "Confidence measures classification certainty while risk evaluates potential impact. Low-confidence or sensitive mail is routed to Review.",
  },
  {
    title: "Human-controlled cleanup",
    description:
      "Create immutable cleanup previews, inspect every included message, and explicitly approve before anything moves to Gmail Trash.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Connect Gmail",
    description:
      "Sign in with Google OAuth. MailSweep requests only the permissions required to read metadata and move approved items to Trash.",
  },
  {
    step: "02",
    title: "Analyse your inbox",
    description:
      "Background workers inspect message headers, labels, timestamps, and sender domains without ever fetching email bodies.",
  },
  {
    step: "03",
    title: "Review recommendations",
    description:
      "Explore category breakdowns, sender intelligence, downloadable CSV/PDF reports, and per-message confidence and risk.",
  },
  {
    step: "04",
    title: "Approve actions",
    description:
      "Select candidates, preview the exact cleanup plan, and confirm. Approved items move to Gmail Trash with full audit logging.",
  },
];

const SECURITY_POINTS = [
  {
    title: "Metadata-focused processing",
    description:
      "Only From, Subject, Date, List-Unsubscribe headers, labels, and attachment flags are processed.",
  },
  {
    title: "No email-body ingestion",
    description:
      "The Gmail client never requests message bodies or attachment payloads, and the database has no body column.",
  },
  {
    title: "No automatic deletion",
    description:
      "Mailbox analysis is strictly read-only. Nothing is ever modified or trashed during analysis.",
  },
  {
    title: "Explicit user approval",
    description:
      "Cleanup plans start as immutable previews and require explicit confirmation before Trash execution.",
  },
  {
    title: "Auditable actions",
    description:
      "Every connection, analysis run, plan preview, approval, and execution is recorded in your owner-scoped audit log.",
  },
  {
    title: "Secure authentication",
    description:
      "HttpOnly session cookies, CSRF origin validation, and encrypted OAuth tokens at rest.",
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const connectHref = isAuthenticated ? "/dashboard" : buildGoogleLoginUrl("/dashboard");

  return (
    <div className="bg-[#FAF9F6] text-slate-900">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
              <Icon name="shield" className="text-blue-600 text-sm" />
              <span>Metadata-only Gmail intelligence</span>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Your inbox, understood.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-600">
              Turn email clutter into clear insights. Understand your mailbox, discover unnecessary
              accumulation and review safe, explainable cleanup recommendations.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <Link to="/dashboard" className="btn btn-primary px-5 py-2.5">
                  Go to Dashboard
                </Link>
              ) : (
                <a href={connectHref} className="btn btn-primary px-5 py-2.5">
                  Connect Gmail
                </a>
              )}
              <a href="#product" className="btn btn-secondary px-5 py-2.5">
                Explore the platform
              </a>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Read-only analysis by default. Email bodies are never fetched or stored.
            </p>
          </div>

          {/* Product Interface Preview (explicitly labeled as a workspace preview) */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  Interface Preview · Analysis &amp; Recommendations
                </span>
              </div>
              <div className="space-y-4 p-5">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Classification
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">Deterministic-first</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Body access
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">Never fetched</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Cleanup mode
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">Trash with approval</p>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200">
                  <div className="border-b border-slate-200 bg-slate-50/60 px-3.5 py-2 text-xs font-medium text-slate-600">
                    Example explainable recommendation structure
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div>
                        <p className="font-medium text-slate-900">Promotional mailing list</p>
                        <p className="text-slate-500">
                          List-Unsubscribe header · Category: Promotional
                        </p>
                      </div>
                      <span className="chip chip-blue">Low risk · Reviewable</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div>
                        <p className="font-medium text-slate-900">Order confirmation &amp; receipt</p>
                        <p className="text-slate-500">
                          Financial document protection · Category: Receipt
                        </p>
                      </div>
                      <span className="chip chip-amber">Protected · Keep</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div>
                        <p className="font-medium text-slate-900">Ambiguous sender notification</p>
                        <p className="text-slate-500">
                          Confidence below floor · Routed to human review
                        </p>
                      </div>
                      <span className="chip chip-violet">Needs Review</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product / Features */}
      <section id="product" className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-blue-600">
              Product
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Built for clarity, safety, and informed decisions
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Every recommendation is backed by inspectable metadata signals, separate confidence
              and risk scoring, and strict user control.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-6"
              >
                <h3 className="text-base font-semibold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-t border-slate-200 bg-[#FAF9F6] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-blue-600">
              How it works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Four transparent steps from connection to cleanup
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((item) => (
              <div key={item.step} className="rounded-xl border border-slate-200 bg-white p-6">
                <span className="font-mono text-xs font-semibold text-blue-600">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-blue-600">
              Security &amp; Privacy
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Designed to earn trust through verifiable boundaries
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SECURITY_POINTS.map((point) => (
              <div key={point.title} className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-2 flex items-center gap-2 text-slate-900">
                  <Icon name="lock" className="text-blue-600 text-base" />
                  <h3 className="text-base font-semibold">{point.title}</h3>
                </div>
                <p className="text-sm leading-relaxed text-slate-600">{point.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-slate-200 bg-[#FAF9F6] py-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Ready to inspect your inbox with full transparency?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base text-slate-600">
            Connect your Gmail account to generate your first metadata-only analysis report.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <a href={connectHref} className="btn btn-primary px-6 py-2.5">
              Connect Gmail
            </a>
            <Link to="/login" className="btn btn-secondary px-6 py-2.5">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="text-sm font-semibold text-slate-900">MailSweep AI</p>
            <p className="mt-1 text-xs text-slate-500">
              Metadata-only Gmail intelligence and human-approved cleanup.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs font-medium text-slate-600">
            <a href="#product" className="hover:text-slate-900">
              Product
            </a>
            <a
              href="https://github.com/aryankalpeshchavan-glitch/MailSweep-AI#readme"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900"
            >
              Documentation
            </a>
            <a href="#security" className="hover:text-slate-900">
              Privacy
            </a>
            <a
              href="https://github.com/aryankalpeshchavan-glitch/MailSweep-AI/blob/main/SECURITY.md"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900"
            >
              Security
            </a>
            <a
              href="https://github.com/aryankalpeshchavan-glitch/MailSweep-AI"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900"
            >
              GitHub
            </a>
            <a
              href="mailto:aryankalpeshchavan@gmail.com"
              className="hover:text-slate-900"
            >
              Contact
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export const MailUniversePage = LandingPage;
