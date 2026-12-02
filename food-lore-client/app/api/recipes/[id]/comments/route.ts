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

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const result = await getDb().query(
            `
            SELECT
                c.id,
                c.content,
                c.created_at,
                u.display_name AS author_name
            FROM recipe_comments c
            JOIN users u ON c.user_id = u.id
            WHERE c.recipe_id = $1
            ORDER BY c.created_at DESC
            `,
            [id]
        );

        return NextResponse.json({ comments: result.rows });
    } catch (error) {
        console.error("Failed to fetch comments:", error);
        return NextResponse.json(
            { error: "Unable to load comments." },
            { status: 500 }
        );
    }
}

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getCurrentUserId(request);

        if (!userId) {
        return NextResponse.json({ error: "Not logged in." }, { status: 401 });
        }

        const { id } = await params;
        const body = await request.json();
        const content = String(body.content ?? "").trim();

        if (!content) {
        return NextResponse.json(
            { error: "Comment cannot be empty." },
            { status: 400 }
        );
        }

        const inserted = await getDb().query(
        `
        INSERT INTO recipe_comments (recipe_id, user_id, content)
        VALUES ($1, $2, $3)
        RETURNING id, content, created_at
        `,
        [id, userId, content]
        );

        const userResult = await getDb().query(
        "SELECT display_name FROM users WHERE id = $1",
        [userId]
        );

        return NextResponse.json(
        {
            comment: {
            ...inserted.rows[0],
            author_name: userResult.rows[0]?.display_name ?? "Food Lore Cook",
            },
        },
        { status: 201 }
        );
    } catch (error) {
        console.error("Failed to post comment:", error);
        return NextResponse.json(
        { error: "Unable to post comment." },
        { status: 500 }
        );
    }
}