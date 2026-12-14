"use client";

import React, { useEffect, useState } from 'react';
import { DashboardTab } from '@/types/dashboard';

interface GoogleConnectCardProps {
  isLeadOrCore: boolean;
  setActiveTab?: (tab: DashboardTab) => void;
}

interface GoogleStatusResponse {
  success: boolean;
  configured: boolean;
  canConnect: boolean;
  connected: boolean;
  googleEmail: string | null;
  connectedAt: number | null;
}

export default function GoogleConnectCard({
  isLeadOrCore,
  setActiveTab,
}: GoogleConnectCardProps) {
  const [status, setStatus] = useState<GoogleStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [disconnecting, setDisconnecting] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('google') === 'connected') {
      return {
        type: 'ok',
        text: 'Google account connected! You can now create Google Meet links in 1 click without copy-pasting.',
      };
    }
    const err = params.get('google_error');
    return err ? { type: 'err', text: err } : null;
  });

  useEffect(() => {
    let active = true;

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('google') || url.searchParams.has('google_error')) {
        url.searchParams.delete('google');
        url.searchParams.delete('google_error');
        window.history.replaceState({}, '', url.toString());
      }
    }

    fetch('/api/google/status', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: GoogleStatusResponse) => {
        if (active && data?.success) {
          setStatus(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const canConnect = status ? status.canConnect : isLeadOrCore;
  if (!loading && !canConnect) {
    return null;
  }

  const connectHref = `/api/google/connect?returnTo=${encodeURIComponent('/dashboard?tab=profile')}`;

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setBanner(null);
    try {
      const res = await fetch('/api/google/status', { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatus((prev) => (prev ? { ...prev, connected: false, googleEmail: null, connectedAt: null } : prev));
        setBanner({ type: 'ok', text: 'Google account disconnected.' });
      } else {
        setBanner({ type: 'err', text: data?.error || 'Could not disconnect Google account.' });
      }
    } catch {
      setBanner({ type: 'err', text: 'Network error disconnecting Google account.' });
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="bg-white border border-zinc-200/80 rounded-2xl shadow-xs p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-jet-black font-sans">
                Google Meet Addon
              </span>
              {status?.connected && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200">
                  Connected
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-500 font-sans truncate">
              {loading
                ? 'Checking Google connection...'
                : status?.connected
                ? `Hosting Meet links via ${status.googleEmail || 'your Google account'}`
                : 'Connect Google once to auto-create Meet links as Host (no copy-pasting)'}
            </p>
          </div>
        </div>

        {!loading && (
          <div className="flex items-center gap-2 shrink-0">
            {status?.connected ? (
              <>
                {setActiveTab && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('meetings')}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    Create Meet
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={disconnecting}
                  className="px-3 py-1.5 rounded-xl border border-zinc-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-zinc-600 text-xs font-bold cursor-pointer transition-colors"
                >
                  {disconnecting ? 'Disconnecting...' : 'Disconnect'}
                </button>
              </>
            ) : status && !status.configured ? (
              <span className="px-3.5 py-2 rounded-xl bg-slate-200 text-slate-500 text-xs font-bold inline-flex items-center gap-2">
                Connect with Google
              </span>
            ) : (
              <a
                href={connectHref}
                className="px-3.5 py-2 rounded-xl bg-[#0e131f] hover:bg-orange-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-2xs"
              >
                <span>Connect with Google</span>
              </a>
            )}
          </div>
        )}
      </div>

      {!loading && status && !status.configured && (
        <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-medium">
          Add free <code className="font-mono font-bold">GOOGLE_OAUTH_CLIENT_ID</code> and{' '}
          <code className="font-mono font-bold">GOOGLE_OAUTH_CLIENT_SECRET</code> from Google Cloud Console to enable 1-click Google sign-in here.
        </div>
      )}

      {banner && (
        <div
          className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
            banner.type === 'ok'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-rose-50 text-rose-700 border-rose-200'
          }`}
        >
          {banner.text}
        </div>
      )}
    </div>
  );
}
