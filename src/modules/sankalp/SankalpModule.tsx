import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api } from './services/api';
import { SankalpOverviewResponse } from './types';
import Layout from './components/Layout';
import EditItemModal, { EditingTarget } from './components/EditItemModal';
import HomePage from './pages/HomePage';
import TrackPage from './pages/TrackPage';
import SankalpsPage from './pages/SankalpsPage';
import NotesPage from './pages/NotesPage';
import CategoriesPage from './pages/CategoriesPage';

export default function SankalpModule() {
  const [overview, setOverview] = useState<SankalpOverviewResponse | null>(null);
  const [editingTarget, setEditingTarget] = useState<EditingTarget | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshAll = useCallback(async () => {
    const res = await api.getSankalpsOverview();
    setOverview(res);
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    refreshAll().catch(() => {});
  }, [refreshAll]);

  const activeSankalps = (overview?.sankalps || []).filter((s) => s.status === 'ACTIVE');

  return (
    <Layout>
      <Routes>
        <Route index element={<HomePage />} />
        <Route path="track" element={<TrackPage />} />
        <Route
          path="sankalps"
          element={
            <SankalpsPage
              onEditTarget={setEditingTarget}
              onRefreshParent={refreshAll}
              refreshKey={refreshKey}
            />
          }
        />
        <Route path="notes" element={<NotesPage />} />
        <Route path="categories" element={<CategoriesPage onRefreshParent={refreshAll} />} />
        <Route path="*" element={<Navigate to="/sankalp" replace />} />
      </Routes>

      <EditItemModal
        target={editingTarget}
        activeSankalps={activeSankalps}
        onClose={() => setEditingTarget(null)}
        onSaveSankalp={async (id, payload) => {
          await api.updateSankalp(id, payload);
          await refreshAll();
        }}
        onSaveTask={async (id, payload) => {
          await api.updateTask(id, payload);
          await refreshAll();
        }}
      />
    </Layout>
  );
}
