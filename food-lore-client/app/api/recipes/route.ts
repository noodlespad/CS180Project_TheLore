import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/src/components/lib/db';
import {
  SESSION_COOKIE,
  getUserBySessionToken,
  isSameOrigin,
} from '@/src/components/lib/auth';

const categories: string[] = [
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
      (item: unknown) =>
        typeof item === 'string' &&
        item.trim().length > 0 &&
        item.trim().length <= maxLength
    )
  );
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  const contentType = request.headers
    .get('content-type')
    ?.split(';', 1)[0]
    .trim()
    .toLowerCase();

  if (contentType !== 'application/json') {
    return NextResponse.json(
      { error: 'Expected JSON.' },
      { status: 415 }
    );
  }

  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const user = await getUserBySessionToken(token);

    if (!user) {
      return NextResponse.json(
        { error: 'Please log in to publish a recipe.' },
        { status: 401 }
      );
    }

    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
    }

    if (!isRecord(input)) {
      return NextResponse.json(
        { error: 'Invalid recipe information.' },
        { status: 400 }
      );
    }

    const title =
      typeof input.title === 'string' ? input.title.trim() : '';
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
        { error: 'Please check your ingredients and instructions.' },
        { status: 400 }
      );
    }

    const result = await getDb().query<{ id: string }>(
      `INSERT INTO recipes (
         user_id, title, description, category,
         cooking_time_minutes, servings, image_url,
         ingredients, instructions
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id::text AS id`,
      [
        user.id,
        title,
        description,
        category,
        cookingTime,
        servings,
        imageUrl || null,
        ingredients.map((item) => item.trim()),
        instructions.map((item) => item.trim()),
      ]
    );

    const id = result.rows[0]?.id;
    if (!id) {
      throw new Error('Recipe insert returned no ID.');
    }

    return NextResponse.json({ recipe: { id } }, { status: 201 });
  } catch (error) {
    console.error('Recipe publishing failed:', error);
    return NextResponse.json(
      { error: 'Unable to publish recipe.' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const result = await getDb().query(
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
        r.created_at,
        u.display_name AS author_name
      FROM recipes r
      JOIN users u
        ON r.user_id = u.id
      ORDER BY r.created_at DESC
      `
    );

    return NextResponse.json({
      recipes: result.rows,
    });
  } catch (error) {
    console.error('Could not load Food Lore recipes:', error);

    return NextResponse.json(
      { error: 'Unable to load recipes.' },
      { status: 500 }
    );
  }
}
