import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy | Riders Bay SIEP Portal',
  description:
    'Privacy policy and Google API Services User Data disclosure for the Riders Bay SIEP Team Operations Portal.',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 pt-24 pb-16 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
        <div className="space-y-2 border-b border-slate-100 pb-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-orange-600">
            Riders Bay · SNJB&apos;s KBJ College of Engineering
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Privacy Policy
          </h1>
          <p className="text-xs text-slate-500">
            Effective Date: December 14, 2026 · Riders Bay SIEP Operations Portal
          </p>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">1. Overview</h2>
          <p>
            The <strong>Riders Bay SIEP Portal</strong> (<code>https://ridersbay.vercel.app</code>) is the internal engineering and operations platform for the Riders Bay student e-bike team (SIEP Season 7.0). This policy explains how team member data and optional Google account integrations are handled.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">2. Google Account &amp; Calendar Integration</h2>
          <p>
            Authorized Core Leadership and Domain Leads may optionally connect their Google account via OAuth 2.0 from their Profile page to generate Google Meet rooms directly when scheduling team syncs.
          </p>
          <ul className="list-disc list-inside space-y-1.5 text-slate-600">
            <li>
              <strong>Scopes Requested:</strong> <code>calendar.events</code> (to create or cancel Google Calendar events with Google Meet conferencing links initiated by the Lead) and <code>userinfo.email</code> (to display which Google account is connected).
            </li>
            <li>
              <strong>No Unrequested Access:</strong> The portal does not read, scan, export, or sell your personal calendar events, emails, or contacts.
            </li>
            <li>
              <strong>Token Storage &amp; Revocation:</strong> OAuth tokens are stored strictly server-side and are never exposed to client browsers. You can disconnect your Google account anytime from <strong>Profile &rarr; Disconnect</strong> or via your Google Account permissions settings.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">3. Team Operations Data</h2>
          <p>
            Meeting schedules, engineering build logs, task assignments, and attendance records are used solely for Riders Bay team coordination and SIEP competition operations, and are never sold or shared with third-party advertisers.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">4. Contact</h2>
          <p>
            For questions or data removal requests, contact the Riders Bay Software &amp; Core Team at{' '}
            <a
              href="mailto:parthkshirsagrr@gmail.com"
              className="text-orange-600 font-semibold hover:underline"
            >
              parthkshirsagrr@gmail.com
            </a>{' '}
            or visit our{' '}
            <Link href="/contact" className="text-orange-600 font-semibold hover:underline">
              Contact page
            </Link>
            .
          </p>
        </section>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
          <Link href="/" className="font-bold text-slate-600 hover:text-slate-900">
            &larr; Back to Riders Bay Home
          </Link>
          <Link href="/login" className="font-bold text-orange-600 hover:underline">
            Team Portal Login &rarr;
          </Link>
        </div>
      </div>
    </main>
  );
}
