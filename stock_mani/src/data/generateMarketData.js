// Deterministic seeded random number generator
function mulberry32(seed) {
    return function () {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

const STOCKS = [
    { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy', cap: 'bluechip', basePrice: 2400 },
    { symbol: 'TCS', name: 'Tata Consultancy', sector: 'IT', cap: 'bluechip', basePrice: 3500 },
    { symbol: 'HDFCBANK', name: 'HDFC Bank', sector: 'Banking', cap: 'bluechip', basePrice: 1500 },
    { symbol: 'INFY', name: 'Infosys', sector: 'IT', cap: 'bluechip', basePrice: 1400 },
    { symbol: 'ICICIBANK', name: 'ICICI Bank', sector: 'Banking', cap: 'bluechip', basePrice: 950 },
    { symbol: 'SBIN', name: 'State Bank of India', sector: 'Banking', cap: 'bluechip', basePrice: 620 },
    { symbol: 'BHARTIARTL', name: 'Bharti Airtel', sector: 'Telecom', cap: 'bluechip', basePrice: 850 },
    { symbol: 'ITC', name: 'ITC Ltd', sector: 'FMCG', cap: 'bluechip', basePrice: 440 },
    { symbol: 'KOTAKBANK', name: 'Kotak Bank', sector: 'Banking', cap: 'bluechip', basePrice: 1750 },
    { symbol: 'LT', name: 'Larsen & Toubro', sector: 'Infrastructure', cap: 'bluechip', basePrice: 2200 },
    { symbol: 'AXISBANK', name: 'Axis Bank', sector: 'Banking', cap: 'bluechip', basePrice: 1050 },
    { symbol: 'BAJFINANCE', name: 'Bajaj Finance', sector: 'NBFC', cap: 'bluechip', basePrice: 6800 },
    { symbol: 'TATAMOTORS', name: 'Tata Motors', sector: 'Auto', cap: 'midcap', basePrice: 620 },
    { symbol: 'ADANIENT', name: 'Adani Enterprises', sector: 'Conglomerate', cap: 'midcap', basePrice: 2500 },
    { symbol: 'ZOMATO', name: 'Zomato', sector: 'Tech', cap: 'midcap', basePrice: 180 },
    { symbol: 'IRCTC', name: 'IRCTC', sector: 'Travel', cap: 'midcap', basePrice: 700 },
    { symbol: 'POLYCAB', name: 'Polycab India', sector: 'Electricals', cap: 'midcap', basePrice: 5200 },
    { symbol: 'TRENT', name: 'Trent Ltd', sector: 'Retail', cap: 'midcap', basePrice: 4200 },
    { symbol: 'PERSISTENT', name: 'Persistent Systems', sector: 'IT', cap: 'midcap', basePrice: 4500 },
    { symbol: 'COFORGE', name: 'Coforge', sector: 'IT', cap: 'midcap', basePrice: 5300 },
    { symbol: 'DIXON', name: 'Dixon Technologies', sector: 'Electronics', cap: 'midcap', basePrice: 5000 },
    { symbol: 'ABFRL', name: 'Aditya Birla Fashion', sector: 'Retail', cap: 'midcap', basePrice: 220 },
    { symbol: 'BEL', name: 'Bharat Electronics', sector: 'Defence', cap: 'midcap', basePrice: 180 },
    { symbol: 'HAL', name: 'Hindustan Aero', sector: 'Defence', cap: 'midcap', basePrice: 3200 },
    { symbol: 'SUZLON', name: 'Suzlon Energy', sector: 'Energy', cap: 'smallcap', basePrice: 42 },
    { symbol: 'YESBANK', name: 'Yes Bank', sector: 'Banking', cap: 'smallcap', basePrice: 22 },
    { symbol: 'IRFC', name: 'IRFC', sector: 'NBFC', cap: 'smallcap', basePrice: 145 },
    { symbol: 'RPOWER', name: 'Reliance Power', sector: 'Energy', cap: 'penny', basePrice: 28 },
    { symbol: 'GMRINFRA', name: 'GMR Infra', sector: 'Infrastructure', cap: 'penny', basePrice: 60 },
    { symbol: 'IFCI', name: 'IFCI Ltd', sector: 'NBFC', cap: 'penny', basePrice: 48 },
    { symbol: 'JPPOWER', name: 'JP Power', sector: 'Power', cap: 'penny', basePrice: 18 },
    { symbol: 'JPASSOCIAT', name: 'JP Associates', sector: 'Infrastructure', cap: 'penny', basePrice: 12 },
    { symbol: 'GTLINFRA', name: 'GTL Infra', sector: 'Telecom', cap: 'penny', basePrice: 2 },
    { symbol: 'UNITECH', name: 'Unitech Ltd', sector: 'Realty', cap: 'penny', basePrice: 8 },
    { symbol: 'NIFTY', name: 'Nifty 50 Index', sector: 'Index', cap: 'index', basePrice: 17500 },
    { symbol: 'BANKNIFTY', name: 'Bank Nifty Index', sector: 'Index', cap: 'index', basePrice: 40000 },
];

const CLIENT_IDS = [
    'CL-MUM-0891', 'CL-DEL-1204', 'CL-BLR-0553', 'CL-CHN-0776',
    'CL-HYD-0312', 'CL-KOL-0945', 'CL-PUN-0687', 'CL-AHM-0123',
    'CL-MUM-1567', 'CL-DEL-0234', 'CL-BLR-0890', 'CL-CHN-1122',
    'CL-HYD-0456', 'CL-KOL-0789', 'CL-PUN-1345', 'CL-AHM-0678',
];

const PAN_ENTITIES = [
    { pan: 'AABCP1234E', name: 'Apex Trading Group' },
    { pan: 'BBRCP5678F', name: 'Bull Run Capital' },
    { pan: 'CCRCP9012G', name: 'Crescent Holdings' },
    { pan: 'DDRCP3456H', name: 'Diamond Ventures' },
    { pan: 'EERCP7890I', name: 'Eagle Eye Investments' },
];

const FINFLUENCERS = [
    { handle: '@StockGuru_IN', followers: 1200000, platform: 'Twitter' },
    { handle: '@BullishBhaiya', followers: 850000, platform: 'YouTube' },
    { handle: '@NiftyNerd42', followers: 640000, platform: 'Telegram' },
    { handle: '@PennyKing_NSE', followers: 420000, platform: 'Instagram' },
    { handle: '@OptionsOracle', followers: 980000, platform: 'Twitter' },
];

function isWeekday(date) {
    const d = date.getDay();
    return d !== 0 && d !== 6;
}

function isThursday(date) {
    return date.getDay() === 4;
}

function isLastThursday(date) {
    if (!isThursday(date)) return false;
    const next = new Date(date);
    next.setDate(next.getDate() + 7);
    return next.getMonth() !== date.getMonth();
}

function isPreOpenWindow(h, m) {
    return h === 9 && m >= 0 && m <= 8;
}

function generateTradingDays(startYear, endYear) {
    const days = [];
    const start = new Date(startYear, 0, 1);
    const end = new Date(endYear, 11, 31);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        if (isWeekday(d)) {
            days.push(new Date(d));
        }
    }
    return days;
}

export function generateMarketData(seed = 42) {
    const rng = mulberry32(seed);
    const tradingDays = generateTradingDays(2022, 2026);
    const stockData = {};
    const anomalies = [];
    let anomalyId = 0;

    STOCKS.forEach(stock => {
        let price = stock.basePrice;
        const dailyData = [];
        const volatility = stock.cap === 'penny' ? 0.06 : stock.cap === 'smallcap' ? 0.04 : stock.cap === 'midcap' ? 0.025 : 0.015;

        tradingDays.forEach((date, dayIdx) => {
            const drift = (rng() - 0.5) * 2 * volatility;
            const open = price;
            const high = open * (1 + Math.abs(rng() * volatility));
            const low = open * (1 - Math.abs(rng() * volatility));
            const close = open * (1 + drift);
            const baseVolume = stock.cap === 'penny' ? 500000 + rng() * 2000000 :
                stock.cap === 'smallcap' ? 2000000 + rng() * 5000000 :
                    stock.cap === 'midcap' ? 3000000 + rng() * 8000000 :
                        5000000 + rng() * 15000000;
            let volume = Math.round(baseVolume);
            let artificialVolume = 0;
            const dateStr = date.toISOString().split('T')[0];

            // === ANOMALY INJECTIONS ===

            // 1. Circular Trading – recurring for penny/smallcap stocks periodically
            if ((stock.cap === 'penny' || stock.cap === 'smallcap') && dayIdx % 45 === 0 && rng() > 0.4) {
                const circularVol = Math.round(volume * (0.3 + rng() * 0.4));
                artificialVolume += circularVol;
                volume += circularVol;
                const participants = [];
                const numParticipants = 3 + Math.floor(rng() * 3);
                for (let i = 0; i < numParticipants; i++) {
                    participants.push(CLIENT_IDS[Math.floor(rng() * CLIENT_IDS.length)]);
                }
                anomalies.push({
                    id: `A-${++anomalyId}`,
                    type: 'circular_trading',
                    label: 'Circular Trading Loop',
                    date: dateStr,
                    stock: stock.symbol,
                    stockName: stock.name,
                    cap: stock.cap,
                    severity: circularVol / volume > 0.5 ? 'critical' : 'high',
                    artificialVolPct: ((circularVol / volume) * 100).toFixed(1),
                    totalVolume: volume,
                    artificialVolume: circularVol,
                    participants,
                    nboChange: 0,
                    description: `Synchronized buy/sell loop detected among ${numParticipants} client IDs with zero change in Net Beneficial Ownership.`,
                    price: +close.toFixed(2),
                });
            }

            // 2. Expiry Pump – on expiry Thursdays for index stocks
            if ((stock.symbol === 'NIFTY' || stock.symbol === 'BANKNIFTY') && isLastThursday(date) && rng() > 0.3) {
                const pumpVol = Math.round(volume * (0.2 + rng() * 0.35));
                artificialVolume += pumpVol;
                volume += pumpVol;
                anomalies.push({
                    id: `A-${++anomalyId}`,
                    type: 'expiry_pump',
                    label: 'Expiry Day Pump',
                    date: dateStr,
                    stock: stock.symbol,
                    stockName: stock.name,
                    cap: stock.cap,
                    severity: 'high',
                    artificialVolPct: ((pumpVol / volume) * 100).toFixed(1),
                    totalVolume: volume,
                    artificialVolume: pumpVol,
                    premiumInflation: (rng() * 15 + 5).toFixed(1),
                    description: `Aggressive buy-side pressure above LTP detected in the last 30 minutes, inflating option premiums by ~${(rng() * 15 + 5).toFixed(1)}%.`,
                    price: +close.toFixed(2),
                });
            }

            // 3. Finfluencer Spike – small/midcap stocks
            if ((stock.cap === 'smallcap' || stock.cap === 'penny') && dayIdx % 60 === 15 && rng() > 0.35) {
                const spikeVol = Math.round(volume * (0.5 + rng() * 1.5));
                artificialVolume += spikeVol;
                volume += spikeVol;
                const influencer = FINFLUENCERS[Math.floor(rng() * FINFLUENCERS.length)];
                anomalies.push({
                    id: `A-${++anomalyId}`,
                    type: 'finfluencer_spike',
                    label: 'Finfluencer Pump & Dump',
                    date: dateStr,
                    stock: stock.symbol,
                    stockName: stock.name,
                    cap: stock.cap,
                    severity: 'critical',
                    artificialVolPct: ((spikeVol / volume) * 100).toFixed(1),
                    totalVolume: volume,
                    artificialVolume: spikeVol,
                    influencer: influencer.handle,
                    platform: influencer.platform,
                    followers: influencer.followers,
                    sentimentSpike: (80 + rng() * 20).toFixed(0),
                    exitLiquidity: (spikeVol * 0.7).toFixed(0),
                    description: `Volume surged ${((spikeVol / (volume - spikeVol)) * 100).toFixed(0)}% following recommendation by ${influencer.handle} (${(influencer.followers / 1000).toFixed(0)}K followers). Exit liquidity phase detected.`,
                    price: +close.toFixed(2),
                });
            }

            // 4. Layering/Spoofing – blue chip stocks during volatile days
            if (stock.cap === 'bluechip' && dayIdx % 30 === 7 && rng() > 0.5) {
                const cancelRatio = 85 + rng() * 13;
                const spoofedDepth = (rng() * 40 + 20).toFixed(1);
                anomalies.push({
                    id: `A-${++anomalyId}`,
                    type: 'layering_spoofing',
                    label: 'Layering / Spoofing',
                    date: dateStr,
                    stock: stock.symbol,
                    stockName: stock.name,
                    cap: stock.cap,
                    severity: cancelRatio > 95 ? 'critical' : 'high',
                    cancelToTradeRatio: cancelRatio.toFixed(1),
                    spoofedDepthPct: spoofedDepth,
                    ordersPlaced: Math.round(500 + rng() * 2000),
                    ordersExecuted: Math.round(10 + rng() * 50),
                    description: `${cancelRatio.toFixed(1)}% order cancellation rate in top 5 bid levels. ${spoofedDepth}% of visible market depth was spoofed.`,
                    price: +close.toFixed(2),
                    totalVolume: volume,
                    artificialVolPct: spoofedDepth,
                });
            }

            // 5. Pre-Open Wash Trades – penny stocks
            if (stock.cap === 'penny' && dayIdx % 35 === 0 && rng() > 0.45) {
                const entity = PAN_ENTITIES[Math.floor(rng() * PAN_ENTITIES.length)];
                const washVol = Math.round(volume * (0.15 + rng() * 0.3));
                artificialVolume += washVol;
                anomalies.push({
                    id: `A-${++anomalyId}`,
                    type: 'preopen_wash',
                    label: 'Pre-Open Wash Trade',
                    date: dateStr,
                    stock: stock.symbol,
                    stockName: stock.name,
                    cap: stock.cap,
                    severity: 'high',
                    artificialVolPct: ((washVol / volume) * 100).toFixed(1),
                    totalVolume: volume,
                    artificialVolume: washVol,
                    entity: entity.name,
                    pan: entity.pan,
                    priceDeviation: (rng() * 8 + 2).toFixed(1),
                    description: `Self-matching trades by ${entity.name} (${entity.pan}) during 9:00-9:08 AM set artificial opening price, deviating ${(rng() * 8 + 2).toFixed(1)}% from fair value.`,
                    price: +close.toFixed(2),
                });
            }

            // 6. HFT Momentum Ignition – mid/bluechip stocks
            if ((stock.cap === 'bluechip' || stock.cap === 'midcap') && dayIdx % 50 === 20 && rng() > 0.45) {
                const huntDepth = (rng() * 3 + 1).toFixed(2);
                const recoveryMs = Math.round(200 + rng() * 800);
                anomalies.push({
                    id: `A-${++anomalyId}`,
                    type: 'momentum_ignition',
                    label: 'HFT Stop-Loss Hunt',
                    date: dateStr,
                    stock: stock.symbol,
                    stockName: stock.name,
                    cap: stock.cap,
                    severity: 'critical',
                    huntDepthPct: huntDepth,
                    recoveryTimeMs: recoveryMs,
                    retailSLsTriggered: Math.round(500 + rng() * 3000),
                    institutionalReversal: true,
                    description: `Rapid-fire sell orders pushed price down ${huntDepth}% triggering ~${Math.round(500 + rng() * 3000)} retail stop-losses, followed by institutional reversal within ${recoveryMs}ms.`,
                    price: +close.toFixed(2),
                    totalVolume: volume,
                    artificialVolPct: (rng() * 20 + 10).toFixed(1),
                });
            }

            dailyData.push({
                date: dateStr,
                timestamp: date.getTime(),
                open: +open.toFixed(2),
                high: +high.toFixed(2),
                low: +low.toFixed(2),
                close: +close.toFixed(2),
                volume,
                artificialVolume,
                price: +close.toFixed(2),
            });

            price = close;
            if (price < 1) price = 1;
        });

        stockData[stock.symbol] = {
            ...stock,
            data: dailyData,
        };
    });

    return { stocks: STOCKS, stockData, anomalies, tradingDays: tradingDays.map(d => d.toISOString().split('T')[0]) };
}

// SEBI Regulatory Milestones
export const SEBI_MILESTONES = [
    { date: '2022-04-01', label: 'SEBI Peak Margin Rules Phase 4', type: 'regulation' },
    { date: '2022-07-01', label: 'T+1 Settlement begins (phased)', type: 'regulation' },
    { date: '2023-01-27', label: 'Adani Short-Seller Report', type: 'event' },
    { date: '2023-04-01', label: 'SEBI Algo Trading Framework Draft', type: 'regulation' },
    { date: '2023-07-01', label: 'SEBI finfluencer regulations proposed', type: 'regulation' },
    { date: '2023-10-01', label: 'Options lot size increase', type: 'regulation' },
    { date: '2024-01-01', label: 'T+1 Settlement fully operational', type: 'regulation' },
    { date: '2024-04-01', label: 'SEBI LODR Amendments', type: 'regulation' },
    { date: '2024-10-01', label: 'SEBI Derivatives Expiry Reduction', type: 'regulation' },
    { date: '2025-01-01', label: 'SEBI HFT Colocation Audit', type: 'regulation' },
    { date: '2025-06-01', label: 'SEBI Price Band Revision', type: 'regulation' },
    { date: '2025-10-01', label: 'SEBI Technical Glitch Thresholds v2', type: 'regulation' },
    { date: '2026-01-01', label: 'SEBI Algo-ID Regulation 2026', type: 'regulation' },
    { date: '2026-02-01', label: 'SEBI Social Media Advisory Rules', type: 'regulation' },
];

export { STOCKS, CLIENT_IDS, PAN_ENTITIES, FINFLUENCERS };
