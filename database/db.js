const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const bcrypt = require("bcryptjs");

const DB_DIR = __dirname;
const DB_PATH = path.join(DB_DIR, "asset_manager.db");
const SCHEMA_PATH = path.join(DB_DIR, "schema.sql");

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

function initDatabase() {
    const schema = fs.readFileSync(SCHEMA_PATH, "utf8");
    db.exec(schema);

    const userCount = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
    if (userCount === 0) {
        seedDatabase();
    }
}

function seedDatabase() {
    const insertUser = db.prepare(
        "INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)"
    );
    const adminHash = bcrypt.hashSync("Admin@123", 10);
    const staffHash = bcrypt.hashSync("Staff@123", 10);
    insertUser.run("admin", "admin@company.com", adminHash, "HR & IT Admin", "admin");
    insertUser.run("staff", "staff@company.com", staffHash, "IT Support Staff", "staff");

    const insertEmp = db.prepare(`
        INSERT INTO employees (id, name, email, department, designation, phone, joining_date, status, asset_returnable)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertEmp.run("EMP-001", "Aarav Sharma", "aarav.sharma@company.com", "Engineering", "Senior Software Engineer", "+91-9876543210", "2024-03-15", "Active", "Yes");
    insertEmp.run("EMP-002", "Priya Patel", "priya.patel@company.com", "Design", "Product Designer", "+91-9876543211", "2024-06-01", "Active", "Yes");
    insertEmp.run("EMP-003", "Rohan Verma", "rohan.verma@company.com", "Operations", "Operations Manager", "+91-9876543212", "2023-11-10", "Active", "No");
    insertEmp.run("EMP-004", "Sneha Iyer", "sneha.iyer@company.com", "HR", "HR Specialist", "+91-9876543213", "2025-01-20", "Active", "Yes");
    insertEmp.run("EMP-005", "Vikram Nair", "vikram.nair@company.com", "Finance", "Financial Analyst", "+91-9876543214", "2024-08-05", "Inactive", "Yes");

    const insertAsset = db.prepare(`
        INSERT INTO assets (id, name, category, brand, model, serial_number, purchase_date, purchase_cost, warranty_info, condition, status, location, description, assigned_to)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAsset.run("AST-001", "MacBook Pro 14\"", "Laptop", "Apple", "M3 Pro", "SN-MBP-001", "2025-02-10", 2200, "3 Years AppleCare+", "New", "Unavailable", "HQ - Floor 3", "Primary dev workstation", "EMP-001");
    insertAsset.run("AST-002", "Dell Latitude 5540", "Laptop", "Dell", "Latitude 5540", "SN-DL-002", "2025-04-12", 1350, "3 Years ProSupport", "Good", "Available", "IT Store Room A", "Standard corporate laptop", null);
    insertAsset.run("AST-003", "Dell UltraSharp 27\"", "Monitor", "Dell", "U2723QE", "SN-MON-003", "2025-01-18", 650, "3 Years", "Good", "Unavailable", "HQ - Floor 2", "4K USB-C Hub Monitor", "EMP-002");
    insertAsset.run("AST-004", "ThinkPad X1 Carbon", "Laptop", "Lenovo", "Gen 11", "SN-TP-004", "2024-09-05", 1600, "3 Years Onsite", "Under Maintenance", "Unavailable", "IT Repair Bench", "Battery replacement in progress", null);
    insertAsset.run("AST-005", "HP LaserJet Pro", "Printer", "HP", "M404dn", "SN-HP-005", "2022-05-20", 420, "Expired", "Retired", "Unavailable", "Archive Storage", "Decommissioned unit", null);
    insertAsset.run("AST-006", "Logitech MX Master 3S", "Accessory", "Logitech", "MX Master 3S", "SN-LG-006", "2025-06-01", 99, "1 Year", "New", "Available", "IT Store Room A", "Wireless ergonomic mouse", null);

    const insertAssignment = db.prepare(`
        INSERT INTO assignments (id, asset_id, employee_id, assigned_date, expected_return_date, actual_return_date, status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAssignment.run("ASN-001", "AST-001", "EMP-001", "2025-02-15", "2027-02-15", "", "Active", "Issued on onboarding");
    insertAssignment.run("ASN-002", "AST-003", "EMP-002", "2025-02-01", "2026-06-01", "", "Active", "Design workstation monitor");
    insertAssignment.run("ASN-003", "AST-002", "EMP-005", "2024-08-10", "2025-05-01", "2025-05-02", "Returned", "Returned upon role change");

    const insertHistory = db.prepare(`
        INSERT INTO asset_history (asset_id, action, details, performed_by) VALUES (?, ?, ?, ?)
    `);
    insertHistory.run("AST-001", "Created", "Asset added to inventory", "admin");
    insertHistory.run("AST-001", "Assigned", "Assigned to Aarav Sharma (EMP-001)", "admin");
    insertHistory.run("AST-002", "Created", "Asset added to inventory", "admin");
    insertHistory.run("AST-002", "Returned", "Returned by Vikram Nair (EMP-005)", "admin");

    const insertLicense = db.prepare(`
        INSERT INTO licenses (id, name, license_key, vendor, license_type, purchase_date, expiration_date, seats_purchased, seats_assigned, cost, renewal_info, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertLicense.run("LIC-001", "Microsoft 365 E3", "M365-XXXX-9921-ABCD", "Microsoft", "Subscription", "2026-01-01", "2027-06-30", 50, 38, 18000, "Auto-renew enabled", "Active");
    insertLicense.run("LIC-002", "Adobe Creative Cloud", "ADBE-XXXX-4412-WXYZ", "Adobe", "Subscription", "2026-01-15", "2026-12-20", 15, 14, 9000, "Contact account rep", "Expiring");
    insertLicense.run("LIC-003", "JetBrains All Products", "JB-XXXX-7781-QWER", "JetBrains", "Annual", "2025-10-01", "2026-10-01", 20, 20, 4800, "Renewal pending approval", "Expired");

    const insertSetting = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)");
    insertSetting.run("company_name", "Acme Corp IT");
    insertSetting.run("asset_id_prefix", "AST-");
    insertSetting.run("license_expiry_warning_days", "30");
    insertSetting.run("default_currency", "USD");
}

module.exports = { db, initDatabase };
