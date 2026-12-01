import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/src/components/lib/db";
import { SESSION_COOKIE } from "@/src/components/lib/auth";
import { createHash } from "node:crypto";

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

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json(
        { error: "Not logged in.", items: [] },
        { status: 401 }
      );
    }

    const result = await getDb().query(
      `
      SELECT *
      FROM cart_items
      WHERE user_id = $1
      ORDER BY created_at ASC
      `,
      [userId]
    );

    return NextResponse.json({
      items: result.rows,
    });
  } catch (error) {
    console.error("Failed to fetch cart items:", error);

    return NextResponse.json(
      { error: "Unable to load shopping list." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json(
        { error: "Not logged in." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const name = String(body.name ?? "").trim();
    const quantity = String(body.quantity ?? "").trim();
    const isOptional = Boolean(body.is_optional ?? false);

    if(Array.isArray(body.items)) {
        const cleanedItems = body.items
            .map ((item: {name?: unknown; quantity?: unknown; is_optional?: unknown}) => ({
                name: String(item.name ?? "").trim(),
                quantity: String(item.quantity ?? "").trim(),
                isOptional: Boolean(item.is_optional ?? false),
            }))
            .filter((item: { name: string }) => item.name.length > 0);

            if(cleanedItems.length == 0){
                return NextResponse.json(
                { error: "At least one valid item is required." },
                { status: 400 }
                );
            }
            const values: (string | number | boolean)[] = [];
            const placeholders: string[] = [];

            cleanedItems.forEach(
                (item: { name: string; quantity: string; isOptional: boolean }, index: number) => {
                    const offset = index * 4;
                    placeholders.push(
                        `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`
                    );
                    values.push(userId, item.name, item.quantity, item.isOptional);
                }
            );
            const result = await getDb().query(
            `
            INSERT INTO cart_items (
                user_id,
                name,
                quantity,
                is_optional
            )
            VALUES ${placeholders.join(", ")}
            RETURNING *
            `,
            values
        );

        return NextResponse.json(
            { items: result.rows },
            { status: 201 }
        );
    }

    if (!name) {
      return NextResponse.json(
        { error: "Item name is required." },
        { status: 400 }
      );
    }

    const result = await getDb().query(
      `
      INSERT INTO cart_items (
        user_id,
        name,
        quantity,
        is_optional
      )
      VALUES ($1, $2, $3, $4)
      RETURNING *
      `,
      [userId, name, quantity, isOptional]
    );

    return NextResponse.json(
      { item: result.rows[0] },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to add cart item:", error);

    return NextResponse.json(
      { error: "Unable to add item." },
      { status: 500 }
    );
  }
}