import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/src/components/lib/db";

type UserRecipeSearchRow = {
  id: string;
  title: string;
  image_url: string | null;
  category: string;
};

function toUserRecipeResult(recipe: UserRecipeSearchRow) {
  return {
    id: `user-${recipe.id}`,
    title: recipe.title,
    image: recipe.image_url,
    category: recipe.category,
    cuisine: "Unknown cuisine",
  };
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim();
  const category = request.nextUrl.searchParams.get("category");
  const ingredient = request.nextUrl.searchParams.get("ingredient");

  // CATEGORY FILTER
  if (category) {
    try {
      const [response, userRecipeResult] = await Promise.all([
        fetch(
          `https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(category)}`
        ),
        getDb().query<UserRecipeSearchRow>(
          `SELECT id::text AS id, title, image_url, category
           FROM recipes
           WHERE category = $1
           ORDER BY created_at DESC
           LIMIT 50`,
          [category]
        ),
      ]);

      if (!response.ok) {
        throw new Error("Category search failed");
      }

      const data = await response.json();

      const mealDbRecipes =
        data.meals?.map((meal: any) => ({
          id: meal.idMeal,
          title: meal.strMeal,
          image: meal.strMealThumb,
          category,
          cuisine: null,
        })) ?? [];

      const userRecipes = userRecipeResult.rows.map(toUserRecipeResult);
      return NextResponse.json({ recipes: [...userRecipes, ...mealDbRecipes] });
    } catch (error) {
      console.error(error);

      return NextResponse.json(
        { error: "Could not retrieve category recipes" },
        { status: 500 }
      );
    }
  }

  // INGREDIENT FILTER
  if (ingredient) {
    try {
      const [response, userRecipeResult] = await Promise.all([
        fetch(
          `https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(ingredient)}`
        ),
        getDb().query<UserRecipeSearchRow>(
          `SELECT id::text AS id, title, image_url, category
           FROM recipes
           WHERE EXISTS (
             SELECT 1
             FROM unnest(ingredients) AS recipe_ingredient
             WHERE recipe_ingredient ILIKE $1
           )
           ORDER BY created_at DESC
           LIMIT 50`,
          [`%${ingredient}%`]
        ),
      ]);

      if (!response.ok) {
        throw new Error("Ingredient search failed");
      }

      const data = await response.json();

      const mealDbRecipes =
        data.meals?.map((meal: any) => ({
          id: meal.idMeal,
          title: meal.strMeal,
          image: meal.strMealThumb,
          category: "Recipe",
          cuisine: null,
        })) ?? [];

      const userRecipes = userRecipeResult.rows.map(toUserRecipeResult);
      return NextResponse.json({ recipes: [...userRecipes, ...mealDbRecipes] });
    } catch (error) {
      console.error(error);

      return NextResponse.json(
        { error: "Could not retrieve ingredient recipes" },
        { status: 500 }
      );
    }
  }

  // NAME SEARCH
  if (!query) {
    return NextResponse.json(
      { error: "Search term is required" },
      { status: 400 }
    );
  }

  try {
    const [response, userRecipeResult] = await Promise.all([
      fetch(
        `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`
      ),
      getDb().query<UserRecipeSearchRow>(
        `SELECT id::text AS id, title, image_url, category
         FROM recipes
         WHERE title ILIKE $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [`%${query}%`]
      ),
    ]);

    if (!response.ok) {
      throw new Error("Recipe search failed");
    }

    const data = await response.json();

    const mealDbRecipes =
      data.meals?.map((meal: any) => ({
        id: meal.idMeal,
        title: meal.strMeal,
        image: meal.strMealThumb,
        category: meal.strCategory,
        cuisine: meal.strArea,
      })) ?? [];

    const userRecipes = userRecipeResult.rows.map(toUserRecipeResult);
    return NextResponse.json({ recipes: [...userRecipes, ...mealDbRecipes] });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { error: "Could not retrieve recipes" },
      { status: 500 }
    );
  }
}