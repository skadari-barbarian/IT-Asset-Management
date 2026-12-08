"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const res = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: username.trim(), password })
            });
            const text = await res.text();
            let data = {};
            try {
                data = text ? JSON.parse(text) : {};
            } catch {
                throw new Error("Server returned an invalid response. Make sure you are running the Next.js server (npm run dev) and not Live Server.");
            }
            if (!res.ok) throw new Error(data.error || "Login failed.");
            router.push("/dashboard");
        } catch (err) {
            setError(err.message);
            setLoading(false);
        }
    }

    return (
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)", padding: "20px" }}>
            <div style={{ background: "#fff", width: "100%", maxWidth: "420px", borderRadius: "16px", padding: "36px 32px", boxShadow: "0 20px 50px rgba(0,0,0,0.35)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
                    <i className="fa-solid fa-laptop" style={{ fontSize: "28px", color: "#2563eb", background: "#eff6ff", padding: "12px", borderRadius: "12px" }}></i>
                    <div>
                        <h1 style={{ fontSize: "20px", color: "#0f172a", fontWeight: 700, margin: 0 }}>IT Asset Manager</h1>
                        <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>Enterprise Inventory &amp; License Portal</p>
                    </div>
                </div>
                {error && (
                    <div role="alert" style={{ background: "#fef2f2", color: "#b91c1c", border: "1px solid #fecaca", padding: "10px 12px", borderRadius: "8px", fontSize: "13px", marginBottom: "16px" }}>
                        {error}
                    </div>
                )}
                <form onSubmit={handleSubmit}>
                    <div style={{ marginBottom: "16px" }}>
                        <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: "#334155", marginBottom: "6px" }}>Username or Email</label>
                        <input
                            type="text"
                            required
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Enter username or email"
                            style={{ width: "100%", padding: "11px 14px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "14px" }}
                        />
                    </div>
                    <div style={{ marginBottom: "18px" }}>
                        <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: "#334155", marginBottom: "6px" }}>Password</label>
                        <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter password"
                            style={{ width: "100%", padding: "11px 14px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "14px" }}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="primary-btn"
                        style={{ width: "100%", padding: "12px", fontSize: "15px" }}
                    >
                        {loading ? "Signing in..." : "Sign In"}
                    </button>
                </form>
                <div style={{ marginTop: "20px", padding: "12px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", fontSize: "12px", color: "#475569", lineHeight: 1.6 }}>
                    <strong style={{ color: "#0f172a" }}>Demo Accounts:</strong><br />
                    Admin: <code>admin</code> / <code>Admin@123</code><br />
                    Staff (Read-Only): <code>staff</code> / <code>Staff@123</code>
                </div>
            </div>
        </div>
    );
}
