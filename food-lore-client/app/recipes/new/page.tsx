
'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import './new-recipe.css';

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

export default function NewRecipePage() {
  const nextId = useRef(2);
  const formRef = useRef<HTMLFormElement>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [cookingTime, setCookingTime] = useState('');
  const [servings, setServings] = useState('2');
  const fileReaderRef = useRef<FileReader | null>(null);
  const [imageSource, setImageSource] = useState<'url' | 'device'>('url');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFilePreviewUrl, setImageFilePreviewUrl] = useState('');
  const [imageError, setImageError] = useState('');
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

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
  const previewImageUrl =
    imageSource === 'device' ? imageFilePreviewUrl : imageUrl.trim();
  const canPreviewImage =
    (imageSource === 'device'
      ? Boolean(imageFilePreviewUrl)
      : isHttpUrl(previewImageUrl)) && !imageLoadFailed;

  useEffect(() => {
    return () => {
      fileReaderRef.current?.abort();
    };
  }, []);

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

    if (
      imageSource === 'device' &&
      (imageFilePreviewUrl || imageError || fileReaderRef.current)
    ) {
      setError(
        'Images selected from your device are preview-only. Choose an image URL to publish with a photo.'
      );
      return;
    }

    setPublishing(true);

    try {
      const recipeData = {
        title: title.trim(),
        description: description.trim(),
        category,
        cookingTime: Number(cookingTime),
        servings: Number(servings),
        imageUrl: imageSource === 'url' ? imageUrl.trim() || null : null,
        ingredients: ingredients
          .map((item) => item.value.trim())
          .filter(Boolean),
        instructions: steps
          .map((item) => item.value.trim())
          .filter(Boolean),
      };

      const response = await fetch('/api/recipes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'same-origin',
        body: JSON.stringify(recipeData),
      });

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

  return (
    <main className="create-page">
      <div className="create-shell">
        <header className="create-header">
          <Link href="/" className="create-brand">
            <span aria-hidden="true">♡</span> food lore.
          </Link>
          <nav className="create-nav" aria-label="Page navigation">
            <Link href="/">Explore recipes</Link>
            <span aria-hidden="true">/</span>
            <Link href="/profile">My profile</Link>
          </nav>
        </header>

        <section className="create-intro">
          <p className="create-eyebrow">SHARE SOMETHING DELICIOUS</p>
          <h1>Create a recipe.</h1>
          <p>Share your favorite meal with the Food Lore community.</p>
        </section>

        <form ref={formRef} onSubmit={handleSubmit} className="create-form">
          <div className="create-details-grid">
            <div className="create-fields">
              <div className="create-field">
                <label htmlFor="recipe-title">Recipe name</label>
                <input
                  id="recipe-title"
                  type="text"
                  maxLength={120}
                  placeholder="e.g. Creamy garlic pasta"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="create-field">
                <label htmlFor="recipe-description">Description</label>
                <textarea
                  id="recipe-description"
                  rows={3}
                  maxLength={1000}
                  placeholder="Tell us about your recipe..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>

              <div className="create-meta-grid">
                <div className="create-field">
                  <label htmlFor="recipe-time">Cooking time</label>
                  <div className="create-input-suffix">
                    <input
                      id="recipe-time"
                      type="number"
                      min="1"
                      max="1440"
                      placeholder="30"
                      value={cookingTime}
                      onChange={(e) => setCookingTime(e.target.value)}
                      required
                    />
                    <span>min</span>
                  </div>
                </div>

                <div className="create-field">
                  <label htmlFor="recipe-servings">Servings</label>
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
                <label htmlFor="recipe-category">Category</label>
                <select
                  id="recipe-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                >
                  <option value="">Choose a category</option>
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <section className="create-photo">
              <fieldset className="create-image-sources">
                <legend>Recipe image</legend>
                <label>
                  <input
                    type="radio"
                    name="image-source"
                    checked={imageSource === 'url'}
                    onChange={() => {
                      setImageSource('url');
                      fileReaderRef.current?.abort();
                      fileReaderRef.current = null;
                      setImageFilePreviewUrl('');
                      setImageLoadFailed(false);
                      setImageError('');
                    }}
                  />
                  Image URL
                </label>
                <label>
                  <input
                    type="radio"
                    name="image-source"
                    checked={imageSource === 'device'}
                    onChange={() => {
                      setImageSource('device');
                      setImageLoadFailed(false);
                      setImageError('');
                    }}
                  />
                  From device
                </label>
              </fieldset>

              {imageSource === 'url' ? (
                <div className="create-field">
                  <label htmlFor="recipe-image">Image URL</label>
                  <input
                    key="recipe-image-url"
                    id="recipe-image"
                    className="create-image-url"
                    type="url"
                    pattern="https?://.+"
                    maxLength={2048}
                    placeholder="https://example.com/recipe.jpg"
                    value={imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value);
                      setImageLoadFailed(false);
                    }}
                  />
                </div>
              ) : (
                <div className="create-field">
                  <label htmlFor="recipe-image-file">Choose an image</label>
                  <input
                    key="recipe-image-file"
                    id="recipe-image-file"
                    className="create-image-file"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setImageError('');
                      setImageLoadFailed(false);

                      if (file && !file.type.startsWith('image/')) {
                        fileReaderRef.current?.abort();
                        fileReaderRef.current = null;
                        setImageFilePreviewUrl('');
                        setImageError('Choose an image file.');
                        return;
                      }

                      if (file && file.size > 5 * 1024 * 1024) {
                        fileReaderRef.current?.abort();
                        fileReaderRef.current = null;
                        setImageFilePreviewUrl('');
                        setImageError('Choose an image smaller than 5 MB.');
                        return;
                      }

                      fileReaderRef.current?.abort();
                      fileReaderRef.current = null;
                      setImageFilePreviewUrl('');

                      if (file) {
                        const reader = new FileReader();
                        fileReaderRef.current = reader;
                        reader.onload = () => {
                          if (fileReaderRef.current !== reader) return;
                          fileReaderRef.current = null;

                          if (typeof reader.result !== 'string') {
                            setImageError('Could not read this image file.');
                            return;
                          }

                          setImageFilePreviewUrl(reader.result);
                        };
                        reader.onerror = () => {
                          if (fileReaderRef.current !== reader) return;
                          fileReaderRef.current = null;
                          setImageError('Could not read this image file.');
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                </div>
              )}
              {imageError && (
                <p className="create-error" role="alert">{imageError}</p>
              )}

              <div className="create-image-placeholder">
                {canPreviewImage ? (
                  <img
                    className="create-image-preview"
                    src={previewImageUrl}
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
                {imageSource === 'url'
                  ? 'Use a public image URL.'
                  : 'Choose an image up to 5 MB. This local preview is not uploaded or saved.'}
              </p>
            </section>
          </div>

          <section className="create-section">
            <h2>Ingredients</h2>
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
            <h2>Cooking instructions</h2>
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
            <button type="submit" className="create-submit">
              Preview recipe →
            </button>
          </div>
        </form>

        {showPreview && (
          <section className="create-preview">
            <p className="create-eyebrow">RECIPE PREVIEW</p>
            {canPreviewImage && (
              <img
                className="create-preview-image"
                src={previewImageUrl}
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
import { Suspense } from 'react';
import NewRecipeClient from './NewRecipeClient';

export default function NewRecipePage() {
  return (
    <Suspense fallback={<div>Loading recipe form...</div>}>
      <NewRecipeClient />
    </Suspense>
  );
}
