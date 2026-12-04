// Detection engine: runs all 6 strategies on the pre-generated anomalies
// The anomalies are injected during data generation, so detection here is
// about filtering, scoring, and enriching them for display.

import { SEBI_MILESTONES } from '../data/generateMarketData';

// Adaptive thresholds by market cap
const THRESHOLDS = {
    bluechip: { minArtificialPct: 15, cancelRatio: 92, minHuntDepth: 2.0 },
    midcap: { minArtificialPct: 10, cancelRatio: 88, minHuntDepth: 1.5 },
    smallcap: { minArtificialPct: 5, cancelRatio: 80, minHuntDepth: 1.0 },
    penny: { minArtificialPct: 3, cancelRatio: 70, minHuntDepth: 0.5 },
    index: { minArtificialPct: 12, cancelRatio: 90, minHuntDepth: 1.5 },
};

export function getThreshold(cap) {
    return THRESHOLDS[cap] || THRESHOLDS.midcap;
}

export function filterAnomalies(anomalies, filters) {
    let result = [...anomalies];

    if (filters.dateRange) {
        const [start, end] = filters.dateRange;
        result = result.filter(a => a.date >= start && a.date <= end);
    }
    if (filters.strategy && filters.strategy !== 'all') {
        result = result.filter(a => a.type === filters.strategy);
    }
    if (filters.cap && filters.cap !== 'all') {
        result = result.filter(a => a.cap === filters.cap);
    }
    if (filters.stock) {
        result = result.filter(a => a.stock === filters.stock);
    }
    if (filters.severity) {
        result = result.filter(a => a.severity === filters.severity);
    }

    return result;
}

export function computeIntensityIndex(anomalies) {
    const matrix = {};
    const types = ['circular_trading', 'expiry_pump', 'finfluencer_spike', 'layering_spoofing', 'preopen_wash', 'momentum_ignition'];

    anomalies.forEach(a => {
        const month = a.date.substring(0, 7);
        if (!matrix[month]) {
            matrix[month] = {};
            types.forEach(t => matrix[month][t] = 0);
        }
        matrix[month][a.type] = (matrix[month][a.type] || 0) + 1;
    });

    const months = Object.keys(matrix).sort();
    return months.map(month => ({
        month,
        ...matrix[month],
        total: types.reduce((sum, t) => sum + (matrix[month][t] || 0), 0),
    }));
}

export function computeStats(anomalies) {
    const byType = {};
    const byStock = {};
    const bySeverity = { critical: 0, high: 0, medium: 0, low: 0 };

    anomalies.forEach(a => {
        byType[a.type] = (byType[a.type] || 0) + 1;
        byStock[a.stock] = (byStock[a.stock] || 0) + 1;
        bySeverity[a.severity] = (bySeverity[a.severity] || 0) + 1;
    });

    const topStocks = Object.entries(byStock)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([stock, count]) => ({ stock, count }));

    return { total: anomalies.length, byType, topStocks, bySeverity };
}

