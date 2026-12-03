"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { InAppNotification, UserProfile, Task, ResearchMaterial } from '@/lib/types';
import {
  DeckNotification,
  dispatchPendingNativeNotifications,
  generateDeckNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  requestBrowserNotificationPermission,
  isNativeNotificationEnabled,
  setNativeNotificationEnabled,
  sendNativeNotification,
} from '@/lib/notifications';
import NotificationItemCard from './NotificationItemCard';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  tasks?: Task[];
  materials?: ResearchMaterial[];
  serverNotifications?: InAppNotification[];
}

export default function NotificationDrawer({
  isOpen,
  onClose,
  user,
  tasks = [],
  materials = [],
  serverNotifications = [],
}: NotificationDrawerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState<'my_deck' | 'all'>('my_deck');
  const [readOverrideIds, setReadOverrideIds] = useState<string[]>([]);
  const [nativePermission, setNativePermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );
  const [nativeEnabled, setNativeEnabled] = useState<boolean>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? isNativeNotificationEnabled() && Notification.permission === 'granted'
      : false
  );

  const notifications = useMemo(() => {
    const readSet = new Set(readOverrideIds);
    return generateDeckNotifications(user, tasks, materials, serverNotifications).map((n) =>
      readSet.has(n.id) ? { ...n, read: true } : n
    );
  }, [user, tasks, materials, serverNotifications, readOverrideIds]);

  useEffect(() => {
    if (nativeEnabled && notifications.length > 0) {
      dispatchPendingNativeNotifications(notifications);
    }
  }, [notifications, nativeEnabled]);

  const handleToggleNative = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Native notifications are not supported in this browser. Please add Riders Bay to your Home Screen or open in Chrome/Safari.');
      return;
    }

    if (Notification.permission === 'denied') {
      alert('Notifications are blocked in your browser site settings. Please unblock notifications for this site to receive alerts.');
      return;
    }

    if (nativePermission !== 'granted') {
      const result = await requestBrowserNotificationPermission();
      setNativePermission(result);
      if (result === 'granted') {
        setNativeEnabled(true);
        sendNativeNotification('SIEP Riders Bay Alerts Enabled', {
          body: 'You will receive instant assignment alerts, stage updates, and 3-hourly reminders until Completed.',
          url: '/dashboard',
        });
      }
    } else {
      const next = !nativeEnabled;
      setNativeEnabled(next);
      setNativeNotificationEnabled(next);
    }
  };

  const syncServerRead = (id?: string) => {
    fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? { id } : {}),
    }).catch(() => {});
  };

  const handleMarkAsRead = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    markNotificationAsRead(id);
    syncServerRead(id);
    setReadOverrideIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleMarkAllRead = () => {
    const ids = notifications.map((n) => n.id);
    markAllNotificationsAsRead(ids);
    syncServerRead();
    setReadOverrideIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const handleNotificationClick = (notif: DeckNotification) => {
    markNotificationAsRead(notif.id);
    syncServerRead(notif.id);
    setReadOverrideIds((prev) => (prev.includes(notif.id) ? prev : [...prev, notif.id]));

    try {
      const target = new URL(notif.targetUrl, window.location.origin);
      const targetTab = target.searchParams.get('tab');
      const targetTaskId = target.searchParams.get('taskId');

      if (pathname === '/dashboard') {
        if (targetTab) {
          const tabId = targetTab === 'tasks' ? 'team_tasks' : targetTab;
          window.dispatchEvent(new CustomEvent('siep_tab_change', { detail: tabId }));
        }
        if (targetTaskId) {
          window.dispatchEvent(new CustomEvent('siep_open_task', { detail: { taskId: targetTaskId } }));
        }
        window.history.pushState(null, '', notif.targetUrl);
        onClose();
      } else {
        onClose();
        router.push(notif.targetUrl);
      }
    } catch {
      onClose();
      router.push(notif.targetUrl);
    }
  };

  const filteredNotifications = useMemo(() => {
    return activeTab === 'my_deck'
      ? notifications.filter((n) => n.isPersonalDeck)
      : notifications;
  }, [notifications, activeTab]);

  const unreadCount = filteredNotifications.filter((n) => !n.read).length;
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[300] flex justify-end animate-in fade-in duration-200">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-jet-black/60 backdrop-blur-xs transition-opacity cursor-pointer"
      />

      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10 border-l border-slate-200/80 animate-in slide-in-from-right duration-300 font-sans">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Personal Deck Alerts</h3>
              <p className="text-[11px] text-slate-500">
                {user?.displayName ? `Personalized for ${user.displayName}` : 'Team notifications & deck alerts'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close drawer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 bg-gradient-to-r from-slate-900 to-slate-800 text-white border-b border-slate-700 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center text-amber-400">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="text-xs font-bold">Native Device Alerts (PWA)</span>
            </div>

            <button
              type="button"
              onClick={handleToggleNative}
              className={`text-[11px] font-bold px-3 py-1 rounded-full transition-all cursor-pointer ${
                nativeEnabled ? 'bg-emerald-500 text-white shadow-xs' : 'bg-white/20 text-white hover:bg-white/30'
              }`}
            >
              {nativeEnabled ? 'Enabled' : 'Enable Alerts'}
            </button>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            Instant alerts on assignment &amp; stage changes (Assigned, In Progress, Under Review), plus 3-hourly reminders until Completed.
          </p>
        </div>

        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('my_deck')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'my_deck'
                  ? 'bg-orange-50 text-orange-600 border border-orange-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>My Deck</span>
              {unreadCount > 0 && activeTab === 'my_deck' && (
                <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-orange-500 text-white text-[10px]">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>All Alerts</span>
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Mark all read
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 divide-y-0">
          {filteredNotifications.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-xs font-bold text-slate-700">All caught up!</p>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                No active task deadlines, review requests, or reminders pending for your deck right now.
              </p>
            </div>
          ) : (
            filteredNotifications.map((notif) => (
              <NotificationItemCard
                key={notif.id}
                notif={notif}
                onSelect={handleNotificationClick}
                onMarkRead={handleMarkAsRead}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
