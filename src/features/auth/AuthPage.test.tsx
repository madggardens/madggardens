import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { AuthContext } from './auth-context';
import type { AuthContextValue } from './auth-context';
import { AuthPage } from './AuthPage';

function renderLogin(overrides: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    session: null,
    user: null,
    isLoading: false,
    requestEmailLink: vi.fn().mockResolvedValue('email-sent'),
    signInWithGoogle: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };

  render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={['/acceso']}>
        <Routes>
          <Route path="/acceso" element={<AuthPage mode="login" />} />
          <Route path="/" element={<h1>Mapa validado</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

  return value;
}

describe('AuthPage', () => {
  it('always returns an authenticated user to the map', async () => {
    renderLogin({
      user: { id: '93000000-0000-4000-8000-000000000099' } as AuthContextValue['user'],
    });

    expect(await screen.findByRole('heading', { name: 'Mapa validado' })).toBeInTheDocument();
  });

  it('validates the email before contacting Supabase', async () => {
    const user = userEvent.setup();
    const auth = renderLogin();

    await user.type(screen.getByLabelText('Correo electrónico'), 'correo-invalido');
    await user.click(screen.getByRole('button', { name: 'Enviar enlace por correo' }));

    expect(await screen.findByText('Introduce un correo válido.')).toBeInTheDocument();
    expect(auth.requestEmailLink).not.toHaveBeenCalled();
  });

  it('requests a magic link without creating an unknown login user', async () => {
    const user = userEvent.setup();
    const requestEmailLink = vi.fn().mockResolvedValue('email-sent');
    renderLogin({ requestEmailLink });

    await user.type(screen.getByLabelText('Correo electrónico'), 'madrid@example.test');
    await user.click(screen.getByRole('button', { name: 'Enviar enlace por correo' }));

    expect(requestEmailLink).toHaveBeenCalledWith('madrid@example.test', false);
    expect(await screen.findByText(/Te hemos enviado un enlace/)).toBeInTheDocument();
  });

  it('does not claim that an email was sent after a direct test login', async () => {
    const user = userEvent.setup();
    const requestEmailLink = vi.fn().mockResolvedValue('signed-in');
    renderLogin({ requestEmailLink });

    await user.type(screen.getByLabelText('Correo electrónico'), 'admin@test.com');
    await user.click(screen.getByRole('button', { name: 'Enviar enlace por correo' }));

    expect(requestEmailLink).toHaveBeenCalledWith('admin@test.com', false);
    expect(screen.queryByText(/Te hemos enviado un enlace/)).not.toBeInTheDocument();
  });

  it('starts Google OAuth from its dedicated button', async () => {
    const user = userEvent.setup();
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    renderLogin({ signInWithGoogle });

    await user.click(screen.getByRole('button', { name: 'Continuar con Google' }));

    expect(signInWithGoogle).toHaveBeenCalledOnce();
  });

  it('shows a botanical spinner while Google OAuth is starting', async () => {
    const user = userEvent.setup();
    let finishSignIn: (() => void) | undefined;
    const signInWithGoogle = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishSignIn = resolve;
        }),
    );
    renderLogin({ signInWithGoogle });

    await user.click(screen.getByRole('button', { name: 'Continuar con Google' }));

    const pendingButton = screen.getByRole('button', { name: 'Conectando con Google…' });
    expect(pendingButton).toBeDisabled();
    expect(pendingButton).toHaveAttribute('aria-busy', 'true');

    finishSignIn?.();
  });
});
