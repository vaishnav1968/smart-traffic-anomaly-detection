// Vigilance-IN — Price vs Volume Chart with Toggleable Overlays
import { useState, useMemo } from 'react';
import {
  ComposedChart, Bar, Line, Area, XAxis, YAxis, CartesianGrid,
  Tooltip as RTooltip, ResponsiveContainer,
} from 'recharts';
import { Card } from './ui';

export default function PriceVolumeChart({ stockData, anomalies }) {
  const [showArtificial, setShowArtificial] = useState(true);
  const [showInstitutional, setShowInstitutional] = useState(true);

  // Downsample for performance (max ~250 points)
  const chartData = useMemo(() => {
    if (!stockData?.data) return [];
    const step = Math.max(1, Math.floor(stockData.data.length / 250));
    return stockData.data.filter((_, i) => i % step === 0).map(d => ({
      ...d,
      displayDate: d.date.substring(5),
    }));
  }, [stockData]);

  if (!stockData?.data) return null;

  return (
    <Card>
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div>
          <h3 className="section-title mb-0">Price vs Volume</h3>
          <span className="text-xs font-semibold" style={{ color: 'var(--color-text-bright)' }}>
            {stockData.info?.symbol} — {stockData.info?.name}
          </span>
          {stockData.info?.cap && (
            <span className="badge badge-muted ml-2" style={{ fontSize: '0.6rem' }}>
              {stockData.info.cap}
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <label className="toggle-label">
            <input
              type="checkbox"
              checked={showArtificial}
              onChange={e => setShowArtificial(e.target.checked)}
              className="toggle-input"
              style={{ accentColor: 'var(--color-crimson)' }}
            />
            <span style={{ color: 'var(--color-crimson)' }}>Artificial Vol</span>
          </label>
          <label className="toggle-label">
            <input
              type="checkbox"
              checked={showInstitutional}
              onChange={e => setShowInstitutional(e.target.checked)}
              className="toggle-input"
              style={{ accentColor: 'var(--color-indigo)' }}
            />
            <span style={{ color: 'var(--color-indigo)' }}>Institutional Blocks</span>
          </label>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={340}>
        <ComposedChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
          <defs>
            <linearGradient id="instGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis
            dataKey="displayDate"
            tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }}
            interval={Math.floor(chartData.length / 8)}
          />
          <YAxis
            yAxisId="price"
            orientation="right"
            tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }}
            domain={['auto', 'auto']}
          />
          <YAxis
            yAxisId="volume"
            orientation="left"
            tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }}
          />
          <RTooltip
            contentStyle={{
              background: 'var(--color-bg-secondary)',
              border: '1px solid var(--color-border)',
              borderRadius: '6px',
              fontSize: '11px',
              color: 'var(--color-text-primary)',
            }}
            labelStyle={{ color: 'var(--color-text-bright)', fontFamily: 'var(--font-mono)' }}
            formatter={(val, name) => {
              if (name === 'Close Price') return [`₹${Number(val).toLocaleString()}`, name];
              return [Number(val).toLocaleString(), name];
            }}
          />
          {/* Standard Volume – Slate-700 */}
          <Bar
            yAxisId="volume"
            dataKey="volume"
            fill="var(--color-volume)"
            radius={[1, 1, 0, 0]}
            opacity={0.5}
            name="Standard Volume"
          />
          {/* Manipulation Anomalies – Vivid Crimson */}
          {showArtificial && (
            <Bar
              yAxisId="volume"
              dataKey="artificialVolume"
              fill="var(--color-crimson)"
              radius={[1, 1, 0, 0]}
              opacity={0.7}
              name="Artificial Volume"
            />
          )}
          {/* Institutional Overlay – Electric Indigo */}
          {showInstitutional && (
            <Area
              yAxisId="volume"
              dataKey="artificialVolume"
              fill="url(#instGrad)"
              stroke="var(--color-indigo)"
              strokeWidth={0.5}
              opacity={0.4}
              name="Institutional Overlay"
            />
          )}
          {/* Legitimate Trend – Emerald */}
          <Line
            yAxisId="price"
            type="monotone"
            dataKey="close"
            stroke="var(--color-emerald)"
            strokeWidth={1.5}
            dot={false}
            name="Close Price"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );
}
