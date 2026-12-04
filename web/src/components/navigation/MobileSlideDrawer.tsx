import React from 'react';
import Link from 'next/link';
import { UserProfile, TeamConfig } from '@/lib/types';

interface MobileSlideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  isCore: boolean;
  isLead: boolean;
  isParth: boolean;
  currentTeam: TeamConfig | null;
  isPortalPage: boolean;
  pathname: string;
  isDashboardActive: boolean;
  isTeamTasksActive: boolean;
  isBuildLogActive: boolean;
  isTeamsActive: boolean;
  isReportsActive: boolean;
  isAssignedActive: boolean;
  isMaterialsActive: boolean;
  isMeetingsActive: boolean;
  isRolesActive: boolean;
  isProfileActive: boolean;
  deckNotificationsCount: number;
  isInstalled: boolean;
  installApp: () => void;
  handleNavClick: (tabId?: string) => void;
  onOpenCopilot: () => void;
  onOpenNotifications: () => void;
  onLogout: () => void;
}

function DrawerNavLink({
  href,
  active,
  label,
  sublabel,
  iconPath,
  onClick,
}: {
  href: string;
  active: boolean;
  label: string;
  sublabel?: string;
  iconPath: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`w-full rounded-2xl p-3 flex items-center justify-between gap-3 transition-all text-left ${
        active ? 'bg-slate-900 text-white shadow-xs' : 'bg-white hover:bg-slate-50 border border-slate-200/80 text-slate-900'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-white/15 text-orange-400' : 'bg-slate-100 text-slate-700'}`}>
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={iconPath} />
          </svg>
        </div>
        <div className="min-w-0">
          <span className="text-sm font-bold tracking-tight block truncate">{label}</span>
          {sublabel && <span className={`text-[10px] font-semibold uppercase tracking-wider block ${active ? 'text-amber-300' : 'text-amber-600'}`}>{sublabel}</span>}
        </div>
      </div>
      <svg className={`w-4 h-4 shrink-0 ${active ? 'text-orange-400' : 'text-slate-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
}

export default function MobileSlideDrawer({
  isOpen,
  onClose,
  user,
  isCore,
  isLead,
  isParth,
  currentTeam,
  isPortalPage,
  pathname,
  isDashboardActive,
  isTeamTasksActive,
  isBuildLogActive,
  isTeamsActive,
  isReportsActive,
  isAssignedActive,
  isMaterialsActive,
  isMeetingsActive,
  isRolesActive,
  isProfileActive,
  deckNotificationsCount,
  isInstalled,
  installApp,
  handleNavClick,
  onOpenCopilot,
  onOpenNotifications,
  onLogout,
}: MobileSlideDrawerProps) {
  const canCreateBuildLog = Boolean(isCore || isLead || user?.isCore || user?.isLead || user?.teamId === 'core');

  const portalLinks = [
    { href: '/dashboard?tab=dashboard', active: isDashboardActive, label: 'Dashboard', tab: 'dashboard', iconPath: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { href: '/dashboard?tab=team_tasks', active: isTeamTasksActive && !isAssignedActive, label: 'Team Tasks', tab: 'team_tasks', iconPath: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
    { href: '/dashboard?tab=my_tasks', active: isAssignedActive, label: 'My Tasks', tab: 'my_tasks', iconPath: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  ];

  const portalSecondaryLinks = [
    { href: '/dashboard?tab=teams', active: isTeamsActive, label: 'Teams', tab: 'teams', iconPath: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
    { href: '/dashboard?tab=metrics', active: isReportsActive, label: 'Reports', tab: 'metrics', iconPath: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
    { href: '/dashboard?tab=materials', active: isMaterialsActive, label: 'Materials', tab: 'materials', iconPath: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
    { href: '/dashboard?tab=meetings', active: isMeetingsActive, label: 'Meetings', tab: 'meetings', iconPath: 'M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z' },
  ];

  const publicLinks = [
    { href: '/', label: 'Home', iconPath: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { href: '/competition', label: 'Competition', iconPath: 'M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9' },
    { href: '/about', label: 'About Us', iconPath: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
    { href: '/contact', label: 'Contact', iconPath: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
  ];

  return (
    <div
      className={`fixed inset-0 z-[250] font-sans transition-all duration-300 ${isOpen ? 'opacity-100 pointer-events-auto visible' : 'opacity-0 pointer-events-none invisible'}`}
      aria-hidden={!isOpen}
    >
      <div onClick={onClose} className={`absolute inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0'}`} />

      <aside className={`absolute top-0 right-0 h-full w-[85%] max-w-[360px] bg-white rounded-l-[32px] shadow-2xl z-10 flex flex-col justify-between p-6 overflow-y-auto hide-scrollbar transition-transform duration-300 ease-out ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="space-y-5">
          <div className="flex items-center justify-between pb-1">
            <Link href={isPortalPage ? '/dashboard' : '/'} onClick={onClose} className="text-2xl font-black text-slate-900 tracking-tight">
              Riders Bay<span className="text-orange-500">.</span>
            </Link>
            <button type="button" onClick={onClose} className="w-10 h-10 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer" aria-label="Close menu">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          {user ? (
            <div className="space-y-2">
              {portalLinks.map((item) => (
                <DrawerNavLink key={item.tab} href={item.href} active={item.active} label={item.label} iconPath={item.iconPath} onClick={() => handleNavClick(item.tab)} />
              ))}

              <div className={`w-full rounded-2xl p-3 flex items-center justify-between gap-2 ${isBuildLogActive ? 'bg-slate-900 text-white shadow-xs' : 'bg-white border border-slate-200/80 text-slate-900'}`}>
                <Link href="/log" onClick={onClose} className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isBuildLogActive ? 'bg-white/15 text-orange-400' : 'bg-slate-100 text-slate-700'}`}>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                  </div>
                  <span className="text-sm font-bold tracking-tight">Build Log</span>
                </Link>
                {canCreateBuildLog && (
                  <Link
                    href="/log?new=true"
                    onClick={() => {
                      onClose();
                      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('siep_open_log_form'));
                    }}
                    className="px-2.5 py-1 rounded-xl bg-orange-500 text-white font-bold text-xs flex items-center gap-1 shrink-0"
                  >
                    + Add
                  </Link>
                )}
              </div>

              {portalSecondaryLinks.map((item) => (
                <DrawerNavLink key={item.tab} href={item.href} active={item.active} label={item.label} iconPath={item.iconPath} onClick={() => handleNavClick(item.tab)} />
              ))}

              {isParth && (
                <DrawerNavLink href="/dashboard?tab=roles" active={isRolesActive} label="Roles" sublabel="Executive Authority" iconPath="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" onClick={() => handleNavClick('roles')} />
              )}

              <DrawerNavLink href="/dashboard?tab=profile" active={isProfileActive} label="Profile" iconPath="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" onClick={() => handleNavClick('profile')} />

              <button type="button" onClick={() => { onClose(); onOpenNotifications(); }} className="w-full rounded-2xl p-3 flex items-center justify-between gap-3 bg-white hover:bg-slate-50 border border-slate-200/80 cursor-pointer text-left">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                  </div>
                  <span className="text-sm font-bold text-slate-900">Deck Alerts</span>
                </div>
                {deckNotificationsCount > 0 && <span className="px-2 py-0.5 rounded-full bg-orange-500 text-white font-mono text-xs font-bold">{deckNotificationsCount}</span>}
              </button>

              <button type="button" onClick={() => { onClose(); onOpenCopilot(); }} className="w-full rounded-2xl p-3 flex items-center justify-between gap-3 bg-gradient-to-r from-amber-50 to-orange-50/60 border border-amber-200/80 cursor-pointer text-left">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-800 flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                  </div>
                  <span className="text-sm font-bold text-amber-950">SIEP Rulebook AI</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 font-mono text-[10px] font-bold">AI</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {publicLinks.map((item) => (
                <DrawerNavLink key={item.href} href={item.href} active={pathname === item.href} label={item.label} iconPath={item.iconPath} onClick={onClose} />
              ))}
            </div>
          )}
        </div>

        <div className="pt-5 border-t border-slate-100 space-y-2.5">
          {user ? (
            <>
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
                  {user.photoUrl ? <img src={user.photoUrl} alt="" className="w-full h-full object-cover" /> : user.displayName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 truncate">{user.displayName}</p>
                  <p className="text-[10px] text-slate-500 font-mono truncate">{currentTeam?.name || user.teamId}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[9px] font-bold uppercase shrink-0">
                  {isCore ? 'Core' : isLead ? 'Lead' : 'Member'}
                </span>
              </div>
              <button type="button" onClick={() => { onClose(); onLogout(); }} className="w-full py-2.5 px-4 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer border border-red-200/60">
                Log Out
              </button>
            </>
          ) : (
            <Link href="/login" onClick={onClose} className="w-full py-3 px-4 rounded-2xl bg-[#0e131f] hover:bg-orange-500 text-white font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-sm">
              Portal Login &rarr;
            </Link>
          )}
          {!isInstalled && (
            <button type="button" onClick={() => { onClose(); installApp(); }} className="w-full py-2.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs tracking-wider uppercase cursor-pointer">
              Install Web App
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
