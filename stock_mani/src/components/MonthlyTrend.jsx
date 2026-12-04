// Vigilance-IN — Monthly Anomaly Trend (Area Chart, 2022–2026)
import { useMemo } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip as RTooltip, ResponsiveContainer,
} from 'recharts';
import { Card } from './ui';

export default function MonthlyTrend({ intensityIndex }) {
  const data = useMemo(() => {
    if (!intensityIndex?.length) return [];
    return intensityIndex.map(d => ({
      month: d.month.substring(2), // "22-01" format
      total: d.total,
      // Group: market-abuse types
      abuse: (d.circular_trading || 0) + (d.momentum_ignition || 0) + (d.finfluencer_spike || 0),
      // Group: regulatory-detectable types
      regulatory: (d.layering_spoofing || 0) + (d.preopen_wash || 0),
      // Group: expiry-related
      expiry: d.expiry_pump || 0,
    }));
  }, [intensityIndex]);

  if (!data.length) return null;

  return (
    <Card delay={200}>
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <h3 className="section-title mb-0">Monthly Anomaly Trend (2022–2026)</h3>
        <div className="flex items-center gap-4">
          <LegendItem color="var(--color-crimson)" label="Total" />
          <LegendItem color="var(--color-indigo)" label="Regulatory" />
          <LegendItem color="var(--color-amber)" label="Expiry" />
        </div>
      </div>

      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
          <defs>
            <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#dc2626" stopOpacity={0.25} />
              <stop offset="100%" stopColor="#dc2626" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gradReg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gradExpiry" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.15} />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis
            dataKey="month"
            tick={{ fill: 'var(--color-text-muted)', fontSize: 9 }}
            interval={Math.floor(data.length / 10)}
          />
          <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} />
          <RTooltip
            contentStyle={{
              background: 'var(--color-bg-secondary)',
              border: '1px solid var(--color-border)',
              borderRadius: '6px',
              fontSize: '11px',
              color: 'var(--color-text-primary)',
            }}
          />
          <Area
            type="monotone"
            dataKey="total"
            stroke="var(--color-crimson)"
            strokeWidth={1.5}
            fill="url(#gradTotal)"
            name="Total Anomalies"
          />
          <Area
            type="monotone"
            dataKey="regulatory"
            stroke="var(--color-indigo)"
            strokeWidth={1}
            fill="url(#gradReg)"
            name="Regulatory Type"
          />
          <Area
            type="monotone"
            dataKey="expiry"
            stroke="var(--color-amber)"
            strokeWidth={1}
            fill="url(#gradExpiry)"
            name="Expiry Related"
          />
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  );
}

function LegendItem({ color, label }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-3 h-0.5 rounded" style={{ background: color }} />
      <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{label}</span>
    </div>
  );
}
