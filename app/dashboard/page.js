"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch, formatDate } from "@/lib/clientApi";

export default function DashboardPage() {
    const [dash, setDash] = useState(null);
    const [assets, setAssets] = useState([]);
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        Promise.all([apiFetch("/api/dashboard"), apiFetch("/api/assets")])
            .then(([d, a]) => {
                setDash(d);
                setAssets(a.assets || []);
            })
            .catch((err) => setError(err.message));
    }, []);

    const filteredAssets = assets
        .filter((a) => {
            const q = search.toLowerCase();
            return (
                !q ||
                a.id.toLowerCase().includes(q) ||
                a.name.toLowerCase().includes(q) ||
                a.brand.toLowerCase().includes(q) ||
                (a.assigned_employee_name || "").toLowerCase().includes(q)
            );
        })
        .slice(0, 8);

    const total = dash?.assets?.total || 0;
    const pct = (v) => (total ? Math.round((v / total) * 100) : 0);

    const p1 = total ? (dash.assets.available / total) * 100 : 0;
    const p2 = p1 + (total ? (dash.assets.assigned / total) * 100 : 0);
    const p3 = p2 + (total ? (dash.assets.maintenance / total) * 100 : 0);
    const p4 = p3 + (total ? (dash.assets.retired / total) * 100 : 0);
    const donutBg = total
        ? `conic-gradient(#3b82f6 0% ${p1}%, #10b981 ${p1}% ${p2}%, #f59e0b ${p2}% ${p3}%, #94a3b8 ${p3}% ${p4}%, #ef4444 ${p4}% 100%)`
        : "#e5e7eb";

    return (
        <AppShell title="Dashboard" subtitle="Overview of your IT assets, employees, assignments, and licenses">
            {error && <div className="empty-state" style={{ color: "#dc2626" }}>{error}</div>}
            {!dash ? (
                <div className="loading-state">Loading dashboard metrics...</div>
            ) : (
                <>
                    <section className="summary-grid">
                        <div className="summary-card"><h3>Total Assets</h3><h2>{dash.assets.total}</h2></div>
                        <div className="summary-card"><h3>Available</h3><h2>{dash.assets.available}</h2></div>
                        <div className="summary-card"><h3>Unavailable</h3><h2>{dash.assets.unavailable}</h2></div>
                        <div className="summary-card"><h3>Assigned</h3><h2>{dash.assets.assigned}</h2></div>
                        <div className="summary-card"><h3>Under Maintenance</h3><h2>{dash.assets.maintenance}</h2></div>
                        <div className="summary-card"><h3>Employees</h3><h2>{dash.employees.total}</h2></div>
                        <div className="summary-card"><h3>Active Assignments</h3><h2>{dash.assignments.active}</h2></div>
                        <div className="summary-card"><h3>Licenses (Expiring: {dash.licenses.expiring})</h3><h2>{dash.licenses.total}</h2></div>
                    </section>

                    <section className="content-card" style={{ marginBottom: "20px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "center" }}>
                        <div className="asset-donut-chart" style={{ background: donutBg }}>
                            <div className="chart-center">
                                <h3>{total}</h3>
                                <p>Total</p>
                            </div>
                        </div>
                        <ul className="overview-things" style={{ flex: 1, minWidth: "240px" }}>
                            <li><span className="available-dot"></span>Available <b>{pct(dash.assets.available)}%</b></li>
                            <li><span className="assigned-dot"></span>Assigned <b>{pct(dash.assets.assigned)}%</b></li>
                            <li><span className="maintenance-dot"></span>Under Maintenance <b>{pct(dash.assets.maintenance)}%</b></li>
                            <li><span className="retired-dot"></span>Retired <b>{pct(dash.assets.retired)}%</b></li>
                            <li><span className="unavailable-dot"></span>Unavailable <b>{pct(dash.assets.unavailable)}%</b></li>
                        </ul>
                    </section>

                    <section className="content-card">
                        <div className="toolbar">
                            <h3 style={{ margin: 0 }}>Recent Assets</h3>
                            <input
                                type="text"
                                placeholder="Search assets..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <div className="table-container">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Asset ID</th>
                                        <th>Name</th>
                                        <th>Category</th>
                                        <th>Brand</th>
                                        <th>Assigned To</th>
                                        <th>Availability</th>
                                        <th>Purchase Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredAssets.length === 0 ? (
                                        <tr><td colSpan={7} className="empty-state">No assets found.</td></tr>
                                    ) : (
                                        filteredAssets.map((a) => (
                                            <tr key={a.id}>
                                                <td><strong>{a.id}</strong></td>
                                                <td>{a.name}</td>
                                                <td>{a.category}</td>
                                                <td>{a.brand}</td>
                                                <td>{a.assigned_employee_name || "Unassigned"}</td>
                                                <td><span className={`status-badge status-${a.status.toLowerCase()}`}>{a.status}</span></td>
                                                <td>{formatDate(a.purchase_date)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </>
            )}
        </AppShell>
    );
}
