import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  Mail,
  MessageSquare,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Star,
  Target,
  UserCheck,
  XCircle
} from 'lucide-react';
import { fetchUserDetail } from '../../services/adminService';
import { AdminUserDetail } from '../../types/admin';
import { FEATURE_LABELS } from '../../services/analyticsService';
import { EmptyState, GlassCard, SkeletonTable } from './AdminUi';

interface AdminUserDetailViewProps {
  uid: string;
  onBack: () => void;
}

export const AdminUserDetailView: React.FC<AdminUserDetailViewProps> = ({ uid, onBack }) => {
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    fetchUserDetail(uid)
      .then(data => {
        if (active) setDetail(data);
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load user profile.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid]);

  if (isLoading) {
    return (
      <GlassCard className="p-6">
        <SkeletonTable rows={6} />
      </GlassCard>
    );
  }

  if (error || !detail) {
    return (
      <GlassCard className="p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5"
        >
          <ArrowLeft size={14} /> Back to Users
        </button>
        <p className="text-sm text-rose-300">{error || 'User not found.'}</p>
      </GlassCard>
    );
  }

  const { profile, documents, usageEvents, feedbacks, atsHistory, careerHistory, roadmapHistory } = detail;
  const resumes = documents.filter(d => d.type === 'resume');
  const portfolios = documents.filter(d => d.type === 'portfolio');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-xl bg-[#0d1527] hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-2"
        >
          <ArrowLeft size={15} />
          <span>Back to User Directory</span>
        </button>
        <span className="text-xs font-mono text-slate-500">UID: {profile.uid}</span>
      </div>

      {/* Top Profile Overview */}
      <GlassCard className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {profile.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={profile.fullName}
                className="w-16 h-16 rounded-2xl object-cover border border-slate-700"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-2xl font-extrabold text-white">
                {(profile.fullName || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-white">{profile.fullName}</h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                    profile.status === 'active'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : profile.status === 'suspended'
                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  }`}
                >
                  {profile.status}
                </span>
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <Mail size={13} /> {profile.email}
                {profile.emailVerified ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400 ml-2">
                    <CheckCircle2 size={12} /> Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-400 ml-2">
                    <XCircle size={12} /> Unverified
                  </span>
                )}
              </p>
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <Phone size={13} />{' '}
                {profile.phoneNumber ? profile.phoneNumber : 'Contact number not provided by user'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
              <p className="text-lg font-extrabold text-white">{resumes.length}</p>
              <p className="text-[10px] text-slate-400 uppercase">Resumes</p>
            </div>
            <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
              <p className="text-lg font-extrabold text-white">{portfolios.length}</p>
              <p className="text-[10px] text-slate-400 uppercase">Portfolios</p>
            </div>
            <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
              <p className="text-lg font-extrabold text-white">{atsHistory.length}</p>
              <p className="text-[10px] text-slate-400 uppercase">ATS Runs</p>
            </div>
            <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
              <p className="text-lg font-extrabold text-white">{feedbacks.length}</p>
              <p className="text-[10px] text-slate-400 uppercase">Feedback</p>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="space-y-1">
            <span className="text-slate-500 flex items-center gap-1.5">
              <ShieldCheck size={13} /> Auth Provider
            </span>
            <p className="font-semibold text-slate-200">{profile.authProvider}</p>
          </div>
          <div className="space-y-1">
            <span className="text-slate-500 flex items-center gap-1.5">
              <Calendar size={13} /> Registration Date
            </span>
            <p className="font-semibold text-slate-200">{new Date(profile.createdAt).toLocaleString()}</p>
          </div>
          <div className="space-y-1">
            <span className="text-slate-500 flex items-center gap-1.5">
              <UserCheck size={13} /> Last Login
            </span>
            <p className="font-semibold text-slate-200">
              {profile.lastLoginAt ? new Date(profile.lastLoginAt).toLocaleString() : 'Not recorded'}
            </p>
          </div>
          <div className="space-y-1">
            <span className="text-slate-500 flex items-center gap-1.5">
              <Clock size={13} /> Last Activity
            </span>
            <p className="font-semibold text-slate-200">{new Date(profile.lastActivityAt).toLocaleString()}</p>
          </div>
        </div>
      </GlassCard>

      {/* Activity Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Resume Activity */}
        <GlassCard className="p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FileText size={16} className="text-blue-400" /> Resume Activity ({resumes.length})
          </h3>
          {resumes.length === 0 ? (
            <EmptyState title="No saved resumes" description="This user has not saved any resumes yet." />
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {resumes.map(doc => (
                <div key={doc.id} className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{doc.name}</p>
                    <p className="text-[11px] text-slate-400">
                      Template: {String(doc.content?.templateId || 'default')} • Updated {new Date(doc.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">#{doc.id.slice(0, 6)}</span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Portfolio Activity */}
        <GlassCard className="p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Globe size={16} className="text-purple-400" /> Portfolio Activity ({portfolios.length})
          </h3>
          {portfolios.length === 0 ? (
            <EmptyState title="No saved portfolios" description="This user has not generated a saved portfolio yet." />
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {portfolios.map(doc => (
                <div key={doc.id} className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{doc.name}</p>
                    <p className="text-[11px] text-slate-400">
                      Layout: {String(doc.content?.templateId || 'modern')} • Theme: {String(doc.content?.themeId || 'ai-cyan')}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {new Date(doc.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* ATS, Career & Roadmap History */}
        <GlassCard className="p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Target size={16} className="text-cyan-400" /> AI Feature History (ATS, Career & Roadmap)
          </h3>
          {atsHistory.length + careerHistory.length + roadmapHistory.length === 0 ? (
            <EmptyState
              title="No AI feature events recorded"
              description="ATS checks, career recommendations, and learning roadmap runs will appear here."
            />
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {usageEvents.slice(0, 25).map(ev => (
                <div key={ev.id} className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {ev.feature === 'ats_analysis' ? (
                      <Target size={14} className="text-cyan-400 shrink-0" />
                    ) : ev.feature === 'career_recommendations' ? (
                      <Briefcase size={14} className="text-emerald-400 shrink-0" />
                    ) : (
                      <BookOpen size={14} className="text-amber-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {FEATURE_LABELS[ev.feature] || ev.feature} • {ev.action}
                      </p>
                      {ev.metadata && (
                        <p className="text-[11px] text-slate-400 truncate">
                          {Object.entries(ev.metadata)
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(' • ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {new Date(ev.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Feedback Submitted */}
        <GlassCard className="p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <MessageSquare size={16} className="text-amber-400" /> Feedback Submitted ({feedbacks.length})
          </h3>
          {feedbacks.length === 0 ? (
            <EmptyState title="No feedback submitted" description="This user has not submitted any feedback yet." />
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {feedbacks.map(fb => (
                <div key={fb.id} className="p-3 rounded-xl bg-[#070b14] border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{fb.title}</span>
                    <span className="flex items-center gap-0.5 text-amber-400 text-xs font-bold shrink-0">
                      <Star size={12} className="fill-amber-400" /> {fb.rating}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2">{fb.message}</p>
                  <p className="text-[10px] text-slate-500">
                    {fb.feedbackCode} • {fb.category} • Status: {fb.status}
                  </p>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      <div className="p-3 rounded-xl bg-[#0d1527]/70 border border-slate-800/80 flex items-center gap-2 text-[11px] text-slate-400">
        <ShieldAlert size={14} className="text-blue-400 shrink-0" />
        <span>
          Privacy protection active: Private resume document bodies, passwords, and Firebase Auth tokens are never exposed in admin views.
        </span>
      </div>
    </div>
  );
};
