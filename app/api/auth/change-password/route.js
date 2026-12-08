import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function POST(request) {
    const { user, error } = await requireAuth();
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const { currentPassword, newPassword } = body;
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
        return NextResponse.json(
            { error: "Current password and a new password (min 6 chars) are required." },
            { status: 400 }
        );
    }

    const db = getDb();
    const dbUser = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id);
    if (!dbUser || !bcrypt.compareSync(String(currentPassword), dbUser.password_hash)) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }

    const newHash = bcrypt.hashSync(String(newPassword), 10);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(newHash, user.id);
    return NextResponse.json({ message: "Password updated successfully." });
}
