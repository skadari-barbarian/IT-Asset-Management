import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth, requireAdmin } from "@/lib/auth";

export async function GET() {
    const { error } = await requireAuth();
    if (error) return error;

    const rows = getDb().prepare("SELECT key, value FROM settings").all();
    const settings = {};
    for (const r of rows) settings[r.key] = r.value;
    return NextResponse.json({ settings });
}

export async function PUT(request) {
    const { error } = await requireAdmin();
    if (error) return error;

    const updates = await request.json().catch(() => ({}));
    const db = getDb();
    const upsert = db.prepare(`
        INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `);

    db.exec("BEGIN TRANSACTION;");
    try {
        for (const [k, v] of Object.entries(updates)) {
            upsert.run(String(k), String(v ?? ""));
        }
        db.exec("COMMIT;");
    } catch (err) {
        db.exec("ROLLBACK;");
        return NextResponse.json({ error: "Failed to save settings: " + err.message }, { status: 500 });
    }

    return NextResponse.json({ message: "Settings saved successfully." });
}
