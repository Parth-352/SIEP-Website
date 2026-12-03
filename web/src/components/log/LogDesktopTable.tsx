import React from 'react';
import { WorkLog } from '@/lib/types';
import { getDomainBadge, formatLogDate, getLogWorkStatus, WORK_STATUS_CONFIG } from './logConfig';

interface LogDesktopTableProps {
  logsCount: number;
  filteredLogs: WorkLog[];
  desktopLogPage: number;
  setDesktopLogPage: React.Dispatch<React.SetStateAction<number>>;
  onSelectLog: (log: WorkLog) => void;
}

export default function LogDesktopTable({
  logsCount,
  filteredLogs,
  desktopLogPage,
  setDesktopLogPage,
  onSelectLog,
}: LogDesktopTableProps) {
  const ITEMS_PER_PAGE = 8;
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / ITEMS_PER_PAGE));
  const startIdx = (desktopLogPage - 1) * ITEMS_PER_PAGE;
  const pageLogs = filteredLogs.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-sans">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <th className="py-3.5 pl-6 pr-3">Step ID</th>
              <th className="py-3.5 px-3">Log / Step Title</th>
              <th className="py-3.5 px-3">Subsystem</th>
              <th className="py-3.5 px-3">Author</th>
              <th className="py-3.5 px-3">Date</th>
              <th className="py-3.5 px-3">Status</th>
              <th className="py-3.5 pr-6 pl-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-sans">
                  {logsCount === 0
                    ? "No build logs recorded yet. Click '+ Add Log' above to record the first build step."
                    : 'No build logs match the selected filter or search query.'}
                </td>
              </tr>
            ) : (
              pageLogs.map((log, idx) => {
                const domainBadge = getDomainBadge(log.teamId);
                const workStatus = getLogWorkStatus(log);
                const statusCfg = WORK_STATUS_CONFIG[workStatus];
                const logCode = `BL-${String(log.stepNumber || filteredLogs.length - idx).padStart(3, '0')}`;

                return (
                  <tr
                    key={log.id}
                    onClick={() => onSelectLog(log)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                  >
                    <td className="py-3.5 pl-6 pr-3 font-mono text-[11px] font-bold text-slate-500">
                      {logCode}
                    </td>

                    <td className="py-3.5 px-3 font-semibold text-slate-900 group-hover:text-orange-600 transition-colors max-w-xs truncate">
                      {log.stepTitle}
                    </td>

                    <td className="py-3.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${domainBadge.bg}`}>
                        {domainBadge.code}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 text-slate-600 truncate max-w-[140px]">
                      {log.authorName || 'Lead Engineer'}
                    </td>

                    <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span>{formatLogDate(log.date || log.createdAt)}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${statusCfg.badgeBg}`}>
                        {statusCfg.icon}
                        <span>{statusCfg.label}</span>
                      </span>
                    </td>

                    <td className="py-3.5 pr-6 pl-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onSelectLog(log)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                        title="View Step Details"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {filteredLogs.length > 0 && (
        <div className="px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-sans">
          <span>
            Showing {Math.min(startIdx + 1, filteredLogs.length)}–
            {Math.min(desktopLogPage * ITEMS_PER_PAGE, filteredLogs.length)} of {filteredLogs.length} logs
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDesktopLogPage((p) => Math.max(1, p - 1))}
              disabled={desktopLogPage <= 1}
              className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              &lt;
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .slice(0, 5)
              .map((pg) => (
                <button
                  key={pg}
                  type="button"
                  onClick={() => setDesktopLogPage(pg)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${
                    desktopLogPage === pg
                      ? 'bg-[#0e131f] text-white shadow-xs'
                      : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {pg}
                </button>
              ))}
            <button
              type="button"
              onClick={() => setDesktopLogPage((p) => Math.min(totalPages, p + 1))}
              disabled={desktopLogPage >= totalPages}
              className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              &gt;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
