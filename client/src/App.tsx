import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import ImpulseGuard from './pages/ImpulseGuard';
import RegretMeter from './pages/RegretMeter';
import Subscriptions from './pages/Subscriptions';
import Insights from './pages/Insights';
import Settings from './pages/Settings';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="impulse-guard" element={<ImpulseGuard />} />
          <Route path="regret" element={<RegretMeter />} />
          <Route path="subscriptions" element={<Subscriptions />} />
          <Route path="insights" element={<Insights />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
