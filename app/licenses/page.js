"use client";

import { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch, formatDate } from "@/lib/clientApi";

export default function LicensesPage() {
    const [licenses, setLicenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [msg, setMsg] = useState("");
    const [q, setQ] = useState("");
    const [status, setStatus] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [editId, setEditId] = useState("");
    const [form, setForm] = useState({
        name: "", vendor: "", license_key: "", license_type: "Subscription",
        purchase_date: "", expiration_date: "", seats_purchased: 10, seats_assigned: 0, cost: 0, renewal_info: ""
    });

    const loadLicenses = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ q, status });
            const data = await apiFetch(`/api/licenses?${params.toString()}`);
            setLicenses(data.licenses || []);
        } catch (err) {
            setMsg(err.message);
        } finally {
            setLoading(false);
        }
    }, [q, status]);

    useEffect(() => {
        loadLicenses();
    }, [loadLicenses]);

    async function handleSave(e) {
        e.preventDefault();
        try {
            if (editId) {
                await apiFetch(`/api/licenses/${encodeURIComponent(editId)}`, { method: "PUT", body: JSON.stringify(form) });
                setMsg("License updated.");
            } else {
                await apiFetch("/api/licenses", { method: "POST", body: JSON.stringify(form) });
                setMsg("License added.");
            }
            setShowModal(false);
            await loadLicenses();
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function handleDelete(id) {
        if (!window.confirm(`Delete license ${id}?`)) return;
        try {
            await apiFetch(`/api/licenses/${encodeURIComponent(id)}`, { method: "DELETE" });
            setMsg("License deleted.");
            await loadLicenses();
        } catch (err) {
            setMsg(err.message);
        }
    }

    return (
        <AppShell title="Software Licenses" subtitle="Track software subscriptions, seat utilization, and expiration dates.">
            {(user) => {
                const isAdmin = user.role === "admin";
                return (
                    <>
                        {isAdmin && (
                            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "16px" }}>
                                <button
                                    type="button"
                                    className="primary-btn"
                                    onClick={() => {
                                        setEditId("");
                                        setForm({ name: "", vendor: "", license_key: "", license_type: "Subscription", purchase_date: "", expiration_date: "", seats_purchased: 10, seats_assigned: 0, cost: 0, renewal_info: "" });
                                        setShowModal(true);
                                    }}
                                >
                                    + Add License
                                </button>
                            </div>
                        )}
                        {msg && <div style={{ marginBottom: "12px", padding: "10px 14px", background: "#eff6ff", color: "#1e40af", borderRadius: "8px", fontSize: "13px" }}>{msg}</div>}

                        <section className="summary-grid">
                            <div className="summary-card"><h3>Total</h3><h2>{licenses.length}</h2></div>
                            <div className="summary-card"><h3>Active</h3><h2>{licenses.filter((l) => l.status === "Active").length}</h2></div>
                            <div className="summary-card"><h3>Expiring</h3><h2>{licenses.filter((l) => l.status === "Expiring").length}</h2></div>
                            <div className="summary-card"><h3>Expired</h3><h2>{licenses.filter((l) => l.status === "Expired").length}</h2></div>
                        </section>

                        <section className="content-card">
                            <div className="toolbar">
                                <input type="text" placeholder="Search by name, vendor, or type..." value={q} onChange={(e) => setQ(e.target.value)} />
                                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                                    <option value="">All Statuses</option>
                                    <option value="Active">Active</option>
                                    <option value="Expiring">Expiring</option>
                                    <option value="Expired">Expired</option>
                                </select>
                            </div>
                            <div className="table-container">
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>ID</th>
                                            <th>License Name</th>
                                            <th>Vendor</th>
                                            <th>Key</th>
                                            <th>Seats</th>
                                            <th>Expiration</th>
                                            <th>Cost</th>
                                            <th>Status</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loading ? (
                                            <tr><td colSpan={9} className="loading-state">Loading licenses...</td></tr>
                                        ) : licenses.length === 0 ? (
                                            <tr><td colSpan={9} className="empty-state">No licenses found.</td></tr>
                                        ) : (
                                            licenses.map((l) => (
                                                <tr key={l.id}>
                                                    <td><strong>{l.id}</strong></td>
                                                    <td>{l.name}</td>
                                                    <td>{l.vendor}</td>
                                                    <td><code>{l.license_key}</code></td>
                                                    <td>{l.seats_assigned} / {l.seats_purchased}</td>
                                                    <td>{formatDate(l.expiration_date)}</td>
                                                    <td>${Number(l.cost || 0).toFixed(2)}</td>
                                                    <td><span className={`status-badge status-${l.status.toLowerCase()}`}>{l.status}</span></td>
                                                    <td style={{ whiteSpace: "nowrap" }}>
                                                        {isAdmin ? (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    className="secondary-btn"
                                                                    onClick={() => {
                                                                        setEditId(l.id);
                                                                        setForm({ ...l });
                                                                        setShowModal(true);
                                                                    }}
                                                                >
                                                                    <i className="fa-solid fa-pen"></i>
                                                                </button>{" "}
                                                                <button type="button" className="secondary-btn" style={{ color: "#dc2626" }} onClick={() => handleDelete(l.id)}>
                                                                    <i className="fa-solid fa-trash"></i>
                                                                </button>
                                                            </>
                                                        ) : "—"}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        {showModal && (
                            <div className="modal">
                                <form className="modal-box" onSubmit={handleSave} style={{ maxWidth: "580px" }}>
                                    <h3>{editId ? `Edit License (${editId})` : "Add License"}</h3>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                                        <label>License Name *<input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                                        <label>Vendor *<input type="text" required value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} /></label>
                                        <label>License Key *<input type="text" required value={form.license_key} onChange={(e) => setForm({ ...form, license_key: e.target.value })} /></label>
                                        <label>Type
                                            <select value={form.license_type} onChange={(e) => setForm({ ...form, license_type: e.target.value })}>
                                                <option value="Subscription">Subscription</option>
                                                <option value="Annual">Annual</option>
                                                <option value="Perpetual">Perpetual</option>
                                            </select>
                                        </label>
                                        <label>Purchase Date<input type="date" value={form.purchase_date} onChange={(e) => setForm({ ...form, purchase_date: e.target.value })} /></label>
                                        <label>Expiration Date *<input type="date" required value={form.expiration_date} onChange={(e) => setForm({ ...form, expiration_date: e.target.value })} /></label>
                                        <label>Purchased Seats *<input type="number" min="1" required value={form.seats_purchased} onChange={(e) => setForm({ ...form, seats_purchased: e.target.value })} /></label>
                                        <label>Assigned Seats<input type="number" min="0" required value={form.seats_assigned} onChange={(e) => setForm({ ...form, seats_assigned: e.target.value })} /></label>
                                        <label>Cost ($)<input type="number" min="0" step="0.01" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} /></label>
                                        <label>Renewal Info<input type="text" value={form.renewal_info} onChange={(e) => setForm({ ...form, renewal_info: e.target.value })} /></label>
                                    </div>
                                    <div className="modal-actions">
                                        <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                                        <button type="submit" className="primary-btn">Save License</button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </>
                );
            }}
        </AppShell>
    );
}
