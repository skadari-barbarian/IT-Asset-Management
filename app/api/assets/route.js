import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth, requireAdmin } from "@/lib/auth";

const VALID_STATUSES = ["Available", "Unavailable"];
const VALID_CONDITIONS = ["New", "Good", "Fair", "Damaged", "Under Maintenance", "Retired"];

function generateNextAssetNum(db) {
    const rows = db.prepare("SELECT id FROM assets WHERE id LIKE 'AST-%'").all();
    let maxNum = 0;
    for (const r of rows) {
        const num = parseInt(String(r.id).split("-")[1], 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
    return maxNum;
}

export async function GET(request) {
    const { error } = await requireAuth();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || "";
    const status = searchParams.get("status") || "";
    const category = searchParams.get("category") || "";
    const condition = searchParams.get("condition") || "";
    const sortBy = searchParams.get("sortBy") || "id";
    const sortDir = searchParams.get("sortDir") || "asc";

    const allowedSort = new Set(["id", "name", "category", "brand", "status", "condition", "purchase_date", "purchase_cost"]);
    const col = allowedSort.has(sortBy) ? sortBy : "id";
    const dir = sortDir.toLowerCase() === "desc" ? "DESC" : "ASC";

    let sql = `
        SELECT a.*, e.name AS assigned_employee_name
        FROM assets a
        LEFT JOIN employees e ON a.assigned_to = e.id
        WHERE 1=1
    `;
    const params = [];

    if (q) {
        sql += " AND (a.id LIKE ? OR a.name LIKE ? OR a.brand LIKE ? OR a.model LIKE ? OR a.serial_number LIKE ? OR a.location LIKE ?)";
        const like = `%${q}%`;
        params.push(like, like, like, like, like, like);
    }
    if (status) {
        sql += " AND a.status = ?";
        params.push(status);
    }
    if (category) {
        sql += " AND a.category = ?";
        params.push(category);
    }
    if (condition) {
        sql += " AND a.condition = ?";
        params.push(condition);
    }

    sql += ` ORDER BY a.${col} ${dir}`;
    const db = getDb();
    const assets = db.prepare(sql).all(...params);
    return NextResponse.json({ assets });
}

export async function POST(request) {
    const { user, error } = await requireAdmin();
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const name = String(body.name || "").trim();
    const category = String(body.category || "").trim();
    const brand = String(body.brand || "").trim();
    const condition = VALID_CONDITIONS.includes(body.condition) ? body.condition : "Good";
    const status = VALID_STATUSES.includes(body.status) ? body.status : "Available";

    if (!name || !category || !brand) {
        return NextResponse.json({ error: "Asset name, category, and brand are required." }, { status: 400 });
    }

    const db = getDb();
    let id = String(body.id || "").trim();
    if (!id) {
        id = "AST-" + String(generateNextAssetNum(db) + 1).padStart(3, "0");
    }

    if (db.prepare("SELECT id FROM assets WHERE id = ?").get(id)) {
        return NextResponse.json({ error: `Asset ID '${id}' already exists.` }, { status: 409 });
    }

    const purchaseCost = Number(body.purchase_cost || 0);
    if (Number.isNaN(purchaseCost) || purchaseCost < 0) {
        return NextResponse.json({ error: "Purchase cost must be a valid non-negative number." }, { status: 400 });
    }

    db.prepare(`
        INSERT INTO assets (id, name, category, brand, model, serial_number, purchase_date, purchase_cost, warranty_info, condition, status, location, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        id,
        name,
        category,
        brand,
        String(body.model || "").trim(),
        String(body.serial_number || "").trim(),
        String(body.purchase_date || "").trim(),
        purchaseCost,
        String(body.warranty_info || "").trim(),
        condition,
        status,
        String(body.location || "").trim(),
        String(body.description || "").trim()
    );

    db.prepare("INSERT INTO asset_history (asset_id, action, details, performed_by) VALUES (?, ?, ?, ?)").run(
        id,
        "Created",
        `Asset created (${brand} ${name})`,
        user.username
    );

    const created = db.prepare("SELECT * FROM assets WHERE id = ?").get(id);
    return NextResponse.json({ asset: created }, { status: 201 });
}
