import React, { useMemo, useState } from 'react';
import { Award, BarChart3, Cpu, Flame, Layers, TrendingDown, Users } from 'lucide-react';
import { FEATURE_LABELS } from '../../services/analyticsService';
import { AdminUserSummary, FeatureKey, UsageEventRecord } from '../../types/admin';
import { EmptyState, GlassCard, StatCard } from './AdminUi';
import { AreaLineChart, BarTrendChart, DonutChart, SeriesPoint } from './AdminCharts';

interface AdminFeatureUsageViewProps {
  mode: 'analytics' | 'feature-usage';
  users: AdminUserSummary[];
  documents: Array<{ id: string; userId: string; type: 'resume' | 'portfolio'; name: string; createdAt: string; updatedAt: string }>;
  usageEvents: UsageEventRecord[];
  isLoading: boolean;
}

const ALL_FEATURES: FeatureKey[] = [
  'resume_builder',
  'resume_import',
  'ats_analysis',
  'portfolio_generation',
  'career_recommendations',
  'skill_gap_analysis',
  'learning_roadmap',
  'targeted_resume'
];

const FEATURE_COLORS = ['#3b82f6', '#06b6d4', '#10b981', '#a855f7', '#f59e0b', '#ec4899', '#6366f1', '#ef4444'];

