import React, { useState } from 'react';
import { Calendar, Edit3, Megaphone, Plus, Send, Trash2, X } from 'lucide-react';
import { deleteAnnouncementRecord, saveAnnouncement } from '../../services/adminService';
import {
  AnnouncementAudience,
  AnnouncementCategory,
  AnnouncementItem,
  AnnouncementStatus
} from '../../types/admin';
import { ConfirmDialog, EmptyState, GlassCard, SkeletonTable } from './AdminUi';

interface AdminAnnouncementsViewProps {
  announcements: AnnouncementItem[];
  isLoading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const CATEGORIES: AnnouncementCategory[] = [
  'Feature Update',
  'Maintenance',
  'Tip & Guide',
  'Security',
  'General'
];

const STATUSES: AnnouncementStatus[] = ['Draft', 'Published', 'Scheduled', 'Archived'];

const STATUS_BADGE: Record<AnnouncementStatus, string> = {
  Draft: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
  Published: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Scheduled: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  Archived: 'bg-amber-500/15 text-amber-300 border-amber-500/30'
};

export const AdminAnnouncementsView: React.FC<AdminAnnouncementsViewProps> = ({
  announcements,
  isLoading,
  onRefresh,
  onToast
}) => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('Feature Update');
  const [targetAudience, setTargetAudience] = useState<AnnouncementAudience>('all');
  const [targetUserId, setTargetUserId] = useState('');
  const [status, setStatus] = useState<AnnouncementStatus>('Published');
  const [scheduledFor, setScheduledFor] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AnnouncementItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const openCreate = () => {
    setEditingId(undefined);
    setTitle('');
    setDescription('');
    setCategory('Feature Update');
    setTargetAudience('all');
    setTargetUserId('');
    setStatus('Published');
    setScheduledFor('');
    setExpiryDate('');
    setEditorOpen(true);
  };

  const openEdit = (item: AnnouncementItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setDescription(item.description);
    setCategory(item.category);
    setTargetAudience(item.targetAudience);
    setTargetUserId(item.targetUserId || '');
    setStatus(item.status);
    setScheduledFor(item.scheduledFor ? item.scheduledFor.slice(0, 16) : '');
    setExpiryDate(item.expiryDate ? item.expiryDate.slice(0, 10) : '');
    setEditorOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    if (status === 'Scheduled' && !scheduledFor) {
      onToast('error', 'Please pick a scheduled date/time.');
      return;
    }
    if (targetAudience === 'specific_user' && !targetUserId.trim()) {
      onToast('error', 'Enter a target User ID for targeted announcements.');
      return;
    }

    setIsSaving(true);
    try {
      await saveAnnouncement({
        id: editingId,
        title,
        description,
        category,
        targetAudience,
        targetUserId: targetAudience === 'specific_user' ? targetUserId : null,
        status,
        scheduledFor: status === 'Scheduled' && scheduledFor ? scheduledFor : null,
        expiryDate: expiryDate ? `${expiryDate}T23:59:59` : null
      });
      setEditorOpen(false);
      await onRefresh();
      onToast('success', editingId ? 'Announcement updated.' : 'Announcement created.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save announcement.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickPublish = async (item: AnnouncementItem) => {
    try {
      await saveAnnouncement({
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        targetAudience: item.targetAudience,
        targetUserId: item.targetUserId,
        status: 'Published',
        scheduledFor: null,
        expiryDate: item.expiryDate
      });
      await onRefresh();
      onToast('success', `"${item.title}" published to users.`);
    } catch {
      onToast('error', 'Failed to publish announcement.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteAnnouncementRecord(deleteTarget.id);
      setDeleteTarget(null);
      await onRefresh();
      onToast('success', 'Announcement deleted.');
    } catch {
      onToast('error', 'Unable to delete announcement.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-blue-500/15 text-blue-400">
            <Megaphone size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Platform Announcements & Targeted Notices</h2>
            <p className="text-[11px] text-slate-400">
              Published notices appear automatically in the user dashboard notification banner.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Plus size={15} />
          <span>New Announcement</span>
        </button>
      </GlassCard>

      <GlassCard className="overflow-hidden">
        {isLoading ? (
          <SkeletonTable rows={4} />
        ) : announcements.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Megaphone size={20} />}
              title="No announcements yet"
              description="Create an announcement to notify CareerLens AI users of updates, tips, or maintenance."
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {announcements.map(item => (
              <div key={item.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-900/40">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_BADGE[item.status]}`}>
                      {item.status}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-semibold">
                      {item.category}
                    </span>
                    <span className="text-[10px] font-mono text-cyan-300">
                      Audience: {item.targetAudience}
                      {item.targetUserId ? ` (${item.targetUserId})` : ''}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-slate-400 max-w-3xl">{item.description}</p>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} /> Created {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                    {item.scheduledFor && (
                      <span>Scheduled: {new Date(item.scheduledFor).toLocaleString()}</span>
                    )}
                    {item.expiryDate && (
                      <span>Expires: {new Date(item.expiryDate).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status !== 'Published' && (
                    <button
                      type="button"
                      onClick={() => void handleQuickPublish(item)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Send size={13} /> Publish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300"
                    title="Edit announcement"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-600 border border-rose-500/30 text-rose-400 hover:text-white"
                    title="Delete announcement"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Create / Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg bg-[#0b1222] border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 my-6"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">
                {editingId ? 'Edit Announcement' : 'Create Announcement'}
              </h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-1.5 text-slate-400 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Title *</label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g., New AI Targeted Resume Optimizer Released"
                className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Description *</label>
              <textarea
                required
                rows={3}
                maxLength={1000}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Write a concise announcement message for users..."
                className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Category</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as AnnouncementCategory)}
                  className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Status</label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as AnnouncementStatus)}
                  className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Target Audience</label>
                <select
                  value={targetAudience}
                  onChange={e => setTargetAudience(e.target.value as AnnouncementAudience)}
                  className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="all">All Users</option>
                  <option value="active_users">Active Users</option>
                  <option value="new_users">New Users (Last 30 Days)</option>
                  <option value="specific_user">Specific User (UID)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Expiry Date (optional)</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={e => setExpiryDate(e.target.value)}
                  className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            {targetAudience === 'specific_user' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Target User ID *</label>
                <input
                  type="text"
                  required
                  value={targetUserId}
                  onChange={e => setTargetUserId(e.target.value)}
                  placeholder="Firebase user UID"
                  className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
              </div>
            )}

            {status === 'Scheduled' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Scheduled Publish Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledFor}
                  onChange={e => setScheduledFor(e.target.value)}
                  className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
              >
                {isSaving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Announcement'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Announcement?"
        description={`Remove "${deleteTarget?.title}"? Users will no longer see this announcement.`}
        confirmLabel="Delete Announcement"
        isLoading={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};
