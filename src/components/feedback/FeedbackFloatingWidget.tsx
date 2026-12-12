import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  MessageSquareHeart,
  MessageSquareReply,
  Send,
  Star,
  Trash2,
  X,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  FEEDBACK_CATEGORIES,
  getFeedbackRepliesForUser,
  getUserFeedbackList,
  RATING_LABELS,
  submitUserFeedback,
  uploadFeedbackAttachment
} from '../../services/feedbackService';
import { AdminReplyItem, FeedbackCategory, FeedbackItem, FeedbackStatus } from '../../types/admin';

const STATUS_BADGE_MAP: Record<FeedbackStatus, string> = {
  New: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  'Under Review': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'In Progress': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  Resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
};

export const FeedbackFloatingWidget: React.FC = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeView, setActiveView] = useState<'submit' | 'history'>('submit');

  // Form state
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [category, setCategory] = useState<FeedbackCategory>('General Feedback');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<{ code: string } | null>(null);

  // User feedback history
  const [myFeedback, setMyFeedback] = useState<FeedbackItem[]>([]);
  const [repliesByFeedback, setRepliesByFeedback] = useState<Record<string, AdminReplyItem[]>>({});
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const items = await getUserFeedbackList(user.id);
      setMyFeedback(items);

      const replyEntries = await Promise.all(
        items.map(async item => [item.id, await getFeedbackRepliesForUser(item.id, user.id)] as const)
      );
      setRepliesByFeedback(Object.fromEntries(replyEntries));
    } catch (error) {
      console.error('Unable to load user feedback history:', error);
      setHistoryError('Could not load your submitted feedback.');
    } finally {
      setIsLoadingHistory(false);
    }
  }, [user]);

  useEffect(() => {
    if (isOpen && activeView === 'history') {
      void loadHistory();
    }
  }, [isOpen, activeView, loadHistory]);

  useEffect(() => {
    return () => {
      if (attachmentPreview) URL.revokeObjectURL(attachmentPreview);
    };
  }, [attachmentPreview]);

  if (!user) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowed.has(file.type)) {
      setSubmitError('Please select a JPG, PNG, or WEBP screenshot.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSubmitError('Screenshot must be 5 MB or smaller.');
      return;
    }

    if (attachmentPreview) URL.revokeObjectURL(attachmentPreview);
    setAttachmentFile(file);
    setAttachmentPreview(URL.createObjectURL(file));
    setSubmitError(null);
  };

  const clearAttachment = () => {
    if (attachmentPreview) URL.revokeObjectURL(attachmentPreview);
    setAttachmentFile(null);
    setAttachmentPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const resetForm = () => {
    setRating(5);
    setCategory('General Feedback');
    setTitle('');
    setMessage('');
    setContactEmail('');
    clearAttachment();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(null);
    setSubmitSuccess(null);

    const trimmedTitle = title.trim();
    const trimmedMessage = message.trim();
    if (trimmedTitle.length < 3) {
      setSubmitError('Please enter a feedback title (at least 3 characters).');
      return;
    }
    if (trimmedMessage.length < 10) {
      setSubmitError('Please provide a detailed message (at least 10 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      let attachmentUrl: string | null = null;
      if (attachmentFile) {
        attachmentUrl = await uploadFeedbackAttachment(attachmentFile);
      }

      const result = await submitUserFeedback({
        userName: user.name,
        userEmail: user.email,
        contactEmail: contactEmail.trim() || undefined,
        rating,
        category,
        title: trimmedTitle,
        message: trimmedMessage,
        attachmentUrl
      });

      setSubmitSuccess({ code: result.feedbackCode });
      resetForm();
      void loadHistory();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to submit feedback right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeStars = hoverRating || rating;

  return (
    <>
      {/* Floating Feedback Button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="no-print fixed bottom-5 right-5 z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold text-xs shadow-2xl shadow-blue-600/30 border border-blue-400/40 transition-all hover:scale-105 active:scale-95"
        aria-label="Send Feedback"
      >
        <MessageSquareHeart size={16} />
        <span>Feedback</span>
      </button>

      {/* Feedback Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-6 animate-fadeIn">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-400">
                  <MessageSquareHeart size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">CareerLens AI Feedback</h2>
                  <p className="text-xs text-slate-400">Share bugs, feature ideas, or experience ratings with our team</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Close feedback modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Mode Tabs */}
            <div className="px-6 pt-4">
              <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveView('submit')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                    activeView === 'submit' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Submit Feedback
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('history')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                    activeView === 'history' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>My Submitted Feedback</span>
                  {myFeedback.length > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-slate-800 text-slate-200">
                      {myFeedback.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
              {activeView === 'submit' ? (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {submitSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs flex items-start gap-3">
                      <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-bold text-sm text-emerald-300">Thank you! Your feedback has been submitted.</p>
                        <p className="text-emerald-200/80">
                          Reference ID: <span className="font-mono font-bold text-white">{submitSuccess.code}</span>. You can track status and admin responses in the “My Submitted Feedback” tab.
                        </p>
                      </div>
                    </div>
                  )}

                  {submitError && (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2.5">
                      <AlertCircle size={16} className="text-rose-400 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  {/* Overall Rating */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-200">Overall Rating *</label>
                      <span className="text-xs font-semibold text-amber-400">
                        {RATING_LABELS[(activeStars as 1 | 2 | 3 | 4 | 5) || 5]}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {([1, 2, 3, 4, 5] as const).map(star => (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setRating(star)}
                          className="p-1.5 rounded-lg hover:bg-slate-800 transition-transform hover:scale-110"
                          aria-label={RATING_LABELS[star]}
                        >
                          <Star
                            size={26}
                            className={star <= activeStars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-300">Feedback Category *</label>
                      <select
                        value={category}
                        onChange={e => setCategory(e.target.value as FeedbackCategory)}
                        className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-blue-500"
                      >
                        {FEEDBACK_CATEGORIES.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-300">Optional Contact Email</label>
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={e => setContactEmail(e.target.value)}
                        placeholder={user.email || 'you@example.com'}
                        className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">Feedback Title *</label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      placeholder="Short summary of your feedback..."
                      className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <label className="text-xs font-semibold text-slate-300">Detailed Feedback Message *</label>
                      <span className="text-[11px] text-slate-500">{message.length}/4000</span>
                    </div>
                    <textarea
                      required
                      rows={4}
                      maxLength={4000}
                      value={message}
                      onChange={e => setMessage(e.target.value)}
                      placeholder="Describe your experience, bug steps, or feature suggestion..."
                      className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-y"
                    />
                  </div>

                  {/* Screenshot Attachment */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-300 block">Optional Screenshot Attachment (JPG, PNG, WEBP • max 5 MB)</label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    {attachmentPreview ? (
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img src={attachmentPreview} alt="Screenshot preview" className="w-14 h-14 rounded-lg object-cover border border-slate-700" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{attachmentFile?.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {attachmentFile ? `${(attachmentFile.size / 1024).toFixed(1)} KB` : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={clearAttachment}
                          className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/10"
                          title="Remove screenshot"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full py-3 px-4 rounded-xl border border-dashed border-slate-700 hover:border-blue-500/60 bg-slate-950/60 text-xs text-slate-300 hover:text-white flex items-center justify-center gap-2 transition-colors"
                      >
                        <ImagePlus size={16} className="text-blue-400" />
                        <span>Attach Screenshot (uploaded securely via Cloudinary)</span>
                      </button>
                    )}
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-600/20"
                    >
                      {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                      <span>{isSubmitting ? 'Submitting...' : 'Submit Feedback'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  {isLoadingHistory ? (
                    <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
                      <Loader2 size={16} className="animate-spin" /> Loading your feedback...
                    </div>
                  ) : historyError ? (
                    <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                      {historyError}
                    </div>
                  ) : myFeedback.length === 0 ? (
                    <div className="py-10 text-center space-y-2 border border-dashed border-slate-800 rounded-2xl">
                      <p className="text-sm font-semibold text-slate-300">You have not submitted any feedback yet.</p>
                      <p className="text-xs text-slate-500">Use the Submit Feedback tab to share your thoughts.</p>
                    </div>
                  ) : (
                    myFeedback.map(item => {
                      const replies = repliesByFeedback[item.id] || [];
                      return (
                        <article key={item.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                                  {item.feedbackCode}
                                </span>
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800/80 text-slate-300">
                                  {item.category}
                                </span>
                                <span className={`text-[11px] px-2.5 py-0.5 rounded-full border font-semibold ${STATUS_BADGE_MAP[item.status]}`}>
                                  {item.status}
                                </span>
                              </div>
                              <h3 className="text-sm font-bold text-white">{item.title}</h3>
                            </div>
                            <div className="flex items-center gap-0.5">
                              {([1, 2, 3, 4, 5] as const).map(s => (
                                <Star key={s} size={13} className={s <= item.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-700'} />
                              ))}
                            </div>
                          </div>

                          <p className="text-xs text-slate-300 whitespace-pre-wrap">{item.message}</p>

                          {item.attachmentUrl && (
                            <a
                              href={item.attachmentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-block"
                            >
                              <img
                                src={item.attachmentUrl}
                                alt="Feedback attachment"
                                className="max-h-36 rounded-xl border border-slate-800 hover:border-blue-500 transition-colors"
                              />
                            </a>
                          )}

                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <Clock size={12} />
                            <span>Submitted {new Date(item.createdAt).toLocaleString()}</span>
                          </div>

                          {(item.adminResponse || replies.length > 0) && (
                            <div className="mt-2 p-3.5 rounded-xl bg-blue-950/30 border border-blue-500/30 space-y-2">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-300">
                                <MessageSquareReply size={14} />
                                <span>Admin Response</span>
                              </div>
                              {replies.length > 0 ? (
                                <div className="space-y-2">
                                  {replies.map(reply => (
                                    <div key={reply.id} className="text-xs text-slate-200 border-l-2 border-blue-500/50 pl-3 py-0.5">
                                      <p className="whitespace-pre-wrap">{reply.message}</p>
                                      <p className="text-[10px] text-slate-400 mt-1">
                                        Replied on {new Date(reply.createdAt).toLocaleString()} • Status: {reply.statusAtReply}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-xs text-slate-200">
                                  <p className="whitespace-pre-wrap">{item.adminResponse}</p>
                                  {item.respondedAt && (
                                    <p className="text-[10px] text-slate-400 mt-1">
                                      Responded on {new Date(item.respondedAt).toLocaleString()}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
