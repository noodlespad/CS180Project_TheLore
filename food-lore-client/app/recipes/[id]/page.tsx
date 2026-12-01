import '@/app/globals.css';
import RecipeDetails from '@/src/components/recipe/RecipeDetails';
import { getDb } from '@/src/components/lib/db';

type Meal = {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
  strCategory: string;
  strArea: string;
  strInstructions: string;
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
      `SELECT
         id::text AS id, title, description, category,
         cooking_time_minutes, servings, image_url,
         ingredients, instructions
       FROM recipes
       WHERE id = $1
       LIMIT 1`,
      [userRecipeId]
    );

    const recipe = result.rows[0];
    if (!recipe) {
      return <div>Recipe not found.</div>;
    }

    const meal: Meal = {
      idMeal: id,
      strMeal: recipe.title,
      strMealThumb: recipe.image_url ?? '',
      strCategory: recipe.category,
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
      />
    );
  }

  const response = await fetch(
    `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${id}`
  );

  const data = await response.json();

  const meal: Meal | undefined = data.meals?.[0];

  if (!meal) {
    return <div>Recipe not found.</div>;
  }

  const ingredients: string[] = [];

  for (let i = 1; i <= 20; i++) {
    const ingredient = meal[`strIngredient${i}`];
    const measure = meal[`strMeasure${i}`];

    if (ingredient && ingredient.trim()) {
      ingredients.push(
        `${measure?.trim() ?? ''} ${ingredient.trim()}`.trim()
      );
    }
  }

  return (
    <RecipeDetails
      meal={meal}
      ingredients={ingredients}
    />
  );
}