// Vigilance-IN — Main Dashboard Orchestrator
// Modular architecture: uses child components for each visualization panel
import { useState, useCallback, useMemo } from 'react';
import { useMarketStore, useMarketDispatch } from '../hooks/useMarketStore';
import { useDetection } from '../hooks/useDetection';
import { computeStats, computeIntensityIndex, STRATEGY_LABELS, STRATEGY_COLORS } from '../engine/detectionEngine';
import { generateMarketData as genData } from '../data/generateMarketData';
import {
  Shield, AlertTriangle, Zap, Activity, Users, Radio, Layers,
  TrendingDown, Eye, BarChart3, Crosshair, Database,
} from 'lucide-react';

// Modular UI & Chart Components
import { Card, Badge, TabGroup, LoadingScreen } from './ui';
import FilterBar from './FilterBar';
import AnomalyTable from './AnomalyTable';
import ContrarianLedger from './ContrarianLedger';
import IntensityHeatmap from './IntensityHeatmap';
import PriceVolumeChart from './PriceVolumeChart';
import MonthlyTrend from './MonthlyTrend';
import RegulatoryOverlay from './RegulatoryOverlay';

/* ═══════════════════════════════════════════════
   Strategy Icon Registry
   ═══════════════════════════════════════════════ */
const STRATEGY_ICONS = {
  circular_trading: Users,
  expiry_pump: TrendingDown,
  finfluencer_spike: Radio,
  layering_spoofing: Layers,
  preopen_wash: Eye,
  momentum_ignition: Zap,
};

/* ═══════════════════════════════════════════════
   Module-level data cache (generated once)
   ═══════════════════════════════════════════════ */
let _cachedData = null;
function getCachedData() {
  if (!_cachedData) _cachedData = genData(42);
  return _cachedData;
}

/* ═══════════════════════════════════════════════
   StatCard
   ═══════════════════════════════════════════════ */
function StatCard({ label, value, subtext, icon: Icon, color = 'crimson', delay = 0 }) {
  return (
    <Card delay={delay}>
      <div className="flex items-center justify-between mb-3">
        <span className="section-title mb-0">{label}</span>
        {Icon && <Icon size={16} style={{ color: `var(--color-${color})` }} />}
      </div>
      <div className="stat-value">{value}</div>
      {subtext && (
        <p className="text-xs mt-1.5" style={{ color: 'var(--color-text-muted)' }}>{subtext}</p>
      )}
    </Card>
  );
}

/* ═══════════════════════════════════════════════
   Strategy Breakdown Panel
   ═══════════════════════════════════════════════ */
