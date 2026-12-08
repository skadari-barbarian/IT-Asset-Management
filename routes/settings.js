const express = require("express");
const { db } = require("../database/db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, (_req, res) => {
    const rows = db.prepare("SELECT key, value FROM settings").all();
    const settings = {};
    for (const r of rows) settings[r.key] = r.value;
    res.json({ settings });
});

router.put("/", requireAuth, requireAdmin, (req, res) => {
    const updates = req.body || {};
    const upsert = db.prepare(`
        INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `);

    db.exec("BEGIN TRANSACTION;");
    try {
        for (const [k, v] of Object.entries(updates)) {
            upsert.run(String(k), String(v ?? ""));
        }
        db.exec("COMMIT;");
    } catch (err) {
        db.exec("ROLLBACK;");
        return res.status(500).json({ error: "Failed to save settings: " + err.message });
    }

    res.json({ message: "Settings saved successfully." });
});

module.exports = router;
