import React, { useEffect, useState } from 'react';
import { Bell, ChevronDown, ChevronUp, Megaphone, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getActiveUserAnnouncements } from '../../services/announcementService';
import { AnnouncementCategory, AnnouncementItem } from '../../types/admin';

const CATEGORY_STYLE: Record<AnnouncementCategory, string> = {
  'Feature Update': 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  Maintenance: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Tip & Guide': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Security: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  General: 'bg-slate-700/40 text-slate-300 border-slate-600/40'
};

export const UserAnnouncementsBanner: React.FC = () => {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => {
    try {
      const raw = sessionStorage.getItem('careerlens_dismissed_announcements');
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  });
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!user) return;
    getActiveUserAnnouncements(user.id, user.createdAt)
      .then(setAnnouncements)
      .catch(() => setAnnouncements([]));
  }, [user]);

  const visible = announcements.filter(item => !dismissedIds.has(item.id));
  if (visible.length === 0) return null;

  const dismiss = (id: string) => {
    setDismissedIds(prev => {
      const next = new Set(prev).add(id);
      try {
        sessionStorage.setItem('careerlens_dismissed_announcements', JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const primary = visible[0];
  const rest = visible.slice(1);

  return (
    <section className="bg-slate-900/90 border border-blue-500/30 rounded-2xl p-4 shadow-lg space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-blue-500/15 text-blue-400 shrink-0 mt-0.5">
            <Megaphone size={16} />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${CATEGORY_STYLE[primary.category]}`}>
                {primary.category}
              </span>
              <h3 className="text-sm font-bold text-white">{primary.title}</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{primary.description}</p>
            {primary.expiryDate && (
              <p className="text-[10px] text-slate-500">
                Active until {new Date(primary.expiryDate).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {rest.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded(prev => !prev)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1"
            >
              <Bell size={12} />
              <span>+{rest.length} more</span>
              {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismiss(primary.id)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            title="Dismiss announcement"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {expanded && rest.length > 0 && (
        <div className="pt-2 border-t border-slate-800 space-y-2.5">
          {rest.map(item => (
            <div key={item.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${CATEGORY_STYLE[item.category]}`}>
                    {item.category}
                  </span>
                  <h4 className="text-xs font-bold text-white">{item.title}</h4>
                </div>
                <p className="text-xs text-slate-400">{item.description}</p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="p-1 text-slate-500 hover:text-white"
                title="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
