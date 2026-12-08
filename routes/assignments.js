const express = require("express");
const { db } = require("../database/db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

const USABLE_CONDITIONS = new Set(["New", "Good", "Fair"]);

function generateNextAssignmentId() {
    const rows = db.prepare("SELECT id FROM assignments WHERE id LIKE 'ASN-%'").all();
    let maxNum = 0;
    for (const r of rows) {
        const num = parseInt(String(r.id).split("-")[1], 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
    return "ASN-" + String(maxNum + 1).padStart(3, "0");
}

router.get("/", requireAuth, (req, res) => {
    const { q = "", status = "", overdue = "" } = req.query;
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
    const rows = db.prepare(sql).all(...params);
    res.json({ assignments: rows });
});

router.post("/", requireAuth, requireAdmin, (req, res) => {
    const body = req.body || {};
    const assetId = String(body.asset_id || "").trim();
    const employeeId = String(body.employee_id || "").trim();
    const assignedDate = String(body.assigned_date || "").trim() || new Date().toISOString().slice(0, 10);
    const expectedReturnDate = String(body.expected_return_date || "").trim();
    const notes = String(body.notes || "").trim();

    if (!assetId || !employeeId) {
        return res.status(400).json({ error: "Both asset and employee must be selected." });
    }

    const asset = db.prepare("SELECT * FROM assets WHERE id = ?").get(assetId);
    if (!asset) {
        return res.status(404).json({ error: "Selected asset does not exist." });
    }
    if (asset.status !== "Available" || asset.assigned_to) {
        return res.status(400).json({ error: `Asset '${asset.name}' (${asset.id}) is not available for assignment.` });
    }

    const activeCheck = db
        .prepare("SELECT id FROM assignments WHERE asset_id = ? AND status = 'Active'")
        .get(assetId);
    if (activeCheck) {
        return res.status(400).json({ error: `Asset '${asset.id}' already has an active assignment.` });
    }

    const employee = db.prepare("SELECT * FROM employees WHERE id = ?").get(employeeId);
    if (!employee) {
        return res.status(404).json({ error: "Selected employee does not exist." });
    }
    if (employee.status !== "Active") {
        return res.status(400).json({ error: `Employee '${employee.name}' is Inactive and cannot be assigned assets.` });
    }

    const id = generateNextAssignmentId();
    try {
        db.exec("BEGIN TRANSACTION;");
        db.prepare(`
            INSERT INTO assignments (id, asset_id, employee_id, assigned_date, expected_return_date, status, notes)
            VALUES (?, ?, ?, ?, ?, 'Active', ?)
        `).run(id, assetId, employeeId, assignedDate, expectedReturnDate, notes);

        db.prepare(`
            UPDATE assets
            SET status = 'Unavailable', assigned_to = ?, updated_at = datetime('now')
            WHERE id = ?
        `).run(employeeId, assetId);

        db.prepare("INSERT INTO asset_history (asset_id, action, details, performed_by) VALUES (?, ?, ?, ?)").run(
            assetId,
            "Assigned",
            `Assigned to ${employee.name} (${employee.id})`,
            req.user.username
        );
        db.exec("COMMIT;");
    } catch (err) {
        db.exec("ROLLBACK;");
        return res.status(500).json({ error: "Failed to create assignment: " + err.message });
    }

    const created = db.prepare("SELECT * FROM assignments WHERE id = ?").get(id);
    res.status(201).json({ assignment: created });
});

router.put("/:id", requireAuth, requireAdmin, (req, res) => {
    const existing = db.prepare("SELECT * FROM assignments WHERE id = ?").get(req.params.id);
    if (!existing) {
        return res.status(404).json({ error: "Assignment not found." });
    }

    const body = req.body || {};
    const expectedReturnDate = String(body.expected_return_date ?? existing.expected_return_date).trim();
    const notes = String(body.notes ?? existing.notes).trim();

    db.prepare(`
        UPDATE assignments
        SET expected_return_date = ?, notes = ?, updated_at = datetime('now')
        WHERE id = ?
    `).run(expectedReturnDate, notes, req.params.id);

    const updated = db.prepare("SELECT * FROM assignments WHERE id = ?").get(req.params.id);
    res.json({ assignment: updated });
});

router.post("/:id/return", requireAuth, requireAdmin, (req, res) => {
    const existing = db.prepare("SELECT * FROM assignments WHERE id = ?").get(req.params.id);
    if (!existing) {
        return res.status(404).json({ error: "Assignment not found." });
    }
    if (existing.status !== "Active") {
        return res.status(400).json({ error: "This assignment has already been returned." });
    }

    const body = req.body || {};
    const actualReturnDate = String(body.actual_return_date || "").trim() || new Date().toISOString().slice(0, 10);
    const returnCondition = body.condition;

    const asset = db.prepare("SELECT * FROM assets WHERE id = ?").get(existing.asset_id);
    const finalCondition = returnCondition && ["New", "Good", "Fair", "Damaged", "Under Maintenance", "Retired"].includes(returnCondition)
        ? returnCondition
        : (asset ? asset.condition : "Good");
    const newAssetStatus = USABLE_CONDITIONS.has(finalCondition) ? "Available" : "Unavailable";

    try {
        db.exec("BEGIN TRANSACTION;");
        db.prepare(`
            UPDATE assignments
            SET status = 'Returned', actual_return_date = ?, updated_at = datetime('now')
            WHERE id = ?
        `).run(actualReturnDate, req.params.id);

        db.prepare(`
            UPDATE assets
            SET status = ?, condition = ?, assigned_to = NULL, updated_at = datetime('now')
            WHERE id = ?
        `).run(newAssetStatus, finalCondition, existing.asset_id);

        db.prepare("INSERT INTO asset_history (asset_id, action, details, performed_by) VALUES (?, ?, ?, ?)").run(
            existing.asset_id,
            "Returned",
            `Returned on ${actualReturnDate} (Condition: ${finalCondition}, Status: ${newAssetStatus})`,
            req.user.username
        );
        db.exec("COMMIT;");
    } catch (err) {
        db.exec("ROLLBACK;");
        return res.status(500).json({ error: "Failed to return asset: " + err.message });
    }

    const updated = db.prepare("SELECT * FROM assignments WHERE id = ?").get(req.params.id);
    res.json({ assignment: updated, assetStatus: newAssetStatus });
});

module.exports = router;