function StrategyBreakdown({ stats }) {
  if (!stats) return null;
  const data = Object.entries(STRATEGY_LABELS).map(([key, label]) => ({
    key,
    label,
    count: stats.byType[key] || 0,
    color: STRATEGY_COLORS[key],
    Icon: STRATEGY_ICONS[key],
  }));

  return (
    <Card delay={200}>
      <h3 className="section-title">Strategy Breakdown</h3>
      <div className="space-y-2.5">
        {data.map(d => {
          const pct = stats.total > 0 ? (d.count / stats.total * 100).toFixed(1) : 0;
          return (
            <div key={d.key} className="flex items-center gap-3">
              <d.Icon size={13} style={{ color: d.color, flexShrink: 0 }} />
              <span className="text-xs flex-1 truncate" style={{ color: 'var(--color-text-primary)' }}>
                {d.label}
              </span>
              <span
                className="mono text-xs font-medium"
                style={{ color: 'var(--color-text-bright)', minWidth: '28px', textAlign: 'right' }}
              >
                {d.count}
              </span>
              <div className="w-24 h-1.5 rounded-full" style={{ background: 'var(--color-bg-primary)' }}>
                <div
                  className="h-full rounded-full transition-default"
                  style={{ width: `${pct}%`, background: d.color }}
                />
              </div>
              <span
                className="mono text-xs"
                style={{ color: 'var(--color-text-muted)', minWidth: '36px', textAlign: 'right' }}
              >
                {pct}%
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════
   Top Manipulated Stocks
   ═══════════════════════════════════════════════ */
function TopStocks({ stats }) {
  if (!stats?.topStocks) return null;
  return (
    <Card delay={300}>
      <h3 className="section-title">Most Manipulated Stocks</h3>
      <div className="space-y-2">
        {stats.topStocks.slice(0, 10).map((s, i) => (
          <div key={s.stock} className="flex items-center justify-between py-1">
            <div className="flex items-center gap-2.5">
              <span
                className="mono text-xs font-medium"
                style={{ color: 'var(--color-text-muted)', width: '18px' }}
              >
                {i + 1}
              </span>
              <span className="text-xs font-medium" style={{ color: 'var(--color-text-bright)' }}>
                {s.stock}
              </span>
            </div>
            <Badge variant={s.count > 20 ? 'crimson' : s.count > 10 ? 'amber' : 'muted'}>
              {s.count}
            </Badge>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════
   Tab Configuration
   ═══════════════════════════════════════════════ */
const TABS = [
  { value: 'overview', label: 'Overview', icon: BarChart3 },
  { value: 'anomalies', label: 'Anomalies', icon: AlertTriangle },
  { value: 'intelligence', label: 'Intelligence', icon: Crosshair },
];

/* ═══════════════════════════════════════════════
   MAIN DASHBOARD PAGE
   ═══════════════════════════════════════════════ */
export default function DashboardPage() {
  const {
    filteredAnomalies, stats, intensityIndex, sebiOverlay,
    loading, anomalies, stockData, selectedAnomaly,
    showContrarianLedger, filters,
  } = useDetection();
  const dispatch = useMarketDispatch();

  const [activeTab, setActiveTab] = useState('overview');
  const [localFilters, setLocalFilters] = useState({
    strategy: 'all',
    cap: 'all',
    stock: null,
    severity: null,
    dateRange: ['2022-01-01', '2026-02-28'],
  });

  /* ── Optimistic Local Filtering (instant UI) ── */
  const displayAnomalies = useMemo(() => {
    let result = [...(anomalies || [])];
    if (localFilters.strategy !== 'all') result = result.filter(a => a.type === localFilters.strategy);
    if (localFilters.cap !== 'all') result = result.filter(a => a.cap === localFilters.cap);
    if (localFilters.stock) result = result.filter(a => a.stock === localFilters.stock);
    if (localFilters.severity) result = result.filter(a => a.severity === localFilters.severity);
    if (localFilters.dateRange) {
      result = result.filter(a => a.date >= localFilters.dateRange[0] && a.date <= localFilters.dateRange[1]);
    }
    return result;
  }, [anomalies, localFilters]);

  const displayStats = useMemo(() => computeStats(displayAnomalies), [displayAnomalies]);
  const displayIntensity = useMemo(() => computeIntensityIndex(displayAnomalies), [displayAnomalies]);

  /* ── Stock data resolution for Price/Volume chart ── */
  const selectedStock = useMemo(() => {
    if (localFilters.stock) return localFilters.stock;
    if (displayAnomalies.length === 0) return null;
    const counts = {};
    displayAnomalies.forEach(a => { counts[a.stock] = (counts[a.stock] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
  }, [displayAnomalies, localFilters.stock]);

  const chartStockData = useMemo(() => {
    if (!selectedStock) return null;
    const allData = getCachedData();
    const sd = allData.stockData[selectedStock];
    if (!sd) return null;
    let data = sd.data;
    if (localFilters.dateRange) {
      data = data.filter(d => d.date >= localFilters.dateRange[0] && d.date <= localFilters.dateRange[1]);
    }
    return { data, info: { symbol: sd.symbol, name: sd.name, sector: sd.sector, cap: sd.cap } };
  }, [selectedStock, localFilters.dateRange]);

  /* ── Event Handlers ── */
  const handleFilterChange = useCallback((key, value) => {
    setLocalFilters(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSelectAnomaly = useCallback((anomaly) => {
    dispatch({ type: 'SET_SELECTED_ANOMALY', payload: anomaly });
  }, [dispatch]);

  const handleCloseLedger = useCallback(() => {
    dispatch({ type: 'CLOSE_LEDGER' });
  }, [dispatch]);

  /* ── Loading State ── */
  if (loading) return <LoadingScreen />;

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg-primary)' }}>

      {/* ════════ Sticky Header ════════ */}
      <header
        className="sticky top-0 z-40 px-6 py-3 flex items-center justify-between"
        style={{
          background: 'rgba(2, 6, 23, 0.85)',
          borderBottom: '1px solid var(--color-border)',
          backdropFilter: 'blur(16px)',
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: 'var(--color-crimson-dim)' }}
          >
            <Shield size={18} style={{ color: 'var(--color-crimson)' }} />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight" style={{ color: 'var(--color-text-bright)' }}>
              VIGILANCE-IN
            </h1>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              Market Manipulation Detector · NSE / BSE
            </p>
          </div>
        </div>
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-1.5">
            <div
              className="w-1.5 h-1.5 rounded-full animate-pulse-glow"
              style={{ background: 'var(--color-emerald)' }}
            />
            <span className="text-xs mono" style={{ color: 'var(--color-text-muted)' }}>LIVE ENGINE</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Database size={11} style={{ color: 'var(--color-text-muted)' }} />
            <span className="text-xs mono" style={{ color: 'var(--color-text-muted)' }}>2022–2026 · 4Y</span>
          </div>
        </div>
      </header>

      {/* ════════ Main Content ════════ */}
      <main className="px-6 py-6 max-w-[1480px] mx-auto">

        {/* ── Filter Bar ── */}
        <FilterBar filters={localFilters} onFilterChange={handleFilterChange} />

        {/* ── Stat Cards Grid ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            label="Total Anomalies"
            value={displayStats?.total?.toLocaleString() || '0'}
            subtext="Across all strategies"
            icon={AlertTriangle}
            color="crimson"
            delay={0}
          />
          <StatCard
            label="Critical"
            value={displayStats?.bySeverity?.critical || 0}
            subtext="Immediate attention"
            icon={Zap}
            color="crimson"
            delay={50}
          />
          <StatCard
            label="High Severity"
            value={displayStats?.bySeverity?.high || 0}
            subtext="Elevated risk signals"
            icon={Activity}
            color="amber"
            delay={100}
          />
          <StatCard
            label="Active Strategies"
            value={Object.keys(displayStats?.byType || {}).filter(k => displayStats.byType[k] > 0).length}
            subtext="Detection engines running"
            icon={Shield}
            color="indigo"
            delay={150}
          />
        </div>

        {/* ── Tab Navigation ── */}
        <div className="mb-6">
          <TabGroup tabs={TABS} activeTab={activeTab} onTabChange={setActiveTab} />
        </div>

        {/* ════════ Tab: Overview ════════ */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-fade-in">
            {/* Strategy Breakdown + Top Stocks */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <StrategyBreakdown stats={displayStats} />
              <TopStocks stats={displayStats} />
            </div>

            {/* Price vs Volume Chart */}
            {chartStockData && (
              <PriceVolumeChart stockData={chartStockData} anomalies={displayAnomalies} />
            )}

            {/* Monthly Anomaly Trend */}
            <MonthlyTrend intensityIndex={displayIntensity} />
          </div>
        )}

        {/* ════════ Tab: Anomalies ════════ */}
        {activeTab === 'anomalies' && (
          <div className="space-y-6 animate-fade-in">
            {/* Price Chart for context */}
            {chartStockData && (
              <PriceVolumeChart stockData={chartStockData} anomalies={displayAnomalies} />
            )}

            {/* Full Anomaly Table */}
            <AnomalyTable anomalies={displayAnomalies} onSelect={handleSelectAnomaly} />
          </div>
        )}

        {/* ════════ Tab: Intelligence ════════ */}
        {activeTab === 'intelligence' && (
          <div className="space-y-6 animate-fade-in">
            {/* 4-Year Manipulation Intensity Heatmap */}
            <IntensityHeatmap intensityIndex={displayIntensity} sebiOverlay={sebiOverlay} />

            {/* SEBI Regulatory Overlay */}
            <RegulatoryOverlay sebiOverlay={sebiOverlay} anomalies={displayAnomalies} />
          </div>
        )}
      </main>

      {/* ════════ Contrarian's Ledger Modal ════════ */}
      {showContrarianLedger && selectedAnomaly && (
        <ContrarianLedger anomaly={selectedAnomaly} onClose={handleCloseLedger} />
      )}
    </div>
  );
}
