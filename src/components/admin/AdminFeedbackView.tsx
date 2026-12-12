import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Image,
  Lock,
  MessageSquare,
  MessageSquareReply,
  Search,
  Send,
  Star,
  ThumbsDown,
  Trash2,
  X
} from 'lucide-react';
import {
  deleteFeedbackRecord,
  fetchFeedbackInternalNote,
  fetchFeedbackRepliesAdmin,
  saveFeedbackInternalNote,
  updateFeedbackRecord
} from '../../services/adminService';
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES } from '../../services/feedbackService';
import {
  AdminReplyItem,
  FeedbackCategory,
  FeedbackItem,
  FeedbackStatus
} from '../../types/admin';
import { ConfirmDialog, EmptyState, GlassCard, SkeletonTable, StatCard } from './AdminUi';
import { AreaLineChart, BarTrendChart, SeriesPoint } from './AdminCharts';

interface AdminFeedbackViewProps {
  feedbacks: FeedbackItem[];
  isLoading: boolean;
  globalSearch: string;
  initialSelectedFeedback: FeedbackItem | null;
  onClearInitialSelected: () => void;
  onRefresh: () => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const STATUS_STYLE: Record<FeedbackStatus, string> = {
  New: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  'Under Review': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'In Progress': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  Resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
};

export const AdminFeedbackView: React.FC<AdminFeedbackViewProps> = ({
  feedbacks,
  isLoading,
  globalSearch,
  initialSelectedFeedback,
  onClearInitialSelected,
  onRefresh,
  onToast
}) => {
  const [search, setSearch] = useState(globalSearch);
  const [ratingFilter, setRatingFilter] = useState<'all' | 'low' | '1' | '2' | '3' | '4' | '5'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FeedbackCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | FeedbackStatus>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackItem | null>(null);
  const [detailStatus, setDetailStatus] = useState<FeedbackStatus>('New');
  const [replyMessage, setReplyMessage] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [replies, setReplies] = useState<AdminReplyItem[]>([]);
  const [isSavingAction, setIsSavingAction] = useState(false);
  const [isSavingNote, setIsSavingNote] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<FeedbackItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (globalSearch) setSearch(globalSearch);
  }, [globalSearch]);

  useEffect(() => {
    if (initialSelectedFeedback) {
      setSelectedFeedback(initialSelectedFeedback);
      onClearInitialSelected();
    }
  }, [initialSelectedFeedback, onClearInitialSelected]);

  useEffect(() => {
    if (!selectedFeedback) return;
    setDetailStatus(selectedFeedback.status);
    setReplyMessage('');
    setInternalNotes('');
    setReplies([]);

    void fetchFeedbackRepliesAdmin(selectedFeedback.id)
      .then(setReplies)
      .catch(() => setReplies([]));
    void fetchFeedbackInternalNote(selectedFeedback.id)
      .then(note => setInternalNotes(note?.notes || ''))
      .catch(() => setInternalNotes(''));
  }, [selectedFeedback]);

  // Analytics metrics
  const analytics = useMemo(() => {
    const total = feedbacks.length;
    const avg = total > 0 ? feedbacks.reduce((s, f) => s + f.rating, 0) / total : 0;
    const fiveStar = feedbacks.filter(f => f.rating === 5).length;
    const negative = feedbacks.filter(f => f.rating <= 2).length;
    const pending = feedbacks.filter(f => f.status === 'New' || f.status === 'Under Review' || f.status === 'In Progress').length;
    const resolved = feedbacks.filter(f => f.status === 'Resolved').length;

    // Trends over last 14 days
    const days: SeriesPoint[] = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0).getTime();
      const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
      const count = feedbacks.filter(f => {
        const ms = new Date(f.createdAt).getTime();
        return ms >= start && ms <= end;
      }).length;
      days.push({
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        value: count
      });
    }

    const catCounts = FEEDBACK_CATEGORIES.map(cat => ({
      label: cat.replace(' Recommendations', '').replace(' Improvement', ''),
      value: feedbacks.filter(f => f.category === cat).length
    }))
      .filter(c => c.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    return { total, avg, fiveStar, negative, pending, resolved, days, catCounts };
  }, [feedbacks]);

  const filteredFeedback = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = feedbacks.filter(item => {
      if (ratingFilter === 'low' && item.rating > 2) return false;
      if (['1', '2', '3', '4', '5'].includes(ratingFilter) && item.rating !== Number(ratingFilter)) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const match =
          item.feedbackCode.toLowerCase().includes(q) ||
          item.userName.toLowerCase().includes(q) ||
          item.userEmail.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.message.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return sortOrder === 'newest' ? diff : -diff;
    });
  }, [feedbacks, search, ratingFilter, categoryFilter, statusFilter, sortOrder]);

  const handleSaveStatusAndReply = async (overrideStatus?: FeedbackStatus) => {
    if (!selectedFeedback) return;
    const nextStatus = overrideStatus || detailStatus;
    setIsSavingAction(true);
    try {
      await updateFeedbackRecord(selectedFeedback.id, {
        status: nextStatus,
        adminResponse: replyMessage.trim() || undefined,
        userId: selectedFeedback.userId
      });
      await onRefresh();
      const updatedReplies = await fetchFeedbackRepliesAdmin(selectedFeedback.id);
      setReplies(updatedReplies);
      setSelectedFeedback(prev =>
        prev
          ? {
              ...prev,
              status: nextStatus,
              adminResponse: replyMessage.trim() || prev.adminResponse,
              respondedAt: replyMessage.trim() ? new Date().toISOString() : prev.respondedAt
            }
          : null
      );
      setDetailStatus(nextStatus);
      setReplyMessage('');
      onToast(
        'success',
        replyMessage.trim()
          ? 'Admin reply sent to user and feedback updated.'
          : `Feedback status updated to ${nextStatus}.`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to update feedback.');
    } finally {
      setIsSavingAction(false);
    }
  };

  const handleQuickResolve = async (item: FeedbackItem) => {
    try {
      await updateFeedbackRecord(item.id, {
        status: 'Resolved',
        userId: item.userId
      });
      await onRefresh();
      if (selectedFeedback?.id === item.id) {
        setSelectedFeedback(prev => (prev ? { ...prev, status: 'Resolved' } : null));
        setDetailStatus('Resolved');
      }
      onToast('success', `Feedback ${item.feedbackCode} marked as Resolved.`);
    } catch (err) {
      onToast('error', 'Failed to mark feedback as resolved.');
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedFeedback) return;
    setIsSavingNote(true);
    try {
      await saveFeedbackInternalNote(selectedFeedback.id, internalNotes);
      onToast('success', 'Private internal notes saved (visible to admins only).');
    } catch (err) {
      onToast('error', 'Unable to save internal notes.');
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteFeedbackRecord(deleteTarget.id);
      if (selectedFeedback?.id === deleteTarget.id) setSelectedFeedback(null);
      setDeleteTarget(null);
      await onRefresh();
      onToast('success', 'Feedback entry deleted.');
    } catch (err) {
      onToast('error', 'Unable to delete feedback.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Feedback Analytics Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          title="Total Feedback"
          value={analytics.total}
          icon={<MessageSquare size={17} />}
          deltaLabel="All-time inbox"
          accent="blue"
        />
        <StatCard
          title="Average Rating"
          value={analytics.total > 0 ? `${analytics.avg.toFixed(1)} / 5` : '—'}
          icon={<Star size={17} />}
          deltaLabel={analytics.total > 0 ? `${analytics.total} ratings` : 'No data'}
          accent="amber"
        />
        <StatCard
          title="Five-Star Reviews"
          value={analytics.fiveStar}
          icon={<Star size={17} />}
          deltaLabel={
            analytics.total > 0
              ? `${Math.round((analytics.fiveStar / analytics.total) * 100)}% of total`
              : '0%'
          }
          accent="emerald"
        />
        <StatCard
          title="Negative (1–2★)"
          value={analytics.negative}
          icon={<ThumbsDown size={17} />}
          deltaLabel="Needs attention"
          accent="rose"
        />
        <StatCard
          title="Pending Feedback"
          value={analytics.pending}
          icon={<Clock size={17} />}
          deltaLabel="New / Review / WIP"
          accent="cyan"
        />
        <StatCard
          title="Resolved Feedback"
          value={analytics.resolved}
          icon={<CheckCircle2 size={17} />}
          deltaLabel="Closed with user"
          accent="emerald"
        />
      </div>

      {/* Feedback Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard className="p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-white">Feedback Trends Over Time (Last 14 Days)</h2>
            <p className="text-[11px] text-slate-400">Daily volume of incoming user feedback</p>
          </div>
          <AreaLineChart
            data={analytics.days}
            strokeColor="#f59e0b"
            label="submissions"
            emptyTitle="No feedback received in the last 14 days"
          />
        </GlassCard>

        <GlassCard className="p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-white">Most Reported Categories</h2>
            <p className="text-[11px] text-slate-400">Top areas generating user reports and requests</p>
          </div>
          <BarTrendChart
            data={analytics.catCounts}
            primaryLabel="Submissions"
            primaryColor="#3b82f6"
            emptyTitle="No categorized feedback yet"
          />
        </GlassCard>
      </div>

      {/* Filters & Search */}
      <GlassCard className="p-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-2.5 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by Feedback ID, user, email, title, or message..."
              className="w-full bg-[#070b14] border border-slate-800 rounded-xl pl-10 pr-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={ratingFilter}
              onChange={e => setRatingFilter(e.target.value as any)}
              className="bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
            >
              <option value="all">All Ratings</option>
              <option value="low">Low Rated (1–2★ Alert)</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>

            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value as any)}
              className="bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
            >
              <option value="all">All Categories</option>
              {FEEDBACK_CATEGORIES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              className="bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
            >
              <option value="all">All Statuses</option>
              {FEEDBACK_STATUSES.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              value={sortOrder}
              onChange={e => setSortOrder(e.target.value as 'newest' | 'oldest')}
              className="bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>
      </GlassCard>

      {/* Feedback Inbox + Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <GlassCard className={`${selectedFeedback ? 'xl:col-span-7' : 'xl:col-span-12'} overflow-hidden`}>
          {isLoading ? (
            <SkeletonTable rows={6} />
          ) : filteredFeedback.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<MessageSquare size={20} />}
                title="No feedback matches your filters"
                description="Submissions from the user Feedback modal will appear here in real time."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/90 bg-[#090f1d] text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4">ID & User</th>
                    <th className="py-3 px-3">Rating</th>
                    <th className="py-3 px-3">Category & Summary</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {filteredFeedback.map(item => {
                    const isLowRated = item.rating <= 2;
                    const isSelected = selectedFeedback?.id === item.id;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedFeedback(item)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-600/15'
                            : isLowRated
                              ? 'bg-rose-950/20 hover:bg-rose-950/35'
                              : 'hover:bg-slate-900/60'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="space-y-0.5 min-w-[160px]">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                {item.feedbackCode}
                              </span>
                              {isLowRated && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-400"
                                  title="Low-rated feedback alert"
                                >
                                  <AlertTriangle size={11} /> Alert
                                </span>
                              )}
                            </div>
                            <p className="font-bold text-white truncate">{item.userName}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {item.contactEmail || item.userEmail}
                            </p>
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-0.5">
                            {([1, 2, 3, 4, 5] as const).map(star => (
                              <Star
                                key={star}
                                size={12}
                                className={
                                  star <= item.rating
                                    ? isLowRated
                                      ? 'fill-rose-400 text-rose-400'
                                      : 'fill-amber-400 text-amber-400'
                                    : 'text-slate-700'
                                }
                              />
                            ))}
                          </div>
                        </td>

                        <td className="py-3 px-3 max-w-[260px]">
                          <div className="space-y-0.5">
                            <span className="text-[10px] font-semibold text-blue-300">
                              {item.category}
                            </span>
                            <p className="font-bold text-white truncate">{item.title}</p>
                            <p className="text-[11px] text-slate-400 truncate">{item.message}</p>
                            <div className="flex items-center gap-2 pt-0.5">
                              {item.attachmentUrl && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-cyan-300">
                                  <Image size={11} /> Screenshot
                                </span>
                              )}
                              {item.adminResponse && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
                                  <MessageSquareReply size={11} /> Replied
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap text-[11px] text-slate-400">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_STYLE[item.status]}`}
                          >
                            {item.status}
                          </span>
                        </td>

                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={e => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            {item.status !== 'Resolved' && (
                              <button
                                type="button"
                                onClick={() => void handleQuickResolve(item)}
                                title="Mark as Resolved"
                                className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              >
                                <CheckCircle2 size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              title="Delete Feedback"
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        {/* Detailed Feedback Drawer / Inspector */}
        {selectedFeedback && (
          <GlassCard className="xl:col-span-5 p-5 space-y-5 xl:sticky xl:top-20">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-200">
                    {selectedFeedback.feedbackCode}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_STYLE[selectedFeedback.status]}`}>
                    {selectedFeedback.status}
                  </span>
                  {selectedFeedback.rating <= 2 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                      Low Rating Alert
                    </span>
                  )}
                </div>
                <h3 className="text-base font-extrabold text-white">{selectedFeedback.title}</h3>
                <p className="text-xs text-slate-400">
                  {selectedFeedback.userName} ({selectedFeedback.contactEmail || selectedFeedback.userEmail}) •{' '}
                  {new Date(selectedFeedback.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFeedback(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            </div>

            {/* Full Message & Rating */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-blue-300 font-semibold">
                  {selectedFeedback.category}
                </span>
                <div className="flex items-center gap-1">
                  {([1, 2, 3, 4, 5] as const).map(s => (
                    <Star
                      key={s}
                      size={15}
                      className={s <= selectedFeedback.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}
                    />
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#070b14] border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                {selectedFeedback.message}
              </div>

              {selectedFeedback.attachmentUrl && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Screenshot Attachment</span>
                    <a
                      href={selectedFeedback.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-400 hover:underline inline-flex items-center gap-1"
                    >
                      Open full image <ExternalLink size={11} />
                    </a>
                  </div>
                  <img
                    src={selectedFeedback.attachmentUrl}
                    alt="User feedback screenshot"
                    className="w-full max-h-56 object-contain rounded-xl bg-[#070b14] border border-slate-800"
                  />
                </div>
              )}
            </div>

            {/* Reply History */}
            {(replies.length > 0 || selectedFeedback.adminResponse) && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-blue-300 flex items-center gap-1.5">
                  <MessageSquareReply size={14} /> Sent Admin Responses
                </p>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {replies.length > 0 ? (
                    replies.map(r => (
                      <div key={r.id} className="p-3 rounded-xl bg-blue-950/30 border border-blue-500/30 text-xs space-y-1">
                        <p className="text-slate-100 whitespace-pre-wrap">{r.message}</p>
                        <p className="text-[10px] text-slate-400">
                          {r.adminEmail} • {new Date(r.createdAt).toLocaleString()} • Status: {r.statusAtReply}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div className="p-3 rounded-xl bg-blue-950/30 border border-blue-500/30 text-xs space-y-1">
                      <p className="text-slate-100 whitespace-pre-wrap">{selectedFeedback.adminResponse}</p>
                      {selectedFeedback.respondedAt && (
                        <p className="text-[10px] text-slate-400">
                          {new Date(selectedFeedback.respondedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Status & User Reply Form */}
            <div className="space-y-3 pt-2 border-t border-slate-800">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Feedback Status</label>
                <select
                  value={detailStatus}
                  onChange={e => setDetailStatus(e.target.value as FeedbackStatus)}
                  className="w-full bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {FEEDBACK_STATUSES.map(st => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Reply to User (visible to the user in CareerLens AI)
                </label>
                <textarea
                  rows={3}
                  value={replyMessage}
                  onChange={e => setReplyMessage(e.target.value)}
                  placeholder="Write an official response to the user..."
                  className="w-full bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isSavingAction}
                  onClick={() => void handleSaveStatusAndReply()}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Send size={14} />
                  <span>{replyMessage.trim() ? 'Send Reply & Update Status' : 'Update Status'}</span>
                </button>
                {detailStatus !== 'Resolved' && (
                  <button
                    type="button"
                    disabled={isSavingAction}
                    onClick={() => void handleSaveStatusAndReply('Resolved')}
                    className="py-2.5 px-4 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={14} />
                    <span>Resolve</span>
                  </button>
                )}
              </div>
            </div>

            {/* Admin-Only Internal Notes */}
            <div className="space-y-2 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Lock size={12} /> Internal Admin Notes (Private)
                </label>
                <button
                  type="button"
                  disabled={isSavingNote}
                  onClick={() => void handleSaveNotes()}
                  className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200"
                >
                  {isSavingNote ? 'Saving...' : 'Save Note'}
                </button>
              </div>
              <textarea
                rows={2}
                value={internalNotes}
                onChange={e => setInternalNotes(e.target.value)}
                placeholder="Private investigation notes (never shown to users)..."
                className="w-full bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-amber-500"
              />
            </div>
          </GlassCard>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Feedback Submission?"
        description={`Delete feedback ${deleteTarget?.feedbackCode} from ${deleteTarget?.userName}? This action is logged and cannot be undone.`}
        confirmLabel="Delete Feedback"
        isLoading={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};
