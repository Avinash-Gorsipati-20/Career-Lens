import React, { useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  Calendar,
  FileText,
  Globe,
  MessageSquare,
  Star,
  Target,
  UserCheck,
  UserPlus,
  Users
} from 'lucide-react';
import {
  ActivityLogItem,
  AdminUserSummary,
  DateRangePreset,
  FeedbackItem,
  UsageEventRecord
} from '../../types/admin';
import { FEATURE_LABELS } from '../../services/analyticsService';
import { EmptyState, GlassCard, SkeletonCard, StatCard } from './AdminUi';
import { AreaLineChart, BarTrendChart, DonutChart, SeriesPoint } from './AdminCharts';

interface AdminOverviewViewProps {
  users: AdminUserSummary[];
  documents: Array<{ id: string; userId: string; type: 'resume' | 'portfolio'; name: string; createdAt: string; updatedAt: string }>;
  feedbacks: FeedbackItem[];
  usageEvents: UsageEventRecord[];
  activityLogs: ActivityLogItem[];
  isLoading: boolean;
  onSelectUser: (uid: string) => void;
  onSelectFeedback: (item: FeedbackItem) => void;
  onNavigateSection: (section: 'users' | 'feedback' | 'activity-logs') => void;
}

const toDateInput = (date: Date): string => date.toISOString().slice(0, 10);

const computeDelta = (current: number, previous: number): number | null => {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
};

const inWindow = (isoDate: string | undefined, startMs: number, endMs: number): boolean => {
  if (!isoDate) return false;
  const ms = new Date(isoDate).getTime();
  return !Number.isNaN(ms) && ms >= startMs && ms <= endMs;
};

