"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/clientApi";

const NAV_ITEMS = [
    { href: "/dashboard", label: "Dashboard", icon: "fa-house" },
    { href: "/assets", label: "Assets", icon: "fa-cube" },
    { href: "/employees", label: "Employees", icon: "fa-user-group" },
    { href: "/assignments", label: "Assignments", icon: "fa-right-left" },
    { href: "/offboarding", label: "Offboarding", icon: "fa-arrow-right-from-bracket" },
    { href: "/licenses", label: "Licenses", icon: "fa-key" },
    { href: "/reports", label: "Reports", icon: "fa-chart-column" },
    { href: "/settings", label: "Settings", icon: "fa-gear" }
];

export default function AppShell({ title, subtitle, actions, children }) {
    const pathname = usePathname();
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    useEffect(() => {
        apiFetch("/api/auth/me")
            .then((data) => setUser(data.user))
            .catch(() => router.push("/login"));
    }, [router]);

    async function handleLogout() {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
    }

    if (!user) {
        return (
            <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b" }}>
                Loading session...
            </div>
        );
    }

    return (
        <div className="app-container">
            <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
                <div className="logo">
                    <i className="fa-solid fa-laptop"></i>
                    <p>IT Asset<br />Manager</p>
                </div>
                <nav>
                    <ul>
                        {NAV_ITEMS.map((item) => (
                            <li key={item.href} className={pathname === item.href ? "active" : ""}>
                                <Link href={item.href} onClick={() => setSidebarOpen(false)}>
                                    <i className={`fa-solid ${item.icon}`}></i>
                                    {item.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
                <div style={{ marginTop: "auto", padding: "14px 16px", borderTop: "1px solid rgba(255,255,255,0.12)", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ fontSize: "12px", color: "#cbd5e1" }}>
                        <div style={{ fontWeight: 600, color: "#fff" }}>{user.full_name}</div>
                        <div style={{ textTransform: "uppercase", fontSize: "10px", letterSpacing: "0.5px", color: "#94a3b8" }}>
                            Role: {user.role}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleLogout}
                        style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.08)", color: "#fff", cursor: "pointer", fontSize: "12px", textAlign: "left" }}
                    >
                        <i className="fa-solid fa-right-from-bracket"></i> Sign Out
                    </button>
                </div>
            </aside>

            <main className="page-content">
                <header className="page-header">
                    <div style={{ display: "flex", alignItems: "center" }}>
                        <button
                            type="button"
                            className="mobile-menu-btn"
                            aria-label="Toggle navigation"
                            onClick={() => setSidebarOpen((v) => !v)}
                        >
                            <i className="fa-solid fa-bars"></i>
                        </button>
                        <div>
                            <h1>{title}</h1>
                            {subtitle && <p>{subtitle}</p>}
                        </div>
                    </div>
                    {actions && <div className="page-header-actions">{actions}</div>}
                </header>
                {typeof children === "function" ? children(user) : children}
            </main>
        </div>
    );
}
