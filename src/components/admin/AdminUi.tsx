import React from 'react';
import { AlertTriangle, CheckCircle2, Info, TrendingDown, TrendingUp, X } from 'lucide-react';

export const GlassCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`bg-[#0d1527]/85 backdrop-blur-md border border-slate-800/90 rounded-2xl shadow-xl ${className}`}
  >
    {children}
  </div>
);

export interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  subtitle?: string;
  deltaPercent?: number | null;
  deltaLabel?: string;
  accent?: 'blue' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'purple';
}

const ACCENT_MAP: Record<NonNullable<StatCardProps['accent']>, string> = {
  blue: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  cyan: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  emerald: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  amber: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  rose: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  purple: 'bg-purple-500/15 text-purple-400 border-purple-500/30'
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  subtitle,
  deltaPercent,
  deltaLabel,
  accent = 'blue'
}) => {
  const hasDelta = typeof deltaPercent === 'number' && !Number.isNaN(deltaPercent);
  const isPositive = hasDelta && deltaPercent >= 0;

  return (
    <GlassCard className="p-4 hover:border-slate-700/90 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">
            {title}
          </p>
          <p className="text-2xl font-extrabold text-white tracking-tight">{value}</p>
        </div>
        <div className={`p-2.5 rounded-xl border shrink-0 ${ACCENT_MAP[accent]}`}>{icon}</div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
        {hasDelta ? (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold ${
              isPositive
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
            }`}
          >
            {isPositive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
            {isPositive ? '+' : ''}
            {deltaPercent.toFixed(1)}%
          </span>
        ) : (
          <span className="text-slate-500">{deltaLabel || 'No prior period data'}</span>
        )}
        {subtitle && <span className="text-slate-400 truncate">{subtitle}</span>}
      </div>
    </GlassCard>
  );
};

export const SkeletonCard: React.FC = () => (
  <div className="bg-[#0d1527]/70 border border-slate-800/80 rounded-2xl p-4 animate-pulse space-y-3">
    <div className="flex justify-between items-center">
      <div className="h-3 w-24 bg-slate-800 rounded" />
      <div className="h-9 w-9 bg-slate-800 rounded-xl" />
    </div>
    <div className="h-7 w-16 bg-slate-800 rounded" />
    <div className="h-3 w-32 bg-slate-800/80 rounded" />
  </div>
);

export const SkeletonTable: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="space-y-2.5 animate-pulse p-4">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-12 bg-slate-800/50 rounded-xl" />
    ))}
  </div>
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="py-10 px-4 text-center border border-dashed border-slate-800 rounded-2xl space-y-2.5">
    {icon && (
      <div className="mx-auto w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">
        {icon}
      </div>
    )}
    <h4 className="text-sm font-bold text-slate-200">{title}</h4>
    <p className="text-xs text-slate-500 max-w-md mx-auto">{description}</p>
    {action && <div className="pt-2">{action}</div>}
  </div>
);

export const ConfirmDialog: React.FC<{
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
  isLoading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'danger',
  isLoading = false,
  onCancel,
  onConfirm
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0b1222] border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex items-start gap-3">
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              tone === 'danger'
                ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                : 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
            }`}
          >
            <AlertTriangle size={20} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">{title}</h3>
            <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
          </div>
        </div>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-60 ${
              tone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-blue-600 hover:bg-blue-500'
            }`}
          >
            {isLoading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface ToastMessage {
  id: number;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-5 right-5 z-50 space-y-2 max-w-sm w-full pointer-events-none">
      {toasts.map(toast => (
        <div
          key={toast.id}
          className={`pointer-events-auto p-3.5 rounded-xl border shadow-2xl flex items-center justify-between gap-3 text-xs font-medium backdrop-blur-md ${
            toast.tone === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-100'
              : toast.tone === 'error'
                ? 'bg-rose-950/90 border-rose-500/40 text-rose-100'
                : 'bg-[#0d1527]/95 border-blue-500/40 text-blue-100'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.tone === 'success' ? (
              <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
            ) : toast.tone === 'error' ? (
              <AlertTriangle size={15} className="text-rose-400 shrink-0" />
            ) : (
              <Info size={15} className="text-blue-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="text-slate-400 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
};