export const AdminOverviewView: React.FC<AdminOverviewViewProps> = ({
  users,
  documents,
  feedbacks,
  usageEvents,
  activityLogs,
  isLoading,
  onSelectUser,
  onSelectFeedback,
  onNavigateSection
}) => {
  const [preset, setPreset] = useState<DateRangePreset>('30d');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toDateInput(d);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => toDateInput(new Date()));

  const { startMs, endMs, prevStartMs, prevEndMs, bucketDates } = useMemo(() => {
    const now = new Date();
    let start = new Date();
    let end = new Date(now);
    end.setHours(23, 59, 59, 999);

    if (preset === '7d') {
      start.setDate(now.getDate() - 6);
    } else if (preset === '30d') {
      start.setDate(now.getDate() - 29);
    } else if (preset === '90d') {
      start.setDate(now.getDate() - 89);
    } else {
      start = new Date(`${customStart}T00:00:00`);
      end = new Date(`${customEnd}T23:59:59`);
    }
    start.setHours(0, 0, 0, 0);

    const sMs = start.getTime();
    const eMs = Math.max(sMs + 86400_000 - 1, end.getTime());
    const span = eMs - sMs + 1;
    const pEnd = sMs - 1;
    const pStart = pEnd - span + 1;

    // Build daily or weekly buckets (max 15 bars for clean chart readability)
    const totalDays = Math.max(1, Math.round(span / 86400_000));
    const bucketCount = Math.min(14, totalDays);
    const stepMs = span / bucketCount;
    const buckets: Array<{ label: string; start: number; end: number }> = [];

    for (let i = 0; i < bucketCount; i++) {
      const bStart = sMs + i * stepMs;
      const bEnd = i === bucketCount - 1 ? eMs : sMs + (i + 1) * stepMs - 1;
      const d = new Date(bStart);
      buckets.push({
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        start: bStart,
        end: bEnd
      });
    }

    return {
      startMs: sMs,
      endMs: eMs,
      prevStartMs: pStart,
      prevEndMs: pEnd,
      bucketDates: buckets
    };
  }, [preset, customStart, customEnd]);

  const metrics = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayStart = todayStart - 86400_000;
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    const prevMonthEnd = monthStart - 1;

    const resumes = documents.filter(d => d.type === 'resume');
    const portfolios = documents.filter(d => d.type === 'portfolio');
    const atsEvents = usageEvents.filter(e => e.feature === 'ats_analysis');
    const careerEvents = usageEvents.filter(e => e.feature === 'career_recommendations');

    const activeUsersCurrent = users.filter(u =>
      inWindow(u.lastLoginAt || u.lastActivityAt, startMs, endMs)
    ).length;
    const activeUsersPrev = users.filter(u =>
      inWindow(u.lastLoginAt || u.lastActivityAt, prevStartMs, prevEndMs)
    ).length;

    const newToday = users.filter(u => inWindow(u.createdAt, todayStart, Date.now())).length;
    const newYesterday = users.filter(u => inWindow(u.createdAt, yesterdayStart, todayStart - 1)).length;

    const newMonth = users.filter(u => inWindow(u.createdAt, monthStart, Date.now())).length;
    const newPrevMonth = users.filter(u => inWindow(u.createdAt, prevMonthStart, prevMonthEnd)).length;

    const usersInPeriod = users.filter(u => inWindow(u.createdAt, startMs, endMs)).length;
    const usersPrevPeriod = users.filter(u => inWindow(u.createdAt, prevStartMs, prevEndMs)).length;

    const resumesInPeriod = resumes.filter(r => inWindow(r.createdAt, startMs, endMs)).length;
    const resumesPrevPeriod = resumes.filter(r => inWindow(r.createdAt, prevStartMs, prevEndMs)).length;

    const portfoliosInPeriod = portfolios.filter(p => inWindow(p.createdAt, startMs, endMs)).length;
    const portfoliosPrevPeriod = portfolios.filter(p => inWindow(p.createdAt, prevStartMs, prevEndMs)).length;

    const atsInPeriod = atsEvents.filter(e => inWindow(e.createdAt, startMs, endMs)).length;
    const atsPrevPeriod = atsEvents.filter(e => inWindow(e.createdAt, prevStartMs, prevEndMs)).length;

    const careerInPeriod = careerEvents.filter(e => inWindow(e.createdAt, startMs, endMs)).length;
    const careerPrevPeriod = careerEvents.filter(e => inWindow(e.createdAt, prevStartMs, prevEndMs)).length;

    const feedbackInPeriod = feedbacks.filter(f => inWindow(f.createdAt, startMs, endMs));
    const feedbackPrevPeriod = feedbacks.filter(f => inWindow(f.createdAt, prevStartMs, prevEndMs));

    const avgRating = feedbacks.length > 0
      ? feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length
      : 0;
    const avgPeriodRating = feedbackInPeriod.length > 0
      ? feedbackInPeriod.reduce((sum, f) => sum + f.rating, 0) / feedbackInPeriod.length
      : 0;
    const avgPrevRating = feedbackPrevPeriod.length > 0
      ? feedbackPrevPeriod.reduce((sum, f) => sum + f.rating, 0) / feedbackPrevPeriod.length
      : 0;

    return {
      totalUsers: users.length,
      usersDelta: computeDelta(usersInPeriod, usersPrevPeriod),
      activeUsers: activeUsersCurrent,
      activeDelta: computeDelta(activeUsersCurrent, activeUsersPrev),
      newToday,
      newTodayDelta: computeDelta(newToday, newYesterday),
      newMonth,
      newMonthDelta: computeDelta(newMonth, newPrevMonth),
      totalResumes: resumes.length,
      resumesDelta: computeDelta(resumesInPeriod, resumesPrevPeriod),
      totalPortfolios: portfolios.length,
      portfoliosDelta: computeDelta(portfoliosInPeriod, portfoliosPrevPeriod),
      totalAts: atsEvents.length,
      atsDelta: computeDelta(atsInPeriod, atsPrevPeriod),
      totalCareer: careerEvents.length,
      careerDelta: computeDelta(careerInPeriod, careerPrevPeriod),
      totalFeedback: feedbacks.length,
      feedbackDelta: computeDelta(feedbackInPeriod.length, feedbackPrevPeriod.length),
      avgRating,
      ratingDelta: computeDelta(avgPeriodRating, avgPrevRating)
    };
  }, [users, documents, feedbacks, usageEvents, startMs, endMs, prevStartMs, prevEndMs]);

  const registrationSeries: SeriesPoint[] = useMemo(
    () =>
      bucketDates.map(bucket => ({
        label: bucket.label,
        value: users.filter(u => inWindow(u.createdAt, bucket.start, bucket.end)).length
      })),
    [bucketDates, users]
  );

  const activeUsersSeries: SeriesPoint[] = useMemo(() => {
    const dauByBucket = bucketDates.map(bucket => {
      const dauUsers = users.filter(u =>
        inWindow(u.lastLoginAt || u.lastActivityAt, bucket.start, bucket.end)
      ).length;
      const monthAnchor = new Date(bucket.end);
      const mStart = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth(), 1).getTime();
      const mauUsers = users.filter(u =>
        inWindow(u.lastLoginAt || u.lastActivityAt, mStart, bucket.end)
      ).length;
      return {
        label: bucket.label,
        value: dauUsers,
        secondaryValue: mauUsers
      };
    });
    return dauByBucket;
  }, [bucketDates, users]);

  const resumeTrendSeries: SeriesPoint[] = useMemo(
    () =>
      bucketDates.map(bucket => ({
        label: bucket.label,
        value: documents.filter(d => d.type === 'resume' && inWindow(d.createdAt, bucket.start, bucket.end)).length
      })),
    [bucketDates, documents]
  );

  const portfolioTrendSeries: SeriesPoint[] = useMemo(
    () =>
      bucketDates.map(bucket => ({
        label: bucket.label,
        value: documents.filter(d => d.type === 'portfolio' && inWindow(d.createdAt, bucket.start, bucket.end)).length
      })),
    [bucketDates, documents]
  );

  const featureSlices = useMemo(() => {
    const palette = ['#3b82f6', '#06b6d4', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#ef4444', '#6366f1'];
    const filtered = usageEvents.filter(e => inWindow(e.createdAt, startMs, endMs));
    const counts = new Map<string, number>();
    filtered.forEach(ev => {
      counts.set(ev.feature, (counts.get(ev.feature) || 0) + 1);
    });
    return Object.entries(FEATURE_LABELS).map(([key, label], index) => ({
      label,
      value: counts.get(key) || 0,
      color: palette[index % palette.length]
    }));
  }, [usageEvents, startMs, endMs]);

  const ratingSlices = useMemo(() => {
    const colors: Record<number, string> = {
      5: '#10b981',
      4: '#3b82f6',
      3: '#06b6d4',
      2: '#f59e0b',
      1: '#ef4444'
    };
    return [5, 4, 3, 2, 1].map(star => ({
      label: `${star} Star${star === 1 ? '' : 's'}`,
      value: feedbacks.filter(f => f.rating === star).length,
      color: colors[star]
    }));
  }, [feedbacks]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Date Filter Bar */}
      <GlassCard className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-300 font-semibold">
          <Calendar size={15} className="text-blue-400" />
          <span>Reporting Window:</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: '7d', label: '7 Days' },
            { id: '30d', label: '30 Days' },
            { id: '90d', label: '90 Days' },
            { id: 'custom', label: 'Custom Range' }
          ] as const).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPreset(opt.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                preset === opt.id
                  ? 'bg-blue-600 text-white border-blue-500 shadow'
                  : 'bg-[#070b14] text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}

          {preset === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={e => setCustomStart(e.target.value)}
                className="bg-[#070b14] border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white"
              />
              <span className="text-slate-500">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={e => setCustomEnd(e.target.value)}
                className="bg-[#070b14] border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          )}
        </div>
      </GlassCard>

      {/* 10 Summary Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          title="Total Registered Users"
          value={metrics.totalUsers}
          icon={<Users size={18} />}
          deltaPercent={metrics.usersDelta}
          subtitle="vs prior period"
          accent="blue"
        />
        <StatCard
          title="Active Users"
          value={metrics.activeUsers}
          icon={<UserCheck size={18} />}
          deltaPercent={metrics.activeDelta}
          subtitle="in selected window"
          accent="cyan"
        />
        <StatCard
          title="New Users Today"
          value={metrics.newToday}
          icon={<UserPlus size={18} />}
          deltaPercent={metrics.newTodayDelta}
          subtitle="vs yesterday"
          accent="emerald"
        />
        <StatCard
          title="New Users This Month"
          value={metrics.newMonth}
          icon={<Calendar size={18} />}
          deltaPercent={metrics.newMonthDelta}
          subtitle="vs last month"
          accent="purple"
        />
        <StatCard
          title="Total Resumes Created"
          value={metrics.totalResumes}
          icon={<FileText size={18} />}
          deltaPercent={metrics.resumesDelta}
          subtitle="saved in Firestore"
          accent="blue"
        />
        <StatCard
          title="Total Portfolios Generated"
          value={metrics.totalPortfolios}
          icon={<Globe size={18} />}
          deltaPercent={metrics.portfoliosDelta}
          subtitle="saved in Firestore"
          accent="purple"
        />
        <StatCard
          title="Total ATS Analyses"
          value={metrics.totalAts}
          icon={<Target size={18} />}
          deltaPercent={metrics.atsDelta}
          subtitle="recorded events"
          accent="cyan"
        />
        <StatCard
          title="Career Recommendations"
          value={metrics.totalCareer}
          icon={<Briefcase size={18} />}
          deltaPercent={metrics.careerDelta}
          subtitle="recorded events"
          accent="emerald"
        />
        <StatCard
          title="Total Feedback Received"
          value={metrics.totalFeedback}
          icon={<MessageSquare size={18} />}
          deltaPercent={metrics.feedbackDelta}
          subtitle="all submissions"
          accent="amber"
        />
        <StatCard
          title="Average Feedback Rating"
          value={metrics.totalFeedback > 0 ? `${metrics.avgRating.toFixed(1)} / 5` : '—'}
          icon={<Star size={18} />}
          deltaPercent={metrics.ratingDelta}
          subtitle={metrics.totalFeedback > 0 ? `${metrics.totalFeedback} reviews` : 'No reviews yet'}
          accent={metrics.avgRating > 0 && metrics.avgRating < 3 ? 'rose' : 'amber'}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white">User Registration Growth</h2>
              <p className="text-[11px] text-slate-400">New accounts created across selected timeframe</p>
            </div>
          </div>
          <BarTrendChart
            data={registrationSeries}
            primaryLabel="New Users"
            primaryColor="#3b82f6"
            emptyTitle="No user registrations in this date range"
          />
        </GlassCard>

        <GlassCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white">Daily & Monthly Active Users</h2>
            <p className="text-[11px] text-slate-400">Active sessions compared against cumulative monthly active users</p>
          </div>
          <BarTrendChart
            data={activeUsersSeries}
            primaryLabel="Period Active (DAU)"
            secondaryLabel="Monthly Active (MAU)"
            primaryColor="#06b6d4"
            secondaryColor="#8b5cf6"
            emptyTitle="No active user telemetry in this range"
          />
        </GlassCard>

        <GlassCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white">Resume Creation Trends</h2>
            <p className="text-[11px] text-slate-400">Saved resume documents over time</p>
          </div>
          <AreaLineChart
            data={resumeTrendSeries}
            strokeColor="#3b82f6"
            label="resumes"
            emptyTitle="No resume creations recorded in this range"
          />
        </GlassCard>

        <GlassCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white">Portfolio Generation Trends</h2>
            <p className="text-[11px] text-slate-400">Generated portfolios saved over time</p>
          </div>
          <AreaLineChart
            data={portfolioTrendSeries}
            strokeColor="#a855f7"
            label="portfolios"
            emptyTitle="No portfolio generations recorded in this range"
          />
        </GlassCard>

        <GlassCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white">Feature Usage Distribution</h2>
            <p className="text-[11px] text-slate-400">Share of CareerLens AI feature events in window</p>
          </div>
          <DonutChart
            slices={featureSlices}
            centerLabel="Events"
            emptyTitle="No feature usage events tracked yet"
          />
        </GlassCard>

        <GlassCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white">Feedback Rating Distribution</h2>
            <p className="text-[11px] text-slate-400">Breakdown of 1-star to 5-star user ratings</p>
          </div>
          <DonutChart
            slices={ratingSlices}
            centerLabel="Avg Stars"
            centerValue={metrics.totalFeedback > 0 ? metrics.avgRating.toFixed(1) : '0'}
            emptyTitle="No feedback ratings submitted yet"
          />
        </GlassCard>
      </div>

      {/* Bottom Recent Activity Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Registrations */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Recent Registrations</h3>
            <button
              type="button"
              onClick={() => onNavigateSection('users')}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300"
            >
              View all
            </button>
          </div>
          {users.length === 0 ? (
            <EmptyState title="No registered users" description="Users will appear as they sign up." />
          ) : (
            <div className="space-y-2.5">
              {users.slice(0, 5).map(u => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => onSelectUser(u.uid)}
                  className="w-full p-3 rounded-xl bg-[#070b14] hover:bg-slate-900 border border-slate-800/80 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {u.photoUrl ? (
                      <img src={u.photoUrl} alt={u.fullName} className="w-8 h-8 rounded-lg object-cover" />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-300 font-bold text-xs flex items-center justify-center">
                        {(u.fullName || 'U')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{u.fullName}</p>
                      <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Recent Feedback */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Recent Feedback</h3>
            <button
              type="button"
              onClick={() => onNavigateSection('feedback')}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300"
            >
              Open inbox
            </button>
          </div>
          {feedbacks.length === 0 ? (
            <EmptyState title="No feedback yet" description="User feedback submissions will show here." />
          ) : (
            <div className="space-y-2.5">
              {feedbacks.slice(0, 5).map(fb => (
                <button
                  key={fb.id}
                  type="button"
                  onClick={() => onSelectFeedback(fb)}
                  className="w-full p-3 rounded-xl bg-[#070b14] hover:bg-slate-900 border border-slate-800/80 space-y-1 text-left transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{fb.title}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        fb.rating <= 2
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {fb.rating}★
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {fb.userName} • {fb.category} • {fb.status}
                  </p>
                </button>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Recent Admin Activity */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Recent Admin Activity</h3>
            <button
              type="button"
              onClick={() => onNavigateSection('activity-logs')}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300"
            >
              Audit log
            </button>
          </div>
          {activityLogs.length === 0 ? (
            <EmptyState title="No admin actions logged" description="Administrative events are audited automatically." />
          ) : (
            <div className="space-y-2.5">
              {activityLogs.slice(0, 5).map(log => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-[#070b14] border border-slate-800/80 flex items-start justify-between gap-2"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Activity size={14} className="text-blue-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-200 truncate">{log.action}</p>
                      <p className="text-[11px] text-slate-400 truncate">{log.adminEmail}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
};
