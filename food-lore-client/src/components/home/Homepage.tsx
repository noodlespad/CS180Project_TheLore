'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

type Recipe = {
  id: string;
  title: string;
  image: string | null;
  tag: string;
  cuisine: string;
  author_name?: string | null;
};

const filterPills = ['All recipes', 'Breakfast', 'Seafood', 'Chicken', 'Dessert', 'Vegetarian'];
const kitchenIngredients = ['Eggs', 'Rice', 'Pasta', 'Spinach', 'Beans', 'Cheese'];

export default function HomePage() {
const [query, setQuery] = useState('');
const [recipes, setRecipes] = useState<Recipe[]>([]);
const [isLoadingRecipes, setIsLoadingRecipes] = useState(true);
const [searchError, setSearchError] = useState('');
const [activeFilter, setActiveFilter] = useState<string | null>('All recipes');
const [selectedIngredient, setSelectedIngredient] = useState<string | null>(null);
const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
const [sortOrder, setSortOrder] = useState<'az' | 'za'>('az');
const [user, setUser] = useState<any>(null);
const searchRequestRef = useRef(0);

  const loadRecipes = useCallback(async (url: string) => {
    const requestId = ++searchRequestRef.current;
    setIsLoadingRecipes(true);
    setSearchError('');

    try {
      const response = await fetch(url);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof data.error === 'string'
            ? data.error
            : 'Could not load recipes.'
        );
      }

      const results: Recipe[] = Array.isArray(data.recipes)
        ? data.recipes.map((recipe: any) => ({
            id: String(recipe.id),
            title: recipe.title,
            image: recipe.image ?? null,
            tag: recipe.category ?? 'Recipe',
            cuisine: recipe.cuisine ?? 'Unknown cuisine',
            author_name: recipe.author_name ?? null,
          }))
        : [];

      if (requestId === searchRequestRef.current) {
        setRecipes(results);
      }
    } catch (error) {
      console.error('Could not load recipes:', error);
      if (requestId === searchRequestRef.current) {
        setRecipes([]);
        setSearchError(
          error instanceof Error ? error.message : 'Could not load recipes.'
        );
      }
    } finally {
      if (requestId === searchRequestRef.current) {
        setIsLoadingRecipes(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadRecipes('/api/recipes/search?all=true');
  }, [loadRecipes]);

  useEffect(() => {
  async function loadFavorites() {
    try {
      const response = await fetch('/api/favorites');

      if (!response.ok) {
        setFavoriteIds([]);
        return;
      }

      const data = await response.json();

      setFavoriteIds(
        (data.favorites ?? []).map((id: string) => String(id))
      );
    } catch (error) {
      console.error('Could not load favorites:', error);
      setFavoriteIds([]);
    }
  }

  loadFavorites();
  }, []);

  useEffect(() => {
    async function loadUser() {
      try {
        const response = await fetch('/api/auth/me');

        if (!response.ok) {
          setUser(null);
          return;
        }

        const data = await response.json();
        setUser(data.user);
      } catch {
        setUser(null);
      }
    }

    loadUser();
  }, []);

  async function handleCategory(category: string) {
  setActiveFilter(category);
  setSelectedIngredient(null);

  if (category === 'All recipes') {
    await loadRecipes('/api/recipes/search?all=true');
    return;
  }

  await loadRecipes(
    `/api/recipes/search?category=${encodeURIComponent(category)}`
  );
}

  async function handleSearch(searchValue = query) {
  const normalizedSearch = searchValue.trim();
  if (!normalizedSearch) {
    setActiveFilter('All recipes');
    setSelectedIngredient(null);
    await loadRecipes('/api/recipes/search?all=true');
    return;
  }

  const ingredients = Array.from(
    new Set(
      normalizedSearch
        .split(',')
        .map((ingredient) => ingredient.trim())
        .filter(Boolean)
        .map((ingredient) => ingredient.toLowerCase())
    )
  );

  if (normalizedSearch.includes(',') && ingredients.length < 2) {
    searchRequestRef.current += 1;
    setRecipes([]);
    setSearchError('Enter at least two ingredients separated by commas.');
    setIsLoadingRecipes(false);
    return;
  }

  setActiveFilter(null);
  setSelectedIngredient(null);

  const url =
    ingredients.length > 1
      ? `/api/recipes/search?ingredients=${encodeURIComponent(ingredients.join(','))}`
      : `/api/recipes/search?q=${encodeURIComponent(normalizedSearch)}`;
  await loadRecipes(url);
}

  async function handleIngredientSearch(ingredient: string) {
  setActiveFilter(null);
  await loadRecipes(
    `/api/recipes/search?ingredient=${encodeURIComponent(ingredient)}`
  );
}

  const visibleRecipes = useMemo(() => {
    return [...recipes].sort((a, b) => {
      if (sortOrder === 'az') {
        return a.title.localeCompare(b.title);
      }

      return b.title.localeCompare(a.title);
    });
  }, [recipes, sortOrder]);
  


async function handleFavorite(recipeId: string) {
  const id = String(recipeId);
  const alreadySaved = favoriteIds.includes(id);

  try {
    const response = await fetch('/api/favorites', {
      method: alreadySaved ? 'DELETE' : 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        mealdbId: id,
      }),
    });

    if (!response.ok) {
      const data = await response.json();
      console.error('Favorite failed:', data);
      return;
    }

    setFavoriteIds((current) =>
      alreadySaved
        ? current.filter((savedId) => savedId !== id)
        : [...current, id]
    );
  } catch (error) {
    console.error('Could not update favorite:', error);
  }
}


  return (
    <div className="foodlore-app">
      <header className="foodlore-header">
        <div className="brand-group">
          <span className="brand-mark" aria-hidden="true">
            ♡
          </span>
          <span className="brand-name">
            <Link href="/">food lore.</Link>
          </span>
        </div>

        <nav className="top-nav" aria-label="Main navigation">
          <Link href="/">Explore recipes</Link>
          <Link href="/favorites">Saved recipes</Link>
          <Link href="/cart">Shopping List</Link>
          <Link href="/recipes/new">Post a recipe</Link>
        </nav>

        <div className="header-actions">
          {user ? (
            <Link href="/profile" className="profile-header-link">
              <span className="mini-user">
                Hi, {user.displayName}
              </span>

              <span className="panel-avatar">
                {user.displayName
                  .split(' ')
                  .map((part: string) => part[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            </Link>
          ) : (
            <>
              <Link href="/login" className="ghost-btn">
                Log in
              </Link>

              <Link href="/signup" className="dark-btn">
                Join the table
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="foodlore-shell">
        <section className="hero-panel">
          <div className="hero-copy">
            <p className="eyebrow">A LITTLE INSPIRATION. A REALLY GOOD MEAL.</p>
            <h1>What&apos;s cooking between classes?</h1>
            <p className="hero-subtitle">
              Simple recipes, everyday ingredients, and a community learning along with you.
            </p>

            <div className="search-box">
              <span className="search-mark" aria-hidden="true">
                ⌕
              </span>
              <input
                type="text"
                placeholder="Search a recipe or ingredients..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    handleSearch();
                  }
                }}
                aria-label="Search recipes"
              />
              <button type="button" onClick={() => handleSearch()}>
                Find recipes
              </button>
            </div>
            <p className="search-hint">
              For multiple ingredients, separate each one with a comma.
            </p>
          </div>

          <div className="hero-visual">
            <img
              src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=80"
              alt="Pasta"
            />
           <div className="image-callout">
            <span className="mini-label">FOOD LORE.</span>
            <span className="mini-text">Find something delicious today.</span>
          </div>
          </div>
        </section>

        <section className="catalog-layout">
          <aside className="sidebar">
            <h2>Find your next meal</h2>

            <div className="side-group">
              <h3>What&apos;s in your kitchen?</h3>
              <div className="chip-list">
                {kitchenIngredients.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={selectedIngredient === item ? 'chip active' : 'chip'}
                    onClick={() => {
                      if (selectedIngredient === item) {
                        setSelectedIngredient(null);
                      } else {
                        setSelectedIngredient(item);
                        setActiveFilter('All recipes');
                        handleIngredientSearch(item);
                      }
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="kitchen-tip">
              <div className="tip-icon">⌂</div>
              <div className="tip-copy">
                <h4>New to the kitchen?</h4>
                <p>You&apos;re in good company. Every recipe has clear steps, with helpful tips to keep it fun.</p>
              </div>
            </div>
          </aside>

          <div className="recipe-panel">
            <div className="recipe-head">
              <div className="head-copy">
                <h2>Little effort. Big flavor.</h2>
                <span>{visibleRecipes.length} recipes found</span>
              </div>

              <select
                className="sort-btn"
                value={sortOrder}
                onChange={(event) =>
                  setSortOrder(event.target.value as 'az' | 'za')
                }
              >
                <option value="az">Sort: A–Z</option>
                <option value="za">Sort: Z–A</option>
              </select>
            </div>

            <div className="filters-row">
              {filterPills.map((pill) => (
                <button
                  key={pill}
                  type="button"
                  className={
                    activeFilter === pill
                      ? 'filter-pill selected'
                      : 'filter-pill'
                  }
                  onClick={() => handleCategory(pill)}
                >
                  {pill}
                </button>
              ))}
            </div>

            {isLoadingRecipes ? (
              <div className="recipe-results-message" role="status">
                Finding recipes...
              </div>
            ) : searchError ? (
              <div className="recipe-results-message" role="alert">
                {searchError}
              </div>
            ) : visibleRecipes.length === 0 ? (
              <div className="recipe-results-message" role="status">
                No recipes found. Try another recipe name or ingredient.
              </div>
            ) : (
              <div className="recipe-grid">
                {visibleRecipes.map((recipe) => (
                <Link
                  key={recipe.id}
                  href={`/recipes/${recipe.id}`}
                  className="recipe-card-link"
                >
                  <article className="recipe-card">
                    <div className="recipe-photo">
                      {recipe.image ? (
                        <img src={recipe.image} alt={recipe.title} />
                      ) : (
                        <div
                          className="recipe-photo-empty"
                          role="img"
                          aria-label="No recipe photo available"
                        >
                          <span aria-hidden="true">♡</span>
                        </div>
                      )}
                      <span className="recipe-tag">{recipe.tag}</span>
                    </div>

                    <div className="recipe-info">
                      <h3>{recipe.title}</h3>

                      <div className="recipe-meta">
                        <span>{recipe.tag}</span>
                        {recipe.cuisine !== 'Unknown cuisine' && (
                          <span>{recipe.cuisine}</span>
                        )}
                      </div>

                      <div className="recipe-footer">
                        <span>
                          {recipe.author_name || 'TheMealDB'}
                        </span>

                        <div className="recipe-actions">
                          <button
                            type="button"
                            className="comment-btn"
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              window.location.href = `/recipes/${recipe.id}#comments`;
                            }}
                            aria-label="View comments"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              width="21"
                              height="21"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                            >
                              <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
                            </svg>
                          </button>

                          <button
                            type="button"
                            className="favorite-btn"
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              handleFavorite(recipe.id);
                            }}
                            aria-label="Save recipe"
                          >
                            {favoriteIds.includes(String(recipe.id)) ? '♥' : '♡'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                </Link>
                ))}
              </div>
            )}

            {!isLoadingRecipes && visibleRecipes.length === 0 && (
              <div className="empty-signpost">
                Something good starts with what you&apos;ve got.
                <span>Try an ingredient or explore a different category →</span>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-brand">food lore.</div>
        <p>Good food. A little know-how. Your kind of people.</p>
        <span>Made for everyday cooks • © 2026 Food Lore</span>
      </footer>
    </div>
  );
}
