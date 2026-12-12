import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { EmptyState } from './AdminUi';

export interface SeriesPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

export const BarTrendChart: React.FC<{
  data: SeriesPoint[];
  height?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}> = ({
  data,
  height = 200,
  primaryLabel = 'Count',
  secondaryLabel = 'Secondary',
  primaryColor = '#3b82f6',
  secondaryColor = '#06b6d4',
  emptyTitle = 'No activity in selected period',
  emptyDescription = 'Real records will appear here as users interact with CareerLens AI.'
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const hasNonZero = data.some(d => d.value > 0 || (d.secondaryValue ?? 0) > 0);

  if (data.length === 0 || !hasNonZero) {
    return (
      <EmptyState
        icon={<BarChart3 size={18} />}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map(d => Math.max(d.value, d.secondaryValue ?? 0))
  );
  const hasSecondary = data.some(d => typeof d.secondaryValue === 'number');

  return (
    <div className="space-y-3">
      <div className="relative" style={{ height }}>
        <div className="h-full flex items-end gap-1.5 sm:gap-2 pt-6 pb-6 border-b border-slate-800/80">
          {data.map((point, idx) => {
            const pct = Math.max(4, Math.round((point.value / maxVal) * 100));
            const secPct = hasSecondary
              ? Math.max(4, Math.round(((point.secondaryValue || 0) / maxVal) * 100))
              : 0;
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={`${point.label}-${idx}`}
                className="flex-1 h-full flex flex-col justify-end items-center relative group cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {isHovered && (
                  <div className="absolute -top-2 z-20 px-2.5 py-1.5 rounded-lg bg-[#070b14] border border-slate-700 text-[10px] text-white shadow-xl whitespace-nowrap pointer-events-none">
                    <p className="font-bold text-slate-200">{point.label}</p>
                    <p style={{ color: primaryColor }}>
                      {primaryLabel}: <span className="font-mono font-bold">{point.value}</span>
                    </p>
                    {hasSecondary && (
                      <p style={{ color: secondaryColor }}>
                        {secondaryLabel}:{' '}
                        <span className="font-mono font-bold">{point.secondaryValue ?? 0}</span>
                      </p>
                    )}
                  </div>
                )}

                <div className="w-full h-full flex items-end justify-center gap-0.5 px-0.5">
                  <div
                    className="w-full max-w-[22px] rounded-t-md transition-all duration-300"
                    style={{
                      height: `${point.value === 0 ? 2 : pct}%`,
                      background:
                        point.value === 0
                          ? 'rgba(51,65,85,0.4)'
                          : `linear-gradient(180deg, ${primaryColor}, ${primaryColor}88)`,
                      opacity: hoveredIdx !== null && !isHovered ? 0.55 : 1
                    }}
                  />
                  {hasSecondary && (
                    <div
                      className="w-full max-w-[22px] rounded-t-md transition-all duration-300"
                      style={{
                        height: `${(point.secondaryValue || 0) === 0 ? 2 : secPct}%`,
                        background:
                          (point.secondaryValue || 0) === 0
                            ? 'rgba(51,65,85,0.4)'
                            : `linear-gradient(180deg, ${secondaryColor}, ${secondaryColor}88)`,
                        opacity: hoveredIdx !== null && !isHovered ? 0.55 : 1
                      }}
                    />
                  )}
                </div>

                <span className="absolute -bottom-5 text-[9px] text-slate-500 truncate max-w-full">
                  {point.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-end gap-4 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: primaryColor }} />
          {primaryLabel}
        </span>
        {hasSecondary && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: secondaryColor }} />
            {secondaryLabel}
          </span>
        )}
      </div>
    </div>
  );
};

export const AreaLineChart: React.FC<{
  data: SeriesPoint[];
  strokeColor?: string;
  label?: string;
  emptyTitle?: string;
}> = ({
  data,
  strokeColor = '#38bdf8',
  label = 'Total',
  emptyTitle = 'No trend records available'
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const hasValues = data.some(d => d.value > 0);

  if (data.length < 2 || !hasValues) {
    return (
      <EmptyState
        icon={<BarChart3 size={18} />}
        title={emptyTitle}
        description="Once events or documents are created across dates, the trend line will render here."
      />
    );
  }

  const width = 560;
  const height = 160;
  const padX = 16;
  const padY = 18;
  const maxVal = Math.max(1, ...data.map(d => d.value));

  const coords = data.map((point, index) => {
    const x = padX + (index / (data.length - 1)) * (width - padX * 2);
    const y = height - padY - (point.value / maxVal) * (height - padY * 2);
    return { x, y, ...point };
  });

  const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`;
  const gradId = `grad-${strokeColor.replace('#', '')}`;

  return (
    <div className="space-y-2">
      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.35" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75, 1].map(ratio => {
            const y = height - padY - ratio * (height - padY * 2);
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="rgba(148,163,184,0.12)"
                strokeDasharray="4 4"
              />
            );
          })}

          <path d={areaPath} fill={`url(#${gradId})`} />
          <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2.5" strokeLinecap="round" />

          {coords.map((pt, idx) => (
            <g
              key={idx}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
              className="cursor-pointer"
            >
              <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={activeIndex === idx ? 5 : 3}
                fill={strokeColor}
                stroke="#070b14"
                strokeWidth="2"
              />
            </g>
          ))}
        </svg>

        {activeIndex !== null && coords[activeIndex] && (
          <div className="absolute top-1 right-2 px-2.5 py-1 rounded-lg bg-[#070b14] border border-slate-700 text-[11px] text-white shadow-lg">
            <span className="text-slate-400">{coords[activeIndex].label}: </span>
            <span className="font-mono font-bold" style={{ color: strokeColor }}>
              {coords[activeIndex].value} {label}
            </span>
          </div>
        )}
      </div>

      <div className="flex justify-between text-[10px] text-slate-500 px-1">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor(data.length / 2)]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
};

export interface DistributionSlice {
  label: string;
  value: number;
  color: string;
}

export const DonutChart: React.FC<{
  slices: DistributionSlice[];
  centerLabel?: string;
  centerValue?: string | number;
  emptyTitle?: string;
}> = ({ slices, centerLabel = 'Total', centerValue, emptyTitle = 'No distribution data yet' }) => {
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  if (total === 0) {
    return (
      <EmptyState
        icon={<BarChart3 size={18} />}
        title={emptyTitle}
        description="Distribution will populate automatically from live database records."
      />
    );
  }

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="rgba(30,41,59,0.7)"
            strokeWidth="18"
          />
          {slices
            .filter(s => s.value > 0)
            .map(slice => {
              const fraction = slice.value / total;
              const strokeLength = fraction * circumference;
              const dashOffset = -cumulative * circumference;
              cumulative += fraction;
              return (
                <circle
                  key={slice.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="18"
                  strokeDasharray={`${strokeLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
        </svg>
        <div className="absolute text-center">
          <p className="text-xl font-black text-white">{centerValue ?? total}</p>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">{centerLabel}</p>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {slices.map(slice => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          return (
            <div key={slice.label} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 text-slate-300 truncate">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: slice.color }} />
                <span className="truncate">{slice.label}</span>
              </span>
              <span className="font-mono text-slate-200 shrink-0">
                {slice.value} <span className="text-slate-500">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
