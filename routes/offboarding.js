const express = require("express");
const { db } = require("../database/db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, (_req, res) => {
    const cases = db.prepare(`
        SELECT o.*, e.name AS employee_name, e.department, e.asset_returnable,
            (SELECT COUNT(*) FROM assignments a WHERE a.employee_id = o.employee_id AND a.status = 'Active') AS pending_assets
        FROM offboarding_cases o
        LEFT JOIN employees e ON o.employee_id = e.id
        ORDER BY o.created_at DESC
    `).all();
    res.json({ cases });
});

router.post("/", requireAuth, requireAdmin, (req, res) => {
    const { employee_id, exit_date, reason = "", notes = "" } = req.body || {};
    if (!employee_id || !exit_date) {
        return res.status(400).json({ error: "Employee and exit date are required." });
    }
    const emp = db.prepare("SELECT id FROM employees WHERE id = ?").get(employee_id);
    if (!emp) {
        return res.status(404).json({ error: "Employee not found." });
    }
    const id = "OFF-" + Date.now().toString().slice(-6);
    db.prepare(`
        INSERT INTO offboarding_cases (id, employee_id, exit_date, reason, status, notes)
        VALUES (?, ?, ?, ?, 'Pending', ?)
    `).run(id, employee_id, exit_date, String(reason).trim(), String(notes).trim());

    const created = db.prepare("SELECT * FROM offboarding_cases WHERE id = ?").get(id);
    res.status(201).json({ offboardingCase: created });
});

router.put("/:id", requireAuth, requireAdmin, (req, res) => {
    const existing = db.prepare("SELECT * FROM offboarding_cases WHERE id = ?").get(req.params.id);
    if (!existing) {
        return res.status(404).json({ error: "Offboarding case not found." });
    }
    const status = ["Pending", "In Progress", "Completed"].includes(req.body?.status)
        ? req.body.status
        : existing.status;
    const notes = String(req.body?.notes ?? existing.notes).trim();

    db.prepare("UPDATE offboarding_cases SET status = ?, notes = ?, updated_at = datetime('now') WHERE id = ?")
        .run(status, notes, req.params.id);
    const updated = db.prepare("SELECT * FROM offboarding_cases WHERE id = ?").get(req.params.id);
    res.json({ offboardingCase: updated });
});

module.exports = router;
