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

describe('Recipe drafts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    draftParam = null;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('allows an incomplete recipe to be saved as a draft', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, options?: RequestInit) => {
        const url = String(input);

        // User lookup performed when page loads.
        if (url === '/api/auth/me') {
          return {
            ok: true,
            json: async () => ({
              user: {
                id: '1',
                displayName: 'Test User',
              },
            }),
          };
        }

        // Saving the new draft.
        if (
          url === '/api/recipes/drafts' &&
          options?.method === 'POST'
        ) {
          return {
            ok: true,
            status: 201,
            json: async () => ({
              draft: {
                id: '10',
              },
            }),
          };
        }

        return {
          ok: false,
          json: async () => ({}),
        };
      }
    );

    vi.stubGlobal('fetch', fetchMock);

    render(<NewRecipeClient />);

    // Only enter a title. Everything else stays incomplete.
    await user.type(
      screen.getByLabelText(/recipe name/i),
      'Honey Toasted Bread'
    );

    await user.click(
      screen.getByRole('button', {
        name: /save draft/i,
      })
    );

    expect(
      await screen.findByText(/draft saved/i)
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/recipes/drafts',
        expect.objectContaining({
          method: 'POST',
        })
      );
    });
  });

  test('loads the correct saved draft', async () => {
    draftParam = '5';

    const fetchMock = vi.fn(
      async (input: RequestInfo | URL) => {
        const url = String(input);

        if (url === '/api/auth/me') {
          return {
            ok: true,
            json: async () => ({
              user: {
                id: '1',
                displayName: 'Test User',
              },
            }),
          };
        }

        if (url === '/api/recipes/drafts/5') {
          return {
            ok: true,
            json: async () => ({
              draft: {
                id: '5',
                title: 'Honey Toasted Bread',
                description: 'Sweet toasted bread.',
                category: 'Breakfast',
                cooking_time: 15,
                servings: 2,
                image_url: null,
                ingredients: [
                  '2 slices bread',
                  '1 tbsp honey',
                ],
                instructions: [
                  'Toast the bread.',
                  'Drizzle with honey.',
                ],
              },
            }),
          };
        }

        return {
          ok: false,
          json: async () => ({}),
        };
      }
    );

    vi.stubGlobal('fetch', fetchMock);

    render(<NewRecipeClient />);

    await waitFor(() => {
      expect(
        screen.getByLabelText(/recipe name/i)
      ).toHaveValue('Honey Toasted Bread');
    });

    expect(
      screen.getByLabelText(/description/i)
    ).toHaveValue('Sweet toasted bread.');

    expect(
      screen.getByLabelText(/cooking time/i)
    ).toHaveValue(15);

    expect(
      screen.getByLabelText(/category/i)
    ).toHaveValue('Breakfast');

    expect(
      screen.getByLabelText('Ingredient 1')
    ).toHaveValue('2 slices bread');

    expect(
      screen.getByLabelText('Cooking step 1')
    ).toHaveValue('Toast the bread.');
  });
});