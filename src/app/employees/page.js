"use client";

import { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch, formatDate } from "@/lib/clientApi";

export default function EmployeesPage() {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [msg, setMsg] = useState("");
    const [q, setQ] = useState("");
    const [status, setStatus] = useState("");
    const [returnable, setReturnable] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [editId, setEditId] = useState("");
    const [details, setDetails] = useState(null);
    const [form, setForm] = useState({
        id: "", name: "", email: "", department: "", designation: "",
        phone: "", joining_date: "", status: "Active", asset_returnable: "Yes"
    });

    const loadEmployees = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ q, status, asset_returnable: returnable });
            const data = await apiFetch(`/api/employees?${params.toString()}`);
            setEmployees(data.employees || []);
        } catch (err) {
            setMsg(err.message);
        } finally {
            setLoading(false);
        }
    }, [q, status, returnable]);

    useEffect(() => {
        loadEmployees();
    }, [loadEmployees]);

    function openAdd() {
        setEditId("");
        setForm({ id: "", name: "", email: "", department: "", designation: "", phone: "", joining_date: "", status: "Active", asset_returnable: "Yes" });
        setShowModal(true);
    }

    function openEdit(e) {
        setEditId(e.id);
        setForm({
            id: e.id, name: e.name, email: e.email, department: e.department,
            designation: e.designation || "", phone: e.phone || "",
            joining_date: e.joining_date || "", status: e.status, asset_returnable: e.asset_returnable
        });
        setShowModal(true);
    }

    async function handleSave(ev) {
        ev.preventDefault();
        try {
            if (editId) {
                await apiFetch(`/api/employees/${encodeURIComponent(editId)}`, { method: "PUT", body: JSON.stringify(form) });
                setMsg("Employee updated.");
            } else {
                await apiFetch("/api/employees", { method: "POST", body: JSON.stringify(form) });
                setMsg("Employee added.");
            }
            setShowModal(false);
            await loadEmployees();
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function handleDelete(id) {
        if (!window.confirm(`Delete employee ${id}?`)) return;
        try {
            await apiFetch(`/api/employees/${encodeURIComponent(id)}`, { method: "DELETE" });
            setMsg("Employee deleted.");
            await loadEmployees();
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function viewDetails(id) {
        try {
            const data = await apiFetch(`/api/employees/${encodeURIComponent(id)}`);
            setDetails(data);
        } catch (err) {
            setMsg(err.message);
        }
    }

    return (
        <AppShell title="Employee Management" subtitle="Manage employee directory, asset returnability, and assigned equipment.">
            {(user) => {
                const isAdmin = user.role === "admin";
                return (
                    <>
                        {isAdmin && (
                            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "16px" }}>
                                <button type="button" className="primary-btn" onClick={openAdd}>+ Add Employee</button>
                            </div>
                        )}
                        {msg && <div style={{ marginBottom: "12px", padding: "10px 14px", background: "#eff6ff", color: "#1e40af", borderRadius: "8px", fontSize: "13px" }}>{msg}</div>}

                        <section className="summary-grid">
                            <div className="summary-card"><h3>Total Employees</h3><h2>{employees.length}</h2></div>
                            <div className="summary-card"><h3>Active</h3><h2>{employees.filter((e) => e.status === "Active").length}</h2></div>
                            <div className="summary-card"><h3>Asset Returnable (Yes)</h3><h2>{employees.filter((e) => e.asset_returnable === "Yes").length}</h2></div>
                            <div className="summary-card"><h3>Asset Returnable (No)</h3><h2>{employees.filter((e) => e.asset_returnable === "No").length}</h2></div>
                        </section>

                        <section className="content-card">
                            <div className="toolbar">
                                <input type="text" placeholder="Search by ID, name, email, department..." value={q} onChange={(e) => setQ(e.target.value)} />
                                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                                    <option value="">All Statuses</option>
                                    <option value="Active">Active</option>
                                    <option value="Inactive">Inactive</option>
                                </select>
                                <select value={returnable} onChange={(e) => setReturnable(e.target.value)}>
                                    <option value="">All Returnable</option>
                                    <option value="Yes">Returnable: Yes</option>
                                    <option value="No">Returnable: No</option>
                                </select>
                            </div>

                            <div className="table-container">
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>Emp ID</th>
                                            <th>Name</th>
                                            <th>Email</th>
                                            <th>Department</th>
                                            <th>Status</th>
                                            <th>Asset Returnable</th>
                                            <th>Assigned Assets</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loading ? (
                                            <tr><td colSpan={8} className="loading-state">Loading employees...</td></tr>
                                        ) : employees.length === 0 ? (
                                            <tr><td colSpan={8} className="empty-state">No employees found.</td></tr>
                                        ) : (
                                            employees.map((e) => (
                                                <tr key={e.id}>
                                                    <td><strong>{e.id}</strong></td>
                                                    <td>{e.name}</td>
                                                    <td>{e.email}</td>
                                                    <td>{e.department}</td>
                                                    <td><span className={`status-badge status-${e.status.toLowerCase()}`}>{e.status}</span></td>
                                                    <td><span className={`status-badge status-${e.asset_returnable.toLowerCase()}`}>{e.asset_returnable}</span></td>
                                                    <td>{e.active_assets_count || 0}</td>
                                                    <td style={{ whiteSpace: "nowrap" }}>
                                                        <button type="button" className="secondary-btn" onClick={() => viewDetails(e.id)}><i className="fa-solid fa-eye"></i></button>{" "}
                                                        {isAdmin && (
                                                            <>
                                                                <button type="button" className="secondary-btn" onClick={() => openEdit(e)}><i className="fa-solid fa-pen"></i></button>{" "}
                                                                <button type="button" className="secondary-btn" style={{ color: "#dc2626" }} onClick={() => handleDelete(e.id)}><i className="fa-solid fa-trash"></i></button>
                                                            </>
                                                        )}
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
                                    <h3>{editId ? `Edit Employee (${editId})` : "Add Employee"}</h3>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                                        <label>Employee ID<input type="text" disabled={!!editId} value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} placeholder="Auto if blank" /></label>
                                        <label>Full Name *<input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                                        <label>Email *<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
                                        <label>Department *<input type="text" required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></label>
                                        <label>Designation<input type="text" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></label>
                                        <label>Phone<input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
                                        <label>Joining Date<input type="date" value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} /></label>
                                        <label>Status
                                            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                                                <option value="Active">Active</option>
                                                <option value="Inactive">Inactive</option>
                                            </select>
                                        </label>
                                        <label>Asset Returnable *
                                            <select value={form.asset_returnable} onChange={(e) => setForm({ ...form, asset_returnable: e.target.value })}>
                                                <option value="Yes">Yes (Must Return)</option>
                                                <option value="No">No (Not Required)</option>
                                            </select>
                                        </label>
                                    </div>
                                    <div className="modal-actions">
                                        <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                                        <button type="submit" className="primary-btn">Save Employee</button>
                                    </div>
                                </form>
                            </div>
                        )}

                        {details && (
                            <div className="modal">
                                <div className="modal-box" style={{ maxWidth: "560px" }}>
                                    <h3>{details.employee.id} — {details.employee.name}</h3>
                                    <p><strong>Email:</strong> {details.employee.email} | <strong>Dept:</strong> {details.employee.department}</p>
                                    <p><strong>Asset Returnable:</strong> {details.employee.asset_returnable} | <strong>Status:</strong> {details.employee.status}</p>
                                    <h4 style={{ marginTop: "12px" }}>Assigned Assets</h4>
                                    <ul style={{ paddingLeft: "18px" }}>
                                        {(details.assignedAssets || []).length === 0
                                            ? <li>No currently assigned assets.</li>
                                            : details.assignedAssets.map((a) => (
                                                <li key={a.id}><strong>{a.id}</strong> — {a.name} (Assigned: {formatDate(a.assigned_date)})</li>
                                            ))}
                                    </ul>
                                    <div className="modal-actions">
                                        <button type="button" className="primary-btn" onClick={() => setDetails(null)}>Close</button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                );
            }}
        </AppShell>
    );
}
