import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth, requireAdmin } from "@/lib/auth";

export async function GET() {
    const { error } = await requireAuth();
    if (error) return error;

    const db = getDb();
    const cases = db.prepare(`
        SELECT o.*, e.name AS employee_name, e.department, e.asset_returnable,
            (SELECT COUNT(*) FROM assignments a WHERE a.employee_id = o.employee_id AND a.status = 'Active') AS pending_assets
        FROM offboarding_cases o
        LEFT JOIN employees e ON o.employee_id = e.id
        ORDER BY o.created_at DESC
    `).all();
    return NextResponse.json({ cases });
}

export async function POST(request) {
    const { error } = await requireAdmin();
    if (error) return error;

    const { employee_id, exit_date, reason = "", notes = "" } = await request.json().catch(() => ({}));
    if (!employee_id || !exit_date) {
        return NextResponse.json({ error: "Employee and exit date are required." }, { status: 400 });
    }
    const db = getDb();
    if (!db.prepare("SELECT id FROM employees WHERE id = ?").get(employee_id)) {
        return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }
    const id = "OFF-" + Date.now().toString().slice(-6);
    db.prepare(`
        INSERT INTO offboarding_cases (id, employee_id, exit_date, reason, status, notes)
        VALUES (?, ?, ?, ?, 'Pending', ?)
    `).run(id, employee_id, exit_date, String(reason).trim(), String(notes).trim());

    const created = db.prepare("SELECT * FROM offboarding_cases WHERE id = ?").get(id);
    return NextResponse.json({ offboardingCase: created }, { status: 201 });
}
