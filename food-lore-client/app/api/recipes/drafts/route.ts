import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

import { getDb } from '@/src/components/lib/db';
import { SESSION_COOKIE } from '@/src/components/lib/auth';

async function getCurrentUserId(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const tokenHash = createHash('sha256')
    .update(token)
    .digest('hex');

  const result = await getDb().query<{ user_id: string }>(
    `
    SELECT user_id::text AS user_id
    FROM sessions
    WHERE token_hash = $1
      AND expires_at > NOW()
    LIMIT 1
    `,
    [tokenHash]
  );

  return result.rows[0]?.user_id ?? null;
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json(
        { error: 'Not logged in.' },
        { status: 401 }
      );
    }

    const body = await request.json();

    const result = await getDb().query(
      `
      INSERT INTO recipe_drafts (
        user_id,
        title,
        description,
        category,
        cooking_time,
        servings,
        image_url,
        ingredients,
        instructions
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8::jsonb,
        $9::jsonb
      )
      RETURNING id::text AS id
      `,
      [
        userId,
        body.title ?? '',
        body.description ?? '',
        body.category ?? '',
        body.cookingTime ?? null,
        body.servings ?? null,
        body.imageUrl ?? null,
        JSON.stringify(body.ingredients ?? []),
        JSON.stringify(body.instructions ?? []),
      ]
    );

    return NextResponse.json(
      {
        draft: result.rows[0],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Could not save draft:', error);

    return NextResponse.json(
      { error: 'Could not save draft.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json(
        { error: 'Not logged in.' },
        { status: 401 }
      );
    }

    const body = await request.json();

    if (!body.id) {
      return NextResponse.json(
        { error: 'Draft ID is required.' },
        { status: 400 }
      );
    }

    const result = await getDb().query(
      `
      UPDATE recipe_drafts
      SET
        title = $1,
        description = $2,
        category = $3,
        cooking_time = $4,
        servings = $5,
        image_url = $6,
        ingredients = $7::jsonb,
        instructions = $8::jsonb,
        updated_at = NOW()
      WHERE id = $9
        AND user_id = $10
      RETURNING id::text AS id
      `,
      [
        body.title ?? '',
        body.description ?? '',
        body.category ?? '',
        body.cookingTime ?? null,
        body.servings ?? null,
        body.imageUrl ?? null,
        JSON.stringify(body.ingredients ?? []),
        JSON.stringify(body.instructions ?? []),
        body.id,
        userId,
      ]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: 'Draft not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      draft: result.rows[0],
    });
  } catch (error) {
    console.error('Could not update draft:', error);

    return NextResponse.json(
      { error: 'Could not update draft.' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json(
        { error: 'Not logged in.', drafts: [] },
        { status: 401 }
      );
    }

    const result = await getDb().query(
      `
      SELECT
        id::text AS id,
        title,
        description,
        category,
        cooking_time,
        servings,
        image_url,
        ingredients,
        instructions,
        created_at,
        updated_at
      FROM recipe_drafts
      WHERE user_id = $1
      ORDER BY updated_at DESC
      `,
      [userId]
    );

    return NextResponse.json({
      drafts: result.rows,
    });
  } catch (error) {
    console.error('Could not load drafts:', error);

    return NextResponse.json(
      {
        error: 'Could not load drafts.',
        drafts: [],
      },
      { status: 500 }
    );
  }
}