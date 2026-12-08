import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth, requireAdmin } from "@/lib/auth";

function computeLicenseStatus(expirationDate) {
    if (!expirationDate) return "Active";
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(expirationDate);
    if (Number.isNaN(exp.getTime())) return "Active";
    const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return "Expired";
    if (diffDays <= 30) return "Expiring";
    return "Active";
}

function maskKey(key, role) {
    if (role === "admin") return key;
    if (!key || key.length <= 4) return "****";
    return "****-****-" + key.slice(-4);
}

function generateNextLicenseId(db) {
    const rows = db.prepare("SELECT id FROM licenses WHERE id LIKE 'LIC-%'").all();
    let maxNum = 0;
    for (const r of rows) {
        const num = parseInt(String(r.id).split("-")[1], 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
    return "LIC-" + String(maxNum + 1).padStart(3, "0");
}

export async function GET(request) {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || "";
    const status = searchParams.get("status") || "";

    let sql = "SELECT * FROM licenses WHERE 1=1";
    const params = [];
    if (q) {
        sql += " AND (id LIKE ? OR name LIKE ? OR vendor LIKE ? OR license_type LIKE ?)";
        const like = `%${q}%`;
        params.push(like, like, like, like);
    }
    sql += " ORDER BY expiration_date ASC";

    const db = getDb();
    let licenses = db.prepare(sql).all(...params).map((lic) => {
        const computed = computeLicenseStatus(lic.expiration_date);
        if (computed !== lic.status) {
            db.prepare("UPDATE licenses SET status = ? WHERE id = ?").run(computed, lic.id);
            lic.status = computed;
        }
        return { ...lic, license_key: maskKey(lic.license_key, user.role) };
    });

    if (status) {
        licenses = licenses.filter((r) => r.status === status);
    }
    return NextResponse.json({ licenses });
}

export async function POST(request) {
    const { error } = await requireAdmin();
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const name = String(body.name || "").trim();
    const licenseKey = String(body.license_key || "").trim();
    const vendor = String(body.vendor || "").trim();
    const expirationDate = String(body.expiration_date || "").trim();
    const seatsPurchased = parseInt(body.seats_purchased ?? 1, 10);
    const seatsAssigned = parseInt(body.seats_assigned ?? 0, 10);
    const cost = Number(body.cost ?? 0);

    if (!name || !licenseKey || !vendor || !expirationDate) {
        return NextResponse.json({ error: "License name, key, vendor, and expiration date are required." }, { status: 400 });
    }
    if (Number.isNaN(seatsPurchased) || seatsPurchased < 1 || seatsAssigned < 0 || seatsAssigned > seatsPurchased) {
        return NextResponse.json({ error: "Invalid seat counts." }, { status: 400 });
    }

    const db = getDb();
    const id = String(body.id || "").trim() || generateNextLicenseId(db);
    if (db.prepare("SELECT id FROM licenses WHERE id = ?").get(id)) {
        return NextResponse.json({ error: `License ID '${id}' already exists.` }, { status: 409 });
    }

    const status = computeLicenseStatus(expirationDate);
    db.prepare(`
        INSERT INTO licenses (id, name, license_key, vendor, license_type, purchase_date, expiration_date, seats_purchased, seats_assigned, cost, renewal_info, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        id,
        name,
        licenseKey,
        vendor,
        String(body.license_type || "Subscription").trim(),
        String(body.purchase_date || "").trim(),
        expirationDate,
        seatsPurchased,
        seatsAssigned,
        cost,
        String(body.renewal_info || "").trim(),
        status
    );

    const created = db.prepare("SELECT * FROM licenses WHERE id = ?").get(id);
    return NextResponse.json({ license: created }, { status: 201 });
}
