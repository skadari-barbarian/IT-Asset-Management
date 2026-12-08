import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const JWT_SECRET = process.env.JWT_SECRET || "it-asset-manager-local-dev-secret-change-in-prod";

export function signToken(user) {
    return jwt.sign(
        {
            id: user.id,
            username: user.username,
            email: user.email,
            full_name: user.full_name,
            role: user.role
        },
        JWT_SECRET,
        { expiresIn: "12h" }
    );
}

export async function getSessionUser() {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get("token")?.value;
        if (!token) return null;
        return jwt.verify(token, JWT_SECRET);
    } catch {
        return null;
    }
}

export async function requireAuth() {
    const user = await getSessionUser();
    if (!user) {
        return {
            user: null,
            error: NextResponse.json({ error: "Authentication required. Please log in." }, { status: 401 })
        };
    }
    return { user, error: null };
}

export async function requireAdmin() {
    const { user, error } = await requireAuth();
    if (error) return { user: null, error };
    if (user.role !== "admin") {
        return {
            user: null,
            error: NextResponse.json({ error: "Forbidden: Administrator privileges required." }, { status: 403 })
        };
    }
    return { user, error: null };
}
