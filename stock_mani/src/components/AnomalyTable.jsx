// Vigilance-IN — Sortable, Paginated Anomaly Table
import { useState, useMemo, useEffect } from 'react';
import { ChevronRight } from 'lucide-react';
import { STRATEGY_LABELS, STRATEGY_COLORS } from '../engine/detectionEngine';
import { Card, Badge } from './ui';

const COLUMNS = [
  { key: 'date', label: 'Date' },
  { key: 'stock', label: 'Stock' },
  { key: 'type', label: 'Strategy' },
  { key: 'severity', label: 'Severity' },
  { key: 'artificialVolPct', label: 'Artificial %' },
];

const SEV_ORDER = { critical: 3, high: 2, medium: 1, low: 0 };
const PAGE_SIZE = 15;

export default function AnomalyTable({ anomalies, onSelect }) {
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState(-1);
  const [page, setPage] = useState(0);

  // Reset page when data changes
  useEffect(() => { setPage(0); }, [anomalies.length, sortKey]);

  const sorted = useMemo(() => {
    return [...anomalies].sort((a, b) => {
      switch (sortKey) {
        case 'date':
          return sortDir * a.date.localeCompare(b.date);
        case 'stock':
          return sortDir * (a.stock || '').localeCompare(b.stock || '');
        case 'severity':
          return sortDir * ((SEV_ORDER[a.severity] || 0) - (SEV_ORDER[b.severity] || 0));
        case 'artificialVolPct':
          return sortDir * (parseFloat(a.artificialVolPct || 0) - parseFloat(b.artificialVolPct || 0));
        case 'type':
          return sortDir * (a.type || '').localeCompare(b.type || '');
        default:
          return 0;
      }
    });
  }, [anomalies, sortKey, sortDir]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d => d * -1);
    else { setSortKey(key); setSortDir(-1); }
  };

  return (
    <Card delay={300}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="section-title mb-0">Detected Anomalies</h3>
        <Badge variant="muted">{anomalies.length} total</Badge>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
          <thead>
            <tr>
              {COLUMNS.map(col => (
                <th
                  key={col.key}
                  onClick={() => toggleSort(col.key)}
                  className="text-left px-3 py-2 text-xs font-medium cursor-pointer select-none transition-default"
                  style={{
                    color: sortKey === col.key ? 'var(--color-text-bright)' : 'var(--color-text-muted)',
                    borderBottom: '1px solid var(--color-border)',
                  }}
                >
                  {col.label}
                  {sortKey === col.key && (
                    <span className="ml-1 opacity-60">{sortDir > 0 ? '↑' : '↓'}</span>
                  )}
                </th>
              ))}
              <th className="px-3 py-2" style={{ borderBottom: '1px solid var(--color-border)' }} />
            </tr>
          </thead>
          <tbody>
            {paged.map(a => (
              <tr
                key={a.id}
                onClick={() => onSelect(a)}
                className="cursor-pointer table-row-hover"
              >
                <td className="px-3 py-2 mono text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  {a.date}
                </td>
                <td className="px-3 py-2 text-xs font-medium" style={{ color: 'var(--color-text-bright)' }}>
                  {a.stock}
                </td>
                <td className="px-3 py-2">
                  <span
                    className="badge"
                    style={{ background: STRATEGY_COLORS[a.type] + '20', color: STRATEGY_COLORS[a.type] }}
                  >
                    {STRATEGY_LABELS[a.type] || a.type}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <Badge
                    variant={a.severity === 'critical' ? 'crimson' : a.severity === 'high' ? 'amber' : 'muted'}
                    pulse={a.severity === 'critical'}
                  >
                    {a.severity}
                  </Badge>
                </td>
                <td className="px-3 py-2 mono text-xs" style={{ color: 'var(--color-crimson)' }}>
                  {a.artificialVolPct}%
                </td>
                <td className="px-3 py-2">
                  <ChevronRight size={14} style={{ color: 'var(--color-text-muted)' }} />
                </td>
              </tr>
            ))}
            {paged.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-12 text-center text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  No anomalies match current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-3 pt-3" style={{ borderTop: '1px solid var(--color-border)' }}>
          <button
            onClick={() => setPage(p => Math.max(0, p - 1))}
            disabled={page === 0}
            className="page-btn"
          >
            Prev
          </button>
          <span className="mono text-xs" style={{ color: 'var(--color-text-muted)' }}>
            {page + 1} / {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            className="page-btn"
          >
            Next
          </button>
        </div>
      )}
    </Card>
  );
}
