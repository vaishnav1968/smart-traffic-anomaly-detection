// Vigilance-IN — Enhanced Filter Bar with Stock Picker & Severity
import { Filter, Calendar } from 'lucide-react';
import { Select, SeverityPills } from './ui';
import { STRATEGY_LABELS } from '../engine/detectionEngine';
import { STOCKS } from '../data/generateMarketData';

const STRATEGY_OPTIONS = [
  { value: 'all', label: 'All Strategies' },
  ...Object.entries(STRATEGY_LABELS).map(([k, v]) => ({ value: k, label: v })),
];

const CAP_OPTIONS = [
  { value: 'all', label: 'All Cap' },
  { value: 'bluechip', label: 'Blue Chip' },
  { value: 'midcap', label: 'Mid Cap' },
  { value: 'smallcap', label: 'Small Cap' },
  { value: 'penny', label: 'Penny' },
  { value: 'index', label: 'Index' },
];

const STOCK_OPTIONS = [
  { value: '', label: 'All Stocks' },
  ...STOCKS.filter(s => s.cap !== 'index').map(s => ({ value: s.symbol, label: `${s.symbol} — ${s.name}` })),
];

export default function FilterBar({ filters, onFilterChange }) {
  return (
    <div className="animate-fade-in mb-6">
      {/* Primary Filters Row */}
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <div className="flex items-center gap-2 mr-1">
          <Filter size={13} style={{ color: 'var(--color-text-muted)' }} />
          <span className="text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--color-text-muted)' }}>
            Filters
          </span>
        </div>

        <Select
          value={filters.strategy}
          onChange={v => onFilterChange('strategy', v)}
          options={STRATEGY_OPTIONS}
        />

        <Select
          value={filters.cap}
          onChange={v => onFilterChange('cap', v)}
          options={CAP_OPTIONS}
        />

        <Select
          value={filters.stock || ''}
          onChange={v => onFilterChange('stock', v || null)}
          options={STOCK_OPTIONS}
        />

        {/* Date Range */}
        <div className="flex items-center gap-1.5">
          <Calendar size={12} style={{ color: 'var(--color-text-muted)' }} />
          <input
            type="date"
            value={filters.dateRange[0]}
            onChange={e => onFilterChange('dateRange', [e.target.value, filters.dateRange[1]])}
            className="date-input"
          />
          <span className="text-xs select-none" style={{ color: 'var(--color-text-muted)' }}>→</span>
          <input
            type="date"
            value={filters.dateRange[1]}
            onChange={e => onFilterChange('dateRange', [filters.dateRange[0], e.target.value])}
            className="date-input"
          />
        </div>
      </div>

      {/* Severity Filter Row */}
      <div className="flex items-center gap-3">
        <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Severity:</span>
        <SeverityPills value={filters.severity || null} onChange={v => onFilterChange('severity', v)} />
      </div>
    </div>
  );
}
