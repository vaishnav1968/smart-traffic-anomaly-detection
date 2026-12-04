// Hook that bridges the Web Worker to React components
import { useEffect, useRef, useCallback } from 'react';
import { useMarketStore, useMarketDispatch } from './useMarketStore';
import { filterAnomalies, computeIntensityIndex, computeStats } from '../engine/detectionEngine';

export function useDetection() {
    const state = useMarketStore();
    const dispatch = useMarketDispatch();
    const workerRef = useRef(null);

    useEffect(() => {
        workerRef.current = new Worker(
            new URL('../workers/dataWorker.js', import.meta.url),
            { type: 'module' }
        );

        workerRef.current.onmessage = (e) => {
            const { action, payload } = e.data;
            switch (action) {
                case 'INIT_COMPLETE':
                    dispatch({ type: 'LOAD_DATA', payload });
                    break;
                case 'FILTER_COMPLETE':
                    dispatch({ type: 'SET_FILTERED_DATA', payload });
                    break;
                case 'STOCK_DATA':
                    dispatch({ type: 'SET_STOCK_DATA', payload });
                    break;
            }
        };

        workerRef.current.postMessage({ action: 'INIT', payload: { seed: 42 } });

        return () => workerRef.current?.terminate();
    }, [dispatch]);

    const applyFilters = useCallback((filters) => {
        if (workerRef.current) {
            workerRef.current.postMessage({ action: 'FILTER', payload: filters });
        }
    }, []);

    const getStockData = useCallback((symbol, dateRange) => {
        if (workerRef.current) {
            workerRef.current.postMessage({
                action: 'GET_STOCK_DATA',
                payload: { symbol, dateRange }
            });
        }
    }, []);

    // Client-side filtering for immediate UI updates (optimistic)
    const filterLocal = useCallback((filters) => {
        const filtered = filterAnomalies(state.anomalies, filters);
        const stats = computeStats(filtered);
        const intensityIndex = computeIntensityIndex(filtered);
        dispatch({ type: 'SET_FILTERED_DATA', payload: { anomalies: filtered, stats, intensityIndex } });
    }, [state.anomalies, dispatch]);

    return {
        ...state,
        applyFilters,
        getStockData,
        filterLocal,
        workerRef,
    };
}
