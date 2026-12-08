import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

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

export async function PUT(request, { params }) {
    const { error } = await requireAdmin();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const existing = db.prepare("SELECT * FROM licenses WHERE id = ?").get(id);
    if (!existing) {
        return NextResponse.json({ error: "License not found." }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const name = String(body.name ?? existing.name).trim();
    const licenseKey = String(body.license_key ?? existing.license_key).trim();
    const vendor = String(body.vendor ?? existing.vendor).trim();
    const expirationDate = String(body.expiration_date ?? existing.expiration_date).trim();
    const seatsPurchased = parseInt(body.seats_purchased ?? existing.seats_purchased, 10);
    const seatsAssigned = parseInt(body.seats_assigned ?? existing.seats_assigned, 10);
    const cost = Number(body.cost ?? existing.cost);

    if (!name || !licenseKey || !vendor || !expirationDate) {
        return NextResponse.json({ error: "License name, key, vendor, and expiration date are required." }, { status: 400 });
    }
    if (Number.isNaN(seatsPurchased) || seatsPurchased < 1 || seatsAssigned < 0 || seatsAssigned > seatsPurchased) {
        return NextResponse.json({ error: "Invalid seat counts." }, { status: 400 });
    }

    const status = computeLicenseStatus(expirationDate);
    db.prepare(`
        UPDATE licenses
        SET name = ?, license_key = ?, vendor = ?, license_type = ?, purchase_date = ?, expiration_date = ?,
            seats_purchased = ?, seats_assigned = ?, cost = ?, renewal_info = ?, status = ?, updated_at = datetime('now')
        WHERE id = ?
    `).run(
        name,
        licenseKey,
        vendor,
        String(body.license_type ?? existing.license_type).trim(),
        String(body.purchase_date ?? existing.purchase_date).trim(),
        expirationDate,
        seatsPurchased,
        seatsAssigned,
        cost,
        String(body.renewal_info ?? existing.renewal_info).trim(),
        status,
        id
    );

    const updated = db.prepare("SELECT * FROM licenses WHERE id = ?").get(id);
    return NextResponse.json({ license: updated });
}

export async function DELETE(_request, { params }) {
    const { error } = await requireAdmin();
    if (error) return error;

    const { id } = await params;
    const db = getDb();
    const existing = db.prepare("SELECT * FROM licenses WHERE id = ?").get(id);
    if (!existing) {
        return NextResponse.json({ error: "License not found." }, { status: 404 });
    }
    if (existing.seats_assigned > 0) {
        return NextResponse.json({
            error: `Cannot delete license '${existing.name}' while ${existing.seats_assigned} seats are still assigned.`
        }, { status: 400 });
    }

    db.prepare("DELETE FROM licenses WHERE id = ?").run(id);
    return NextResponse.json({ message: "License deleted successfully." });
}
