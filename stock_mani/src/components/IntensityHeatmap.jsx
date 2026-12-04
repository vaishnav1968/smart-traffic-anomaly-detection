// Vigilance-IN — 4-Year Manipulation Intensity Heatmap (D3 + custom grid)
import { useMemo } from 'react';
import { scaleLinear } from 'd3';
import { STRATEGY_LABELS } from '../engine/detectionEngine';
import { SEBI_MILESTONES } from '../data/generateMarketData';
import { Card, Badge } from './ui';

export default function IntensityHeatmap({ intensityIndex, sebiOverlay }) {
  const strategyTypes = useMemo(() => Object.keys(STRATEGY_LABELS), []);

  // Resample to quarterly for manageable cell count
  const quarterly = useMemo(() => {
    if (!intensityIndex?.length) return [];
    const result = [];
    for (let i = 0; i < intensityIndex.length; i += 3) {
      const chunk = intensityIndex.slice(i, i + 3);
      const merged = { month: chunk[0].month };
      strategyTypes.forEach(t => {
        merged[t] = chunk.reduce((s, c) => s + (c[t] || 0), 0);
      });
      merged.total = strategyTypes.reduce((s, t) => s + merged[t], 0);
      result.push(merged);
    }
    return result;
  }, [intensityIndex, strategyTypes]);

  // Per-type D3 color scales
  const colorScales = useMemo(() => {
    const scales = {};
    strategyTypes.forEach(t => {
      const maxVal = Math.max(...quarterly.map(q => q[t] || 0), 1);
      scales[t] = scaleLinear().domain([0, maxVal]).range([0.06, 0.92]).clamp(true);
    });
    return scales;
  }, [quarterly, strategyTypes]);

  // SEBI milestone months (for bottom border indicators)
  const sebiMonths = useMemo(() => {
    return new Set((sebiOverlay || SEBI_MILESTONES).map(m => m.date?.substring(0, 7)));
  }, [sebiOverlay]);

  if (!quarterly.length) return null;

  return (
    <Card delay={400}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="section-title mb-0">4-Year Manipulation Intensity Index</h3>
        <div className="flex items-center gap-4">
          <Legend color="var(--color-bg-tertiary)" label="Low" />
          <Legend color="var(--color-crimson)" label="High" />
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-0.5" style={{ background: 'var(--color-indigo)' }} />
            <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>SEBI</span>
          </div>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-2">
        <div style={{ minWidth: '700px' }}>
          {strategyTypes.map(type => (
            <div key={type} className="flex items-center gap-1.5 mb-1">
              <span
                className="text-xs truncate"
                style={{ color: 'var(--color-text-muted)', width: '110px', flexShrink: 0, fontSize: '0.65rem' }}
              >
                {STRATEGY_LABELS[type]}
              </span>
              <div className="flex gap-[2px] flex-1">
                {quarterly.map((q, qi) => {
                  const val = q[type] || 0;
                  const alpha = val === 0 ? 0 : colorScales[type](val);
                  const isSEBI = sebiMonths.has(q.month);
                  return (
                    <div
                      key={qi}
                      className="heatmap-cell"
                      style={{
                        background: val === 0
                          ? 'var(--color-bg-primary)'
                          : `rgba(220, 38, 38, ${alpha})`,
                        borderBottom: isSEBI
                          ? '2px solid var(--color-indigo)'
                          : '2px solid transparent',
                      }}
                      title={`${q.month}: ${STRATEGY_LABELS[type]} — ${val} anomalies`}
                    />
                  );
                })}
              </div>
            </div>
          ))}

          {/* Timeline Labels */}
          <div className="flex items-center gap-1.5 mt-2">
            <span style={{ width: '110px' }} />
            <div className="flex justify-between flex-1 px-1">
              {['2022', '2023', '2024', '2025', '2026'].map(y => (
                <span key={y} className="text-xs mono" style={{ color: 'var(--color-text-muted)' }}>{y}</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SEBI Milestones List */}
      <div className="mt-4 pt-3" style={{ borderTop: '1px solid var(--color-border)' }}>
        <h4 className="section-title">SEBI Regulatory Milestones</h4>
        <div className="flex flex-wrap gap-2">
          {(sebiOverlay || SEBI_MILESTONES).map((m, i) => (
            <Badge key={i} variant="indigo" style={{ fontSize: '0.6rem' }}>
              <span className="mono">{m.date?.substring(0, 7)}</span>
              <span>— {m.label?.substring(0, 35)}</span>
            </Badge>
          ))}
        </div>
      </div>
    </Card>
  );
}

function Legend({ color, label }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-2.5 h-2.5 rounded-sm" style={{ background: color }} />
      <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{label}</span>
    </div>
  );
}
