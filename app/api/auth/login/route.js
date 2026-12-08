import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { signToken } from "@/lib/auth";

export async function POST(request) {
    try {
        const body = await request.json().catch(() => ({}));
        const { username, password } = body;
        if (!username || !password) {
            return NextResponse.json({ error: "Username and password are required." }, { status: 400 });
        }

        const db = getDb();
        const user = db
            .prepare("SELECT * FROM users WHERE username = ? OR email = ?")
            .get(String(username).trim(), String(username).trim());

        if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
            return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
        }

        const token = signToken(user);
        const res = NextResponse.json({
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                full_name: user.full_name,
                role: user.role
            }
        });

        res.cookies.set("token", token, {
            httpOnly: true,
            sameSite: "lax",
            path: "/",
            maxAge: 12 * 60 * 60
        });
        return res;
    } catch (err) {
        return NextResponse.json({ error: err.message || "Login failed." }, { status: 500 });
    }
}
