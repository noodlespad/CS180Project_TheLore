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
import { NextRequest } from 'next/server';

import NewRecipeClient from '@/app/recipes/new/NewRecipeClient';
import { POST as publishRecipe } from '@/app/api/recipes/route';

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

vi.mock('@/src/components/lib/db', () => ({
  getDb: () => ({
    query: vi.fn(),
  }),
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

  test('adds another ingredient field', async () => {
    const user = userEvent.setup();

    render(<NewRecipeClient />);

    await user.click(screen.getByRole('button', { name: /add ingredient/i }));

    expect(screen.getByLabelText('Ingredient 2')).toBeInTheDocument();
  });

  test('adds another cooking step field', async () => {
    const user = userEvent.setup();

    render(<NewRecipeClient />);

    await user.click(screen.getByRole('button', { name: /add step/i }));

    expect(screen.getByLabelText('Cooking step 2')).toBeInTheDocument();
  });

  test.each([
    ['minimum cooking time', '1', '2'],
    ['maximum cooking time', '1440', '100'],
  ])('accepts %s boundary values', async (_label, cookingTime, servings) => {
    const user = userEvent.setup();

    render(<NewRecipeClient />);

    await user.type(screen.getByLabelText(/recipe name/i), 'Boundary Recipe');
    await user.type(screen.getByLabelText(/description/i), 'Testing valid boundary values.');
    await user.type(screen.getByLabelText(/cooking time/i), cookingTime);
    await user.clear(screen.getByLabelText(/servings/i));
    await user.type(screen.getByLabelText(/servings/i), servings);
    await user.selectOptions(screen.getByLabelText(/category/i), 'Dinner');
    await user.type(screen.getByLabelText('Ingredient 1'), '1 test ingredient');
    await user.type(screen.getByLabelText('Cooking step 1'), 'Complete the test step.');

    await user.click(screen.getByRole('button', { name: /preview recipe/i }));

    expect(await screen.findByText(/recipe preview/i)).toBeInTheDocument();
  });

  test.each([
    ['cooking time below minimum', '0', '2'],
    ['cooking time above maximum', '1441', '2'],
    ['servings below minimum', '30', '0'],
    ['servings above maximum', '30', '101'],
  ])('blocks preview for %s', async (_label, cookingTime, servings) => {
    const user = userEvent.setup();

    render(<NewRecipeClient />);

    await user.type(screen.getByLabelText(/recipe name/i), 'Invalid Boundary Recipe');
    await user.type(screen.getByLabelText(/description/i), 'Testing invalid boundary values.');
    await user.type(screen.getByLabelText(/cooking time/i), cookingTime);
    await user.clear(screen.getByLabelText(/servings/i));
    await user.type(screen.getByLabelText(/servings/i), servings);
    await user.selectOptions(screen.getByLabelText(/category/i), 'Dinner');
    await user.type(screen.getByLabelText('Ingredient 1'), '1 test ingredient');
    await user.type(screen.getByLabelText('Cooking step 1'), 'Complete the test step.');

    await user.click(screen.getByRole('button', { name: /preview recipe/i }));

    expect(screen.queryByText(/recipe preview/i)).not.toBeInTheDocument();
  });

  test('publishes a valid recipe', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
      const url = String(input);

      if (url === '/api/auth/me') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            user: { id: '1', displayName: 'Test User', username: 'test', email: 'test@example.com' },
          }),
        };
      }

      if (url === '/api/recipes' && options?.method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({ recipe: { id: '42' } }),
        };
      }

      return { ok: false, status: 404, json: async () => ({}) };
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<NewRecipeClient />);

    await user.type(screen.getByLabelText(/recipe name/i), 'Published Pasta');
    await user.type(screen.getByLabelText(/description/i), 'A recipe that can be published.');
    await user.type(screen.getByLabelText(/cooking time/i), '30');
    await user.selectOptions(screen.getByLabelText(/category/i), 'Dinner');
    await user.type(screen.getByLabelText('Ingredient 1'), '2 cups pasta');
    await user.type(screen.getByLabelText('Cooking step 1'), 'Boil the pasta.');

    await user.click(screen.getByRole('button', { name: /preview recipe/i }));
    await user.click(await screen.findByRole('button', { name: /publish recipe/i }));

    expect(await screen.findByText('Recipe published!')).toBeInTheDocument();
    expect(screen.getByText('Recipe ID: 42')).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/recipes',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        })
      );
    });
  });

  test('rejects unauthenticated recipe publishing', async () => {
    const request = new NextRequest('http://localhost/api/recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Pasta',
        description: 'Test description',
        category: 'Dinner',
        cookingTime: 30,
        servings: 2,
        imageUrl: null,
        ingredients: ['Pasta'],
        instructions: ['Cook it'],
      }),
    });

    const response = await publishRecipe(request);

    expect(response.status).toBe(401);
  });
});