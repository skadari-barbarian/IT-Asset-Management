import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth, requireAdmin } from "@/lib/auth";

const VALID_STATUSES = ["Available", "Unavailable"];
const VALID_CONDITIONS = ["New", "Good", "Fair", "Damaged", "Under Maintenance", "Retired"];

export async function GET(_request, { params }) {
    const { error } = await requireAuth();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const asset = db.prepare(`
        SELECT a.*, e.name AS assigned_employee_name
        FROM assets a
        LEFT JOIN employees e ON a.assigned_to = e.id
        WHERE a.id = ?
    `).get(id);

    if (!asset) {
        return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    const history = db.prepare("SELECT * FROM asset_history WHERE asset_id = ? ORDER BY id DESC").all(id);
    return NextResponse.json({ asset, history });
}

export async function PUT(request, { params }) {
    const { user, error } = await requireAdmin();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const existing = db.prepare("SELECT * FROM assets WHERE id = ?").get(id);
    if (!existing) {
        return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const name = String(body.name ?? existing.name).trim();
    const category = String(body.category ?? existing.category).trim();
    const brand = String(body.brand ?? existing.brand).trim();
    const condition = VALID_CONDITIONS.includes(body.condition) ? body.condition : existing.condition;
    const status = VALID_STATUSES.includes(body.status) ? body.status : existing.status;

    if (!name || !category || !brand) {
        return NextResponse.json({ error: "Asset name, category, and brand are required." }, { status: 400 });
    }
    if (existing.assigned_to && status === "Available") {
        return NextResponse.json({ error: "Cannot mark an assigned asset as Available. Return it first." }, { status: 400 });
    }

    db.prepare(`
        UPDATE assets
        SET name = ?, category = ?, brand = ?, model = ?, serial_number = ?, purchase_date = ?,
            purchase_cost = ?, warranty_info = ?, condition = ?, status = ?, location = ?, description = ?,
            updated_at = datetime('now')
        WHERE id = ?
    `).run(
        name,
        category,
        brand,
        String(body.model ?? existing.model).trim(),
        String(body.serial_number ?? existing.serial_number).trim(),
        String(body.purchase_date ?? existing.purchase_date).trim(),
        Number(body.purchase_cost ?? existing.purchase_cost),
        String(body.warranty_info ?? existing.warranty_info).trim(),
        condition,
        status,
        String(body.location ?? existing.location).trim(),
        String(body.description ?? existing.description).trim(),
        id
    );

    db.prepare("INSERT INTO asset_history (asset_id, action, details, performed_by) VALUES (?, ?, ?, ?)").run(
        id,
        "Updated",
        `Asset updated (Status: ${status}, Condition: ${condition})`,
        user.username
    );

    const updated = db.prepare("SELECT * FROM assets WHERE id = ?").get(id);
    return NextResponse.json({ asset: updated });
}

export async function DELETE(_request, { params }) {
    const { error } = await requireAdmin();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const existing = db.prepare("SELECT * FROM assets WHERE id = ?").get(id);
    if (!existing) {
        return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    const activeAssignment = db.prepare("SELECT id FROM assignments WHERE asset_id = ? AND status = 'Active'").get(id);
    if (activeAssignment) {
        return NextResponse.json({ error: "Cannot delete an asset with an active assignment. Return it first." }, { status: 400 });
    }

    const anyAssignment = db.prepare("SELECT id FROM assignments WHERE asset_id = ?").get(id);
    if (anyAssignment) {
        return NextResponse.json({ error: "Cannot delete an asset that has assignment history. Mark it as Retired instead." }, { status: 400 });
    }

    db.prepare("DELETE FROM assets WHERE id = ?").run(id);
    return NextResponse.json({ message: "Asset deleted successfully." });
}
