const express = require("express");
const { db } = require("../database/db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

const VALID_STATUSES = ["Available", "Unavailable"];
const VALID_CONDITIONS = ["New", "Good", "Fair", "Damaged", "Under Maintenance", "Retired"];

function generateNextAssetId() {
    const rows = db.prepare("SELECT id FROM assets WHERE id LIKE 'AST-%'").all();
    let maxNum = 0;
    for (const r of rows) {
        const num = parseInt(String(r.id).split("-")[1], 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
    return maxNum;
}

router.get("/", requireAuth, (req, res) => {
    const { q = "", status = "", category = "", condition = "", sortBy = "id", sortDir = "asc" } = req.query;
    const allowedSort = new Set(["id", "name", "category", "brand", "status", "condition", "purchase_date", "purchase_cost"]);
    const col = allowedSort.has(sortBy) ? sortBy : "id";
    const dir = String(sortDir).toLowerCase() === "desc" ? "DESC" : "ASC";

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
    const rows = db.prepare(sql).all(...params);
    res.json({ assets: rows });
});

router.get("/:id", requireAuth, (req, res) => {
    const asset = db.prepare(`
        SELECT a.*, e.name AS assigned_employee_name
        FROM assets a
        LEFT JOIN employees e ON a.assigned_to = e.id
        WHERE a.id = ?
    `).get(req.params.id);

    if (!asset) {
        return res.status(404).json({ error: "Asset not found." });
    }

    const history = db.prepare("SELECT * FROM asset_history WHERE asset_id = ? ORDER BY id DESC").all(req.params.id);
    const assignments = db.prepare(`
        SELECT asg.*, emp.name AS employee_name
        FROM assignments asg
        LEFT JOIN employees emp ON asg.employee_id = emp.id
        WHERE asg.asset_id = ?
        ORDER BY asg.assigned_date DESC
    `).all(req.params.id);

    res.json({ asset, history, assignments });
});

router.post("/", requireAuth, requireAdmin, (req, res) => {
    const body = req.body || {};
    const name = String(body.name || "").trim();
    const category = String(body.category || "").trim();
    const brand = String(body.brand || "").trim();
    const condition = VALID_CONDITIONS.includes(body.condition) ? body.condition : "Good";
    const status = VALID_STATUSES.includes(body.status) ? body.status : "Available";

    if (!name || !category || !brand) {
        return res.status(400).json({ error: "Asset name, category, and brand are required." });
    }

    let id = String(body.id || "").trim();
    if (!id) {
        id = "AST-" + String(generateNextAssetId() + 1).padStart(3, "0");
    }

    const existing = db.prepare("SELECT id FROM assets WHERE id = ?").get(id);
    if (existing) {
        return res.status(409).json({ error: `Asset ID '${id}' already exists.` });
    }

    const purchaseCost = Number(body.purchase_cost || 0);
    if (Number.isNaN(purchaseCost) || purchaseCost < 0) {
        return res.status(400).json({ error: "Purchase cost must be a valid non-negative number." });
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
        req.user.username
    );

    const created = db.prepare("SELECT * FROM assets WHERE id = ?").get(id);
    res.status(201).json({ asset: created });
});

router.post("/bulk", requireAuth, requireAdmin, (req, res) => {
    const body = req.body || {};
    const quantity = parseInt(body.quantity, 10);
    const name = String(body.name || "").trim();
    const category = String(body.category || "").trim();
    const brand = String(body.brand || "").trim();
    const condition = VALID_CONDITIONS.includes(body.condition) ? body.condition : "New";
    const status = VALID_STATUSES.includes(body.status) ? body.status : "Available";

    if (!name || !category || !brand) {
        return res.status(400).json({ error: "Asset name, category, and brand are required." });
    }
    if (Number.isNaN(quantity) || quantity < 1 || quantity > 500) {
        return res.status(400).json({ error: "Quantity must be a positive integer between 1 and 500." });
    }

    const purchaseCost = Number(body.purchase_cost || 0);
    if (Number.isNaN(purchaseCost) || purchaseCost < 0) {
        return res.status(400).json({ error: "Purchase cost must be a valid non-negative number." });
    }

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
        let nextNum = generateNextAssetId() + 1;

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
            historyStmt.run(id, "Created", `Bulk created (${i + 1} of ${quantity})`, req.user.username);
            createdIds.push(id);
        }

        db.exec("COMMIT;");
    } catch (err) {
        db.exec("ROLLBACK;");
        return res.status(500).json({ error: "Bulk creation failed and was rolled back: " + err.message });
    }

    res.status(201).json({
        message: `Successfully created ${createdIds.length} assets.`,
        count: createdIds.length,
        ids: createdIds
    });
});

router.put("/:id", requireAuth, requireAdmin, (req, res) => {
    const existing = db.prepare("SELECT * FROM assets WHERE id = ?").get(req.params.id);
    if (!existing) {
        return res.status(404).json({ error: "Asset not found." });
    }

    const body = req.body || {};
    const name = String(body.name ?? existing.name).trim();
    const category = String(body.category ?? existing.category).trim();
    const brand = String(body.brand ?? existing.brand).trim();
    const condition = VALID_CONDITIONS.includes(body.condition) ? body.condition : existing.condition;
    const status = VALID_STATUSES.includes(body.status) ? body.status : existing.status;

    if (!name || !category || !brand) {
        return res.status(400).json({ error: "Asset name, category, and brand are required." });
    }

    if (existing.assigned_to && status === "Available") {
        return res.status(400).json({ error: "Cannot mark an assigned asset as Available. Return it first." });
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
        req.params.id
    );

    db.prepare("INSERT INTO asset_history (asset_id, action, details, performed_by) VALUES (?, ?, ?, ?)").run(
        req.params.id,
        "Updated",
        `Asset details updated (Status: ${status}, Condition: ${condition})`,
        req.user.username
    );

    const updated = db.prepare("SELECT * FROM assets WHERE id = ?").get(req.params.id);
    res.json({ asset: updated });
});

router.delete("/:id", requireAuth, requireAdmin, (req, res) => {
    const existing = db.prepare("SELECT * FROM assets WHERE id = ?").get(req.params.id);
    if (!existing) {
        return res.status(404).json({ error: "Asset not found." });
    }

    const activeAssignment = db
        .prepare("SELECT id FROM assignments WHERE asset_id = ? AND status = 'Active'")
        .get(req.params.id);
    if (activeAssignment) {
        return res.status(400).json({ error: "Cannot delete an asset with an active assignment. Return it first." });
    }

    const anyAssignment = db.prepare("SELECT id FROM assignments WHERE asset_id = ?").get(req.params.id);
    if (anyAssignment) {
        return res.status(400).json({
            error: "Cannot delete an asset that has assignment history. Mark it as Retired instead."
        });
    }

    db.prepare("DELETE FROM assets WHERE id = ?").run(req.params.id);
    res.json({ message: "Asset deleted successfully." });
});

module.exports = router;
