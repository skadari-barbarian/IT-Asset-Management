const express = require("express");
const { db } = require("../database/db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, (_req, res) => {
    const totalAssets = db.prepare("SELECT COUNT(*) AS c FROM assets").get().c;
    const availableAssets = db.prepare("SELECT COUNT(*) AS c FROM assets WHERE status = 'Available'").get().c;
    const unavailableAssets = db.prepare("SELECT COUNT(*) AS c FROM assets WHERE status = 'Unavailable'").get().c;
    const assignedAssets = db.prepare("SELECT COUNT(*) AS c FROM assets WHERE assigned_to IS NOT NULL AND assigned_to != ''").get().c;
    const maintenanceAssets = db.prepare("SELECT COUNT(*) AS c FROM assets WHERE condition = 'Under Maintenance'").get().c;
    const retiredAssets = db.prepare("SELECT COUNT(*) AS c FROM assets WHERE condition = 'Retired'").get().c;

    const totalEmployees = db.prepare("SELECT COUNT(*) AS c FROM employees").get().c;
    const activeAssignments = db.prepare("SELECT COUNT(*) AS c FROM assignments WHERE status = 'Active'").get().c;
    const returnedAssignments = db.prepare("SELECT COUNT(*) AS c FROM assignments WHERE status = 'Returned'").get().c;
    const overdueAssignments = db.prepare(`
        SELECT COUNT(*) AS c FROM assignments
        WHERE status = 'Active' AND expected_return_date != '' AND expected_return_date < date('now')
    `).get().c;

    const totalLicenses = db.prepare("SELECT COUNT(*) AS c FROM licenses").get().c;
    const activeLicenses = db.prepare("SELECT COUNT(*) AS c FROM licenses WHERE status = 'Active'").get().c;
    const expiringLicenses = db.prepare("SELECT COUNT(*) AS c FROM licenses WHERE status = 'Expiring'").get().c;
    const expiredLicenses = db.prepare("SELECT COUNT(*) AS c FROM licenses WHERE status = 'Expired'").get().c;

    const recentHistory = db.prepare(`
        SELECT h.*, a.name AS asset_name
        FROM asset_history h
        LEFT JOIN assets a ON h.asset_id = a.id
        ORDER BY h.id DESC
        LIMIT 10
    `).all();

    const categoryBreakdown = db.prepare(`
        SELECT category, COUNT(*) AS count
        FROM assets
        GROUP BY category
        ORDER BY count DESC
    `).all();

    res.json({
        assets: {
            total: totalAssets,
            available: availableAssets,
            unavailable: unavailableAssets,
            assigned: assignedAssets,
            maintenance: maintenanceAssets,
            retired: retiredAssets
        },
        employees: {
            total: totalEmployees
        },
        assignments: {
            active: activeAssignments,
            returned: returnedAssignments,
            overdue: overdueAssignments
        },
        licenses: {
            total: totalLicenses,
            active: activeLicenses,
            expiring: expiringLicenses,
            expired: expiredLicenses
        },
        recentHistory,
        categoryBreakdown
    });
});

module.exports = router;
