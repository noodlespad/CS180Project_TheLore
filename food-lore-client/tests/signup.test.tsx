import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import Signup from '@/src/components/auth/Signup';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/signup',
}));

describe('Signup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('shows the signup form', () => {
    render(<Signup />);

    expect(
      screen.getByLabelText(/display name/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/email address/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/^password$/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/confirm password/i)
    ).toBeInTheDocument();

    expect(
      screen.getByRole('checkbox')
    ).toBeInTheDocument();
  });

  test('submits valid signup information', async () => {
    const user = userEvent.setup();
    const signupMock = vi.fn();

    render(<Signup onSignup={signupMock} />);

    await user.type(
      screen.getByLabelText(/display name/i),
      'Test User'
    );

    await user.type(
      screen.getByLabelText(/email address/i),
      'test@example.com'
    );

    await user.type(
      screen.getByLabelText(/^password$/i),
      'password123'
    );

    await user.type(
      screen.getByLabelText(/confirm password/i),
      'password123'
    );

    await user.click(screen.getByRole('checkbox'));

    const signUpButton = document.querySelector(
      'button.fl-submit[type="submit"]'
    );

    await user.click(signUpButton!);

    await waitFor(() => {
      expect(signupMock).toHaveBeenCalledWith({
        displayName: 'Test User',
        email: 'test@example.com',
        password: 'password123',
        agreedToTerms: true,
      });
    });
  });

  test('rejects password shorter than 8 characters', async () => {
    const user = userEvent.setup();
    const signupMock = vi.fn();

    render(<Signup onSignup={signupMock} />);

    await user.type(
      screen.getByLabelText(/display name/i),
      'Test User'
    );

    await user.type(
      screen.getByLabelText(/email address/i),
      'test@example.com'
    );

    await user.type(
      screen.getByLabelText(/^password$/i),
      'pass1'
    );

    await user.type(
      screen.getByLabelText(/confirm password/i),
      'pass1'
    );

    await user.click(screen.getByRole('checkbox'));

    const signUpButton = document.querySelector(
      'button.fl-submit[type="submit"]'
    );

    await user.click(signUpButton!);

    expect(
      await screen.findByText(
        /password must have at least 8 characters and one number/i
      )
    ).toBeInTheDocument();

    expect(signupMock).not.toHaveBeenCalled();
  });

  test('rejects mismatched passwords', async () => {
    const user = userEvent.setup();
    const signupMock = vi.fn();

    render(<Signup onSignup={signupMock} />);

    await user.type(
      screen.getByLabelText(/display name/i),
      'Test User'
    );

    await user.type(
      screen.getByLabelText(/email address/i),
      'test@example.com'
    );

    await user.type(
      screen.getByLabelText(/^password$/i),
      'password123'
    );

    await user.type(
      screen.getByLabelText(/confirm password/i),
      'password456'
    );

    await user.click(screen.getByRole('checkbox'));

    const signUpButton = document.querySelector(
      'button.fl-submit[type="submit"]'
    );

    await user.click(signUpButton!);

    expect(
      await screen.findByText(/passwords do not match/i)
    ).toBeInTheDocument();

    expect(signupMock).not.toHaveBeenCalled();
  });
});