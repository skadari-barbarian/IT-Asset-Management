import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth, requireAdmin } from "@/lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateNextEmployeeId(db) {
    const rows = db.prepare("SELECT id FROM employees WHERE id LIKE 'EMP-%'").all();
    let maxNum = 0;
    for (const r of rows) {
        const num = parseInt(String(r.id).split("-")[1], 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
    return "EMP-" + String(maxNum + 1).padStart(3, "0");
}

export async function GET(request) {
    const { error } = await requireAuth();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || "";
    const status = searchParams.get("status") || "";
    const assetReturnable = searchParams.get("asset_returnable") || "";

    let sql = `
        SELECT e.*,
            (SELECT COUNT(*) FROM assignments a WHERE a.employee_id = e.id AND a.status = 'Active') AS active_assets_count
        FROM employees e
        WHERE 1=1
    `;
    const params = [];

    if (q) {
        sql += " AND (e.id LIKE ? OR e.name LIKE ? OR e.email LIKE ? OR e.department LIKE ? OR e.designation LIKE ?)";
        const like = `%${q}%`;
        params.push(like, like, like, like, like);
    }
    if (status) {
        sql += " AND e.status = ?";
        params.push(status);
    }
    if (assetReturnable) {
        sql += " AND e.asset_returnable = ?";
        params.push(assetReturnable);
    }

    sql += " ORDER BY e.id ASC";
    const db = getDb();
    const employees = db.prepare(sql).all(...params);
    return NextResponse.json({ employees });
}

export async function POST(request) {
    const { error } = await requireAdmin();
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const department = String(body.department || "").trim();
    const status = body.status === "Inactive" ? "Inactive" : "Active";
    const assetReturnable = body.asset_returnable === "No" ? "No" : "Yes";

    if (!name || !email || !department) {
        return NextResponse.json({ error: "Employee name, email, and department are required." }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
        return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const db = getDb();
    const id = String(body.id || "").trim() || generateNextEmployeeId(db);
    if (db.prepare("SELECT id FROM employees WHERE id = ?").get(id)) {
        return NextResponse.json({ error: `Employee ID '${id}' already exists.` }, { status: 409 });
    }
    if (db.prepare("SELECT id FROM employees WHERE email = ?").get(email)) {
        return NextResponse.json({ error: `Email '${email}' is already registered.` }, { status: 409 });
    }

    db.prepare(`
        INSERT INTO employees (id, name, email, department, designation, phone, joining_date, status, asset_returnable)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        id,
        name,
        email,
        department,
        String(body.designation || "").trim(),
        String(body.phone || "").trim(),
        String(body.joining_date || "").trim(),
        status,
        assetReturnable
    );

    const created = db.prepare("SELECT * FROM employees WHERE id = ?").get(id);
    return NextResponse.json({ employee: created }, { status: 201 });
}
