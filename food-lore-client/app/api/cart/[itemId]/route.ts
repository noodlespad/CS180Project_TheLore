import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/src/components/lib/db";
import { SESSION_COOKIE } from "@/src/components/lib/auth";

async function getCurrentUserId(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json(
        { error: "Not logged in." },
        { status: 401 }
      );
    }

    const { itemId } = await context.params;
    const body = await request.json();

    const {
      name,
      quantity,
      is_purchased,
      is_optional,
    } = body;

    const result = await getDb().query(
      `
      UPDATE cart_items
      SET
        name = COALESCE($1, name),
        quantity = COALESCE($2, quantity),
        is_purchased = COALESCE($3, is_purchased),
        is_optional = COALESCE($4, is_optional)
      WHERE id = $5
        AND user_id = $6
      RETURNING *
      `,
      [
        name ?? null,
        quantity ?? null,
        is_purchased ?? null,
        is_optional ?? null,
        itemId,
        userId,
      ]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Item not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      item: result.rows[0],
    });
  } catch (error) {
    console.error("Failed to update cart item:", error);

    return NextResponse.json(
      { error: "Unable to update item." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json(
        { error: "Not logged in." },
        { status: 401 }
      );
    }

    const { itemId } = await context.params;

    const result = await getDb().query(
      `
      DELETE FROM cart_items
      WHERE id = $1
        AND user_id = $2
      RETURNING id
      `,
      [itemId, userId]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Item not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      deletedId: result.rows[0].id,
    });
  } catch (error) {
    console.error("Failed to delete cart item:", error);

    return NextResponse.json(
      { error: "Unable to delete item." },
      { status: 500 }
    );
  }
}