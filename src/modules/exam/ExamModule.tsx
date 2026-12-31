import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import SubjectsPage from './pages/SubjectsPage';
import AiCoachPage from './pages/AiCoachPage';

export default function ExamModule() {
  return (
    <Layout>
      <Routes>
        <Route index element={<DashboardPage />} />
        <Route path="subjects" element={<SubjectsPage />} />
        <Route path="ai-coach" element={<AiCoachPage />} />
        <Route path="*" element={<Navigate to="/exam" replace />} />
      </Routes>
    </Layout>
  );
}
