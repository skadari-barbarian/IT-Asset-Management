import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth, requireAdmin } from "@/lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(_request, { params }) {
    const { error } = await requireAuth();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const employee = db.prepare("SELECT * FROM employees WHERE id = ?").get(id);
    if (!employee) {
        return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    const assignedAssets = db.prepare(`
        SELECT a.*, asg.id AS assignment_id, asg.assigned_date, asg.expected_return_date
        FROM assignments asg
        JOIN assets a ON asg.asset_id = a.id
        WHERE asg.employee_id = ? AND asg.status = 'Active'
        ORDER BY asg.assigned_date DESC
    `).all(id);

    return NextResponse.json({ employee, assignedAssets });
}

export async function PUT(request, { params }) {
    const { error } = await requireAdmin();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const existing = db.prepare("SELECT * FROM employees WHERE id = ?").get(id);
    if (!existing) {
        return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const name = String(body.name ?? existing.name).trim();
    const email = String(body.email ?? existing.email).trim().toLowerCase();
    const department = String(body.department ?? existing.department).trim();
    const status = body.status === "Inactive" ? "Inactive" : "Active";
    const assetReturnable = body.asset_returnable === "No" ? "No" : "Yes";

    if (!name || !email || !department) {
        return NextResponse.json({ error: "Employee name, email, and department are required." }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
        return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const dup = db.prepare("SELECT id FROM employees WHERE email = ? AND id != ?").get(email, id);
    if (dup) {
        return NextResponse.json({ error: `Email '${email}' is already used by another employee.` }, { status: 409 });
    }

    db.prepare(`
        UPDATE employees
        SET name = ?, email = ?, department = ?, designation = ?, phone = ?, joining_date = ?,
            status = ?, asset_returnable = ?, updated_at = datetime('now')
        WHERE id = ?
    `).run(
        name,
        email,
        department,
        String(body.designation ?? existing.designation).trim(),
        String(body.phone ?? existing.phone).trim(),
        String(body.joining_date ?? existing.joining_date).trim(),
        status,
        assetReturnable,
        id
    );

    const updated = db.prepare("SELECT * FROM employees WHERE id = ?").get(id);
    return NextResponse.json({ employee: updated });
}

export async function DELETE(_request, { params }) {
    const { error } = await requireAdmin();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const existing = db.prepare("SELECT * FROM employees WHERE id = ?").get(id);
    if (!existing) {
        return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    const active = db.prepare("SELECT id FROM assignments WHERE employee_id = ? AND status = 'Active'").get(id);
    if (active) {
        return NextResponse.json({ error: "Cannot delete employee with active asset assignments." }, { status: 400 });
    }

    const history = db.prepare("SELECT id FROM assignments WHERE employee_id = ?").get(id);
    if (history) {
        return NextResponse.json({
            error: "Cannot delete employee with historical assignment records. Set status to Inactive instead."
        }, { status: 400 });
    }

    db.prepare("DELETE FROM employees WHERE id = ?").run(id);
    return NextResponse.json({ message: "Employee deleted successfully." });
}
