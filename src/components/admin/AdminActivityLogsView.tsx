import React, { useMemo, useState } from 'react';
import { History, Lock, Search, ShieldCheck } from 'lucide-react';
import { ActivityLogItem, AdminActionType } from '../../types/admin';
import { EmptyState, GlassCard, SkeletonTable } from './AdminUi';

interface AdminActivityLogsViewProps {
  logs: ActivityLogItem[];
  isLoading: boolean;
}

const ACTION_BADGE: Partial<Record<AdminActionType, string>> = {
  ADMIN_LOGIN: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  USER_SUSPENDED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  USER_DELETED: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
  USER_ACTIVATED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  USER_DEACTIVATED: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  FEEDBACK_REPLIED: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  DATA_EXPORTED: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  ADMIN_ACCESS_UPDATED: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
};

export const AdminActivityLogsView: React.FC<AdminActivityLogsViewProps> = ({
  logs,
  isLoading
}) => {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');

  const actions = useMemo(() => Array.from(new Set(logs.map(l => l.action))).sort(), [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter(log => {
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      if (q) {
        const hit =
          log.adminEmail.toLowerCase().includes(q) ||
          log.adminId.toLowerCase().includes(q) ||
          log.action.toLowerCase().includes(q) ||
          (log.targetId || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [logs, search, actionFilter]);

  return (
    <div className="space-y-5">
      <GlassCard className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-slate-300">
          <Lock size={15} className="text-emerald-400 shrink-0" />
          <span>
            Immutable Audit Trail: Activity logs cannot be edited or deleted from the admin dashboard.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search admin or target ID..."
              className="bg-[#070b14] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white"
            />
          </div>
          <select
            value={actionFilter}
            onChange={e => setActionFilter(e.target.value)}
            className="bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">All Actions</option>
            {actions.map(a => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>
      </GlassCard>

      <GlassCard className="overflow-hidden">
        {isLoading ? (
          <SkeletonTable rows={6} />
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<History size={20} />}
              title="No matching audit records"
              description="Administrative logins, user status changes, exports, replies, and announcements are recorded automatically."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/90 bg-[#090f1d] text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">Administrator</th>
                  <th className="py-3 px-3">Target</th>
                  <th className="py-3 px-4">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {filtered.map(log => (
                  <tr key={log.id} className="hover:bg-slate-900/50">
                    <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-300">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${
                          ACTION_BADGE[log.action] || 'bg-slate-800 text-slate-200 border-slate-700'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-white">{log.adminEmail}</p>
                      <p className="text-[10px] font-mono text-slate-500">{log.adminId}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="text-[11px] text-slate-300 uppercase">{log.targetType}</span>
                      {log.targetId && (
                        <p className="text-[10px] font-mono text-slate-500">{log.targetId}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[11px] font-mono text-slate-400 max-w-xs truncate">
                      {Object.keys(log.metadata || {}).length > 0 ? JSON.stringify(log.metadata) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <ShieldCheck size={14} className="text-emerald-400" />
        <span>Enforced by Firestore Rules: update and delete operations on activityLogs are denied.</span>
      </div>
    </div>
  );
};
