"use client";

import { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch, formatDate } from "@/lib/clientApi";

export default function AssetsPage() {
    const [assets, setAssets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [msg, setMsg] = useState("");
    const [q, setQ] = useState("");
    const [category, setCategory] = useState("");
    const [status, setStatus] = useState("");
    const [condition, setCondition] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [showBulkModal, setShowBulkModal] = useState(false);
    const [details, setDetails] = useState(null);
    const [editId, setEditId] = useState("");
    const [form, setForm] = useState({
        id: "", name: "", category: "Laptop", brand: "", model: "", serial_number: "",
        purchase_date: "", purchase_cost: 0, warranty_info: "", condition: "Good",
        status: "Available", location: "", description: ""
    });
    const [bulk, setBulk] = useState({
        quantity: 20, name: "", category: "Laptop", brand: "", model: "",
        serial_prefix: "", purchase_date: "", purchase_cost: 0, warranty_info: "", location: ""
    });

    const loadAssets = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ q, category, status, condition });
            const data = await apiFetch(`/api/assets?${params.toString()}`);
            setAssets(data.assets || []);
        } catch (err) {
            setMsg(err.message);
        } finally {
            setLoading(false);
        }
    }, [q, category, status, condition]);

    useEffect(() => {
        loadAssets();
    }, [loadAssets]);

    function openAdd() {
        setEditId("");
        setForm({
            id: "", name: "", category: "Laptop", brand: "", model: "", serial_number: "",
            purchase_date: "", purchase_cost: 0, warranty_info: "", condition: "Good",
            status: "Available", location: "", description: ""
        });
        setShowModal(true);
    }

    function openEdit(a) {
        setEditId(a.id);
        setForm({
            id: a.id, name: a.name, category: a.category, brand: a.brand, model: a.model || "",
            serial_number: a.serial_number || "", purchase_date: a.purchase_date || "",
            purchase_cost: a.purchase_cost || 0, warranty_info: a.warranty_info || "",
            condition: a.condition || "Good", status: a.status || "Available",
            location: a.location || "", description: a.description || ""
        });
        setShowModal(true);
    }

    async function handleSave(e) {
        e.preventDefault();
        try {
            if (editId) {
                await apiFetch(`/api/assets/${encodeURIComponent(editId)}`, { method: "PUT", body: JSON.stringify(form) });
                setMsg("Asset updated successfully.");
            } else {
                await apiFetch("/api/assets", { method: "POST", body: JSON.stringify(form) });
                setMsg("Asset created successfully.");
            }
            setShowModal(false);
            await loadAssets();
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function handleBulk(e) {
        e.preventDefault();
        try {
            const res = await apiFetch("/api/assets/bulk", { method: "POST", body: JSON.stringify(bulk) });
            setMsg(res.message);
            setShowBulkModal(false);
            await loadAssets();
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function handleDelete(id) {
        if (!window.confirm(`Delete asset ${id}? This cannot be undone.`)) return;
        try {
            await apiFetch(`/api/assets/${encodeURIComponent(id)}`, { method: "DELETE" });
            setMsg("Asset deleted.");
            await loadAssets();
        } catch (err) {
            setMsg(err.message);
        }
    }

    async function viewDetails(id) {
        try {
            const data = await apiFetch(`/api/assets/${encodeURIComponent(id)}`);
            setDetails(data);
        } catch (err) {
            setMsg(err.message);
        }
    }

    return (
        <AppShell title="Asset Management" subtitle="Manage and track all company assets, availability, and lifecycle condition.">
            {(user) => {
                const isAdmin = user.role === "admin";
                return (
                    <>
                        <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginBottom: "16px", flexWrap: "wrap" }}>
                            <button type="button" className="secondary-btn" onClick={() => (window.location.href = "/api/reports/inventory/export")}>
                                <i className="fa-solid fa-download"></i> Export CSV
                            </button>
                            {isAdmin && (
                                <>
                                    <button type="button" className="secondary-btn" onClick={() => setShowBulkModal(true)}>
                                        <i className="fa-solid fa-layer-group"></i> Bulk Add Assets
                                    </button>
                                    <button type="button" className="primary-btn" onClick={openAdd}>+ Add Asset</button>
                                </>
                            )}
                        </div>

                        {msg && <div style={{ marginBottom: "12px", padding: "10px 14px", background: "#eff6ff", color: "#1e40af", borderRadius: "8px", fontSize: "13px" }}>{msg}</div>}

                        <section className="summary-grid">
                            <div className="summary-card"><h3>Total Assets</h3><h2>{assets.length}</h2></div>
                            <div className="summary-card"><h3>Available</h3><h2>{assets.filter((a) => a.status === "Available").length}</h2></div>
                            <div className="summary-card"><h3>Unavailable</h3><h2>{assets.filter((a) => a.status === "Unavailable").length}</h2></div>
                            <div className="summary-card"><h3>Under Maintenance</h3><h2>{assets.filter((a) => a.condition === "Under Maintenance").length}</h2></div>
                        </section>

                        <section className="content-card">
                            <div className="toolbar">
                                <input type="text" placeholder="Search by ID, name, brand, serial..." value={q} onChange={(e) => setQ(e.target.value)} />
                                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                                    <option value="">All Categories</option>
                                    <option value="Laptop">Laptop</option>
                                    <option value="Desktop">Desktop</option>
                                    <option value="Monitor">Monitor</option>
                                    <option value="Accessory">Accessory</option>
                                    <option value="Printer">Printer</option>
                                </select>
                                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                                    <option value="">All Availability</option>
                                    <option value="Available">Available</option>
                                    <option value="Unavailable">Unavailable</option>
                                </select>
                                <select value={condition} onChange={(e) => setCondition(e.target.value)}>
                                    <option value="">All Conditions</option>
                                    <option value="New">New</option>
                                    <option value="Good">Good</option>
                                    <option value="Fair">Fair</option>
                                    <option value="Damaged">Damaged</option>
                                    <option value="Under Maintenance">Under Maintenance</option>
                                    <option value="Retired">Retired</option>
                                </select>
                            </div>

                            <div className="table-container">
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>Asset ID</th>
                                            <th>Name</th>
                                            <th>Category</th>
                                            <th>Brand / Model</th>
                                            <th>Serial No.</th>
                                            <th>Condition</th>
                                            <th>Availability</th>
                                            <th>Assigned To</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loading ? (
                                            <tr><td colSpan={9} className="loading-state">Loading assets...</td></tr>
                                        ) : assets.length === 0 ? (
                                            <tr><td colSpan={9} className="empty-state">No assets match your filters.</td></tr>
                                        ) : (
                                            assets.map((a) => (
                                                <tr key={a.id}>
                                                    <td><strong>{a.id}</strong></td>
                                                    <td>{a.name}</td>
                                                    <td>{a.category}</td>
                                                    <td>{a.brand}{a.model ? ` / ${a.model}` : ""}</td>
                                                    <td>{a.serial_number || "—"}</td>
                                                    <td><span className={`status-badge status-${a.condition === "Under Maintenance" ? "maintenance" : a.condition.toLowerCase()}`}>{a.condition}</span></td>
                                                    <td><span className={`status-badge status-${a.status.toLowerCase()}`}>{a.status}</span></td>
                                                    <td>{a.assigned_employee_name || "Unassigned"}</td>
                                                    <td style={{ whiteSpace: "nowrap" }}>
                                                        <button type="button" className="secondary-btn" onClick={() => viewDetails(a.id)}><i className="fa-solid fa-eye"></i></button>{" "}
                                                        {isAdmin && (
                                                            <>
                                                                <button type="button" className="secondary-btn" onClick={() => openEdit(a)}><i className="fa-solid fa-pen"></i></button>{" "}
                                                                <button type="button" className="secondary-btn" style={{ color: "#dc2626" }} onClick={() => handleDelete(a.id)}><i className="fa-solid fa-trash"></i></button>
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
                                <form className="modal-box" onSubmit={handleSave} style={{ maxWidth: "620px" }}>
                                    <h3>{editId ? `Edit Asset (${editId})` : "Add Asset"}</h3>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                                        <label>Asset ID<input type="text" disabled={!!editId} value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} placeholder="Auto if blank" /></label>
                                        <label>Asset Name *<input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                                        <label>Category *
                                            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                                                <option value="Laptop">Laptop</option>
                                                <option value="Desktop">Desktop</option>
                                                <option value="Monitor">Monitor</option>
                                                <option value="Accessory">Accessory</option>
                                                <option value="Printer">Printer</option>
                                            </select>
                                        </label>
                                        <label>Brand *<input type="text" required value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></label>
                                        <label>Model<input type="text" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></label>
                                        <label>Serial Number<input type="text" value={form.serial_number} onChange={(e) => setForm({ ...form, serial_number: e.target.value })} /></label>
                                        <label>Purchase Date<input type="date" value={form.purchase_date} onChange={(e) => setForm({ ...form, purchase_date: e.target.value })} /></label>
                                        <label>Purchase Cost<input type="number" min="0" step="0.01" value={form.purchase_cost} onChange={(e) => setForm({ ...form, purchase_cost: e.target.value })} /></label>
                                        <label>Condition
                                            <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
                                                <option value="New">New</option>
                                                <option value="Good">Good</option>
                                                <option value="Fair">Fair</option>
                                                <option value="Damaged">Damaged</option>
                                                <option value="Under Maintenance">Under Maintenance</option>
                                                <option value="Retired">Retired</option>
                                            </select>
                                        </label>
                                        <label>Availability
                                            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                                                <option value="Available">Available</option>
                                                <option value="Unavailable">Unavailable</option>
                                            </select>
                                        </label>
                                    </div>
                                    <div className="modal-actions">
                                        <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                                        <button type="submit" className="primary-btn">Save Asset</button>
                                    </div>
                                </form>
                            </div>
                        )}

                        {showBulkModal && (
                            <div className="modal">
                                <form className="modal-box" onSubmit={handleBulk} style={{ maxWidth: "600px" }}>
                                    <h3>Bulk Add Assets</h3>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                                        <label>Quantity (1-500) *<input type="number" min="1" max="500" required value={bulk.quantity} onChange={(e) => setBulk({ ...bulk, quantity: e.target.value })} /></label>
                                        <label>Asset Name *<input type="text" required value={bulk.name} onChange={(e) => setBulk({ ...bulk, name: e.target.value })} placeholder="Dell Latitude 5540" /></label>
                                        <label>Category *
                                            <select value={bulk.category} onChange={(e) => setBulk({ ...bulk, category: e.target.value })}>
                                                <option value="Laptop">Laptop</option>
                                                <option value="Desktop">Desktop</option>
                                                <option value="Monitor">Monitor</option>
                                                <option value="Accessory">Accessory</option>
                                            </select>
                                        </label>
                                        <label>Brand *<input type="text" required value={bulk.brand} onChange={(e) => setBulk({ ...bulk, brand: e.target.value })} placeholder="Dell" /></label>
                                        <label>Model<input type="text" value={bulk.model} onChange={(e) => setBulk({ ...bulk, model: e.target.value })} /></label>
                                        <label>Serial Prefix<input type="text" value={bulk.serial_prefix} onChange={(e) => setBulk({ ...bulk, serial_prefix: e.target.value })} placeholder="SN-DL2026" /></label>
                                    </div>
                                    <div className="modal-actions">
                                        <button type="button" className="secondary-btn" onClick={() => setShowBulkModal(false)}>Cancel</button>
                                        <button type="submit" className="primary-btn">Create {bulk.quantity} Assets</button>
                                    </div>
                                </form>
                            </div>
                        )}

                        {details && (
                            <div className="modal">
                                <div className="modal-box" style={{ maxWidth: "600px" }}>
                                    <h3>{details.asset.id} — {details.asset.name}</h3>
                                    <p><strong>Brand:</strong> {details.asset.brand} | <strong>Status:</strong> {details.asset.status} | <strong>Condition:</strong> {details.asset.condition}</p>
                                    <p><strong>Assigned To:</strong> {details.asset.assigned_employee_name || "Unassigned"} | <strong>Purchased:</strong> {formatDate(details.asset.purchase_date)}</p>
                                    <h4 style={{ marginTop: "12px" }}>History</h4>
                                    <ul style={{ paddingLeft: "18px", maxHeight: "160px", overflowY: "auto" }}>
                                        {(details.history || []).map((h) => (
                                            <li key={h.id}><strong>{h.action}</strong>: {h.details} ({h.created_at})</li>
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
