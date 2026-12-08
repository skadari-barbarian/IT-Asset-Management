import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";

const DB_DIR = path.join(process.cwd(), "database");
const DB_PATH = path.join(DB_DIR, "asset_manager.db");
const SCHEMA_PATH = path.join(DB_DIR, "schema.sql");

let dbInstance = null;

export function getDb() {
    if (!dbInstance) {
        if (!fs.existsSync(DB_DIR)) {
            fs.mkdirSync(DB_DIR, { recursive: true });
        }
        dbInstance = new DatabaseSync(DB_PATH);
        dbInstance.exec("PRAGMA journal_mode = WAL;");
        dbInstance.exec("PRAGMA foreign_keys = ON;");
        if (fs.existsSync(SCHEMA_PATH)) {
            const schema = fs.readFileSync(SCHEMA_PATH, "utf8");
            dbInstance.exec(schema);
        }
        const userCount = dbInstance.prepare("SELECT COUNT(*) AS count FROM users").get().count;
        if (userCount === 0) {
            const insertUser = dbInstance.prepare(
                "INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)"
            );
            insertUser.run("admin", "admin@company.com", bcrypt.hashSync("Admin@123", 10), "HR & IT Admin", "admin");
            insertUser.run("staff", "staff@company.com", bcrypt.hashSync("Staff@123", 10), "IT Support Staff", "staff");
        }
    }
    return dbInstance;
}
