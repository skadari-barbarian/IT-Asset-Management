"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch, formatDate } from "@/lib/clientApi";

export default function OffboardingPage() {
    const [cases, setCases] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ employee_id: "", exit_date: "", reason: "", notes: "" });
    const [msg, setMsg] = useState("");

    async function load() {
        try {
            const data = await apiFetch("/api/offboarding");
            setCases(data.cases || []);
        } catch (err) {
            setMsg(err.message);
        }
    }

    useEffect(() => {
        load();
    }, []);

    async function openModal() {
        const res = await apiFetch("/api/employees");
        const emps = res.employees || [];
        setEmployees(emps);
        setForm({ employee_id: emps[0]?.id || "", exit_date: new Date().toISOString().slice(0, 10), reason: "", notes: "" });
        setShowModal(true);
    }

    async function handleCreate(e) {
        e.preventDefault();
        try {
            await apiFetch("/api/offboarding", { method: "POST", body: JSON.stringify(form) });
            setMsg("Offboarding case created.");
            setShowModal(false);
            await load();
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function markCompleted(id) {
        try {
            await apiFetch(`/api/offboarding/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "Completed" }) });
            setMsg("Case marked as Completed.");
            await load();
        } catch (err) {
            setMsg(err.message);
        }
    }

    return (
        <AppShell title="Employee Offboarding" subtitle="Track asset recovery and clearance for departing employees.">
            {(user) => (
                <>
                    {user.role === "admin" && (
                        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "16px" }}>
                            <button type="button" className="primary-btn" onClick={openModal}>+ New Offboarding Case</button>
                        </div>
                    )}
                    {msg && <div style={{ marginBottom: "12px", padding: "10px 14px", background: "#eff6ff", color: "#1e40af", borderRadius: "8px", fontSize: "13px" }}>{msg}</div>}
                    <section className="content-card">
                        <div className="table-container">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Case ID</th>
                                        <th>Employee</th>
                                        <th>Department</th>
                                        <th>Exit Date</th>
                                        <th>Asset Returnable</th>
                                        <th>Pending Assets</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {cases.length === 0 ? (
                                        <tr><td colSpan={8} className="empty-state">No offboarding cases found.</td></tr>
                                    ) : (
                                        cases.map((c) => (
                                            <tr key={c.id}>
                                                <td><strong>{c.id}</strong></td>
                                                <td>{c.employee_name || c.employee_id}</td>
                                                <td>{c.department || "—"}</td>
                                                <td>{formatDate(c.exit_date)}</td>
                                                <td><span className={`status-badge status-${(c.asset_returnable || "yes").toLowerCase()}`}>{c.asset_returnable || "Yes"}</span></td>
                                                <td>{c.pending_assets || 0}</td>
                                                <td><span className={`status-badge status-${c.status === "In Progress" ? "inprogress" : c.status.toLowerCase()}`}>{c.status}</span></td>
                                                <td>
                                                    {user.role === "admin" && c.status !== "Completed" ? (
                                                        <button type="button" className="secondary-btn" onClick={() => markCompleted(c.id)}>Mark Completed</button>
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
                            <form className="modal-box" onSubmit={handleCreate} style={{ maxWidth: "480px" }}>
                                <h3>New Offboarding Case</h3>
                                <label>Employee *
                                    <select required value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>
                                        {employees.map((e) => <option key={e.id} value={e.id}>{e.id} — {e.name}</option>)}
                                    </select>
                                </label>
                                <label>Exit Date *<input type="date" required value={form.exit_date} onChange={(e) => setForm({ ...form, exit_date: e.target.value })} /></label>
                                <label>Reason<input type="text" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></label>
                                <label>Notes<textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
                                <div className="modal-actions">
                                    <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                                    <button type="submit" className="primary-btn">Create Case</button>
                                </div>
                            </form>
                        </div>
                    )}
                </>
            )}
        </AppShell>
    );
}
