'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type User = {
  id: string;
  displayName: string;
  username: string;
  email: string;
};

type FavoriteRecipe = {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
  strCategory: string | null;
  strArea: string | null;
};

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [localSavedRecipes, setLocalSavedRecipes] = useState<FavoriteRecipe[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<FavoriteRecipe[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [myRecipes, setMyRecipes] = useState<any[]>([]);

  const [activeTab, setActiveTab] =
    useState<'my' | 'saved' | 'drafts'>('my');

  const router = useRouter();

  async function handleLogout() {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error('Logout failed');
      }

      router.push('/');
      router.refresh();
    } catch (error) {
      console.error('Could not log out:', error);
    }
  }

  // Load logged-in user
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
      } catch (error) {
        console.error('Could not load profile user:', error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, []);

  // Load favorite recipe IDs
  useEffect(() => {
    async function loadFavorites() {
      try {
        const response = await fetch('/api/favorites');

        if (!response.ok) {
          setFavoriteIds([]);
          setLocalSavedRecipes([]);
          return;
        }

        const data = await response.json();

        setFavoriteIds(
          (data.favorites ?? []).map((id: string) => String(id))
        );
        setLocalSavedRecipes(
          Array.isArray(data.localRecipes) ? data.localRecipes : []
        );
      } catch (error) {
        console.error('Could not load favorites:', error);
        setFavoriteIds([]);
        setLocalSavedRecipes([]);
      }
    }

    loadFavorites();
  }, []);

  // Load saved MealDB recipe information
  useEffect(() => {
    async function loadSavedRecipes() {
      const mealDbIds = favoriteIds.filter((id) => !id.startsWith('user-'));
      if (mealDbIds.length === 0) {
        setSavedRecipes(localSavedRecipes);
        return;
      }

      try {
        const results = await Promise.all(
          mealDbIds.map(async (id) => {
            const response = await fetch(
              `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${id}`
            );

            if (!response.ok) {
              return null;
            }

            const data = await response.json();
            return data.meals?.[0] ?? null;
          })
        );

        setSavedRecipes([
          ...localSavedRecipes,
          ...results.filter(
            (recipe): recipe is FavoriteRecipe => recipe !== null
          ),
        ]);
      } catch (error) {
        console.error('Could not load saved recipes:', error);
        setSavedRecipes(localSavedRecipes);
      }
    }

    loadSavedRecipes();
  }, [favoriteIds, localSavedRecipes]);

  // Load drafts
  useEffect(() => {
    async function loadDrafts() {
      try {
        const response = await fetch('/api/recipes/drafts');

        if (!response.ok) {
          setDrafts([]);
          return;
        }

        const data = await response.json();
        setDrafts(data.drafts ?? []);
      } catch (error) {
        console.error('Could not load drafts:', error);
        setDrafts([]);
      }
    }

    loadDrafts();
  }, []);

  // Load recipes posted by current user
  useEffect(() => {
    async function loadMyRecipes() {
      try {
        const response = await fetch('/api/recipes/mine');

        if (!response.ok) {
          setMyRecipes([]);
          return;
        }

        const data = await response.json();
        setMyRecipes(data.recipes ?? []);
      } catch (error) {
        console.error('Could not load posted recipes:', error);
        setMyRecipes([]);
      }
    }

    loadMyRecipes();
  }, []);

  if (loading) {
    return <div>Loading profile...</div>;
  }

  if (!user) {
    return <div>You need to log in to view your profile.</div>;
  }

  const initials = user.displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="foodlore-app">
      {/* HEADER */}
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

        <Link href="/profile" className="profile-header-link">
          <span className="mini-user">
            Hi, {user.displayName}
          </span>

          <span className="panel-avatar">
            {initials}
          </span>
        </Link>
      </header>

      <main className="profile-shell">
        {/* PROFILE TOOLBAR */}
        <div className="profile-toolbar">
          <span className="profile-eyebrow">
            YOUR KITCHEN CORNER
          </span>

          <div className="profile-links">
            <Link href="/profile/edit">Account settings</Link>
            <button
              type="button"
              onClick={handleLogout}
            >
              Log out
            </button>
          </div>
        </div>

        {/* PROFILE INFORMATION */}
        <section className="profile-card">
          <div className="profile-avatar">
            {initials}
          </div>

          <div className="profile-details">
            <div className="profile-name">
              <h1>{user.displayName}</h1>
              <span>@{user.username}</span>
            </div>
          </div>

          <Link
            href="/profile/edit"
            className="edit-profile-button"
          >
            ✎ Edit profile
          </Link>
        </section>

        {/* CLICKABLE PROFILE STATS */}
        <section className="profile-stats">
          <button
            type="button"
            className={`stat-card profile-stat-button ${
              activeTab === 'my' ? 'active' : ''
            }`}
            onClick={() => setActiveTab('my')}
          >
            <span className="stat-icon">
              ⇥
            </span>

            <div>
              <strong>{myRecipes.length}</strong>
              <p>Recipes posted</p>
            </div>
          </button>

          <button
            type="button"
            className={`stat-card profile-stat-button ${
              activeTab === 'saved' ? 'active' : ''
            }`}
            onClick={() => setActiveTab('saved')}
          >
            <span className="stat-icon">
              ♡
            </span>

            <div>
              <strong>{favoriteIds.length}</strong>
              <p>Recipes saved</p>
            </div>
          </button>

          <button
            type="button"
            className={`stat-card profile-stat-button ${
              activeTab === 'drafts' ? 'active' : ''
            }`}
            onClick={() => setActiveTab('drafts')}
          >
            <span className="stat-icon">
              ✎
            </span>

            <div>
              <strong>{drafts.length}</strong>
              <p>Drafts</p>
            </div>
          </button>
        </section>

        {/* PROFILE RECIPE CONTENT */}
        <section className="profile-recipes">
          <div className="profile-content-toolbar">
            <div>
              {activeTab === 'my' && (
                <>
                  <h2>Recipes you've posted.</h2>
                  <p>
                    Everything you've shared with the Food Lore community.
                  </p>
                </>
              )}

              {activeTab === 'saved' && (
                <>
                  <h2>Recipes you've saved.</h2>
                  <p>
                    Your favorites, ready whenever you want to cook.
                  </p>
                </>
              )}

              {activeTab === 'drafts' && (
                <>
                  <h2>Your unfinished recipes.</h2>
                  <p>
                    Pick up where you left off and publish when you're ready.
                  </p>
                </>
              )}
            </div>

            <Link
              href="/recipes/new"
              className="post-recipe-button"
            >
              + Post a recipe
            </Link>
          </div>

          {/* MY POSTED RECIPES */}
          {activeTab === 'my' && (
            <div className="profile-recipe-grid">
              {myRecipes.length === 0 ? (
                <div className="profile-empty">
                  <h3>
                    You haven't posted any recipes yet.
                  </h3>

                  <p>
                    Share something from your kitchen with Food Lore.
                  </p>

                  <Link
                    href="/recipes/new"
                    className="dark-btn"
                  >
                    + Post a recipe
                  </Link>
                </div>
              ) : (
                myRecipes.map((recipe) => (
                  <Link
                    key={recipe.id}
                    href={`/recipes/${recipe.id}`}
                    className="recipe-card-link"
                  >
                    <article className="profile-recipe-card">
                      {recipe.image_url ? (
                        <div className="profile-recipe-image">
                          <img
                            src={recipe.image_url}
                            alt={recipe.title}
                          />

                          {recipe.category && (
                            <span className="profile-recipe-tag">
                              {recipe.category}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="profile-recipe-image profile-recipe-image-empty">
                          No image
                        </div>
                      )}

                      <div className="profile-recipe-body">
                        <h3>{recipe.title}</h3>

                        <div className="profile-recipe-meta">
                          {recipe.category && (
                            <span>{recipe.category}</span>
                          )}

                          {recipe.cooking_time && (
                            <span>
                              {recipe.cooking_time} min
                            </span>
                          )}

                          {recipe.servings && (
                            <span>
                              {recipe.servings} servings
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  </Link>
                ))
              )}
            </div>
          )}

          {/* SAVED RECIPES */}
          {activeTab === 'saved' && (
            <div className="profile-recipe-grid">
              {savedRecipes.length === 0 ? (
                <div className="profile-empty">
                  <h3>No saved recipes yet.</h3>

                  <p>
                    Save recipes you like and they'll appear here.
                  </p>

                  <Link
                    href="/"
                    className="dark-btn"
                  >
                    Explore recipes
                  </Link>
                </div>
              ) : (
                savedRecipes.map((recipe) => (
                  <Link
                    key={recipe.idMeal}
                    href={`/recipes/${recipe.idMeal}`}
                    className="recipe-card-link"
                  >
                    <article className="profile-recipe-card">
                      <div className="profile-recipe-image">
                        <img
                          src={recipe.strMealThumb}
                          alt={recipe.strMeal}
                        />

                        {recipe.strCategory && (
                          <span className="profile-recipe-tag">
                            {recipe.strCategory}
                          </span>
                        )}
                      </div>

                      <div className="profile-recipe-body">
                        <h3>{recipe.strMeal}</h3>

                        <div className="profile-recipe-meta">
                          {recipe.strCategory && (
                            <span>
                              {recipe.strCategory}
                            </span>
                          )}

                          {recipe.strArea && (
                            <span>
                              {recipe.strArea}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  </Link>
                ))
              )}
            </div>
          )}

          {/* DRAFTS */}
          {activeTab === 'drafts' && (
            <div className="profile-drafts">
              {drafts.length === 0 ? (
                <div className="profile-empty">
                  <h3>No drafts yet.</h3>

                  <p>
                    Start a recipe and save it when you want to finish later.
                  </p>

                  <Link
                    href="/recipes/new"
                    className="dark-btn"
                  >
                    + Post a recipe
                  </Link>
                </div>
              ) : (
                drafts.map((draft) => (
                  <article
                    key={draft.id}
                    className="profile-draft-card"
                  >
                    <div className="profile-draft-info">
                      <span className="profile-draft-icon">
                        ✎
                      </span>

                      <div>
                        <h3>
                          {draft.title || 'Untitled recipe'}
                        </h3>

                        <p>
                          Last updated{' '}
                          {new Date(
                            draft.updated_at
                          ).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/recipes/new?draft=${draft.id}`}
                      className="profile-draft-button"
                    >
                      Continue recipe →
                    </Link>
                  </article>
                ))
              )}
            </div>
          )}
        </section>
      </main>

      <footer className="profile-footer">
        <div>
          <strong>food lore.</strong>
          <p>
            Good food. A little know-how. Your kind of people.
          </p>
        </div>

        <span>
          Made for everyday cooks • © 2026 Food Lore
        </span>
      </footer>
    </div>
  );
}