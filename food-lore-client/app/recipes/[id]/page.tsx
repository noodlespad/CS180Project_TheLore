import '@/app/globals.css';
import RecipeDetails from '@/src/components/recipe/RecipeDetails';
import { getDb } from '@/src/components/lib/db';

export const instant = false;

type LocalRecipe = {
  id: string;
  title: string;
  description: string;
  category: string | null;
  cooking_time: number | null;
  servings: number | null;
  image_url: string | null;
  ingredients: string[];
  instructions: string[];
  author_name: string;
  user_id: string;
};

type MealDBRecipe = {
  idMeal: string;
  strMeal: string;
  strMealThumb: string | null;
  strCategory: string | null;
  strArea: string | null;
  strInstructions: string | null;
  [key: string]: string | null;
};

type UserRecipeRow = {
  id: string;
  title: string;
  description: string;
  category: string;
  cooking_time_minutes: number;
  servings: number;
  image_url: string | null;
  ingredients: string[];
  instructions: string[];
  author_name: string;
  user_id: string;
};

export default async function RecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (id.startsWith('user-')) {
    const userRecipeId = id.slice('user-'.length);
    if (
      !/^[1-9]\d{0,18}$/.test(userRecipeId) ||
      (userRecipeId.length === 19 &&
        userRecipeId > '9223372036854775807')
    ) {
      return <div>Recipe not found.</div>;
    }

    const result = await getDb().query<UserRecipeRow>(
      `
      SELECT
        r.id::text AS id,
        r.title,
        r.description,
        r.category,
        r.cooking_time_minutes,
        r.servings,
        r.image_url,
        r.ingredients,
        r.instructions,
        r.user_id::text AS user_id,
        u.display_name AS author_name
      FROM recipes r
      JOIN users u
        ON r.user_id = u.id
      WHERE r.id = $1
      LIMIT 1
      `,
      [userRecipeId]
    );

    const recipe = result.rows[0];
    if (!recipe) {
      return <div>Recipe not found.</div>;
    }

    const meal = {
      idMeal: id,
      strMeal: recipe.title,
      strMealThumb: recipe.image_url ?? '',
      strCategory: recipe.category ?? '',
      strArea: '',
      strInstructions: recipe.instructions.join('\n\n'),
    };

    return (
      <RecipeDetails
        meal={meal}
        ingredients={recipe.ingredients}
        description={recipe.description}
        recipeMeta={{
          cookingTime: recipe.cooking_time_minutes,
          servings: recipe.servings,
        }}
        authorName={recipe.author_name}
        recipeOwnerId={recipe.user_id}
        isLocalRecipe
      />
    );
  }

  // 1. First check Food Lore / Neon
  try {
    const result = await getDb().query<LocalRecipe>(
      `
        SELECT
          r.id::text AS id,
          r.title,
          r.description,
          r.category,
          r.cooking_time_minutes AS cooking_time,
          r.servings,
          r.image_url,
          r.ingredients,
          r.instructions,
          r.user_id::text AS user_id,
          u.display_name AS author_name
        FROM recipes r
        JOIN users u
          ON r.user_id = u.id
        WHERE r.id = $1
        LIMIT 1
        `,
      [id]
    );

    const localRecipe = result.rows[0];

    if (localRecipe) {
      return (
        <RecipeDetails
          meal={{
            idMeal: localRecipe.id,
            strMeal: localRecipe.title,
            strMealThumb: localRecipe.image_url ?? '',
            strCategory: localRecipe.category ?? '',
            strArea: '',
            strInstructions:
              localRecipe.instructions?.join('\n\n') ?? '',
          }}
          ingredients={localRecipe.ingredients ?? []}
          description={localRecipe.description ?? ''}
          recipeMeta={{
            cookingTime: localRecipe.cooking_time,
            servings: localRecipe.servings,
          }}
          authorName={localRecipe.author_name}
          recipeOwnerId={localRecipe.user_id}
          isLocalRecipe={true}
        />
      );
    }
  } catch (error) {
    console.error('Could not load Food Lore recipe:', error);
  }

  // 2. If not found in Neon, try TheMealDB
  try {
    const response = await fetch(
      `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${id}`,
      {
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      return <div>Recipe not found.</div>;
    }

    const data = await response.json();

    const meal: MealDBRecipe | undefined = data.meals?.[0];

    if (!meal) {
      return <div>Recipe not found.</div>;
    }

    const ingredients: string[] = [];

    for (let i = 1; i <= 20; i++) {
      const ingredient = meal[`strIngredient${i}`];
      const measure = meal[`strMeasure${i}`];

      if (ingredient?.trim()) {
        ingredients.push(
          `${measure?.trim() ?? ''} ${ingredient.trim()}`.trim()
        );
      }
    }

    return (
      <RecipeDetails
        meal={{
          ...meal,
          strMealThumb: meal.strMealThumb ?? '',
          strCategory: meal.strCategory ?? '',
          strArea: meal.strArea ?? '',
          strInstructions: meal.strInstructions ?? '',
        }}
        ingredients={ingredients}
        isLocalRecipe={false}
      />
    );
  } catch (error) {
    console.error('Could not load MealDB recipe:', error);

    return <div>Recipe not found.</div>;
  }
}