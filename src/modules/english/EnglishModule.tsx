import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import EnglishLayout from './components/EnglishLayout';
import FloatingDock from './components/FloatingDock';
import FloatingAiOrb from './components/home/FloatingAiOrb';
import Footer from './components/Footer';

import HomePage from './pages/HomePage';
import LessonsPage from './pages/LessonsPage';
import TopicsPage from './pages/TopicsPage';
import LessonDetailPage from './pages/LessonDetailPage';
import NotesPage from './pages/NotesPage';
import LeaderboardPage from './pages/LeaderboardPage';

import AdminLayout from './components/admin/AdminLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminCategoriesPage from './pages/admin/AdminCategoriesPage';
import NewLessonPage from './pages/admin/NewLessonPage';
import EditLessonPage from './pages/admin/EditLessonPage';
import AdminStudentsPage from './pages/admin/AdminStudentsPage';
import AdminStudentProgressPage from './pages/admin/AdminStudentProgressPage';
import AdminAdminsPage from './pages/admin/AdminAdminsPage';
import AdminHistoryPage from './pages/admin/AdminHistoryPage';

function StudentOnly({ children }: { children: React.ReactElement }) {
  const { isAdmin } = useAuth();
  if (isAdmin) return <Navigate to="/english/admin" replace />;
  return children;
}

export default function EnglishModule() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/english/admin');

  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (isAdminRoute) {
    return (
      <Routes>
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="lessons/new" element={<NewLessonPage />} />
          <Route path="lessons/:id/edit" element={<EditLessonPage />} />
          <Route path="students" element={<AdminStudentsPage />} />
          <Route path="progress" element={<AdminStudentProgressPage />} />
          <Route path="admins" element={<AdminAdminsPage />} />
          <Route path="history" element={<AdminHistoryPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/english/admin" replace />} />
      </Routes>
    );
  }

  return (
    <div className="english-theme">
      <EnglishLayout>
        <Routes>
          <Route index element={<StudentOnly><HomePage /></StudentOnly>} />
          <Route path="lessons" element={<StudentOnly><LessonsPage /></StudentOnly>} />
          <Route path="topics" element={<StudentOnly><TopicsPage /></StudentOnly>} />
          <Route path="lessons/:id" element={<StudentOnly><LessonDetailPage /></StudentOnly>} />
          <Route path="topics/:id" element={<StudentOnly><LessonDetailPage /></StudentOnly>} />
          <Route path="notes" element={<StudentOnly><NotesPage /></StudentOnly>} />
          <Route path="leaderboard" element={<StudentOnly><LeaderboardPage /></StudentOnly>} />
          <Route path="*" element={<Navigate to="/english" replace />} />
        </Routes>
        <Footer />
      </EnglishLayout>

      <FloatingAiOrb />
      <FloatingDock />
    </div>
  );
}
