// Vigilance-IN — SEBI Regulatory Overlay Panel
import { useMemo } from 'react';
import { Card, Badge } from './ui';
import { SEBI_MILESTONES } from '../data/generateMarketData';
import { Shield, AlertTriangle } from 'lucide-react';

export default function RegulatoryOverlay({ sebiOverlay, anomalies }) {
  const enriched = useMemo(() => {
    return (sebiOverlay || SEBI_MILESTONES).map(milestone => {
      // Find anomalies within ±45 days of milestone
      const milestoneDate = new Date(milestone.date);
      const nearby = (anomalies || []).filter(a => {
        const diff = Math.abs(new Date(a.date) - milestoneDate);
        return diff < 45 * 24 * 60 * 60 * 1000;
      });
      const criticalCount = nearby.filter(a => a.severity === 'critical').length;
      const preBandViolations = nearby.filter(a => parseFloat(a.artificialVolPct) > 25).length;
      // Map to SEBI's technical glitch threshold
      const glitchViolations = nearby.filter(a => parseFloat(a.artificialVolPct) > 40).length;
      const impactScore = Math.min(100, Math.round(nearby.length * 2 + criticalCount * 5 + preBandViolations * 3));

      return {
        ...milestone,
        nearbyCount: nearby.length,
        criticalCount,
        preBandViolations,
        glitchViolations,
        impactScore,
      };
    });
  }, [sebiOverlay, anomalies]);

  return (
    <Card delay={300}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Shield size={14} style={{ color: 'var(--color-indigo)' }} />
          <h3 className="section-title mb-0">SEBI Regulatory Overlay</h3>
        </div>
        <Badge variant="indigo">{enriched.length} milestones</Badge>
      </div>

      {/* Milestone Cards */}
      <div className="space-y-2">
        {enriched.map((m, i) => (
          <div
            key={i}
            className="flex items-start gap-3 p-3 rounded-lg transition-default"
            style={{
              background: 'var(--color-bg-primary)',
              border: '1px solid var(--color-border)',
            }}
            onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--color-border-subtle)'; }}
            onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--color-border)'; }}
          >
            {/* Date Column */}
            <div className="flex-shrink-0 w-16 text-right pt-0.5">
              <span className="mono text-xs font-medium" style={{ color: 'var(--color-indigo)' }}>
                {m.date?.substring(0, 7)}
              </span>
            </div>

            {/* Vertical Divider */}
            <div className="w-px self-stretch flex-shrink-0" style={{ background: 'var(--color-border-subtle)' }} />

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="text-xs font-medium" style={{ color: 'var(--color-text-bright)' }}>
                  {m.label}
                </span>
                <Badge variant={m.type === 'regulation' ? 'indigo' : 'amber'} style={{ fontSize: '0.6rem' }}>
                  {m.type}
                </Badge>
              </div>

              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-1">
                  <AlertTriangle size={10} style={{ color: 'var(--color-crimson)' }} />
                  <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                    {m.nearbyCount} anomalies (±45d)
                  </span>
                </div>
                {m.criticalCount > 0 && (
                  <span className="text-xs font-medium" style={{ color: 'var(--color-crimson)' }}>
                    {m.criticalCount} critical
                  </span>
                )}
                {m.preBandViolations > 0 && (
                  <span className="text-xs" style={{ color: 'var(--color-amber)' }}>
                    {m.preBandViolations} band violations
                  </span>
                )}
                {m.glitchViolations > 0 && (
                  <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                    {m.glitchViolations} glitch threshold crossings
                  </span>
                )}
              </div>
            </div>

            {/* Impact Score */}
            <div className="flex-shrink-0 text-right">
              <div
                className="text-sm mono font-bold"
                style={{
                  color: m.impactScore > 50
                    ? 'var(--color-crimson)'
                    : m.impactScore > 20
                      ? 'var(--color-amber)'
                      : 'var(--color-text-muted)',
                }}
              >
                {m.impactScore}
              </div>
              <div className="text-xs" style={{ color: 'var(--color-text-muted)', fontSize: '0.6rem' }}>
                impact
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
