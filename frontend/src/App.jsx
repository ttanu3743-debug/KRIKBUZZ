import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import HomePage from './pages/HomePage.jsx';
import MatchesPage from './pages/MatchesPage.jsx';
import MatchDetailsPage from './pages/MatchDetailsPage.jsx';
import { LoginPage, SignupPage } from './pages/AuthPages.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { checkHealth } from './services/api.js';
import { AuthProvider } from './context/AuthContext.jsx';

export default function App() {
  const [healthState, setHealthState] = useState({
    loading: true,
    connected: false,
    data: null,
    status: null,
    latencyMs: null,
    error: null,
    checkedAt: null,
  });

  const [alerts, setAlerts] = useState([]);

  const pushAlert = useCallback((alert) => {
    setAlerts((prev) => {
      if (prev.some((a) => a.id === alert.id)) return prev;
      return [{ ...alert, read: false }, ...prev].slice(0, 20);
    });
  }, []);

  const markAllRead = useCallback(() => {
    setAlerts((prev) => prev.map((a) => (a.read ? a : { ...a, read: true })));
  }, []);

  const clearAlerts = useCallback(() => {
    setAlerts([]);
  }, []);

  const unreadCount = alerts.reduce((sum, a) => sum + (a.read ? 0 : 1), 0);

  const runHealthCheck = useCallback(async () => {
    setHealthState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const result = await checkHealth();
      setHealthState({
        loading: false,
        connected: result.data?.status === 'ok',
        data: result.data,
        status: result.status,
        latencyMs: result.latencyMs,
        error: null,
        checkedAt: new Date().toLocaleTimeString(),
      });
    } catch (err) {
      setHealthState({
        loading: false,
        connected: false,
        data: null,
        status: err.status || null,
        latencyMs: null,
        error: err.message || 'Unable to reach backend API',
        checkedAt: new Date().toLocaleTimeString(),
      });
    }
  }, []);

  useEffect(() => {
    runHealthCheck();
  }, [runHealthCheck]);

  return (
    <AuthProvider>
      <BrowserRouter>
        <Layout
          apiHealth={healthState}
          onRefreshHealth={runHealthCheck}
          alerts={alerts}
          unreadCount={unreadCount}
          onMarkAllRead={markAllRead}
          onClearAlerts={clearAlerts}
        >
          <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  healthState={healthState}
                  onRefreshHealth={runHealthCheck}
                  onPushAlert={pushAlert}
                />
              }
            />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/matches/:matchId" element={<MatchDetailsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AuthProvider>
  );
}
