// Custom hook-based global store for market data state management
import { createContext, useContext, useReducer, useCallback } from 'react';

const MarketStoreContext = createContext(null);
const MarketDispatchContext = createContext(null);

const initialState = {
    // Data
    stocks: [],
    anomalies: [],
    filteredAnomalies: [],
    stats: null,
    intensityIndex: [],
    sebiOverlay: [],
    stockData: null,
    tradingDayCount: 0,
    loading: true,

    // Filters
    filters: {
        dateRange: ['2022-01-01', '2026-02-28'],
        strategy: 'all',
        cap: 'all',
        stock: null,
        severity: null,
    },

    // UI State
    selectedAnomaly: null,
    activeTab: 'overview',
    showContrarianLedger: false,
};

function marketReducer(state, action) {
    switch (action.type) {
        case 'SET_LOADING':
            return { ...state, loading: action.payload };

        case 'LOAD_DATA':
            return {
                ...state,
                stocks: action.payload.stocks,
                anomalies: action.payload.anomalies,
                filteredAnomalies: action.payload.anomalies,
                stats: action.payload.stats,
                intensityIndex: action.payload.intensityIndex,
                sebiOverlay: action.payload.sebiOverlay,
                tradingDayCount: action.payload.tradingDayCount,
                loading: false,
            };

        case 'SET_FILTERED_DATA':
            return {
                ...state,
                filteredAnomalies: action.payload.anomalies,
                stats: action.payload.stats,
                intensityIndex: action.payload.intensityIndex,
            };

        case 'SET_DATE_RANGE':
            return {
                ...state,
                filters: { ...state.filters, dateRange: action.payload },
            };

        case 'SET_STRATEGY_FILTER':
            return {
                ...state,
                filters: { ...state.filters, strategy: action.payload },
            };

        case 'SET_MARKET_CAP':
            return {
                ...state,
                filters: { ...state.filters, cap: action.payload },
            };

        case 'SET_STOCK':
            return {
                ...state,
                filters: { ...state.filters, stock: action.payload },
            };

        case 'SET_SEVERITY':
            return {
                ...state,
                filters: { ...state.filters, severity: action.payload },
            };

        case 'SET_SELECTED_ANOMALY':
            return {
                ...state,
                selectedAnomaly: action.payload,
                showContrarianLedger: action.payload !== null,
            };

        case 'SET_ACTIVE_TAB':
            return { ...state, activeTab: action.payload };

        case 'SET_STOCK_DATA':
            return { ...state, stockData: action.payload };

        case 'CLOSE_LEDGER':
            return { ...state, showContrarianLedger: false, selectedAnomaly: null };

        default:
            return state;
    }
}

export function MarketStoreProvider({ children }) {
    const [state, dispatch] = useReducer(marketReducer, initialState);
    return (
        <MarketStoreContext.Provider value={state}>
            <MarketDispatchContext.Provider value={dispatch}>
                {children}
            </MarketDispatchContext.Provider>
        </MarketStoreContext.Provider>
    );
}

export function useMarketStore() {
    const ctx = useContext(MarketStoreContext);
    if (!ctx) throw new Error('useMarketStore must be used within MarketStoreProvider');
    return ctx;
}

export function useMarketDispatch() {
    const ctx = useContext(MarketDispatchContext);
    if (!ctx) throw new Error('useMarketDispatch must be used within MarketStoreProvider');
    return ctx;
}

// Convenience hook for dispatching filter actions with the web worker
export function useFilterActions(workerRef) {
    const dispatch = useMarketDispatch();

    const setDateRange = useCallback((range) => {
        dispatch({ type: 'SET_DATE_RANGE', payload: range });
        workerRef.current?.postMessage({ action: 'FILTER', payload: { dateRange: range } });
    }, [dispatch, workerRef]);

    const setStrategy = useCallback((strategy) => {
        dispatch({ type: 'SET_STRATEGY_FILTER', payload: strategy });
    }, [dispatch]);

    const setMarketCap = useCallback((cap) => {
        dispatch({ type: 'SET_MARKET_CAP', payload: cap });
    }, [dispatch]);

    const setStock = useCallback((stock) => {
        dispatch({ type: 'SET_STOCK', payload: stock });
    }, [dispatch]);

    const selectAnomaly = useCallback((anomaly) => {
        dispatch({ type: 'SET_SELECTED_ANOMALY', payload: anomaly });
    }, [dispatch]);

    const closeLedger = useCallback(() => {
        dispatch({ type: 'CLOSE_LEDGER' });
    }, [dispatch]);

    return { setDateRange, setStrategy, setMarketCap, setStock, selectAnomaly, closeLedger };
}
