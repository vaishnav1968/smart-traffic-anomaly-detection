// Web Worker for background data processing
// Runs heavy detection and filtering off the main thread

import { generateMarketData } from '../data/generateMarketData';
import { filterAnomalies, computeIntensityIndex, computeStats, mapToSEBIOverlay } from '../engine/detectionEngine';

let cachedData = null;

self.onmessage = function (e) {
    const { action, payload } = e.data;

    switch (action) {
        case 'INIT': {
            cachedData = generateMarketData(payload?.seed || 42);
            const stats = computeStats(cachedData.anomalies);
            const intensityIndex = computeIntensityIndex(cachedData.anomalies);
            const sebiOverlay = mapToSEBIOverlay(cachedData.anomalies);
            self.postMessage({
                action: 'INIT_COMPLETE',
                payload: {
                    stocks: cachedData.stocks,
                    anomalies: cachedData.anomalies,
                    stats,
                    intensityIndex,
                    sebiOverlay,
                    tradingDayCount: cachedData.tradingDays.length,
                },
            });
            break;
        }

        case 'FILTER': {
            if (!cachedData) return;
            const filtered = filterAnomalies(cachedData.anomalies, payload || {});
            const stats = computeStats(filtered);
            const intensityIndex = computeIntensityIndex(filtered);
            self.postMessage({
                action: 'FILTER_COMPLETE',
                payload: { anomalies: filtered, stats, intensityIndex },
            });
            break;
        }

        case 'GET_STOCK_DATA': {
            if (!cachedData) return;
            const stockData = cachedData.stockData[payload.symbol];
            if (stockData) {
                let data = stockData.data;
                if (payload.dateRange) {
                    const [start, end] = payload.dateRange;
                    data = data.filter(d => d.date >= start && d.date <= end);
                }
                self.postMessage({
                    action: 'STOCK_DATA',
                    payload: { symbol: payload.symbol, data, info: { symbol: stockData.symbol, name: stockData.name, sector: stockData.sector, cap: stockData.cap } },
                });
            }
            break;
        }

        default:
            break;
    }
};
