import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import LoginPage from '@/app/login/page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/login',
}));

describe('Login page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('shows the login form', () => {
    render(<LoginPage />);

    expect(
      screen.getByLabelText(/email/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/^password$/i)
    ).toBeInTheDocument();

    const loginButton = document.querySelector(
      'button.fl-submit[type="submit"]'
    );

    expect(loginButton).toBeInTheDocument();
  });

  test('submits valid credentials', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        user: {
          id: '1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
      }),
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);

    await user.type(
      screen.getByLabelText(/email/i),
      'test@example.com'
    );

    await user.type(
      screen.getByLabelText(/^password$/i),
      'password123'
    );

    const loginButton = document.querySelector(
      'button.fl-submit[type="submit"]'
    );

    expect(loginButton).not.toBeNull();

    await user.click(loginButton!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/login',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: 'test@example.com',
            password: 'password123',
            rememberMe: true,
          }),
        })
      );
    });
  });

  test('rejects invalid email format', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);

    await user.type(
      screen.getByLabelText(/email/i),
      'testexample.com'
    );

    await user.type(
      screen.getByLabelText(/^password$/i),
      'password123'
    );

    const loginButton = document.querySelector(
      'button.fl-submit[type="submit"]'
    );

    expect(loginButton).not.toBeNull();

    await user.click(loginButton!);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});