import { buildGoogleLoginUrl } from "@/api/endpoints";
import { Icon } from "@/components/Icon";

export function LoginPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-blue-600">
            Authentication
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Connect your Gmail account
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Sign in with Google OAuth to analyze your mailbox metadata and review cleanup
            recommendations.
          </p>
        </div>

        <a
          href={buildGoogleLoginUrl("/dashboard")}
          className="btn btn-primary w-full justify-center py-2.5"
        >
          Continue with Google
        </a>

        <div className="mt-6 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
          <div className="flex items-start gap-2">
            <Icon name="shield" className="mt-0.5 shrink-0 text-blue-600 text-sm" />
            <div>
              <p className="font-semibold text-slate-900">Permissions requested</p>
              <p className="mt-1 leading-relaxed">
                OpenID profile &amp; email, plus <code className="font-mono">gmail.modify</code> so
                MailSweep can read message metadata and move explicitly approved messages to Trash.
              </p>
            </div>
          </div>
          <p className="leading-relaxed text-slate-500">
            Email bodies and attachments are never fetched. Analysis never modifies Gmail.
          </p>
        </div>
      </div>
    </div>
  );
}
