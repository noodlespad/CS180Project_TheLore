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

export async function GET(
  request: NextRequest,
  context: {
    params: Promise<{ draftId: string }>;
  }
) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json(
        { error: 'Not logged in.' },
        { status: 401 }
      );
    }

    const { draftId } = await context.params;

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
      WHERE id = $1
        AND user_id = $2
      LIMIT 1
      `,
      [draftId, userId]
    );

    const draft = result.rows[0];

    if (!draft) {
      return NextResponse.json(
        { error: 'Draft not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ draft });
  } catch (error) {
    console.error('Could not load draft:', error);

    return NextResponse.json(
      { error: 'Could not load draft.' },
      { status: 500 }
    );
  }
}