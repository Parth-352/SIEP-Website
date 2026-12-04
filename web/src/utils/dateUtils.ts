export function getLocalMidnightMs(date = new Date()): number {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function parseDueEndOfDayMs(dueDateStr?: string): number | null {
  if (!dueDateStr) return null;
  const parts = dueDateStr.split('-');
  if (parts.length !== 3) return null;
  const ms = new Date(
    parseInt(parts[0], 10),
    parseInt(parts[1], 10) - 1,
    parseInt(parts[2], 10),
    23,
    59,
    59
  ).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function isTaskOverdue(
  task: { status: string; dueDate?: string },
  todayMs = getLocalMidnightMs()
): boolean {
  if (task.status === 'done' || !task.dueDate) return false;
  const dueMs = parseDueEndOfDayMs(task.dueDate);
  return dueMs !== null && dueMs < todayMs;
}

export function formatRelativeDueDate(dueDateStr?: string): {
  text: string;
  className: string;
  isOverdue?: boolean;
  isDueSoon?: boolean;
} | null {
  const targetMs = parseDueEndOfDayMs(dueDateStr);
  if (targetMs === null) return null;
  const nowMs = getLocalMidnightMs();
  const diffDays = Math.ceil((targetMs - nowMs) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      text: overdueDays === 1 ? '1 day overdue' : `${overdueDays}d overdue`,
      className: 'bg-red-50 text-red-600 border border-red-200 font-bold',
      isOverdue: true,
    };
  }
  if (diffDays === 0) {
    return {
      text: 'Due today',
      className: 'bg-red-50 text-red-600 border border-red-200 font-bold animate-pulse',
      isDueSoon: true,
    };
  }
  if (diffDays === 1) {
    return {
      text: 'Due tomorrow',
      className: 'bg-orange-50 text-orange-700 border border-orange-200 font-semibold',
      isDueSoon: true,
    };
  }
  if (diffDays <= 2) {
    return {
      text: `${diffDays} days left`,
      className: 'bg-orange-50 text-orange-700 border border-orange-200 font-semibold',
      isDueSoon: true,
    };
  }
  if (diffDays <= 7) {
    return {
      text: `${diffDays} days left`,
      className: 'bg-slate-100 text-slate-700 border border-slate-200 font-medium',
      isDueSoon: true,
    };
  }
  return {
    text: `${diffDays} days left`,
    className: 'bg-slate-50 text-slate-600 border border-slate-200',
    isDueSoon: false,
  };
}

/**
 * Unified calendar date formatter used across both Mobile and Desktop tables/cards.
 */
export function formatShortDate(dateVal?: string | number): string {
  if (!dateVal) return 'Recently';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Compact due date label (e.g. "Due 15 Nov 2026" or "No due date").
 */
export function formatShortDueDate(dateStr?: string): string {
  if (!dateStr) return 'No due date';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `Due ${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}`;
}