export const AdminFeatureUsageView: React.FC<AdminFeatureUsageViewProps> = ({
  mode,
  users,
  documents,
  usageEvents,
  isLoading
}) => {
  const [selectedFeature, setSelectedFeature] = useState<'all' | FeatureKey>('all');
  const [windowDays, setWindowDays] = useState<7 | 30 | 90>(30);

  const stats = useMemo(() => {
    const now = Date.now();
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const cutoff = now - windowDays * 86400_000;

    const windowEvents = usageEvents.filter(e => new Date(e.createdAt).getTime() >= cutoff);

    const perFeature = ALL_FEATURES.map((key, idx) => {
      const events = usageEvents.filter(e => e.feature === key);
      const daily = events.filter(e => new Date(e.createdAt).getTime() >= dayStart.getTime()).length;
      const monthly = events.filter(e => new Date(e.createdAt).getTime() >= monthStart).length;
      const inWin = events.filter(e => new Date(e.createdAt).getTime() >= cutoff).length;
      const uniqueUsers = new Set(events.map(e => e.userId)).size;
      const adoptionPct = users.length > 0 ? Math.round((uniqueUsers / users.length) * 100) : 0;

      return {
        key,
        label: FEATURE_LABELS[key],
        color: FEATURE_COLORS[idx % FEATURE_COLORS.length],
        total: events.length,
        inWindow: inWin,
        daily,
        monthly,
        uniqueUsers,
        adoptionPct
      };
    });

    const sortedDesc = [...perFeature].sort((a, b) => b.total - a.total);
    const mostUsed = sortedDesc[0];
    const leastUsed = [...perFeature].sort((a, b) => a.total - b.total)[0];

    const dailyTotal = usageEvents.filter(e => new Date(e.createdAt).getTime() >= dayStart.getTime()).length;
    const monthlyTotal = usageEvents.filter(e => new Date(e.createdAt).getTime() >= monthStart).length;

    // Build trend buckets
    const bucketCount = Math.min(14, windowDays);
    const stepMs = (windowDays * 86400_000) / bucketCount;
    const startMs = now - windowDays * 86400_000;
    const trendSeries: SeriesPoint[] = [];

    for (let i = 0; i < bucketCount; i++) {
      const bStart = startMs + i * stepMs;
      const bEnd = i === bucketCount - 1 ? now : startMs + (i + 1) * stepMs - 1;
      const count = windowEvents.filter(ev => {
        if (selectedFeature !== 'all' && ev.feature !== selectedFeature) return false;
        const ms = new Date(ev.createdAt).getTime();
        return ms >= bStart && ms <= bEnd;
      }).length;
      trendSeries.push({
        label: new Date(bStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        value: count
      });
    }

    // Auth provider breakdown for Analytics mode
    const providerMap = new Map<string, number>();
    users.forEach(u => {
      providerMap.set(u.authProvider, (providerMap.get(u.authProvider) || 0) + 1);
    });
    const providerSlices = Array.from(providerMap.entries()).map(([provider, value], i) => ({
      label: provider,
      value,
      color: FEATURE_COLORS[i % FEATURE_COLORS.length]
    }));

    return {
      totalEvents: usageEvents.length,
      dailyTotal,
      monthlyTotal,
      mostUsed,
      leastUsed,
      perFeature,
      trendSeries,
      providerSlices
    };
  }, [usageEvents, users, windowDays, selectedFeature]);

  if (isLoading) {
    return (
      <GlassCard className="p-8 text-center text-xs text-slate-400">
        Loading live feature usage analytics...
      </GlassCard>
    );
  }

  return (
    <div className="space-y-6">
      {/* Window & Feature Controls */}
      <GlassCard className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cpu size={16} className="text-blue-400" />
          <span className="text-xs font-bold text-white">
            {mode === 'analytics' ? 'Platform Adoption & Retention Analytics' : 'CareerLens AI Feature Telemetry'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([7, 30, 90] as const).map(days => (
            <button
              key={days}
              type="button"
              onClick={() => setWindowDays(days)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                windowDays === days
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-[#070b14] text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {days} Days
            </button>
          ))}

          <select
            value={selectedFeature}
            onChange={e => setSelectedFeature(e.target.value as 'all' | FeatureKey)}
            className="bg-[#070b14] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All Features</option>
            {ALL_FEATURES.map(f => (
              <option key={f} value={f}>{FEATURE_LABELS[f]}</option>
            ))}
          </select>
        </div>
      </GlassCard>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Feature Events"
          value={stats.totalEvents}
          icon={<Layers size={18} />}
          deltaLabel={`${stats.dailyTotal} today • ${stats.monthlyTotal} this month`}
          accent="blue"
        />
        <StatCard
          title="Most Used Feature"
          value={stats.totalEvents > 0 ? stats.mostUsed.label : '—'}
          icon={<Flame size={18} />}
          deltaLabel={stats.totalEvents > 0 ? `${stats.mostUsed.total} total events` : 'No events yet'}
          accent="emerald"
        />
        <StatCard
          title="Least Used Feature"
          value={stats.totalEvents > 0 ? stats.leastUsed.label : '—'}
          icon={<TrendingDown size={18} />}
          deltaLabel={stats.totalEvents > 0 ? `${stats.leastUsed.total} total events` : 'No events yet'}
          accent="amber"
        />
        <StatCard
          title="Active User Adoption"
          value={
            users.length > 0
              ? `${Math.round(
                  (new Set(usageEvents.map(e => e.userId)).size / users.length) * 100
                )}%`
              : '0%'
          }
          icon={<Users size={18} />}
          deltaLabel={`${new Set(usageEvents.map(e => e.userId)).size} / ${users.length} users tracked`}
          accent="cyan"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white">Total Usage Per Feature</h2>
            <p className="text-[11px] text-slate-400">Comparison of all 8 CareerLens AI modules</p>
          </div>
          <BarTrendChart
            data={stats.perFeature.map(f => ({
              label: f.label.split(' ')[0],
              value: f.total,
              secondaryValue: f.monthly
            }))}
            primaryLabel="All-Time"
            secondaryLabel="This Month"
            primaryColor="#3b82f6"
            secondaryColor="#10b981"
            emptyTitle="No feature events logged yet"
            emptyDescription="Usage events are recorded automatically when users use Resume Builder, ATS Checker, Career AI, Portfolio, and Roadmap tools."
          />
        </GlassCard>

        <GlassCard className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white">
              Feature Adoption Trend ({selectedFeature === 'all' ? 'All Features' : FEATURE_LABELS[selectedFeature]})
            </h2>
            <p className="text-[11px] text-slate-400">Event volume over the last {windowDays} days</p>
          </div>
          <AreaLineChart
            data={stats.trendSeries}
            strokeColor="#06b6d4"
            label="events"
            emptyTitle="No events in this timeframe"
          />
        </GlassCard>
      </div>

      {mode === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <GlassCard className="p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-white">Authentication Provider Mix</h2>
              <p className="text-[11px] text-slate-400">How registered users sign in to CareerLens AI</p>
            </div>
            <DonutChart
              slices={stats.providerSlices}
              centerLabel="Accounts"
              emptyTitle="No user accounts found"
            />
          </GlassCard>

          <GlassCard className="p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-white">Cloud Document Breakdown</h2>
              <p className="text-[11px] text-slate-400">Resumes vs Portfolios stored in Firestore</p>
            </div>
            <DonutChart
              slices={[
                { label: 'Resumes', value: documents.filter(d => d.type === 'resume').length, color: '#3b82f6' },
                { label: 'Portfolios', value: documents.filter(d => d.type === 'portfolio').length, color: '#a855f7' }
              ]}
              centerLabel="Saved Docs"
              emptyTitle="No saved documents yet"
            />
          </GlassCard>
        </div>
      )}

      {/* Detailed Feature Table */}
      <GlassCard className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Award size={16} className="text-blue-400" /> Feature Usage Breakdown
          </h3>
          <span className="text-[11px] text-slate-400">Privacy-safe event telemetry (no resume content stored)</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 bg-[#090f1d] text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Feature</th>
                <th className="py-3 px-3">Total Usage</th>
                <th className="py-3 px-3">Daily Usage</th>
                <th className="py-3 px-3">Monthly Usage</th>
                <th className="py-3 px-3">Unique Users</th>
                <th className="py-3 px-4">Adoption Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {stats.perFeature.map(row => (
                <tr key={row.key} className="hover:bg-slate-900/50">
                  <td className="py-3 px-4 font-bold text-white flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: row.color }} />
                    <span>{row.label}</span>
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-200">{row.total}</td>
                  <td className="py-3 px-3 font-mono text-cyan-300">{row.daily}</td>
                  <td className="py-3 px-3 font-mono text-blue-300">{row.monthly}</td>
                  <td className="py-3 px-3 font-mono text-slate-300">{row.uniqueUsers}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden max-w-[120px]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${row.adoptionPct}%`, backgroundColor: row.color }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-slate-300">{row.adoptionPct}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {usageEvents.length === 0 && (
        <EmptyState
          icon={<BarChart3 size={18} />}
          title="Event Tracking Initialized"
          description="As users interact with Resume Builder, ATS Checker, Portfolio Generator, Career AI, and Skill Gap Roadmap, real usage events will stream here."
        />
      )}
    </div>
  );
};
