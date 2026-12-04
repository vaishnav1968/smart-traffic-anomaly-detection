// Vigilance-IN — The Contrarian's Ledger (AI Insights Modal)
import { generateContrarianLedger, STRATEGY_LABELS, STRATEGY_COLORS } from '../engine/detectionEngine';
import {
  X, BookOpen, BarChart3, Target, Shield, AlertTriangle,
  Users, TrendingDown, Radio, Layers, Eye, Zap,
} from 'lucide-react';
import { Badge } from './ui';

const STRATEGY_ICONS = {
  circular_trading: Users,
  expiry_pump: TrendingDown,
  finfluencer_spike: Radio,
  layering_spoofing: Layers,
  preopen_wash: Eye,
  momentum_ignition: Zap,
};

export default function ContrarianLedger({ anomaly, onClose }) {
  if (!anomaly) return null;

  const ledger = generateContrarianLedger(anomaly);
  const StratIcon = STRATEGY_ICONS[anomaly.type] || AlertTriangle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in"
      style={{ background: 'rgba(2, 6, 23, 0.88)', backdropFilter: 'blur(12px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl mx-4 rounded-xl overflow-hidden animate-fade-in"
        style={{
          background: 'var(--color-bg-secondary)',
          border: '1px solid var(--color-border)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div
          className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: '1px solid var(--color-border)', background: 'var(--color-bg-primary)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--color-crimson-dim)' }}
            >
              <BookOpen size={18} style={{ color: 'var(--color-crimson)' }} />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight" style={{ color: 'var(--color-text-bright)' }}>
                The Contrarian&#39;s Ledger
              </h2>
              <p className="text-xs mono" style={{ color: 'var(--color-text-muted)' }}>
                {anomaly.stock} · {anomaly.date} · ₹{anomaly.price}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-default"
            style={{ color: 'var(--color-text-muted)' }}
            onMouseOver={e => { e.currentTarget.style.background = 'var(--color-bg-tertiary)'; }}
            onMouseOut={e => { e.currentTarget.style.background = 'transparent'; }}
          >
            <X size={18} />
          </button>
        </div>

        {/* ── Anomaly Context Bar ── */}
        <div
          className="px-6 py-3 flex items-center gap-3 flex-wrap"
          style={{ background: 'linear-gradient(to right, var(--color-bg-primary), var(--color-bg-secondary))' }}
        >
          <StratIcon size={14} style={{ color: STRATEGY_COLORS[anomaly.type] }} />
          <span
            className="badge"
            style={{ background: STRATEGY_COLORS[anomaly.type] + '20', color: STRATEGY_COLORS[anomaly.type] }}
          >
            {STRATEGY_LABELS[anomaly.type]}
          </span>
          <Badge
            variant={anomaly.severity === 'critical' ? 'crimson' : 'amber'}
            pulse={anomaly.severity === 'critical'}
          >
            {anomaly.severity}
          </Badge>
          <span className="text-xs flex-1 min-w-0" style={{ color: 'var(--color-text-secondary)' }}>
            {anomaly.description}
          </span>
        </div>

        {/* ── Ledger Body ── */}
        <div className="px-6 py-5 space-y-5 max-h-[28rem] overflow-y-auto">

          {/* Mathematical Analysis */}
          <section>
            <SectionHeader icon={BarChart3} color="var(--color-crimson)" label="Mathematical Analysis" />
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-primary)' }}>
              {ledger.mathematicalAnalysis}
            </p>
            <div className="flex gap-5 mt-3 p-3 rounded-lg" style={{ background: 'var(--color-bg-primary)' }}>
              {Object.entries(ledger.fibLevels).map(([k, v]) => (
                <MetricCell key={k} label={`${k.replace('fib', '')} Fib`} value={`₹${v}`} color="var(--color-indigo)" />
              ))}
              <MetricCell label="ATR" value={`₹${ledger.atr}`} color="var(--color-amber)" />
              <MetricCell label="4Y Vol" value={`${ledger.historicalVolatility}%`} color="var(--color-emerald)" />
            </div>
          </section>

          {/* Profit Idea */}
          <section style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem' }}>
            <SectionHeader icon={Target} color="var(--color-emerald)" label="Profit Idea — Fade the Manipulation" />
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-primary)' }}>
              {ledger.profitIdea}
            </p>
          </section>

          {/* Risk Mitigation */}
          <section style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem' }}>
            <SectionHeader icon={Shield} color="var(--color-amber)" label="Risk Mitigation" />
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-primary)' }}>
              {ledger.riskMitigation}
            </p>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="muted">4Y Historical Vol: {ledger.historicalVolatility}%</Badge>
              <Badge variant="muted">ATR: ₹{ledger.atr}</Badge>
            </div>
          </section>
        </div>

        {/* ── Footer ── */}
        <div
          className="px-6 py-3 flex items-center justify-between"
          style={{ borderTop: '1px solid var(--color-border)', background: 'var(--color-bg-primary)' }}
        >
          <span className="text-xs italic" style={{ color: 'var(--color-text-muted)' }}>
            For educational purposes only. Not financial advice.
          </span>
          <Badge variant="crimson">AI GENERATED</Badge>
        </div>
      </div>
    </div>
  );
}

/* ── Helper Components ── */
function SectionHeader({ icon: Icon, color, label }) {
  return (
    <div className="flex items-center gap-2 mb-2">
      <Icon size={14} style={{ color }} />
      <h3 className="text-xs font-bold uppercase tracking-widest" style={{ color }}>{label}</h3>
    </div>
  );
}

function MetricCell({ label, value, color }) {
  return (
    <div className="text-center">
      <span className="text-xs block mb-0.5" style={{ color: 'var(--color-text-muted)', fontSize: '0.6rem' }}>
        {label}
      </span>
      <span className="mono text-xs font-medium" style={{ color }}>{value}</span>
    </div>
  );
}
