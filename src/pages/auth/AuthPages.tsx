import { useState } from 'react';
import type { FormEvent, PropsWithChildren } from 'react';
import { Alert, Button, Container, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { authApi } from '@/features/auth/authApi';
import {
  credentialsSchema,
  emailSchema,
  passwordSchema,
  tokenSchema,
} from '@/features/auth/authSchemas';
import { login, logout, useSessionStore } from '@/features/auth/session';
import { getApiErrorKey } from '@/shared/api/apiError';
import { useNotificationStore } from '@/shared/store/notificationStore';

type FormMode = 'login' | 'register' | 'resend' | 'forgot' | 'confirm' | 'reset';

function AuthLayout({ title, children }: PropsWithChildren<{ title: string }>) {
  const { t } = useTranslation();
  return (
    <Container maxWidth="xs">
      <Stack spacing={3} sx={{ minHeight: '100vh', justifyContent: 'center', py: 10 }}>
        <Typography variant="h4" component="h1">
          {title}
        </Typography>
        {children}
        <Button component={Link} to="/">
          {t('common.backToHome')}
        </Button>
      </Stack>
    </Container>
  );
}

export function AuthPage({ mode }: { mode: FormMode }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const status = useSessionStore((state) => state.status);
  const showNotification = useNotificationStore((state) => state.showNotification);

  const mailAction = mode === 'confirm' || mode === 'reset';
  const emailRequired = !mailAction;
  const passwordRequired = mode === 'login' || mode === 'register' || mode === 'reset';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState(() =>
    mailAction ? (new URLSearchParams(location.hash.slice(1)).get(mode) ?? '') : '',
  );
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [showValidation, setShowValidation] = useState(false);

  const emailInvalid = showValidation && emailRequired && !emailSchema.safeParse(email).success;
  const passwordInvalid =
    showValidation && passwordRequired && !passwordSchema.safeParse(password).success;
  const tokenInvalid = showValidation && mailAction && !tokenSchema.safeParse(token).success;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setErrorKey(null);
    setShowValidation(true);

    const emailResult = emailSchema.safeParse(email);
    const passwordResult = passwordSchema.safeParse(password);
    const tokenResult = tokenSchema.safeParse(token);
    if (
      (emailRequired && !emailResult.success) ||
      (passwordRequired && !passwordResult.success) ||
      (mailAction && !tokenResult.success)
    )
      return;

    setBusy(true);
    try {
      if (mode === 'login') {
        await login(credentialsSchema.parse({ email, password }));
        navigate('/profile', { replace: true });
        return;
      }

      if (mode === 'register') await authApi.register(credentialsSchema.parse({ email, password }));
      if (mode === 'resend') await authApi.resend(email.trim());
      if (mode === 'forgot') await authApi.forgot(email.trim());
      if (mode === 'confirm') await authApi.confirm(token);
      if (mode === 'reset') {
        await authApi.reset(token, password);
        // Password reset revokes the previous sessions on the server.
        await logout().catch(() => undefined);
      }

      if (mailAction) {
        showNotification(
          t(mode === 'confirm' ? 'auth.confirmSuccess' : 'auth.resetSuccess'),
          'success',
        );
        navigate('/auth/login', { replace: true }); // Removes the one-time token from the URL.
      } else {
        setSuccess(true);
        setPassword('');
      }
    } catch (error) {
      const key = getApiErrorKey(error);
      if (mode === 'login' && key === 'errors.forbidden') setErrorKey('auth.loginForbidden');
      else if (mode === 'login' && key === 'errors.unauthorized')
        setErrorKey('auth.invalidCredentials');
      else if (mode === 'register' && key === 'errors.conflict') setErrorKey('auth.emailExists');
      else if (mailAction && key === 'errors.badRequest') setErrorKey('auth.invalidToken');
      else setErrorKey(key);
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'login' && status === 'authenticated') return <Navigate to="/profile" replace />;

  return (
    <AuthLayout title={t(`auth.${mode}`)}>
      {success ? (
        <Stack spacing={2}>
          <Alert severity="success">
            {t(mode === 'register' ? 'auth.registerSuccess' : 'auth.mailSent')}
          </Alert>
          <Button component={Link} to="/auth/login">
            {t('auth.login')}
          </Button>
          {mode === 'register' && (
            <Button component={Link} to="/auth/resend">
              {t('auth.resend')}
            </Button>
          )}
        </Stack>
      ) : (
        <Stack component="form" spacing={2} noValidate onSubmit={(event) => void submit(event)}>
          {errorKey && <Alert severity="error">{t(errorKey)}</Alert>}
          {emailRequired && (
            <TextField
              label={t('auth.email')}
              type="email"
              autoComplete="email"
              required
              value={email}
              disabled={busy}
              error={emailInvalid}
              helperText={emailInvalid ? t('auth.invalidEmail') : undefined}
              onChange={(event) => setEmail(event.target.value)}
            />
          )}
          {mailAction && (
            <TextField
              label={t('auth.token')}
              type="password"
              autoComplete="off"
              required
              value={token}
              disabled={busy}
              error={tokenInvalid}
              helperText={tokenInvalid ? t('auth.invalidToken') : t('auth.tokenHelp')}
              onChange={(event) => setToken(event.target.value.trim())}
            />
          )}
          {passwordRequired && (
            <TextField
              label={t('auth.password')}
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              value={password}
              disabled={busy}
              error={passwordInvalid}
              helperText={passwordInvalid ? t('auth.invalidPassword') : undefined}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
          <Button
            type="submit"
            variant="contained"
            disabled={busy || (mode === 'login' && status === 'checking')}
          >
            {busy ? t('common.loading') : t(`auth.${mode}`)}
          </Button>
        </Stack>
      )}
      {!success && (
        <Stack spacing={1}>
          {mode !== 'login' && (
            <Button component={Link} to="/auth/login">
              {t('auth.login')}
            </Button>
          )}
          {mode === 'login' && (
            <Button component={Link} to="/auth/register">
              {t('auth.register')}
            </Button>
          )}
          {(mode === 'login' || mode === 'reset') && (
            <Button component={Link} to="/auth/forgot">
              {t('auth.forgot')}
            </Button>
          )}
          {(mode === 'login' || mode === 'register' || mode === 'confirm') && (
            <Button component={Link} to="/auth/resend">
              {t('auth.resend')}
            </Button>
          )}
        </Stack>
      )}
    </AuthLayout>
  );
}

export function ProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profile = useSessionStore((state) => state.profile);
  const showNotification = useNotificationStore((state) => state.showNotification);
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await logout();
      showNotification(t('auth.loggedOut'), 'success');
    } catch {
      showNotification(t('auth.logoutFailed'), 'warning');
    } finally {
      navigate('/auth/login', { replace: true });
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('auth.profile')}>
      <Button variant="contained" href="/player">
        {t('player.title')}
      </Button>
      <Typography>{profile?.email}</Typography>
      <Typography>{profile ? t(`auth.roles.${profile.role}`) : ''}</Typography>
      {profile?.role === 'Artist' && (
        <Button component={Link} to="/artist">
          {t('auth.artistArea')}
        </Button>
      )}
      {(profile?.role === 'Admin' || profile?.role === 'Moderator') && (
        <Button component={Link} to="/moderator">
          {t('auth.moderatorArea')}
        </Button>
      )}
      {profile?.role === 'Admin' && (
        <Button component={Link} to="/admin">
          {t('auth.adminArea')}
        </Button>
      )}
      <Button variant="outlined" disabled={busy} onClick={() => void signOut()}>
        {t('auth.logout')}
      </Button>
    </AuthLayout>
  );
}

export function RolePage({ name }: { name: 'artistArea' | 'moderatorArea' | 'adminArea' }) {
  const { t } = useTranslation();
  return (
    <AuthLayout title={t(`auth.${name}`)}>
      <Typography>{t('home.development')}</Typography>
      <Button component={Link} to="/profile">
        {t('auth.profile')}
      </Button>
    </AuthLayout>
  );
}
