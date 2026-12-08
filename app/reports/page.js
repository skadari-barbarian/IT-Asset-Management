"use client";

import { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/clientApi";

export default function ReportsPage() {
    const [type, setType] = useState("inventory");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);

    const runReport = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ from, to });
            const data = await apiFetch(`/api/reports/${encodeURIComponent(type)}?${params.toString()}`);
            setRows(data.rows || []);
        } finally {
            setLoading(false);
        }
    }, [type, from, to]);

    useEffect(() => {
        runReport();
    }, [runReport]);

    const cols = rows.length > 0 ? Object.keys(rows[0]) : [];

    return (
        <AppShell title="Reports & Analytics" subtitle="Generate real-time reports from database records and export to CSV.">
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "16px" }}>
                <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                        const params = new URLSearchParams({ from, to });
                        window.location.href = `/api/reports/${encodeURIComponent(type)}/export?${params.toString()}`;
                    }}
                >
                    <i className="fa-solid fa-file-csv"></i> Export CSV
                </button>
            </div>
            <section className="content-card">
                <div className="toolbar">
                    <select value={type} onChange={(e) => setType(e.target.value)}>
                        <option value="inventory">Asset Inventory Report</option>
                        <option value="availability">Available vs Unavailable Assets</option>
                        <option value="allocation">Employee-wise Asset Allocation</option>
                        <option value="history">Assignment History</option>
                        <option value="overdue">Overdue Asset Returns</option>
                        <option value="maintenance">Maintenance &amp; Retired Records</option>
                        <option value="licenses">License Expiry Report</option>
                    </select>
                    <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="From Date" />
                    <input type="date" value={to} onChange={(e) => setTo(e.target.value)} title="To Date" />
                    <button type="button" className="secondary-btn" onClick={runReport}>Generate</button>
                </div>
                <p style={{ fontSize: "13px", color: "#64748b", marginBottom: "12px" }}>
                    Showing {rows.length} record(s).
                </p>
                <div className="table-container">
                    <table className="data-table">
                        <thead>
                            <tr>{cols.map((c) => <th key={c}>{c.replace(/_/g, " ").toUpperCase()}</th>)}</tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td className="loading-state">Loading report...</td></tr>
                            ) : rows.length === 0 ? (
                                <tr><td className="empty-state">No records found.</td></tr>
                            ) : (
                                rows.map((r, idx) => (
                                    <tr key={idx}>
                                        {cols.map((c) => <td key={c}>{String(r[c] ?? "—")}</td>)}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </AppShell>
    );
}
