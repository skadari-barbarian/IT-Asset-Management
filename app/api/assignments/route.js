import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth, requireAdmin } from "@/lib/auth";

function generateNextAssignmentId(db) {
    const rows = db.prepare("SELECT id FROM assignments WHERE id LIKE 'ASN-%'").all();
    let maxNum = 0;
    for (const r of rows) {
        const num = parseInt(String(r.id).split("-")[1], 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
    return "ASN-" + String(maxNum + 1).padStart(3, "0");
}

export async function GET(request) {
    const { error } = await requireAuth();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || "";
    const status = searchParams.get("status") || "";
    const overdue = searchParams.get("overdue") || "";

    let sql = `
        SELECT asg.*,
            a.name AS asset_name, a.category AS asset_category, a.brand AS asset_brand,
            e.name AS employee_name, e.department AS employee_department, e.asset_returnable AS employee_returnable
        FROM assignments asg
        LEFT JOIN assets a ON asg.asset_id = a.id
        LEFT JOIN employees e ON asg.employee_id = e.id
        WHERE 1=1
    `;
    const params = [];

    if (q) {
        sql += " AND (asg.id LIKE ? OR asg.asset_id LIKE ? OR a.name LIKE ? OR asg.employee_id LIKE ? OR e.name LIKE ?)";
        const like = `%${q}%`;
        params.push(like, like, like, like, like);
    }
    if (status) {
        sql += " AND asg.status = ?";
        params.push(status);
    }
    if (overdue === "true") {
        sql += " AND asg.status = 'Active' AND asg.expected_return_date != '' AND asg.expected_return_date < date('now')";
    }

    sql += " ORDER BY asg.assigned_date DESC, asg.id DESC";
    const db = getDb();
    const assignments = db.prepare(sql).all(...params);
    return NextResponse.json({ assignments });
}

export async function POST(request) {
    const { user, error } = await requireAdmin();
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const assetId = String(body.asset_id || "").trim();
    const employeeId = String(body.employee_id || "").trim();
    const assignedDate = String(body.assigned_date || "").trim() || new Date().toISOString().slice(0, 10);
    const expectedReturnDate = String(body.expected_return_date || "").trim();
    const notes = String(body.notes || "").trim();

    if (!assetId || !employeeId) {
        return NextResponse.json({ error: "Both asset and employee must be selected." }, { status: 400 });
    }

    const db = getDb();
    const asset = db.prepare("SELECT * FROM assets WHERE id = ?").get(assetId);
    if (!asset) {
        return NextResponse.json({ error: "Selected asset does not exist." }, { status: 404 });
    }
    if (asset.status !== "Available" || asset.assigned_to) {
        return NextResponse.json({ error: `Asset '${asset.name}' (${asset.id}) is not available for assignment.` }, { status: 400 });
    }

    const activeCheck = db.prepare("SELECT id FROM assignments WHERE asset_id = ? AND status = 'Active'").get(assetId);
    if (activeCheck) {
        return NextResponse.json({ error: `Asset '${asset.id}' already has an active assignment.` }, { status: 400 });
    }

    const employee = db.prepare("SELECT * FROM employees WHERE id = ?").get(employeeId);
    if (!employee) {
        return NextResponse.json({ error: "Selected employee does not exist." }, { status: 404 });
    }
    if (employee.status !== "Active") {
        return NextResponse.json({ error: `Employee '${employee.name}' is Inactive.` }, { status: 400 });
    }

    const id = generateNextAssignmentId(db);
    try {
        db.exec("BEGIN TRANSACTION;");
        db.prepare(`
            INSERT INTO assignments (id, asset_id, employee_id, assigned_date, expected_return_date, status, notes)
            VALUES (?, ?, ?, ?, ?, 'Active', ?)
        `).run(id, assetId, employeeId, assignedDate, expectedReturnDate, notes);

        db.prepare("UPDATE assets SET status = 'Unavailable', assigned_to = ?, updated_at = datetime('now') WHERE id = ?")
            .run(employeeId, assetId);

        db.prepare("INSERT INTO asset_history (asset_id, action, details, performed_by) VALUES (?, ?, ?, ?)")
            .run(assetId, "Assigned", `Assigned to ${employee.name} (${employee.id})`, user.username);
        db.exec("COMMIT;");
    } catch (err) {
        db.exec("ROLLBACK;");
        return NextResponse.json({ error: "Failed to create assignment: " + err.message }, { status: 500 });
    }

    const created = db.prepare("SELECT * FROM assignments WHERE id = ?").get(id);
    return NextResponse.json({ assignment: created }, { status: 201 });
}
