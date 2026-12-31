import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import HistoryPage from './pages/HistoryPage';
import AnalyticsPage from './pages/AnalyticsPage';
import IncomePage from './pages/IncomePage';

export default function DhanModule() {
  return (
    <Layout>
      <Routes>
        <Route index element={<DashboardPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="income" element={<IncomePage />} />
        <Route path="*" element={<Navigate to="/dhan" replace />} />
      </Routes>
    </Layout>
  );
}
