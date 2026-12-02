'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type Meal = {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
  strCategory: string;
  strArea: string;
  strInstructions: string;
  [key: string]: string | null;
};

type Props = {
  meal: Meal;
  ingredients: string[];
  description?: string;
  recipeMeta?: {
    cookingTime: number;
    servings: number;
  };
    cookingTime: number | null;
    servings: number | null;
  };
  isLocalRecipe?: boolean;
};

export default function RecipeDetails({
  meal,
  ingredients,
  description,
  recipeMeta,
  isLocalRecipe = false,
}: Props) {
  const [isFavorite, setIsFavorite] = useState(false);
  const router = useRouter();
  const [addingToCart, setAddingToCart] = useState(false);
  const [comments, setComments] = useState<
    { id: number; content: string; created_at: string; author_name: string }[]
  >([]);
  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  useEffect(() => {
    async function loadComments() {
      try {
        const res = await fetch(`/api/recipes/${meal.idMeal}/comments`);
        if (res.ok) {
          const data = await res.json();
          setComments(data.comments ?? []);
        }
      } catch (err) {
        console.error('Failed to load comments:', err);
      }
    }
    loadComments();
  }, [meal.idMeal]);

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    if (!newComment.trim()) return;

    setPostingComment(true);
    try {
      const res = await fetch(`/api/recipes/${meal.idMeal}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newComment.trim() }),
      });

      if (res.status === 401) {
        router.push('/login');
        return;
      }

      if (res.ok) {
        const data = await res.json();
        setComments((prev) => [data.comment, ...prev]);
        setNewComment('');
      }
    } catch (err) {
      console.error('Failed to post comment:', err);
    } finally {
      setPostingComment(false);
    }
  }
  async function handleAddToCart() {
    setAddingToCart(true);
    const cartItems = isLocalRecipe
      ? ingredients.map((ingredient) => ({
          name: ingredient,
          quantity: '',
          is_optional: false,
        }))
      : [];

  if (!isLocalRecipe) {
    for (let i = 1; i <= 20; ++i) {
      const name = meal[`strIngredient${i}`]?.trim();
      const quantity =
        meal[`strMeasure${i}`]?.trim() ?? '';
      if (name) {
        cartItems.push({
          name,
          quantity,
          is_optional: false,
        });
      }
      }
    }
  try {
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: {'Content-Type' : 'application/json'},
      body: JSON.stringify({items: cartItems}),
    });
    if(res.status == 401) {
      router.push('/login');
      return;
    }
    if (res.ok) {
        localStorage.setItem(
          'cartRecipe',
          JSON.stringify({
            id: meal.idMeal,
            title: meal.strMeal,
            image: meal.strMealThumb,
            category: meal.strCategory ?? '',
            area: meal.strArea ?? '',
            ingredientCount: cartItems.length,
          })
        );
        router.push('/cart');
      }
    } catch (err) {
      console.error('Failed to add recipe to cart:', err);
    } finally {
      setAddingToCart(false);
    }
  }

  useEffect(() => {
    const savedFavorites = JSON.parse(
      localStorage.getItem('favorites') || '[]'
    );

    const alreadySaved = savedFavorites.some(
      (favorite: any) => favorite.id === meal.idMeal
    );

    setIsFavorite(alreadySaved);
  }, [meal.idMeal]);

  function handleFavorite() {
    const savedFavorites = JSON.parse(
      localStorage.getItem('favorites') || '[]'
    );

    const alreadySaved = savedFavorites.some(
      (favorite: any) => favorite.id === meal.idMeal
    );

    let updatedFavorites;

    if (alreadySaved) {
      updatedFavorites = savedFavorites.filter(
        (favorite: any) => favorite.id !== meal.idMeal
      );
    } else {
      updatedFavorites = [
        ...savedFavorites,
        {
          id: meal.idMeal,
          title: meal.strMeal,
          image: meal.strMealThumb,
          tag: meal.strCategory ?? 'Recipe',
          cuisine: meal.strArea ?? 'Unknown cuisine',
        },
      ];
    }

    localStorage.setItem(
      'favorites',
      JSON.stringify(updatedFavorites)
    );

    setIsFavorite(!alreadySaved);
  }

  return (
    <div className="foodlore-app recipe-page">
      <main className="recipe-page-shell">
        <a className="recipe-backlink" href="/">
          ← Back to recipes
        </a>

        <section className="recipe-hero">
          <div className="recipe-meta-panel">
            <p className="recipe-kicker">
              {meal.strCategory?.toUpperCase()}
            </p>

            <h1 className="recipe-title">
              {meal.strMeal}
            </h1>

            <p className="recipe-summary">
              {description ||
                (meal.strArea
                  ? `${meal.strArea} cuisine`
                  : 'A Food Lore recipe')}
            </p>

            <div className="recipe-tag-row">
              {meal.strCategory && (
                <span className="recipe-tag-pill">
                  {meal.strCategory}
                </span>
              )}

              {meal.strArea && (
                <span className="recipe-tag-pill">
                  {meal.strArea}
                </span>
              )}

              {recipeMeta && (
                <>
                  <span className="recipe-tag-pill">
                    {recipeMeta.cookingTime} min
                  </span>
                  <span className="recipe-tag-pill">
                    {recipeMeta.servings} servings
                  </span>
                </>
              )}
            </div>

            <div className="recipe-actions">
              <button
                type="button"
                className="recipe-button primary"
                onClick={handleFavorite}
              >
                {isFavorite ? '♥ Saved' : '♡ Save recipe'}
              </button>
              <button
                type="button"
                className="recipe-button primary"
                onClick={handleAddToCart}
                disabled={addingToCart}
              >
                {addingToCart ? 'Adding...' : '+ Add To Cart'}
              </button>
            </div>
          </div>

          <div className="recipe-visual-card">
            {meal.strMealThumb ? (
              <img src={meal.strMealThumb} alt={meal.strMeal} />
            ) : (
              <div
                className="recipe-visual-empty"
                role="img"
                aria-label="No recipe photo available"
              >
                <span aria-hidden="true">♡</span>
              </div>
            )}
          </div>
        </section>

        <div className="recipe-content">
          <aside className="recipe-sidebar">
            <div className="recipe-card-panel ingredients-card">
              <div className="ingredients-head">
                <h3>What you&apos;ll need</h3>
                <span className="ingredients-count">
                  {ingredients.length}
                </span>
              </div>

              <div className="ingredients-list">
                {ingredients.map((ingredient) => (
                  <label key={ingredient} className="ingredient-check-row">
                    <input type="checkbox" />
                    <span>{ingredient}</span>
                  </label>
                ))}
              </div>

            </div>
          </aside>

          <section className="recipe-steps-panel">
            <div className="steps-header">
              <h2>Let&apos;s make it</h2>
            </div>

            <div className="instructions-card">
              <p>{meal.strInstructions}</p>
            </div>
            <div className="recipe-comments-section" style={{ marginTop: '40px' }}>
              <div className="steps-header">
                <h2>Comments ({comments.length})</h2>
              </div>

              <form
                onSubmit={handlePostComment}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  marginBottom: '24px',
                }}
              >
                <textarea
                  rows={3}
                  placeholder="Share a tip, swap, or how this turned out..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    border: '1px solid rgba(0, 0, 0, 0.12)',
                    backgroundColor: '#fff',
                    fontFamily: 'inherit',
                    fontSize: '0.95rem',
                    resize: 'vertical',
                  }}
                />
                <div>
                  <button
                    type="submit"
                    className="recipe-button primary"
                    disabled={postingComment}
                  >
                    {postingComment ? 'Posting...' : 'Post comment'}
                  </button>
                </div>
              </form>

              {comments.length === 0 ? (
                <p style={{ opacity: 0.7 }}>
                  No comments yet. Be the first to share your thoughts!
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      style={{
                        padding: '16px',
                        borderRadius: '12px',
                        backgroundColor: 'rgba(255, 255, 255, 0.7)',
                        border: '1px solid rgba(0, 0, 0, 0.08)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          marginBottom: '6px',
                          fontSize: '0.85rem',
                          opacity: 0.75,
                        }}
                      >
                        <strong>{comment.author_name}</strong>
                        <span>
                          {new Date(comment.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p style={{ margin: 0, lineHeight: 1.5 }}>{comment.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}