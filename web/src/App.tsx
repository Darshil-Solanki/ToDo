import { Route, Routes } from 'react-router-dom';

import { useAuth } from './auth/useAuth';
import { Shell } from './components/Shell';
import { LoginPage } from './pages/LoginPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { TasksPage } from './pages/TasksPage';

export function App() {
  return (
    <Routes>
      {/* Reachable without signing in, because the email link opens this page. */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}

function Home() {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <Shell>
        <p className="p-8 text-slate-500">Loading…</p>
      </Shell>
    );
  }
  return status === 'authenticated' ? <TasksPage /> : <LoginPage />;
}
