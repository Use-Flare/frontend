import { AxiosError, AxiosHeaders } from 'axios';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/app/App';
import { renderWithProviders } from '@/tests/renderWithProviders';
import { useNotificationStore } from '@/shared/store/notificationStore';
import { authApi } from './authApi';
import { login, logout } from './session';
import type { Profile } from './authSchemas';

vi.mock('./authApi', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    confirm: vi.fn(),
    reset: vi.fn(),
    resend: vi.fn(),
    forgot: vi.fn(),
  },
}));

const profile: Profile = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'listener@example.org',
  role: 'Listener',
  blocked: false,
};
const credentials = { email: profile.email, password: 'TestPass123' };
const token = 'a'.repeat(64);

beforeEach(async () => {
  vi.mocked(authApi.logout).mockResolvedValue(undefined);
  await logout().catch(() => undefined);
  vi.resetAllMocks();
  vi.mocked(authApi.login).mockResolvedValue({
    accessToken: 'access',
    refreshToken: token,
    expiresIn: 900,
  });
  vi.mocked(authApi.me).mockResolvedValue(profile);
  vi.mocked(authApi.logout).mockResolvedValue(undefined);
  useNotificationStore.getState().hideNotification();
});

async function enterCredentials(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Електронна пошта/), credentials.email);
  await user.type(screen.getByLabelText(/^Пароль/), credentials.password);
}

describe('Auth flows', () => {
  it('redirects guests away from admin routes', async () => {
    renderWithProviders(<App />, { route: '/admin' });
    expect(await screen.findByRole('heading', { name: 'Увійти' })).toBeVisible();
  });

  it('validates registration before submitting, then sends credentials only', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/auth/register' });
    await user.click(screen.getByRole('button', { name: 'Зареєструватися' }));
    expect(screen.getByText('Введіть коректну електронну адресу.')).toBeVisible();
    expect(authApi.register).not.toHaveBeenCalled();
    await enterCredentials(user);
    await user.click(screen.getByRole('button', { name: 'Зареєструватися' }));
    expect(await screen.findByText(/Реєстрація прийнята/)).toBeVisible();
    expect(authApi.register).toHaveBeenCalledWith(credentials);
  });

  it('shows a localized error for login 403 without granting access', async () => {
    vi.mocked(authApi.login).mockRejectedValueOnce(
      new AxiosError('Forbidden', undefined, undefined, undefined, {
        status: 403,
        statusText: 'Forbidden',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() },
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/auth/login' });
    await enterCredentials(user);
    await user.click(screen.getByRole('button', { name: 'Увійти' }));
    expect(await screen.findByText(/Підтвердьте електронну пошту/)).toBeVisible();
    expect(authApi.me).not.toHaveBeenCalled();
  });

  it('signs in, displays the profile and signs out', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/auth/login' });
    await enterCredentials(user);
    await user.click(screen.getByRole('button', { name: 'Увійти' }));
    expect(await screen.findByRole('heading', { name: 'Профіль' })).toBeVisible();
    expect(screen.getByText(profile.email)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Вийти' }));
    expect(await screen.findByRole('heading', { name: 'Увійти' })).toBeVisible();
    expect(authApi.logout).toHaveBeenCalledWith('access');
  });

  it.each(['/admin', '/moderator', '/artist'])('denies Listener access to %s', async (route) => {
    await login(credentials);
    renderWithProviders(<App />, { route });
    expect(await screen.findByText('У вас немає прав для виконання цієї дії.')).toBeVisible();
  });

  it('allows an Admin to open the admin area', async () => {
    vi.mocked(authApi.me).mockResolvedValue({ ...profile, role: 'Admin' });
    await login(credentials);
    renderWithProviders(<App />, { route: '/admin' });
    expect(await screen.findByRole('heading', { name: 'Панель адміністратора' })).toBeVisible();
  });

  it('accepts a confirmation link from the mail queue', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/#confirm=' + token });
    expect(authApi.confirm).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Підтвердити email' }));
    expect(authApi.confirm).toHaveBeenCalledWith(token);
    expect(await screen.findByRole('heading', { name: 'Увійти' })).toBeVisible();
  });

  it('resets the password from the email link', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/#reset=' + token });
    await user.type(screen.getByLabelText(/^Пароль/), credentials.password);
    await user.click(screen.getByRole('button', { name: 'Змінити пароль' }));
    expect(authApi.reset).toHaveBeenCalledWith(token, credentials.password);
    expect(await screen.findByRole('heading', { name: 'Увійти' })).toBeVisible();
  });

  it.each([
    ['forgot', 'Відновити пароль'],
    ['resend', 'Надіслати лист повторно'],
  ] as const)('handles %s with a generic success message', async (mode, label) => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/auth/' + mode });
    await user.type(screen.getByLabelText(/Електронна пошта/), credentials.email);
    await user.click(screen.getByRole('button', { name: label }));
    expect(await screen.findByText(/Якщо адреса відповідає/)).toBeVisible();
    expect(authApi[mode]).toHaveBeenCalledWith(credentials.email);
  });
});
