import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import SpaceShell from './components/SpaceShell';
import AuthPage from './pages/AuthPage';
import SpaceHubPage from './pages/SpaceHubPage';
import ProfilePage from './pages/ProfilePage';
import SankalpModule from './modules/sankalp/SankalpModule';
import EnglishModule from './modules/english/EnglishModule';
import ExamModule from './modules/exam/ExamModule';
import DhanModule from './modules/dhan/DhanModule';

function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="surface-panel px-6 py-4 text-xs font-semibold muted-text">
          Loading Space...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <SpaceShell>
      <Routes>
        <Route path="/" element={<SpaceHubPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/sankalp/*" element={<SankalpModule />} />
        <Route path="/english/*" element={<EnglishModule />} />
        <Route path="/exam/*" element={<ExamModule />} />
        <Route path="/dhan/*" element={<DhanModule />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SpaceShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AuthGate />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
