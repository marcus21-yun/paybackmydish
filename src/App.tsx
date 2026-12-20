import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ScanPage from './pages/ScanPage';
import HistoryPage from './pages/HistoryPage';
import DisputePage from './pages/DisputePage';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/scan" replace />} />
          <Route path="/scan" element={<ScanPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/dispute" element={<DisputePage />} />
          <Route path="*" element={<Navigate to="/scan" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
