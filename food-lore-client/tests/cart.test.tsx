import { render, screen, waitFor, within } from '@testing-library/react';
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

import Cart from '@/app/cart/page';
import { POST as addCartItem } from '@/app/api/cart/route';
import {
  DELETE as deleteCartItem,
  PATCH as updateCartItem,
} from '@/app/api/cart/[itemId]/route';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/cart',
}));

const milk = {
  id: 1,
  user_id: 1,
  name: 'Milk',
  quantity: '1 gallon',
  is_purchased: false,
  is_optional: false,
  created_at: '2026-12-01T00:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function mockCartLoad(items: typeof milk[] = [milk]) {
  return vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = String(input);

    if (url === '/api/cart' && (!options || !options.method)) {
      return jsonResponse({ items });
    }

    if (url === '/api/auth/me') {
      return jsonResponse({
        user: { id: '1', displayName: 'Test User', username: 'test', email: 'test@example.com' },
      });
    }

    return jsonResponse({}, 404);
  });
}

describe('Shopping list', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('loads existing shopping-list items', async () => {
    vi.stubGlobal('fetch', mockCartLoad());

    render(<Cart />);

    expect(await screen.findByText('Milk')).toBeInTheDocument();
    expect(screen.getByText('1 gallon')).toBeInTheDocument();
  });

  test('adds an item to the shopping list', async () => {
    const user = userEvent.setup();
    const addedItem = {
      ...milk,
      id: 2,
      name: 'Bananas',
      quantity: '4',
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
      const url = String(input);

      if (url === '/api/cart' && (!options || !options.method)) {
        return jsonResponse({ items: [milk] });
      }

      if (url === '/api/cart' && options?.method === 'POST') {
        return jsonResponse({ item: addedItem }, 201);
      }

      if (url === '/api/auth/me') {
        return jsonResponse({
          user: { id: '1', displayName: 'Test User', username: 'test', email: 'test@example.com' },
        });
      }

      return jsonResponse({}, 404);
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<Cart />);

    await screen.findByText('Milk');

    await user.type(screen.getByPlaceholderText('e.g. Bananas'), 'Bananas');
    await user.type(screen.getByPlaceholderText('e.g. 4 or 1 bunch'), '4');
    await user.click(screen.getByRole('button', { name: '+ Add Item' }));

    expect(await screen.findByText('Bananas')).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/cart', expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'Bananas', quantity: '4' }),
      }));
    });
  });

  test('does not add an item with an empty name', async () => {
    const user = userEvent.setup();
    const fetchMock = mockCartLoad([]);
    vi.stubGlobal('fetch', fetchMock);

    render(<Cart />);

    await screen.findAllByText('Your shopping list is empty.');
    await user.type(screen.getByPlaceholderText('e.g. 4 or 1 bunch'), '2');
    await user.click(screen.getByRole('button', { name: '+ Add Item' }));

    expect(
      fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST')
    ).toHaveLength(0);
  });

  test('marks an item purchased', async () => {
    const user = userEvent.setup();

    const purchasedMilk = {
      ...milk,
      is_purchased: true,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
      const url = String(input);

      if (url === '/api/cart' && (!options || !options.method)) {
        return jsonResponse({ items: [milk] });
      }

      if (url === '/api/cart/1' && options?.method === 'PATCH') {
        return jsonResponse({ item: purchasedMilk });
      }

      if (url === '/api/auth/me') {
        return jsonResponse({
          user: { id: '1', displayName: 'Test User', username: 'test', email: 'test@example.com' },
        });
      }

      return jsonResponse({}, 404);
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<Cart />);

    const checkbox = await screen.findByRole('checkbox');
    await user.click(checkbox);

    expect(await screen.findByText(/Purchased \(1\)/)).toBeInTheDocument();
    expect(screen.getByText('1 of 1 purchased')).toBeInTheDocument();
  });

  test('edits an existing item', async () => {
    const user = userEvent.setup();

    const updatedMilk = {
      ...milk,
      name: 'Oat milk',
      quantity: '2 cartons',
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
      const url = String(input);

      if (url === '/api/cart' && (!options || !options.method)) {
        return jsonResponse({ items: [milk] });
      }

      if (url === '/api/cart/1' && options?.method === 'PATCH') {
        return jsonResponse({ item: updatedMilk });
      }

      if (url === '/api/auth/me') {
        return jsonResponse({
          user: { id: '1', displayName: 'Test User', username: 'test', email: 'test@example.com' },
        });
      }

      return jsonResponse({}, 404);
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<Cart />);

    await screen.findByText('Milk');
    await user.click(screen.getByRole('button', { name: '✎ Edit' }));

    const editBlock = screen.getByText('✎ Editing item').closest('.fl-edit-block');
    expect(editBlock).not.toBeNull();

    const editInputs = within(editBlock as HTMLElement).getAllByRole('textbox');
    await user.clear(editInputs[0]);
    await user.type(editInputs[0], 'Oat milk');
    await user.clear(editInputs[1]);
    await user.type(editInputs[1], '2 cartons');
    await user.click(within(editBlock as HTMLElement).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Oat milk')).toBeInTheDocument();
    expect(screen.getByText('2 cartons')).toBeInTheDocument();
  });

  test('deletes an item', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn(async (input: RequestInfo | URL, options?: RequestInit) => {
      const url = String(input);

      if (url === '/api/cart' && (!options || !options.method)) {
        return jsonResponse({ items: [milk] });
      }

      if (url === '/api/cart/1' && options?.method === 'DELETE') {
        return jsonResponse({ deletedId: 1 });
      }

      if (url === '/api/auth/me') {
        return jsonResponse({
          user: { id: '1', displayName: 'Test User', username: 'test', email: 'test@example.com' },
        });
      }

      return jsonResponse({}, 404);
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<Cart />);

    await screen.findByText('Milk');
    await user.click(screen.getAllByRole('button', { name: '✖' })[0]);

    expect(await screen.findAllByText('Your shopping list is empty.')).toHaveLength(2);
  });

  test('shows an empty state when no items are returned', async () => {
    vi.stubGlobal('fetch', mockCartLoad([]));

    render(<Cart />);

    expect(await screen.findAllByText('Your shopping list is empty.')).toHaveLength(2);
  });

  test('unauthenticated cart API mutations are rejected', async () => {
    const addRequest = new NextRequest('http://localhost/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Milk', quantity: '1 gallon' }),
    });

    const patchRequest = new NextRequest('http://localhost/api/cart/1', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_purchased: true }),
    });

    const deleteRequest = new NextRequest('http://localhost/api/cart/1', {
      method: 'DELETE',
    });

    const addResponse = await addCartItem(addRequest);
    const patchResponse = await updateCartItem(patchRequest, {
      params: Promise.resolve({ itemId: '1' }),
    });
    const deleteResponse = await deleteCartItem(deleteRequest, {
      params: Promise.resolve({ itemId: '1' }),
    });

    expect(addResponse.status).toBe(401);
    expect(patchResponse.status).toBe(401);
    expect(deleteResponse.status).toBe(401);
  });
});
