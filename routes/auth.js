const express = require("express");
const bcrypt = require("bcryptjs");
const { db } = require("../database/db");
const { signToken, requireAuth } = require("../middleware/auth");

const router = express.Router();

router.post("/login", (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required." });
    }

    const user = db
        .prepare("SELECT * FROM users WHERE username = ? OR email = ?")
        .get(String(username).trim(), String(username).trim());

    if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
        return res.status(401).json({ error: "Invalid username or password." });
    }

    const token = signToken(user);
    res.cookie("token", token, {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 12 * 60 * 60 * 1000
    });

    res.json({
        user: {
            id: user.id,
            username: user.username,
            email: user.email,
            full_name: user.full_name,
            role: user.role
        }
    });
});

router.post("/logout", (_req, res) => {
    res.clearCookie("token");
    res.json({ message: "Logged out successfully." });
});

router.get("/me", requireAuth, (req, res) => {
    res.json({ user: req.user });
});

router.post("/change-password", requireAuth, (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
        return res.status(400).json({ error: "Current password and a new password (min 6 chars) are required." });
    }

    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    if (!user || !bcrypt.compareSync(String(currentPassword), user.password_hash)) {
        return res.status(400).json({ error: "Current password is incorrect." });
    }

    const newHash = bcrypt.hashSync(String(newPassword), 10);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(newHash, req.user.id);
    res.json({ message: "Password updated successfully." });
});

module.exports = router;
