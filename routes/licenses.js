const express = require("express");
const { db } = require("../database/db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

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

function generateNextLicenseId() {
    const rows = db.prepare("SELECT id FROM licenses WHERE id LIKE 'LIC-%'").all();
    let maxNum = 0;
    for (const r of rows) {
        const num = parseInt(String(r.id).split("-")[1], 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
    return "LIC-" + String(maxNum + 1).padStart(3, "0");
}

router.get("/", requireAuth, (req, res) => {
    const { q = "", status = "" } = req.query;
    let sql = "SELECT * FROM licenses WHERE 1=1";
    const params = [];

    if (q) {
        sql += " AND (id LIKE ? OR name LIKE ? OR vendor LIKE ? OR license_type LIKE ?)";
        const like = `%${q}%`;
        params.push(like, like, like, like);
    }

    sql += " ORDER BY expiration_date ASC";
    let rows = db.prepare(sql).all(...params).map((lic) => {
        const computed = computeLicenseStatus(lic.expiration_date);
        if (computed !== lic.status) {
            db.prepare("UPDATE licenses SET status = ? WHERE id = ?").run(computed, lic.id);
            lic.status = computed;
        }
        return {
            ...lic,
            license_key: maskKey(lic.license_key, req.user.role)
        };
    });

    if (status) {
        rows = rows.filter((r) => r.status === status);
    }

    res.json({ licenses: rows });
});

router.get("/:id", requireAuth, (req, res) => {
    const lic = db.prepare("SELECT * FROM licenses WHERE id = ?").get(req.params.id);
    if (!lic) {
        return res.status(404).json({ error: "License not found." });
    }
    lic.status = computeLicenseStatus(lic.expiration_date);
    lic.license_key = maskKey(lic.license_key, req.user.role);
    res.json({ license: lic });
});

router.post("/", requireAuth, requireAdmin, (req, res) => {
    const body = req.body || {};
    const name = String(body.name || "").trim();
    const licenseKey = String(body.license_key || "").trim();
    const vendor = String(body.vendor || "").trim();
    const expirationDate = String(body.expiration_date || "").trim();
    const seatsPurchased = parseInt(body.seats_purchased ?? 1, 10);
    const seatsAssigned = parseInt(body.seats_assigned ?? 0, 10);
    const cost = Number(body.cost ?? 0);

    if (!name || !licenseKey || !vendor || !expirationDate) {
        return res.status(400).json({ error: "License name, key, vendor, and expiration date are required." });
    }
    if (Number.isNaN(seatsPurchased) || seatsPurchased < 1) {
        return res.status(400).json({ error: "Purchased seats must be at least 1." });
    }
    if (Number.isNaN(seatsAssigned) || seatsAssigned < 0 || seatsAssigned > seatsPurchased) {
        return res.status(400).json({ error: "Assigned seats must be between 0 and purchased seats." });
    }
    if (Number.isNaN(cost) || cost < 0) {
        return res.status(400).json({ error: "Cost must be a valid non-negative number." });
    }

    const id = String(body.id || "").trim() || generateNextLicenseId();
    if (db.prepare("SELECT id FROM licenses WHERE id = ?").get(id)) {
        return res.status(409).json({ error: `License ID '${id}' already exists.` });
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
    res.status(201).json({ license: created });
});

router.put("/:id", requireAuth, requireAdmin, (req, res) => {
    const existing = db.prepare("SELECT * FROM licenses WHERE id = ?").get(req.params.id);
    if (!existing) {
        return res.status(404).json({ error: "License not found." });
    }

    const body = req.body || {};
    const name = String(body.name ?? existing.name).trim();
    const licenseKey = String(body.license_key ?? existing.license_key).trim();
    const vendor = String(body.vendor ?? existing.vendor).trim();
    const expirationDate = String(body.expiration_date ?? existing.expiration_date).trim();
    const seatsPurchased = parseInt(body.seats_purchased ?? existing.seats_purchased, 10);
    const seatsAssigned = parseInt(body.seats_assigned ?? existing.seats_assigned, 10);
    const cost = Number(body.cost ?? existing.cost);

    if (!name || !licenseKey || !vendor || !expirationDate) {
        return res.status(400).json({ error: "License name, key, vendor, and expiration date are required." });
    }
    if (Number.isNaN(seatsPurchased) || seatsPurchased < 1 || seatsAssigned < 0 || seatsAssigned > seatsPurchased) {
        return res.status(400).json({ error: "Invalid seat counts: assigned seats cannot exceed purchased seats." });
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
        req.params.id
    );

    const updated = db.prepare("SELECT * FROM licenses WHERE id = ?").get(req.params.id);
    res.json({ license: updated });
});

router.delete("/:id", requireAuth, requireAdmin, (req, res) => {
    const existing = db.prepare("SELECT * FROM licenses WHERE id = ?").get(req.params.id);
    if (!existing) {
        return res.status(404).json({ error: "License not found." });
    }
    if (existing.seats_assigned > 0) {
        return res.status(400).json({
            error: `Cannot delete license '${existing.name}' while ${existing.seats_assigned} seats are still assigned.`
        });
    }

    db.prepare("DELETE FROM licenses WHERE id = ?").run(req.params.id);
    res.json({ message: "License deleted successfully." });
});

module.exports = router;
