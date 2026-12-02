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
  const allRecipes = request.nextUrl.searchParams.get("all") === "true";
  const category = request.nextUrl.searchParams.get("category");
  const ingredient = request.nextUrl.searchParams.get("ingredient");
  const ingredientsParam = request.nextUrl.searchParams.get("ingredients");

  // Show community recipes and a starter set from common MealDB categories.
  if (allRecipes) {
    try {
      const categories = [
        "Breakfast",
        "Seafood",
        "Chicken",
        "Dessert",
        "Vegetarian",
      ];
      const [userRecipeResult, categoryResults] = await Promise.all([
        getDb().query<UserRecipeSearchRow>(
          `SELECT id::text AS id, title, image_url, category
           FROM recipes
           ORDER BY created_at DESC`
        ),
        Promise.all(
          categories.map(async (categoryName) => {
            const response = await fetch(
              `https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(categoryName)}`
            );

            if (!response.ok) {
              throw new Error(`Could not load ${categoryName} recipes.`);
            }

            const data = await response.json();
            return (data.meals ?? []).map((meal: any) => ({
              id: meal.idMeal,
              title: meal.strMeal,
              image: meal.strMealThumb,
              category: categoryName,
              cuisine: null,
            }));
          })
        ),
      ]);

      const mealDbRecipes = new Map();
      for (const recipes of categoryResults) {
        for (const recipe of recipes) {
          mealDbRecipes.set(recipe.id, recipe);
        }
      }

      return NextResponse.json({
        recipes: [
          ...userRecipeResult.rows.map(toUserRecipeResult),
          ...mealDbRecipes.values(),
        ],
      });
    } catch (error) {
      console.error("Could not load all recipes:", error);

      return NextResponse.json(
        { error: "Could not load recipes." },
        { status: 500 }
      );
    }
  }

  // Find recipes containing every requested ingredient.
  if (ingredientsParam !== null) {
    const ingredients = Array.from(
      new Set(
        ingredientsParam
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
          .map((value) => value.toLowerCase())
      )
    );

    if (ingredients.length < 2 || ingredients.length > 8) {
      return NextResponse.json(
        { error: "Enter between 2 and 8 different ingredients." },
        { status: 400 }
      );
    }

    try {
      const [ingredientResults, userRecipeResult] = await Promise.all([
        Promise.all(
          ingredients.map(async (ingredientName) => {
            const response = await fetch(
              `https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(ingredientName)}`
            );

            if (!response.ok) {
              throw new Error(
                `Could not search recipes for ${ingredientName}.`
              );
            }

            const data = await response.json();
            return data.meals ?? [];
          })
        ),
        getDb().query<UserRecipeSearchRow>(
          `SELECT id::text AS id, title, image_url, category
           FROM recipes
           WHERE NOT EXISTS (
             SELECT 1
             FROM unnest($1::text[]) AS requested(ingredient)
             WHERE NOT EXISTS (
               SELECT 1
               FROM unnest(recipes.ingredients) AS recipe_ingredient
               WHERE recipe_ingredient ILIKE '%' || requested.ingredient || '%'
             )
           )
           ORDER BY created_at DESC
           LIMIT 50`,
          [ingredients]
        ),
      ]);

      const otherIngredientIds = ingredientResults
        .slice(1)
        .map(
          (meals: any[]) =>
            new Set(meals.map((meal) => String(meal.idMeal)))
        );
      const mealDbRecipes = (ingredientResults[0] ?? [])
        .filter((meal: any) =>
          otherIngredientIds.every((ids: Set<string>) =>
            ids.has(String(meal.idMeal))
          )
        )
        .map((meal: any) => ({
          id: meal.idMeal,
          title: meal.strMeal,
          image: meal.strMealThumb,
          category: "Recipe",
          cuisine: null,
        }));

      return NextResponse.json({
        recipes: [
          ...userRecipeResult.rows.map(toUserRecipeResult),
          ...mealDbRecipes,
        ],
      });
    } catch (error) {
      console.error("Could not search recipes by multiple ingredients:", error);

      return NextResponse.json(
        { error: "Could not search recipes by those ingredients." },
        { status: 500 }
      );
    }
  }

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
    const [searchResponse, ingredientResponse, userRecipeResult] =
      await Promise.all([
      fetch(
        `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`
      ),
      fetch(
        `https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(query)}`
      ),
      getDb().query<UserRecipeSearchRow>(
        `SELECT id::text AS id, title, image_url, category
         FROM recipes
         WHERE title ILIKE $1
            OR EXISTS (
              SELECT 1
              FROM unnest(ingredients) AS recipe_ingredient
              WHERE recipe_ingredient ILIKE $1
            )
         ORDER BY created_at DESC
         LIMIT 50`,
        [`%${query}%`]
      ),
    ]);

    if (!searchResponse.ok || !ingredientResponse.ok) {
      throw new Error("Recipe search failed");
    }

    const [searchData, ingredientData] = await Promise.all([
      searchResponse.json(),
      ingredientResponse.json(),
    ]);

    const mealDbRecipes = new Map();
    for (const meal of [
      ...(ingredientData.meals ?? []),
      ...(searchData.meals ?? []),
    ]) {
      mealDbRecipes.set(meal.idMeal, {
        id: meal.idMeal,
        title: meal.strMeal,
        image: meal.strMealThumb,
        category: meal.strCategory ?? "Recipe",
        cuisine: meal.strArea ?? null,
      });
    }

    const userRecipes = userRecipeResult.rows.map(toUserRecipeResult);
    return NextResponse.json({
      recipes: [...userRecipes, ...mealDbRecipes.values()],
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { error: "Could not retrieve recipes" },
      { status: 500 }
    );
  }
}