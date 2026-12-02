import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/src/components/lib/db';

type UserRecipeSearchRow = {
  id: string;
  title: string;
  image_url: string | null;
  category: string;
  author_name: string;
};

function toUserRecipeResult(recipe: UserRecipeSearchRow) {
  return {
    id: `user-${recipe.id}`,
    title: recipe.title,
    image: recipe.image_url,
    category: recipe.category,
    cuisine: 'Unknown cuisine',
    author_name: recipe.author_name,
  };
}

function toMealDbRecipe(
  meal: any,
  category = 'Recipe'
) {
  return {
    id: meal.idMeal,
    title: meal.strMeal,
    image: meal.strMealThumb,
    category: meal.strCategory ?? category,
    cuisine: meal.strArea ?? null,
    author_name: null,
  };
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q')?.trim();
  const allRecipes =
    request.nextUrl.searchParams.get('all') === 'true';
  const category =
    request.nextUrl.searchParams.get('category');
  const ingredient =
    request.nextUrl.searchParams.get('ingredient');
  const ingredientsParam =
    request.nextUrl.searchParams.get('ingredients');

  // ALL RECIPES
  if (allRecipes) {
    try {
      const categories = [
        'Breakfast',
        'Seafood',
        'Chicken',
        'Dessert',
        'Vegetarian',
      ];

      const [userRecipeResult, categoryResults] =
        await Promise.all([
          getDb().query<UserRecipeSearchRow>(
            `
            SELECT
              r.id::text AS id,
              r.title,
              r.image_url,
              r.category,
              u.display_name AS author_name
            FROM recipes r
            JOIN users u
              ON r.user_id = u.id
            ORDER BY r.created_at DESC
            `
          ),

          Promise.all(
            categories.map(async (categoryName) => {
              const response = await fetch(
                `https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(
                  categoryName
                )}`
              );

              if (!response.ok) {
                throw new Error(
                  `Could not load ${categoryName} recipes.`
                );
              }

              const data = await response.json();

              return (data.meals ?? []).map((meal: any) => ({
                ...toMealDbRecipe(meal, categoryName),
                category: categoryName,
              }));
            })
          ),
        ]);

      const mealDbRecipes = new Map<string, any>();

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
      console.error('Could not load all recipes:', error);

      return NextResponse.json(
        { error: 'Could not load recipes.' },
        { status: 500 }
      );
    }
  }

  // MULTIPLE INGREDIENT SEARCH
  if (ingredientsParam !== null) {
    const ingredients = Array.from(
      new Set(
        ingredientsParam
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean)
          .map((value) => value.toLowerCase())
      )
    );

    if (ingredients.length < 2 || ingredients.length > 8) {
      return NextResponse.json(
        {
          error:
            'Enter between 2 and 8 different ingredients.',
        },
        { status: 400 }
      );
    }

    try {
      const [ingredientResults, userRecipeResult] =
        await Promise.all([
          Promise.all(
            ingredients.map(async (ingredientName) => {
              const response = await fetch(
                `https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(
                  ingredientName
                )}`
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
            `
            SELECT
              r.id::text AS id,
              r.title,
              r.image_url,
              r.category,
              u.display_name AS author_name
            FROM recipes r
            JOIN users u
              ON r.user_id = u.id
            WHERE NOT EXISTS (
              SELECT 1
              FROM unnest($1::text[]) AS requested(ingredient)
              WHERE NOT EXISTS (
                SELECT 1
                FROM unnest(r.ingredients) AS recipe_ingredient
                WHERE recipe_ingredient ILIKE
                  '%' || requested.ingredient || '%'
              )
            )
            ORDER BY r.created_at DESC
            LIMIT 50
            `,
            [ingredients]
          ),
        ]);

      const otherIngredientIds = ingredientResults
        .slice(1)
        .map(
          (meals: any[]) =>
            new Set(
              meals.map((meal) => String(meal.idMeal))
            )
        );

      const mealDbRecipes = (
        ingredientResults[0] ?? []
      )
        .filter((meal: any) =>
          otherIngredientIds.every(
            (ids: Set<string>) =>
              ids.has(String(meal.idMeal))
          )
        )
        .map((meal: any) =>
          toMealDbRecipe(meal, 'Recipe')
        );

      return NextResponse.json({
        recipes: [
          ...userRecipeResult.rows.map(toUserRecipeResult),
          ...mealDbRecipes,
        ],
      });
    } catch (error) {
      console.error(
        'Could not search recipes by multiple ingredients:',
        error
      );

      return NextResponse.json(
        {
          error:
            'Could not search recipes by those ingredients.',
        },
        { status: 500 }
      );
    }
  }

  // CATEGORY FILTER
  if (category) {
    try {
      const [response, userRecipeResult] =
        await Promise.all([
          fetch(
            `https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(
              category
            )}`
          ),

          getDb().query<UserRecipeSearchRow>(
            `
            SELECT
              r.id::text AS id,
              r.title,
              r.image_url,
              r.category,
              u.display_name AS author_name
            FROM recipes r
            JOIN users u
              ON r.user_id = u.id
            WHERE r.category = $1
            ORDER BY r.created_at DESC
            LIMIT 50
            `,
            [category]
          ),
        ]);

      if (!response.ok) {
        throw new Error('Category search failed');
      }

      const data = await response.json();

      const mealDbRecipes =
        data.meals?.map((meal: any) => ({
          ...toMealDbRecipe(meal, category),
          category,
        })) ?? [];

      return NextResponse.json({
        recipes: [
          ...userRecipeResult.rows.map(toUserRecipeResult),
          ...mealDbRecipes,
        ],
      });
    } catch (error) {
      console.error(error);

      return NextResponse.json(
        {
          error: 'Could not retrieve category recipes',
        },
        { status: 500 }
      );
    }
  }

  // SINGLE INGREDIENT FILTER
  if (ingredient) {
    try {
      const [response, userRecipeResult] =
        await Promise.all([
          fetch(
            `https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(
              ingredient
            )}`
          ),

          getDb().query<UserRecipeSearchRow>(
            `
            SELECT
              r.id::text AS id,
              r.title,
              r.image_url,
              r.category,
              u.display_name AS author_name
            FROM recipes r
            JOIN users u
              ON r.user_id = u.id
            WHERE EXISTS (
              SELECT 1
              FROM unnest(r.ingredients) AS recipe_ingredient
              WHERE recipe_ingredient ILIKE $1
            )
            ORDER BY r.created_at DESC
            LIMIT 50
            `,
            [`%${ingredient}%`]
          ),
        ]);

      if (!response.ok) {
        throw new Error('Ingredient search failed');
      }

      const data = await response.json();

      const mealDbRecipes =
        data.meals?.map((meal: any) =>
          toMealDbRecipe(meal, 'Recipe')
        ) ?? [];

      return NextResponse.json({
        recipes: [
          ...userRecipeResult.rows.map(toUserRecipeResult),
          ...mealDbRecipes,
        ],
      });
    } catch (error) {
      console.error(error);

      return NextResponse.json(
        {
          error: 'Could not retrieve ingredient recipes',
        },
        { status: 500 }
      );
    }
  }

  // NAME / GENERAL SEARCH
  if (!query) {
    return NextResponse.json(
      { error: 'Search term is required' },
      { status: 400 }
    );
  }

  try {
    const [
      searchResponse,
      ingredientResponse,
      userRecipeResult,
    ] = await Promise.all([
      fetch(
        `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(
          query
        )}`
      ),

      fetch(
        `https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(
          query
        )}`
      ),

      getDb().query<UserRecipeSearchRow>(
        `
        SELECT
          r.id::text AS id,
          r.title,
          r.image_url,
          r.category,
          u.display_name AS author_name
        FROM recipes r
        JOIN users u
          ON r.user_id = u.id
        WHERE r.title ILIKE $1
           OR EXISTS (
             SELECT 1
             FROM unnest(r.ingredients) AS recipe_ingredient
             WHERE recipe_ingredient ILIKE $1
           )
        ORDER BY r.created_at DESC
        LIMIT 50
        `,
        [`%${query}%`]
      ),
    ]);

    if (
      !searchResponse.ok ||
      !ingredientResponse.ok
    ) {
      throw new Error('Recipe search failed');
    }

    const [searchData, ingredientData] =
      await Promise.all([
        searchResponse.json(),
        ingredientResponse.json(),
      ]);

    const mealDbRecipes = new Map<string, any>();

    for (const meal of [
      ...(ingredientData.meals ?? []),
      ...(searchData.meals ?? []),
    ]) {
      mealDbRecipes.set(
        String(meal.idMeal),
        toMealDbRecipe(meal, 'Recipe')
      );
    }

    return NextResponse.json({
      recipes: [
        ...userRecipeResult.rows.map(toUserRecipeResult),
        ...mealDbRecipes.values(),
      ],
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { error: 'Could not retrieve recipes' },
      { status: 500 }
    );
  }
}