import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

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
});