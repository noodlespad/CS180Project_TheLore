import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import NewRecipeClient from '@/app/recipes/new/NewRecipeClient';

let draftParam: string | null = null;

vi.mock('next/navigation', () => ({
  useSearchParams: () =>
    new URLSearchParams(
      draftParam ? `draft=${draftParam}` : ''
    ),

  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),

  usePathname: () => '/recipes/new',
}));

describe('Recipe posting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    draftParam = null;

    // NewRecipeClient checks /api/auth/me when it loads.
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({}),
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('does not preview an incomplete recipe', async () => {
    const user = userEvent.setup();

    render(<NewRecipeClient />);

    // Only fill in the recipe name.
    await user.type(
      screen.getByLabelText(/recipe name/i),
      'Creamy Garlic Pasta'
    );

    await user.click(
      screen.getByRole('button', {
        name: /preview recipe/i,
      })
    );

    // Preview should NOT appear because required fields
    // are still incomplete.
    expect(
      screen.queryByText(/recipe preview/i)
    ).not.toBeInTheDocument();
  });

  test('previews a complete recipe', async () => {
    const user = userEvent.setup();

    render(<NewRecipeClient />);

    await user.type(
      screen.getByLabelText(/recipe name/i),
      'Creamy Garlic Pasta'
    );

    await user.type(
      screen.getByLabelText(/description/i),
      'A simple creamy pasta recipe.'
    );

    await user.type(
      screen.getByLabelText(/cooking time/i),
      '30'
    );

    // Servings defaults to 2, so we can leave it alone.

    await user.selectOptions(
      screen.getByLabelText(/category/i),
      'Dinner'
    );

    await user.type(
      screen.getByLabelText('Ingredient 1'),
      '2 cups pasta'
    );

    await user.type(
      screen.getByLabelText('Cooking step 1'),
      'Boil the pasta until tender.'
    );

    await user.click(
      screen.getByRole('button', {
        name: /preview recipe/i,
      })
    );

    expect(
      await screen.findByText(/recipe preview/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText('Creamy Garlic Pasta')
    ).toBeInTheDocument();

    expect(
      screen.getByText('2 cups pasta')
    ).toBeInTheDocument();
  });
});