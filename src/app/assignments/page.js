"use client";

import { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch, formatDate } from "@/lib/clientApi";

export default function AssignmentsPage() {
    const [assignments, setAssignments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [msg, setMsg] = useState("");
    const [q, setQ] = useState("");
    const [status, setStatus] = useState("");
    const [overdueOnly, setOverdueOnly] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [returnId, setReturnId] = useState("");
    const [availAssets, setAvailAssets] = useState([]);
    const [activeEmps, setActiveEmps] = useState([]);
    const [form, setForm] = useState({ asset_id: "", employee_id: "", assigned_date: "", expected_return_date: "", notes: "" });
    const [retForm, setRetForm] = useState({ actual_return_date: "", condition: "Good" });

    const loadAssignments = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ q, status, overdue: overdueOnly ? "true" : "" });
            const data = await apiFetch(`/api/assignments?${params.toString()}`);
            setAssignments(data.assignments || []);
        } catch (err) {
            setMsg(err.message);
        } finally {
            setLoading(false);
        }
    }, [q, status, overdueOnly]);

    useEffect(() => {
        loadAssignments();
    }, [loadAssignments]);

    async function openNewModal() {
        try {
            const [aRes, eRes] = await Promise.all([
                apiFetch("/api/assets?status=Available"),
                apiFetch("/api/employees?status=Active")
            ]);
            const aList = aRes.assets || [];
            const eList = eRes.employees || [];
            setAvailAssets(aList);
            setActiveEmps(eList);
            setForm({
                asset_id: aList[0]?.id || "",
                employee_id: eList[0]?.id || "",
                assigned_date: new Date().toISOString().slice(0, 10),
                expected_return_date: "",
                notes: ""
            });
            setShowModal(true);
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function handleAssign(e) {
        e.preventDefault();
        try {
            await apiFetch("/api/assignments", { method: "POST", body: JSON.stringify(form) });
            setMsg("Asset assigned successfully.");
            setShowModal(false);
            await loadAssignments();
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function handleReturn(e) {
        e.preventDefault();
        try {
            await apiFetch(`/api/assignments/${encodeURIComponent(returnId)}/return`, {
                method: "POST",
                body: JSON.stringify(retForm)
            });
            setMsg("Asset returned successfully.");
            setReturnId("");
            await loadAssignments();
        } catch (err) {
            setMsg(err.message);
        }
    }

    const isOverdue = (a) => a.status === "Active" && a.expected_return_date && a.expected_return_date < new Date().toISOString().slice(0, 10);

    return (
        <AppShell title="Asset Assignments" subtitle="Assign available assets to employees, track returns, and monitor overdue items.">
            {(user) => {
                const isAdmin = user.role === "admin";
                return (
                    <>
                        {isAdmin && (
                            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "16px" }}>
                                <button type="button" className="primary-btn" onClick={openNewModal}>+ Assign Asset</button>
                            </div>
                        )}
                        {msg && <div style={{ marginBottom: "12px", padding: "10px 14px", background: "#eff6ff", color: "#1e40af", borderRadius: "8px", fontSize: "13px" }}>{msg}</div>}

                        <section className="summary-grid">
                            <div className="summary-card"><h3>Total Records</h3><h2>{assignments.length}</h2></div>
                            <div className="summary-card"><h3>Active</h3><h2>{assignments.filter((a) => a.status === "Active").length}</h2></div>
                            <div className="summary-card"><h3>Returned</h3><h2>{assignments.filter((a) => a.status === "Returned").length}</h2></div>
                            <div className="summary-card"><h3>Overdue</h3><h2>{assignments.filter(isOverdue).length}</h2></div>
                        </section>

                        <section className="content-card">
                            <div className="toolbar">
                                <input type="text" placeholder="Search by ID, asset, or employee..." value={q} onChange={(e) => setQ(e.target.value)} />
                                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                                    <option value="">All Statuses</option>
                                    <option value="Active">Active</option>
                                    <option value="Returned">Returned</option>
                                </select>
                                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px" }}>
                                    <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} /> Overdue Only
                                </label>
                            </div>

                            <div className="table-container">
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>ID</th>
                                            <th>Asset</th>
                                            <th>Employee</th>
                                            <th>Assigned Date</th>
                                            <th>Expected Return</th>
                                            <th>Actual Return</th>
                                            <th>Status</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loading ? (
                                            <tr><td colSpan={8} className="loading-state">Loading assignments...</td></tr>
                                        ) : assignments.length === 0 ? (
                                            <tr><td colSpan={8} className="empty-state">No assignment records found.</td></tr>
                                        ) : (
                                            assignments.map((a) => {
                                                const over = isOverdue(a);
                                                return (
                                                    <tr key={a.id}>
                                                        <td><strong>{a.id}</strong></td>
                                                        <td>{a.asset_id} — {a.asset_name}</td>
                                                        <td>{a.employee_name || a.employee_id}</td>
                                                        <td>{formatDate(a.assigned_date)}</td>
                                                        <td>{formatDate(a.expected_return_date)}</td>
                                                        <td>{formatDate(a.actual_return_date)}</td>
                                                        <td><span className={`status-badge status-${over ? "unavailable" : a.status.toLowerCase()}`}>{over ? "Overdue" : a.status}</span></td>
                                                        <td>
                                                            {isAdmin && a.status === "Active" ? (
                                                                <button
                                                                    type="button"
                                                                    className="primary-btn"
                                                                    style={{ padding: "5px 10px", fontSize: "12px" }}
                                                                    onClick={() => {
                                                                        setReturnId(a.id);
                                                                        setRetForm({ actual_return_date: new Date().toISOString().slice(0, 10), condition: "Good" });
                                                                    }}
                                                                >
                                                                    Return
                                                                </button>
                                                            ) : "—"}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        {showModal && (
                            <div className="modal">
                                <form className="modal-box" onSubmit={handleAssign} style={{ maxWidth: "500px" }}>
                                    <h3>Assign Available Asset</h3>
                                    <label>Available Asset *
                                        <select required value={form.asset_id} onChange={(e) => setForm({ ...form, asset_id: e.target.value })}>
                                            {availAssets.length === 0 ? <option value="">No available assets</option> : availAssets.map((a) => (
                                                <option key={a.id} value={a.id}>{a.id} — {a.name} ({a.brand})</option>
                                            ))}
                                        </select>
                                    </label>
                                    <label>Active Employee *
                                        <select required value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>
                                            {activeEmps.map((e) => (
                                                <option key={e.id} value={e.id}>{e.id} — {e.name} ({e.department})</option>
                                            ))}
                                        </select>
                                    </label>
                                    <label>Assigned Date *<input type="date" required value={form.assigned_date} onChange={(e) => setForm({ ...form, assigned_date: e.target.value })} /></label>
                                    <label>Expected Return Date<input type="date" value={form.expected_return_date} onChange={(e) => setForm({ ...form, expected_return_date: e.target.value })} /></label>
                                    <label>Notes<textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
                                    <div className="modal-actions">
                                        <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                                        <button type="submit" className="primary-btn">Confirm Assignment</button>
                                    </div>
                                </form>
                            </div>
                        )}

                        {returnId && (
                            <div className="modal">
                                <form className="modal-box" onSubmit={handleReturn} style={{ maxWidth: "440px" }}>
                                    <h3>Return Asset ({returnId})</h3>
                                    <label>Actual Return Date *<input type="date" required value={retForm.actual_return_date} onChange={(e) => setRetForm({ ...retForm, actual_return_date: e.target.value })} /></label>
                                    <label>Return Condition *
                                        <select value={retForm.condition} onChange={(e) => setRetForm({ ...retForm, condition: e.target.value })}>
                                            <option value="Good">Good (Makes Asset Available)</option>
                                            <option value="New">New (Makes Asset Available)</option>
                                            <option value="Fair">Fair (Makes Asset Available)</option>
                                            <option value="Damaged">Damaged (Keeps Unavailable)</option>
                                            <option value="Under Maintenance">Under Maintenance (Keeps Unavailable)</option>
                                        </select>
                                    </label>
                                    <div className="modal-actions">
                                        <button type="button" className="secondary-btn" onClick={() => setReturnId("")}>Cancel</button>
                                        <button type="submit" className="primary-btn">Complete Return</button>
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
