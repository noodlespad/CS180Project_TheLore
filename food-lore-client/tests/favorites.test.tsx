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

import FavoritesPage from '@/app/favorites/page';
import {
  DELETE as deleteFavorite,
  POST as addFavorite,
} from '@/app/api/favorites/route';
import RecipeDetails from '@/src/components/recipe/RecipeDetails';
import { NextRequest } from 'next/server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}));

vi.mock('@/src/components/lib/db', () => ({
  getDb: () => ({
    query: vi.fn(),
  }),
}));

const meal = {
  idMeal: '52772',
  strMeal: 'Teriyaki Chicken Casserole',
  strMealThumb: 'https://example.com/chicken.jpg',
  strCategory: 'Chicken',
  strArea: 'Japanese',
  strInstructions: 'Cook the chicken.',
};

function renderRecipeDetails() {
  return render(
    <RecipeDetails
      meal={meal}
      ingredients={['Chicken', 'Teriyaki sauce']}
    />
  );
}

describe('Favorites', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('adds a recipe to favorites', async () => {
    const user = userEvent.setup();

    renderRecipeDetails();

    await user.click(
      screen.getByRole('button', {
        name: /save recipe/i,
      })
    );

    expect(
      screen.getByRole('button', {
        name: /saved/i,
      })
    ).toBeInTheDocument();

    const favorites = JSON.parse(
      localStorage.getItem('favorites') || '[]'
    );

    expect(favorites).toEqual([
      expect.objectContaining({
        id: '52772',
        title: 'Teriyaki Chicken Casserole',
      }),
    ]);
  });

  test('removes a recipe from favorites', async () => {
    const user = userEvent.setup();

    localStorage.setItem(
      'favorites',
      JSON.stringify([
        {
          id: '52772',
          title: 'Teriyaki Chicken Casserole',
          image: 'https://example.com/chicken.jpg',
          tag: 'Chicken',
          cuisine: 'Japanese',
        },
      ])
    );

    renderRecipeDetails();

    expect(
      await screen.findByRole('button', {
        name: /saved/i,
      })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: /saved/i,
      })
    );

    expect(
      screen.getByRole('button', {
        name: /save recipe/i,
      })
    ).toBeInTheDocument();

    expect(
      JSON.parse(localStorage.getItem('favorites') || '[]')
    ).toEqual([]);
  });

  test('loads favorites for a logged-in user', async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL) => {
        const url = String(input);

        if (url === '/api/favorites') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              favorites: ['52772'],
            }),
          };
        }

        if (url.includes('lookup.php?i=52772')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              meals: [meal],
            }),
          };
        }

        return {
          ok: false,
          status: 404,
          json: async () => ({}),
        };
      }
    );

    vi.stubGlobal('fetch', fetchMock);

    render(<FavoritesPage />);

    expect(
      await screen.findByText('Teriyaki Chicken Casserole')
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/favorites');
    });

    expect(
      screen.getByRole('heading', {
        name: 'Favorites',
      })
    ).toBeInTheDocument();

    expect(
      fetchMock.mock.calls.some(
        ([url]) => String(url).includes('lookup.php?i=52772')
      )
    ).toBe(true);
  });

  test('displays an empty state when no favorites are found', async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL) => {
        const url = String(input);

        if (url === '/api/favorites') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              favorites: [],
            }),
          };
        }

        return {
          ok: false,
          status: 404,
          json: async () => ({}),
        };
      }
    );

    vi.stubGlobal('fetch', fetchMock);

    render(<FavoritesPage />);

    expect(
      await screen.findByText(/no favorites yet/i)
    ).toBeInTheDocument();
  });

  test('handles error when loading favorites', async () => {
    const fetchMock = vi.fn(
      async () => {
        return {
          ok: false,
          status: 500,
          json: async () => ({}),
        };
      }
    );

    vi.stubGlobal('fetch', fetchMock);

    render(<FavoritesPage />);

    expect(
      await screen.findByText(/no favorites yet/i)
    ).toBeInTheDocument();
  });

  test('prevents duplicate IDs in local favorite storage', async () => {
    const user = userEvent.setup();

    localStorage.setItem(
      'favorites',
      JSON.stringify([
        {
          id: '52772',
          title: 'Teriyaki Chicken Casserole',
        },
        {
          id: '52772',
          title: 'Teriyaki Chicken Casserole',
        },
      ])
    );

    renderRecipeDetails();

    await user.click(
      await screen.findByRole('button', {
        name: /saved/i,
      })
    );

    expect(
      JSON.parse(localStorage.getItem('favorites') || '[]')
    ).toEqual([]);
  });

  test('blocks favorite mutations for an unauthenticated API request', async () => {
    const addRequest = new NextRequest('http://localhost/api/favorites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mealdbId: '52772' }),
    });

    const deleteRequest = new NextRequest('http://localhost/api/favorites', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mealdbId: '52772' }),
    });

    const addResponse = await addFavorite(addRequest);
    const deleteResponse = await deleteFavorite(deleteRequest);

    expect(addResponse.status).toBe(401);
    expect(deleteResponse.status).toBe(401);
  });

  test('loads local and TheMealDB favorites together', async () => {
    const localRecipe = {
      idMeal: 'user-42',
      strMeal: 'Community Pasta',
      strMealThumb: 'https://example.com/pasta.jpg',
      strCategory: 'Dinner',
      strArea: null,
    };

    const fetchMock = vi.fn(
      async (input: RequestInfo | URL) => {
        const url = String(input);

        if (url === '/api/favorites') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              favorites: ['52772', 'user-42'],
              localRecipes: [localRecipe],
            }),
          };
        }

        if (url.includes('lookup.php?i=52772')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ meals: [meal] }),
          };
        }

        return {
          ok: false,
          status: 404,
          json: async () => ({}),
        };
      }
    );

    vi.stubGlobal('fetch', fetchMock);

    render(<FavoritesPage />);

    expect(
      await screen.findByText('Community Pasta')
    ).toBeInTheDocument();

    expect(
      await screen.findByText('Teriyaki Chicken Casserole')
    ).toBeInTheDocument();
  });
});
