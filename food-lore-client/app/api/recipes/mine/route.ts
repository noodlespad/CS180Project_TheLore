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

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json(
        { recipes: [] },
        { status: 401 }
      );
    }

    const result = await getDb().query(
      `
      SELECT
        r.*,
        u.display_name AS author_name
      FROM recipes r
      JOIN users u
        ON r.user_id = u.id
      WHERE r.user_id = $1
      ORDER BY r.created_at DESC
      `,
      [userId]
    );

    return NextResponse.json({
      recipes: result.rows,
    });
  } catch (error) {
    console.error('Could not load user recipes:', error);

    return NextResponse.json(
      { error: 'Could not load recipes.' },
      { status: 500 }
    );
  }
}