export function generateContrarianLedger(anomaly) {
    const artificialPct = parseFloat(anomaly.artificialVolPct) || 0;
    const price = anomaly.price || 0;

    // Fibonacci levels based on recent price action
    const fib236 = +(price * 0.764).toFixed(2);
    const fib382 = +(price * 0.618).toFixed(2);
    const fib500 = +(price * 0.500).toFixed(2);
    const fib618 = +(price * 0.382).toFixed(2);

    // 4-year historical volatility approximation per cap type
    const volMap = { penny: 65, smallcap: 42, midcap: 28, bluechip: 18, index: 14 };
    const histVol = volMap[anomaly.cap] || 30;
    const atr = +(price * histVol / 100 / 16).toFixed(2);

    let profitIdea = '';
    let risk = '';

    switch (anomaly.type) {
        case 'circular_trading':
            profitIdea = `Enter Short at ₹${(price * 1.02).toFixed(2)} after volume exhaustion candle. Target: ₹${fib382.toFixed(2)} (0.382 Fib). The circular volume (${artificialPct}%) will unwind, causing a mean-reversion drop.`;
            risk = `Stop-Loss at ₹${(price * 1.02 + atr * 1.5).toFixed(2)} (1.5x ATR above entry). Historical 4-year volatility: ${histVol}%.`;
            break;
        case 'expiry_pump':
            profitIdea = `Buy OTM Puts 30 minutes before close. The ${artificialPct}% artificial buy pressure will collapse post-expiry. Target: next week's opening gap down.`;
            risk = `Max risk = premium paid. Keep position size under 2% of portfolio. ATR: ₹${atr}.`;
            break;
        case 'finfluencer_spike':
            profitIdea = `Short on the first red candle after the spike peak. The ${artificialPct}% artificial volume is exit liquidity. Target: 0.5 Fibonacci retracement at ₹${fib500.toFixed(2)}.`;
            risk = `Stop-Loss at ₹${(price * 1.05).toFixed(2)} (5% above spike high). Wait for confirmation of volume decline before entry.`;
            break;
        case 'layering_spoofing':
            profitIdea = `Fade the direction of spoofed orders. If spoofing on bid side, go Short. Cancel-to-trade ratio of ${anomaly.cancelToTradeRatio}% indicates fake depth.`;
            risk = `Tight Stop-Loss at ₹${(price + atr * 0.75).toFixed(2)} (0.75x ATR). Use limit orders only; avoid market orders when depth is unreliable.`;
            break;
        case 'preopen_wash':
            profitIdea = `Wait for regular session open at 9:15 AM. Enter counter-trade at 9:20 AM as artificial opening price corrects. Target: ${anomaly.priceDeviation}% reversion.`;
            risk = `Stop-Loss at ₹${(price * (1 + histVol / 100 / 20)).toFixed(2)}. Pre-open wash trades in penny stocks carry illiquidity risk; use small position sizes.`;
            break;
        case 'momentum_ignition':
            profitIdea = `Buy the dip at the SL-hunt bottom. Institutional reversal within ${anomaly.recoveryTimeMs}ms confirms the hunt. Enter Long at ₹${(price * (1 - parseFloat(anomaly.huntDepthPct) / 100)).toFixed(2)}.`;
            risk = `Stop-Loss at ₹${(price * (1 - parseFloat(anomaly.huntDepthPct) / 100 - atr / price)).toFixed(2)} (below hunt bottom by 1x ATR). Do not chase if recovery already started.`;
            break;
        default:
            profitIdea = 'No specific strategy identified for this anomaly type.';
            risk = `Default SL: ₹${(price - atr * 2).toFixed(2)} (2x ATR below current price).`;
    }

    return {
        mathematicalAnalysis: `${artificialPct}% of total traded volume (${(anomaly.totalVolume || 0).toLocaleString()} shares) was identified as artificial. This suggests approximately ${Math.round((anomaly.totalVolume || 0) * artificialPct / 100).toLocaleString()} shares were part of the manipulation scheme.`,
        profitIdea,
        riskMitigation: risk,
        fibLevels: { fib236, fib382, fib500, fib618 },
        historicalVolatility: histVol,
        atr,
    };
}

export function mapToSEBIOverlay(anomalies) {
    return SEBI_MILESTONES.map(milestone => {
        const nearbyAnomalies = anomalies.filter(a => {
            const diff = Math.abs(new Date(a.date) - new Date(milestone.date));
            return diff < 30 * 24 * 60 * 60 * 1000;
        });
        return {
            ...milestone,
            nearbyAnomalyCount: nearbyAnomalies.length,
            preBandViolations: nearbyAnomalies.filter(a =>
                parseFloat(a.artificialVolPct) > 30
            ).length,
        };
    });
}

export const STRATEGY_LABELS = {
    circular_trading: 'Circular Trading',
    expiry_pump: 'Expiry Pump',
    finfluencer_spike: 'Finfluencer P&D',
    layering_spoofing: 'Layering / Spoofing',
    preopen_wash: 'Pre-Open Wash',
    momentum_ignition: 'HFT Momentum',
};

export const STRATEGY_COLORS = {
    circular_trading: '#dc2626',
    expiry_pump: '#f59e0b',
    finfluencer_spike: '#ec4899',
    layering_spoofing: '#6366f1',
    preopen_wash: '#8b5cf6',
    momentum_ignition: '#ef4444',
};
