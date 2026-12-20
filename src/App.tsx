import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import ScanPage from './pages/ScanPage';
import HistoryPage from './pages/HistoryPage';
import DisputePage from './pages/DisputePage';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/landing" element={<LandingPage />} />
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
