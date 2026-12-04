// Vigilance-IN — Shared UI Primitives (Shadcn-inspired)
import { cn } from '../lib/utils';
import { Shield } from 'lucide-react';

/* ═════════ Card ═════════ */
export function Card({ className, children, delay = 0, style, ...props }) {
  return (
    <div
      className={cn('card animate-fade-in', className)}
      style={{ animationDelay: `${delay}ms`, ...style }}
      {...props}
    >
      {children}
    </div>
  );
}

/* ═════════ Badge ═════════ */
export function Badge({ variant = 'muted', pulse, className, children, style, ...props }) {
  const variants = {
    crimson: 'badge-crimson',
    emerald: 'badge-emerald',
    indigo: 'badge-indigo',
    amber: 'badge-amber',
    muted: 'badge-muted',
  };
  return (
    <span
      className={cn('badge', variants[variant] || '', pulse && 'animate-pulse-glow', className)}
      style={style}
      {...props}
    >
      {children}
    </span>
  );
}

/* ═════════ Select ═════════ */
export function Select({ value, onChange, options, className, ...props }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn('select-control', className)}
      {...props}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

/* ═════════ Tab Group ═════════ */
export function TabGroup({ tabs, activeTab, onTabChange }) {
  return (
    <div
      className="inline-flex items-center gap-1 p-1 rounded-lg"
      style={{ background: 'var(--color-bg-tertiary)' }}
    >
      {tabs.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onTabChange(tab.value)}
          className="tab-btn"
          data-active={activeTab === tab.value || undefined}
        >
          {tab.icon && <tab.icon size={12} className="inline mr-1.5 -mt-px" />}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/* ═════════ Severity Pills ═════════ */
export function SeverityPills({ value, onChange }) {
  const items = [
    { v: null, label: 'All', c: '#475569', bg: '#47556920', border: '#47556940' },
    { v: 'critical', label: 'Critical', c: '#dc2626', bg: '#dc262620', border: '#dc262640' },
    { v: 'high', label: 'High', c: '#f59e0b', bg: '#f59e0b20', border: '#f59e0b40' },
    { v: 'medium', label: 'Medium', c: '#64748b', bg: '#64748b20', border: '#64748b40' },
    { v: 'low', label: 'Low', c: '#475569', bg: '#47556920', border: '#47556940' },
  ];

  return (
    <div className="flex items-center gap-1">
      {items.map((s) => {
        const active = value === s.v;
        return (
          <button
            key={String(s.v)}
            onClick={() => onChange(s.v)}
            className="severity-pill"
            style={{
              background: active ? s.bg : 'transparent',
              color: active ? s.c : 'var(--color-text-muted)',
              borderColor: active ? s.border : 'transparent',
            }}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

/* ═════════ Loading Screen ═════════ */
export function LoadingScreen() {
  return (
    <div className="flex items-center justify-center h-screen" style={{ background: 'var(--color-bg-primary)' }}>
      <div className="text-center animate-fade-in">
        <div
          className="w-14 h-14 mx-auto mb-5 rounded-xl flex items-center justify-center"
          style={{ background: 'var(--color-crimson-dim)' }}
        >
          <Shield size={26} style={{ color: 'var(--color-crimson)' }} />
        </div>
        <h1 className="text-lg font-bold tracking-tight mb-1" style={{ color: 'var(--color-text-bright)' }}>
          VIGILANCE-IN
        </h1>
        <p className="text-xs mb-0.5" style={{ color: 'var(--color-text-muted)' }}>
          Market Manipulation Detector · NSE / BSE
        </p>
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
          Processing 4 years of historical data…
        </p>
        <div className="mt-6 w-56 h-1 mx-auto rounded-full overflow-hidden" style={{ background: 'var(--color-bg-tertiary)' }}>
          <div className="h-full rounded-full loading-bar" style={{ background: 'var(--color-crimson)' }} />
        </div>
      </div>
    </div>
  );
}
