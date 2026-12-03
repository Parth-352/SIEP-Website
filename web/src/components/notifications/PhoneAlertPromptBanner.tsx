"use client";

import React, { useState, useSyncExternalStore } from 'react';
import {
  requestBrowserNotificationPermission,
  sendNativeNotification,
} from '@/lib/notifications';

const DISMISS_KEY = 'siep_phone_alert_banner_dismissed_v1';

export default function PhoneAlertPromptBanner() {
  const isClient = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return sessionStorage.getItem(DISMISS_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'denied'
  );

  if (!isClient || dismissed || typeof window === 'undefined' || !('Notification' in window)) {
    return null;
  }
  if (permission !== 'default') return null;

  const handleEnable = async () => {
    const res = await requestBrowserNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      sendNativeNotification('Riders Bay Phone Alerts Active', {
        body: 'You will receive native device notifications when tasks are assigned, change stage, and every 3 hours while active.',
        tag: 'siep-alerts-enabled',
        url: '/dashboard?tab=team_tasks',
      });
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, 'true');
    } catch {}
  };

  return (
    <div className="fixed bottom-20 md:bottom-5 right-3 left-3 md:left-auto md:max-w-sm z-[140] bg-slate-900 text-white border border-orange-500/40 rounded-2xl p-3.5 shadow-2xl flex items-center justify-between gap-3 font-sans">
      <div className="min-w-0">
        <p className="text-xs font-bold text-white">Enable Native Phone Alerts</p>
        <p className="text-[11px] text-slate-300 leading-snug">
          Get instant assignment, stage updates, and 3-hourly reminders on this device.
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleEnable}
          className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold cursor-pointer transition-colors"
        >
          Allow
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss alert prompt"
          className="px-2 py-1.5 rounded-xl text-slate-400 hover:text-white text-xs cursor-pointer"
        >
          &times;
        </button>
      </div>
    </div>
  );
}
