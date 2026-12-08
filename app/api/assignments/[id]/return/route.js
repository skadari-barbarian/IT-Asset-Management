import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const USABLE_CONDITIONS = new Set(["New", "Good", "Fair"]);

export async function POST(request, { params }) {
    const { user, error } = await requireAdmin();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const existing = db.prepare("SELECT * FROM assignments WHERE id = ?").get(id);
    if (!existing) {
        return NextResponse.json({ error: "Assignment not found." }, { status: 404 });
    }
    if (existing.status !== "Active") {
        return NextResponse.json({ error: "This assignment has already been returned." }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const actualReturnDate = String(body.actual_return_date || "").trim() || new Date().toISOString().slice(0, 10);
    const asset = db.prepare("SELECT * FROM assets WHERE id = ?").get(existing.asset_id);
    const finalCondition =
        body.condition && ["New", "Good", "Fair", "Damaged", "Under Maintenance", "Retired"].includes(body.condition)
            ? body.condition
            : (asset ? asset.condition : "Good");
    const newAssetStatus = USABLE_CONDITIONS.has(finalCondition) ? "Available" : "Unavailable";

    try {
        db.exec("BEGIN TRANSACTION;");
        db.prepare(`
            UPDATE assignments
            SET status = 'Returned', actual_return_date = ?, updated_at = datetime('now')
            WHERE id = ?
        `).run(actualReturnDate, id);

        db.prepare(`
            UPDATE assets
            SET status = ?, condition = ?, assigned_to = NULL, updated_at = datetime('now')
            WHERE id = ?
        `).run(newAssetStatus, finalCondition, existing.asset_id);

        db.prepare("INSERT INTO asset_history (asset_id, action, details, performed_by) VALUES (?, ?, ?, ?)")
            .run(existing.asset_id, "Returned", `Returned on ${actualReturnDate} (Condition: ${finalCondition})`, user.username);
        db.exec("COMMIT;");
    } catch (err) {
        db.exec("ROLLBACK;");
        return NextResponse.json({ error: "Failed to return asset: " + err.message }, { status: 500 });
    }

    const updated = db.prepare("SELECT * FROM assignments WHERE id = ?").get(id);
    return NextResponse.json({ assignment: updated, assetStatus: newAssetStatus });
}
