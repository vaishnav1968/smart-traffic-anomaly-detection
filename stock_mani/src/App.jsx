import { MarketStoreProvider } from './hooks/useMarketStore';
import DashboardPage from './components/DashboardPage';

export default function App() {
  return (
    <MarketStoreProvider>
      <DashboardPage />
    </MarketStoreProvider>
  );
}
