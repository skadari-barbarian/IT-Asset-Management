const express = require("express");
const { db } = require("../database/db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateNextEmployeeId() {
    const rows = db.prepare("SELECT id FROM employees WHERE id LIKE 'EMP-%'").all();
    let maxNum = 0;
    for (const r of rows) {
        const num = parseInt(String(r.id).split("-")[1], 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
    return "EMP-" + String(maxNum + 1).padStart(3, "0");
}

router.get("/", requireAuth, (req, res) => {
    const { q = "", department = "", status = "", asset_returnable = "" } = req.query;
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
    if (department) {
        sql += " AND e.department = ?";
        params.push(department);
    }
    if (status) {
        sql += " AND e.status = ?";
        params.push(status);
    }
    if (asset_returnable) {
        sql += " AND e.asset_returnable = ?";
        params.push(asset_returnable);
    }

    sql += " ORDER BY e.id ASC";
    const rows = db.prepare(sql).all(...params);
    res.json({ employees: rows });
});

router.get("/:id", requireAuth, (req, res) => {
    const employee = db.prepare("SELECT * FROM employees WHERE id = ?").get(req.params.id);
    if (!employee) {
        return res.status(404).json({ error: "Employee not found." });
    }

    const assignedAssets = db.prepare(`
        SELECT a.*, asg.id AS assignment_id, asg.assigned_date, asg.expected_return_date
        FROM assignments asg
        JOIN assets a ON asg.asset_id = a.id
        WHERE asg.employee_id = ? AND asg.status = 'Active'
        ORDER BY asg.assigned_date DESC
    `).all(req.params.id);

    const assignmentHistory = db.prepare(`
        SELECT asg.*, a.name AS asset_name, a.category AS asset_category
        FROM assignments asg
        LEFT JOIN assets a ON asg.asset_id = a.id
        WHERE asg.employee_id = ?
        ORDER BY asg.assigned_date DESC
    `).all(req.params.id);

    res.json({ employee, assignedAssets, assignmentHistory });
});

router.post("/", requireAuth, requireAdmin, (req, res) => {
    const body = req.body || {};
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const department = String(body.department || "").trim();
    const status = body.status === "Inactive" ? "Inactive" : "Active";
    const assetReturnable = body.asset_returnable === "No" ? "No" : "Yes";

    if (!name || !email || !department) {
        return res.status(400).json({ error: "Employee name, email, and department are required." });
    }
    if (!EMAIL_RE.test(email)) {
        return res.status(400).json({ error: "Please enter a valid email address." });
    }

    const id = String(body.id || "").trim() || generateNextEmployeeId();
    if (db.prepare("SELECT id FROM employees WHERE id = ?").get(id)) {
        return res.status(409).json({ error: `Employee ID '${id}' already exists.` });
    }
    if (db.prepare("SELECT id FROM employees WHERE email = ?").get(email)) {
        return res.status(409).json({ error: `Email '${email}' is already registered to another employee.` });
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
    res.status(201).json({ employee: created });
});

router.put("/:id", requireAuth, requireAdmin, (req, res) => {
    const existing = db.prepare("SELECT * FROM employees WHERE id = ?").get(req.params.id);
    if (!existing) {
        return res.status(404).json({ error: "Employee not found." });
    }

    const body = req.body || {};
    const name = String(body.name ?? existing.name).trim();
    const email = String(body.email ?? existing.email).trim().toLowerCase();
    const department = String(body.department ?? existing.department).trim();
    const status = body.status === "Inactive" ? "Inactive" : "Active";
    const assetReturnable = body.asset_returnable === "No" ? "No" : "Yes";

    if (!name || !email || !department) {
        return res.status(400).json({ error: "Employee name, email, and department are required." });
    }
    if (!EMAIL_RE.test(email)) {
        return res.status(400).json({ error: "Please enter a valid email address." });
    }

    const dupEmail = db.prepare("SELECT id FROM employees WHERE email = ? AND id != ?").get(email, req.params.id);
    if (dupEmail) {
        return res.status(409).json({ error: `Email '${email}' is already used by another employee.` });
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
        req.params.id
    );

    const updated = db.prepare("SELECT * FROM employees WHERE id = ?").get(req.params.id);
    res.json({ employee: updated });
});

router.delete("/:id", requireAuth, requireAdmin, (req, res) => {
    const existing = db.prepare("SELECT * FROM employees WHERE id = ?").get(req.params.id);
    if (!existing) {
        return res.status(404).json({ error: "Employee not found." });
    }

    const activeAssignment = db
        .prepare("SELECT id FROM assignments WHERE employee_id = ? AND status = 'Active'")
        .get(req.params.id);
    if (activeAssignment) {
        return res.status(400).json({
            error: "Cannot delete employee with active asset assignments. Return their assets first."
        });
    }

    const anyHistory = db.prepare("SELECT id FROM assignments WHERE employee_id = ?").get(req.params.id);
    if (anyHistory) {
        return res.status(400).json({
            error: "Cannot delete employee with historical assignment records. Set status to Inactive instead."
        });
    }

    db.prepare("DELETE FROM employees WHERE id = ?").run(req.params.id);
    res.json({ message: "Employee deleted successfully." });
});

module.exports = router;
