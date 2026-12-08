const express = require("express");
const { db } = require("../database/db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

function getReportData(type, from, to) {
    switch (type) {
        case "inventory":
            return db.prepare(`
                SELECT a.id, a.name, a.category, a.brand, a.model, a.serial_number, a.status, a.condition,
                       a.purchase_date, a.purchase_cost, a.location, COALESCE(e.name, 'Unassigned') AS assigned_to
                FROM assets a
                LEFT JOIN employees e ON a.assigned_to = e.id
                ORDER BY a.id ASC
            `).all();

        case "availability":
            return db.prepare(`
                SELECT status, condition, COUNT(*) AS count, SUM(purchase_cost) AS total_value
                FROM assets
                GROUP BY status, condition
                ORDER BY status ASC, condition ASC
            `).all();

        case "allocation":
            return db.prepare(`
                SELECT e.id AS employee_id, e.name AS employee_name, e.department, e.asset_returnable,
                       COUNT(asg.id) AS active_assets,
                       GROUP_CONCAT(a.id || ' (' || a.name || ')', '; ') AS assets_list
                FROM employees e
                LEFT JOIN assignments asg ON e.id = asg.employee_id AND asg.status = 'Active'
                LEFT JOIN assets a ON asg.asset_id = a.id
                GROUP BY e.id
                ORDER BY active_assets DESC, e.name ASC
            `).all();

        case "history": {
            let sql = `
                SELECT asg.id, asg.asset_id, a.name AS asset_name, asg.employee_id, e.name AS employee_name,
                       asg.assigned_date, asg.expected_return_date, asg.actual_return_date, asg.status, asg.notes
                FROM assignments asg
                LEFT JOIN assets a ON asg.asset_id = a.id
                LEFT JOIN employees e ON asg.employee_id = e.id
                WHERE 1=1
            `;
            const params = [];
            if (from) {
                sql += " AND asg.assigned_date >= ?";
                params.push(from);
            }
            if (to) {
                sql += " AND asg.assigned_date <= ?";
                params.push(to);
            }
            sql += " ORDER BY asg.assigned_date DESC";
            return db.prepare(sql).all(...params);
        }

        case "overdue":
            return db.prepare(`
                SELECT asg.id, asg.asset_id, a.name AS asset_name, asg.employee_id, e.name AS employee_name,
                       e.email AS employee_email, asg.assigned_date, asg.expected_return_date
                FROM assignments asg
                LEFT JOIN assets a ON asg.asset_id = a.id
                LEFT JOIN employees e ON asg.employee_id = e.id
                WHERE asg.status = 'Active' AND asg.expected_return_date != '' AND asg.expected_return_date < date('now')
                ORDER BY asg.expected_return_date ASC
            `).all();

        case "maintenance":
            return db.prepare(`
                SELECT id, name, category, brand, model, condition, status, location, description
                FROM assets
                WHERE condition IN ('Under Maintenance', 'Damaged', 'Retired')
                ORDER BY condition ASC, id ASC
            `).all();

        case "licenses":
            return db.prepare(`
                SELECT id, name, vendor, license_type, purchase_date, expiration_date,
                       seats_purchased, seats_assigned, (seats_purchased - seats_assigned) AS seats_available,
                       cost, status, renewal_info
                FROM licenses
                ORDER BY expiration_date ASC
            `).all();

        default:
            return null;
    }
}

function toCsv(rows) {
    if (!rows || rows.length === 0) return "";
    const headers = Object.keys(rows[0]);
    const escape = (val) => {
        const str = String(val ?? "");
        if (str.includes(",") || str.includes('"') || str.includes("\n")) {
            return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
    };
    const lines = [headers.join(",")];
    for (const row of rows) {
        lines.push(headers.map((h) => escape(row[h])).join(","));
    }
    return lines.join("\n");
}

router.get("/:type", requireAuth, (req, res) => {
    const { from = "", to = "" } = req.query;
    const rows = getReportData(req.params.type, from, to);
    if (rows === null) {
        return res.status(400).json({ error: "Unknown report type." });
    }
    res.json({ type: req.params.type, count: rows.length, rows });
});

router.get("/:type/export", requireAuth, (req, res) => {
    const { from = "", to = "" } = req.query;
    const rows = getReportData(req.params.type, from, to);
    if (rows === null) {
        return res.status(400).json({ error: "Unknown report type." });
    }
    const csv = toCsv(rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${req.params.type}-report.csv"`);
    res.send(csv);
});

module.exports = router;
