"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/clientApi";

export default function SettingsPage() {
    const [settings, setSettings] = useState({ company_name: "", asset_id_prefix: "AST-", license_expiry_warning_days: "30", default_currency: "USD" });
    const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
    const [msg, setMsg] = useState("");

    useEffect(() => {
        apiFetch("/api/settings")
            .then((d) => setSettings((prev) => ({ ...prev, ...(d.settings || {}) })))
            .catch(() => {});
    }, []);

    async function saveSettings(e) {
        e.preventDefault();
        try {
            await apiFetch("/api/settings", { method: "PUT", body: JSON.stringify(settings) });
            setMsg("Settings saved.");
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function changePassword(e) {
        e.preventDefault();
        try {
            await apiFetch("/api/auth/change-password", { method: "POST", body: JSON.stringify(pw) });
            setMsg("Password updated successfully.");
            setPw({ currentPassword: "", newPassword: "" });
        } catch (err) {
            setMsg(err.message);
        }
    }

    return (
        <AppShell title="System Settings" subtitle="Configure application preferences and account security.">
            {(user) => (
                <>
                    {msg && <div style={{ marginBottom: "12px", padding: "10px 14px", background: "#eff6ff", color: "#1e40af", borderRadius: "8px", fontSize: "13px" }}>{msg}</div>}
                    {user.role === "admin" && (
                        <section className="content-card" style={{ marginBottom: "20px" }}>
                            <h2 style={{ marginBottom: "14px" }}>Organization &amp; Inventory Settings</h2>
                            <form onSubmit={saveSettings} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", maxWidth: "640px" }}>
                                <label>Company Name<input type="text" required value={settings.company_name} onChange={(e) => setSettings({ ...settings, company_name: e.target.value })} /></label>
                                <label>Asset ID Prefix<input type="text" required value={settings.asset_id_prefix} onChange={(e) => setSettings({ ...settings, asset_id_prefix: e.target.value })} /></label>
                                <label>License Expiry Warning (Days)<input type="number" min="1" max="180" required value={settings.license_expiry_warning_days} onChange={(e) => setSettings({ ...settings, license_expiry_warning_days: e.target.value })} /></label>
                                <label>Default Currency<input type="text" required value={settings.default_currency} onChange={(e) => setSettings({ ...settings, default_currency: e.target.value })} /></label>
                                <div style={{ gridColumn: "1 / -1" }}>
                                    <button type="submit" className="primary-btn">Save Settings</button>
                                </div>
                            </form>
                        </section>
                    )}

                    <section className="content-card">
                        <h2 style={{ marginBottom: "14px" }}>Change Password</h2>
                        <form onSubmit={changePassword} style={{ display: "grid", gap: "12px", maxWidth: "400px" }}>
                            <label>Current Password<input type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></label>
                            <label>New Password (min 6 chars)<input type="password" minLength={6} required value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></label>
                            <div>
                                <button type="submit" className="primary-btn">Update Password</button>
                            </div>
                        </form>
                    </section>
                </>
            )}
        </AppShell>
    );
}
