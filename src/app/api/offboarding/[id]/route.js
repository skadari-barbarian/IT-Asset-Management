import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function PUT(request, { params }) {
    const { error } = await requireAdmin();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const existing = db.prepare("SELECT * FROM offboarding_cases WHERE id = ?").get(id);
    if (!existing) {
        return NextResponse.json({ error: "Offboarding case not found." }, { status: 404 });
    }
    const body = await request.json().catch(() => ({}));
    const status = ["Pending", "In Progress", "Completed"].includes(body.status) ? body.status : existing.status;
    const notes = String(body.notes ?? existing.notes).trim();

    db.prepare("UPDATE offboarding_cases SET status = ?, notes = ?, updated_at = datetime('now') WHERE id = ?")
        .run(status, notes, id);
    const updated = db.prepare("SELECT * FROM offboarding_cases WHERE id = ?").get(id);
    return NextResponse.json({ offboardingCase: updated });
}
