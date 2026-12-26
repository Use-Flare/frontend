import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';

import { RequireSession } from '@/features/auth/RequireSession';
import { restoreSession } from '@/features/auth/session';
import { AuthPage, ProfilePage, RolePage } from '@/pages/auth/AuthPages';
import { PlayerPage } from '@/pages/player/PlayerPage';
import { HomePage } from '@/pages/home/HomePage';
import { NotFoundPage } from '@/pages/not-found/NotFoundPage';

function HomeEntry() {
  const { hash } = useLocation();
  const params = new URLSearchParams(hash.slice(1));
  if (params.has('confirm')) return <AuthPage key={hash} mode="confirm" />;
  if (params.has('reset')) return <AuthPage key={hash} mode="reset" />;
  return <HomePage />;
}

export function AppRouter() {
  useEffect(() => {
    void restoreSession();
  }, []);

  return (
    <Routes>
      <Route path="/" element={<HomeEntry />} />
      <Route path="/auth/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/auth/register" element={<AuthPage key="register" mode="register" />} />
      <Route path="/auth/resend" element={<AuthPage key="resend" mode="resend" />} />
      <Route path="/auth/forgot" element={<AuthPage key="forgot" mode="forgot" />} />
      <Route path="/auth/confirm" element={<AuthPage key="confirm" mode="confirm" />} />
      <Route path="/auth/reset" element={<AuthPage key="reset" mode="reset" />} />
      <Route element={<RequireSession />}>
        <Route path="/player" element={<PlayerPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
      <Route element={<RequireSession roles={['Artist']} />}>
        <Route path="/artist" element={<RolePage name="artistArea" />} />
      </Route>
      <Route element={<RequireSession roles={['Moderator', 'Admin']} />}>
        <Route path="/moderator" element={<RolePage name="moderatorArea" />} />
      </Route>
      <Route element={<RequireSession roles={['Admin']} />}>
        <Route path="/admin" element={<RolePage name="adminArea" />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
