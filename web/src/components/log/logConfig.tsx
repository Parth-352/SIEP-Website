import React from 'react';
import { WorkLog, LogWorkStatus } from '@/lib/types';

export { getDomainBadge } from '@/constants/dashboard';
export { formatShortDate as formatLogDate } from '@/utils/dateUtils';
export { WORK_STATUS_CONFIG, LOG_STATUS_ORDER } from '@/components/shared/statusConfig';

export function getLogWorkStatus(log: WorkLog): LogWorkStatus {
  if (log.status) return log.status;
  const text = `${log.stepTitle || ''} ${log.description || ''} ${log.achievements || ''}`.toLowerCase();
  if (text.includes('test') || text.includes('dyno') || text.includes('benchmark') || text.includes('trial')) {
    return 'testing';
  }
  if (
    (log.blockers && log.blockers.trim().length > 0) ||
    text.includes('on hold') ||
    text.includes('waiting') ||
    text.includes('delay') ||
    text.includes('blocked')
  ) {
    return 'on_hold';
  }
  if (text.includes('review') || text.includes('audit') || text.includes('inspect') || text.includes('verification')) {
    return 'review';
  }
  if (
    log.videoUrl &&
    (text.includes('weld') ||
      text.includes('completed') ||
      text.includes('done') ||
      text.includes('finished') ||
      text.includes('fabricated'))
  ) {
    return 'completed';
  }
  return 'in_progress';
}

export function LogLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-alice-blue flex flex-col items-center justify-center font-mono text-sm text-grey space-y-3">
      <span className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      <p className="tracking-wider uppercase text-xs">Authenticating SIEP session &amp; logs...</p>
    </div>
  );
}
