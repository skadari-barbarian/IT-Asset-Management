import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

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

export async function POST(request) {
    const { user, error } = await requireAdmin();
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const quantity = parseInt(body.quantity, 10);
    const name = String(body.name || "").trim();
    const category = String(body.category || "").trim();
    const brand = String(body.brand || "").trim();
    const condition = VALID_CONDITIONS.includes(body.condition) ? body.condition : "New";
    const status = VALID_STATUSES.includes(body.status) ? body.status : "Available";

    if (!name || !category || !brand) {
        return NextResponse.json({ error: "Asset name, category, and brand are required." }, { status: 400 });
    }
    if (Number.isNaN(quantity) || quantity < 1 || quantity > 500) {
        return NextResponse.json({ error: "Quantity must be a positive integer between 1 and 500." }, { status: 400 });
    }

    const purchaseCost = Number(body.purchase_cost || 0);
    if (Number.isNaN(purchaseCost) || purchaseCost < 0) {
        return NextResponse.json({ error: "Purchase cost must be a valid non-negative number." }, { status: 400 });
    }

    const db = getDb();
    const serialPrefix = String(body.serial_prefix || "").trim();
    const insertStmt = db.prepare(`
        INSERT INTO assets (id, name, category, brand, model, serial_number, purchase_date, purchase_cost, warranty_info, condition, status, location, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const historyStmt = db.prepare(
        "INSERT INTO asset_history (asset_id, action, details, performed_by) VALUES (?, ?, ?, ?)"
    );

    const createdIds = [];
    try {
        db.exec("BEGIN TRANSACTION;");
        const nextNum = generateNextAssetNum(db) + 1;
        for (let i = 0; i < quantity; i++) {
            const id = "AST-" + String(nextNum + i).padStart(3, "0");
            const serial = serialPrefix ? `${serialPrefix}-${String(i + 1).padStart(3, "0")}` : "";
            insertStmt.run(
                id,
                name,
                category,
                brand,
                String(body.model || "").trim(),
                serial,
                String(body.purchase_date || "").trim(),
                purchaseCost,
                String(body.warranty_info || "").trim(),
                condition,
                status,
                String(body.location || "").trim(),
                String(body.description || "").trim()
            );
            historyStmt.run(id, "Created", `Bulk created (${i + 1} of ${quantity})`, user.username);
            createdIds.push(id);
        }
        db.exec("COMMIT;");
    } catch (err) {
        db.exec("ROLLBACK;");
        return NextResponse.json({ error: "Bulk creation failed: " + err.message }, { status: 500 });
    }

    return NextResponse.json(
        { message: `Successfully created ${createdIds.length} assets.`, count: createdIds.length, ids: createdIds },
        { status: 201 }
    );
}
