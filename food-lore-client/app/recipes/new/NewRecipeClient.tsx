'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import './new-recipe.css';
import '@/app/globals.css';
import { useSearchParams } from 'next/navigation';

type RecipeEntry = {
  id: number;
  value: string;
};

const categories = ['Breakfast', 'Lunch', 'Dinner', 'Dessert', 'Snack'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function NewRecipeClient() {
  const nextId = useRef(2);
  const formRef = useRef<HTMLFormElement>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [cookingTime, setCookingTime] = useState('');
  const [servings, setServings] = useState('2');
  //const fileReaderRef = useRef<FileReader | null>(null);
  //const [imageSource, setImageSource] = useState<'url' | 'device'>('url');
  const [imageUrl, setImageUrl] = useState('');
  //const [imageFilePreviewUrl, setImageFilePreviewUrl] = useState('');
  //const [imageError, setImageError] = useState('');
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  const [user, setUser] = useState<any>(null);

  const searchParams = useSearchParams();
  const draftParam = searchParams.get('draft');

  const editParam = searchParams.get('edit');

  const [savingDraft, setSavingDraft] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftMessage, setDraftMessage] = useState('');

  const [ingredients, setIngredients] = useState<RecipeEntry[]>([
    { id: 0, value: '' },
  ]);

  const [steps, setSteps] = useState<RecipeEntry[]>([
    { id: 1, value: '' },
  ]);

  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  /*const previewImageUrl =
    imageSource === 'device' ? imageFilePreviewUrl : imageUrl.trim(); 
  const canPreviewImage =
    (imageSource === 'device'
      ? Boolean(imageFilePreviewUrl)
      : isHttpUrl(previewImageUrl)) && !imageLoadFailed;

  useEffect(() => {
    return () => {
      fileReaderRef.current?.abort();
    };
  }, []); */

  useEffect(() => {
  async function loadRecipeForEditing() {
    if (!editParam) return;

    try {
      const response = await fetch(`/api/recipes/${editParam}`);

      if (!response.ok) {
        throw new Error('Could not load recipe.');
      }

      const data = await response.json();
      const recipe = data.recipe;

      setTitle(recipe.title ?? '');
      setDescription(recipe.description ?? '');
      setCategory(recipe.category ?? '');

      setCookingTime(
        recipe.cooking_time_minutes != null
          ? String(recipe.cooking_time_minutes)
          : ''
      );

      setServings(
        recipe.servings != null
          ? String(recipe.servings)
          : '2'
      );

      setImageUrl(recipe.image_url ?? '');

      setIngredients(
        recipe.ingredients?.length
          ? recipe.ingredients.map(
              (value: string, index: number) => ({
                id: index,
                value,
              })
            )
          : [{ id: 0, value: '' }]
      );

      setSteps(
        recipe.instructions?.length
          ? recipe.instructions.map(
              (value: string, index: number) => ({
                id: index + 100,
                value,
              })
            )
          : [{ id: 1, value: '' }]
      );
    } catch (error) {
      console.error('Could not load recipe:', error);
      setError('Could not load recipe.');
    }
  }

  loadRecipeForEditing();
}, [editParam]);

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

  useEffect(() => {
  async function loadDraft() {
    if (!draftParam) {
      setDraftId(null);
      return;
    }

    try {
      const response = await fetch(
        `/api/recipes/drafts/${draftParam}`
      );

      if (!response.ok) {
        throw new Error('Could not load draft.');
      }

      const data = await response.json();
      const draft = data.draft;

      setDraftId(draft.id);
      setTitle(draft.title ?? '');
      setDescription(draft.description ?? '');
      setCategory(draft.category ?? '');

      setCookingTime(
        draft.cooking_time != null
          ? String(draft.cooking_time)
          : ''
      );

      setServings(
        draft.servings != null
          ? String(draft.servings)
          : '2'
      );

      setImageUrl(draft.image_url ?? '');

      setIngredients(
        draft.ingredients?.length
          ? draft.ingredients.map(
              (value: string, index: number) => ({
                id: index,
                value,
              })
            )
          : [{ id: 0, value: '' }]
      );

      setSteps(
        draft.instructions?.length
          ? draft.instructions.map(
              (value: string, index: number) => ({
                id: index + 100,
                value,
              })
            )
          : [{ id: 1, value: '' }]
      );
    } catch (error) {
      console.error('Could not load draft:', error);
      setError('Could not load draft.');
    }
  }

  loadDraft();
}, [draftParam]);

  // Add another ingredient input
  function addIngredient() {
    setIngredients((current) => [
      ...current,
      ...(current.length < 50 ? [{ id: nextId.current++, value: '' }] : []),
    ]);
  }

  // Add another cooking instruction
  function addStep() {
    setSteps((current) => [
      ...current,
      ...(current.length < 40 ? [{ id: nextId.current++, value: '' }] : []),
    ]);
  }

  // Validate the form and show a preview
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    const validIngredients = ingredients.filter(
      (item) => item.value.trim() !== ''
    );

    const validSteps = steps.filter(
      (item) => item.value.trim() !== ''
    );

    if (validIngredients.length === 0 || validSteps.length === 0) {
      setError('Please add at least one ingredient and one cooking step.');
      return;
    }

    setShowPreview(true);
  }

  async function handlePublish() {
    if (publishing || publishedId || !formRef.current?.reportValidity()) return;

    setError('');

    /*if (
      imageSource === 'device' &&
      (imageFilePreviewUrl || imageError || fileReaderRef.current)
    ) {
      setError(
        'Images selected from your device are preview-only. Choose an image URL to publish with a photo.'
      );
      return;
    }*/

    setPublishing(true);

    try {
      const recipeData = {
        title: title.trim(),
        description: description.trim(),
        category,
        cookingTime: Number(cookingTime),
        servings: Number(servings),
        imageUrl: imageUrl.trim() || null,
        ingredients: ingredients
          .map((item) => item.value.trim())
          .filter(Boolean),
        instructions: steps
          .map((item) => item.value.trim())
          .filter(Boolean),
      };

      const response = await fetch(
        editParam ? `/api/recipes/${editParam}` : '/api/recipes',
        {
          method: editParam ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'same-origin',
          body: JSON.stringify(recipeData),
        }
      );

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error('The server returned an invalid response.');
      }

      if (!isRecord(payload)) {
        throw new Error('The server returned an invalid response.');
      }

      if (!response.ok) {
        throw new Error(
          typeof payload.error === 'string'
            ? payload.error
            : 'Unable to publish recipe.'
        );
      }

      if (
        !isRecord(payload.recipe) ||
        typeof payload.recipe.id !== 'string' ||
        !payload.recipe.id
      ) {
        throw new Error(
          'Recipe ID was not returned. Check Neon before retrying.'
        );
      }

      setPublishedId(payload.recipe.id);
      setShowPreview(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setPublishing(false);
    }
  }

  // saves a draft of the recipe to the server
  async function handleSaveDraft() {
    if (savingDraft) return;

    setSavingDraft(true);
    setError('');
    setDraftMessage('');

    try {
      const draftData = {
        id: draftId,
        title: title.trim(),
        description: description.trim(),
        category,
        cookingTime: cookingTime
          ? Number(cookingTime)
          : null,
        servings: servings
          ? Number(servings)
          : null,
        imageUrl:
          imageUrl.trim() || null,
        ingredients: ingredients
          .map((item) => item.value.trim())
          .filter(Boolean),
        instructions: steps
          .map((item) => item.value.trim())
          .filter(Boolean),
      };

      const response = await fetch('/api/recipes/drafts', {
        method: draftId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(draftData),
      });

      const data = await response.json();

      if (!response.ok) {
        console.error('Draft save failed:', {
          status: response.status,
          data,
        });

        throw new Error(
          data.error ?? `Unable to save draft (${response.status}).`
        );
      }

      setDraftId(data.draft.id);
      setDraftMessage('Draft saved.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save draft.'
      );
    } finally {
      setSavingDraft(false);
    }
  }

  return (
    <main className="create-page">
      <div className="create-shell">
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

        <section className="create-intro">
          <p className="create-eyebrow">SHARE SOMETHING DELICIOUS</p>
          <h1>Post a recipe.</h1>
          <p>Share your favorite meal with the Food Lore community.</p>
        </section>

        <form ref={formRef} onSubmit={handleSubmit} className="create-form">
          <div className="create-details-grid">
            <div className="create-fields">
              <div className="create-field">
                <label htmlFor="recipe-title">Recipe name <span className="required-star">*</span></label>
                <input
                  id="recipe-title"
                  type="text"
                  maxLength={120}
                  placeholder="e.g. Creamy garlic pasta (required)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="create-field">
                <label htmlFor="recipe-description">Description <span className="required-star">*</span></label>
                <textarea
                  id="recipe-description"
                  rows={3}
                  maxLength={1000}
                  placeholder="Tell us about your recipe... (required)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required 
                />
              </div>

              <div className="create-meta-grid">
                <div className="create-field">
                  <label htmlFor="recipe-time">Cooking time <span className="required-star">*</span></label>
                  <div className="create-input-suffix">
                    <input
                      id="recipe-time"
                      type="number"
                      min="1"
                      max="1440"
                      placeholder="30 (required)"
                      value={cookingTime}
                      onChange={(e) => setCookingTime(e.target.value)}
                      required
                    />
                    <span>min</span>
                  </div>
                </div>

                <div className="create-field">
                  <label htmlFor="recipe-servings">Servings <span className="required-star">*</span></label>
                  <input
                    id="recipe-servings"
                    type="number"
                    min="1"
                    max="100"
                    value={servings}
                    onChange={(e) => setServings(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="create-field create-category">
                <label htmlFor="recipe-category">Category <span className="required-star">*</span></label>
                <select
                  id="recipe-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                >
                  <option value="">Choose a category *</option>
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <section className="create-photo">
              <div className="create-field">
                <label htmlFor="recipe-image">
                  Recipe image
                  <span className="optional-label"> (optional)</span>
                </label>

                <input
                  id="recipe-image"
                  className="create-image-url"
                  type="url"
                  pattern="https?://.+"
                  maxLength={2048}
                  placeholder="Paste a public image URL"
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    setImageLoadFailed(false);
                  }}
                />
              </div>

              <div className="create-image-placeholder">
                {isHttpUrl(imageUrl.trim()) && !imageLoadFailed ? (
                  <img
                    className="create-image-preview"
                    src={imageUrl.trim()}
                    alt={`${title.trim() || 'Recipe'} preview`}
                    onError={() => setImageLoadFailed(true)}
                  />
                ) : (
                  <div
                    className="create-image-empty"
                    role="img"
                    aria-label="Recipe image preview"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="5" width="14" height="14" rx="2" />
                      <circle cx="8.5" cy="10" r="1.5" />
                      <path d="m17 14 2 2 3-3M19 3v6M16 6h6" />
                      <path d="m5 17 4-4 3 3" />
                    </svg>

                    <span>
                      {imageLoadFailed
                        ? 'Image could not be loaded. Check the URL.'
                        : 'Add a photo of your dish'}
                    </span>
                  </div>
                )}
              </div>

              <p className="create-photo-note">
                Paste a public image URL. This field is optional.
              </p>
            </section>
          </div>
          <section className="create-section">
            <h2>Ingredients <span className="required-star">*</span></h2>
            {ingredients.map((ingredient, index) => (
              <div key={ingredient.id} className="create-entry">
                <input
                  type="text"
                  aria-label={`Ingredient ${index + 1}`}
                  placeholder="e.g. 2 cups of pasta"
                  maxLength={200}
                  value={ingredient.value}
                  onChange={(e) => {
                    setIngredients((current) =>
                      current.map((item) =>
                        item.id === ingredient.id
                          ? { ...item, value: e.target.value }
                          : item
                      )
                    );
                  }}
                />
                {ingredients.length > 1 && (
                  <button
                    type="button"
                    className="create-remove"
                    aria-label={`Remove ingredient ${index + 1}`}
                    onClick={() =>
                      setIngredients((current) =>
                        current.filter((item) => item.id !== ingredient.id)
                      )
                    }
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="create-add"
              onClick={addIngredient}
              disabled={ingredients.length >= 50}
            >
              + Add ingredient
            </button>
          </section>

          <section className="create-section">
            <h2>Cooking instructions <span className="required-star">*</span></h2>
            {steps.map((step, index) => (
              <div key={step.id} className="create-step">
                <textarea
                  aria-label={`Cooking step ${index + 1}`}
                  rows={2}
                  maxLength={2000}
                  placeholder={`Step ${index + 1} — Describe ${index === 0 ? 'the first' : 'this'} step...`}
                  value={step.value}
                  onChange={(e) => {
                    setSteps((current) =>
                      current.map((item) =>
                        item.id === step.id
                          ? { ...item, value: e.target.value }
                          : item
                      )
                    );
                  }}
                />
                {steps.length > 1 && (
                  <button
                    type="button"
                    className="create-remove"
                    aria-label={`Remove step ${index + 1}`}
                    onClick={() =>
                      setSteps((current) =>
                        current.filter((item) => item.id !== step.id)
                      )
                    }
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="create-add"
              onClick={addStep}
              disabled={steps.length >= 40}
            >
              + Add step
            </button>
          </section>

          {error && !showPreview && (
            <p className="create-error" role="alert">{error}</p>
          )}

          <div className="create-actions">
            <button
              type="button"
              className="create-draft-btn"
              onClick={handleSaveDraft}
              disabled={savingDraft}
            >
              {savingDraft ? 'Saving...' : 'Save draft'}
            </button>

            <button
              type="submit"
              className="create-submit"
            >
              Preview recipe →
            </button>
          </div>

          {draftMessage && (
            <p className="create-draft-message">
              {draftMessage}
            </p>
          )}
        </form>

        {showPreview && (
          <section className="create-preview">
            <p className="create-eyebrow">RECIPE PREVIEW</p>
            {isHttpUrl(imageUrl.trim()) && !imageLoadFailed && (
                <img
                  className="create-preview-image"
                  src={imageUrl.trim()}
                  alt={`${title.trim() || 'Recipe'} preview`}
                />
              )}
            <h2>{title.trim()}</h2>
            <p>{description.trim()}</p>

            <p className="create-preview-meta">
              {category} · {cookingTime} min · {servings} servings
            </p>

            <h3>Ingredients</h3>
            <ul>
              {ingredients.filter((item) => item.value.trim()).map(
                (item) => <li key={item.id}>{item.value}</li>
              )}
            </ul>

            <h3>Instructions</h3>
            <ol>
              {steps.filter((item) => item.value.trim()).map(
                (item) => <li key={item.id}>{item.value}</li>
              )}
            </ol>

            <p className="create-preview-notice">
              Review your recipe before publishing it to Food Lore.
            </p>
            {error && <p className="create-error" role="alert">{error}</p>}
            <button
              type="button"
              className="create-submit"
              onClick={handlePublish}
              disabled={publishing}
            >
              {publishing ? 'Publishing...' : 'Publish recipe →'}
            </button>
          </section>
        )}

        {publishedId && (
          <section className="create-preview" role="status">
            <h2>Recipe published!</h2>
            <p>Your recipe was successfully saved to Food Lore.</p>
            <p>Recipe ID: {publishedId}</p>
          </section>
        )}
      </div>
    </main>
  );
}
