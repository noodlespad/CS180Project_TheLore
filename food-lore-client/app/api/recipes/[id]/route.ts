import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/src/components/lib/db';
import {
  SESSION_COOKIE,
  getUserBySessionToken,
  isSameOrigin,
} from '@/src/components/lib/auth';

const categories = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Dessert',
  'Snack',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validImageUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function validTextList(
  value: unknown,
  maxItems: number,
  maxLength: number
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= maxItems &&
    value.every(
      (item) =>
        typeof item === 'string' &&
        item.trim().length > 0 &&
        item.trim().length <= maxLength
    )
  );
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const user = await getUserBySessionToken(token);

    if (!user) {
      return NextResponse.json(
        { error: 'Not logged in.' },
        { status: 401 }
      );
    }

    const { id } = await params;

    const result = await getDb().query(
      `
      SELECT
        id::text AS id,
        title,
        description,
        category,
        cooking_time_minutes,
        servings,
        image_url,
        ingredients,
        instructions
      FROM recipes
      WHERE id = $1
        AND user_id = $2
      LIMIT 1
      `,
      [id, user.id]
    );

    const recipe = result.rows[0];

    if (!recipe) {
      return NextResponse.json(
        { error: 'Recipe not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ recipe });
  } catch (error) {
    console.error('Could not load recipe:', error);

    return NextResponse.json(
      { error: 'Could not load recipe.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: 'Forbidden.' },
      { status: 403 }
    );
  }

  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const user = await getUserBySessionToken(token);

    if (!user) {
      return NextResponse.json(
        { error: 'Not logged in.' },
        { status: 401 }
      );
    }

    const { id } = await params;

    let input: unknown;

    try {
      input = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON.' },
        { status: 400 }
      );
    }

    if (!isRecord(input)) {
      return NextResponse.json(
        { error: 'Invalid recipe information.' },
        { status: 400 }
      );
    }

    const title =
      typeof input.title === 'string'
        ? input.title.trim()
        : '';

    const description =
      typeof input.description === 'string'
        ? input.description.trim()
        : '';

    const category = input.category;
    const cookingTime = input.cookingTime;
    const servings = input.servings;

    const imageUrl =
      input.imageUrl == null
        ? ''
        : typeof input.imageUrl === 'string'
          ? input.imageUrl.trim()
          : null;

    const ingredients = input.ingredients;
    const instructions = input.instructions;

    if (
      !title ||
      title.length > 120 ||
      !description ||
      description.length > 1000 ||
      typeof category !== 'string' ||
      !categories.includes(category) ||
      typeof cookingTime !== 'number' ||
      !Number.isInteger(cookingTime) ||
      cookingTime < 1 ||
      cookingTime > 1440 ||
      typeof servings !== 'number' ||
      !Number.isInteger(servings) ||
      servings < 1 ||
      servings > 100 ||
      imageUrl === null ||
      imageUrl.length > 2048 ||
      (imageUrl !== '' && !validImageUrl(imageUrl))
    ) {
      return NextResponse.json(
        { error: 'Please check your recipe details.' },
        { status: 400 }
      );
    }

    if (
      !validTextList(ingredients, 50, 200) ||
      !validTextList(instructions, 40, 2000)
    ) {
      return NextResponse.json(
        {
          error:
            'Please check your ingredients and instructions.',
        },
        { status: 400 }
      );
    }

    const result = await getDb().query(
      `
      UPDATE recipes
      SET
        title = $1,
        description = $2,
        category = $3,
        cooking_time_minutes = $4,
        servings = $5,
        image_url = $6,
        ingredients = $7,
        instructions = $8
      WHERE id = $9
        AND user_id = $10
      RETURNING id::text AS id
      `,
      [
        title,
        description,
        category,
        cookingTime,
        servings,
        imageUrl || null,
        ingredients.map((item) => item.trim()),
        instructions.map((item) => item.trim()),
        id,
        user.id,
      ]
    );

    const recipe = result.rows[0];

    if (!recipe) {
      return NextResponse.json(
        { error: 'Recipe not found or not yours.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      recipe,
    });
  } catch (error) {
    console.error('Recipe update failed:', error);

    return NextResponse.json(
      { error: 'Unable to update recipe.' },
      { status: 500 }
    );
  }
}