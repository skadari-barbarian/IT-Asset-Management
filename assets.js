const $ = (id) => document.getElementById(id);
let assetsList = [];
let sortState = { by: "id", dir: "asc" };
async function initAssetsPage() {
    const user = await requireSession();
    if (!user) return;
    await loadAssets();
    $("assetSearch").addEventListener("input", loadAssets);
    $("filterCategory").addEventListener("change", loadAssets);
    $("filterStatus").addEventListener("change", loadAssets);
    $("filterCondition").addEventListener("change", loadAssets);
    document.querySelectorAll("th[data-sort]").forEach((th) => {
        th.addEventListener("click", () => {
            const col = th.dataset.sort;
            if (sortState.by === col) {
                sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
            } else {
                sortState = { by: col, dir: "asc" };
            }
            loadAssets();
        });
    });
    $("addAssetBtn")?.addEventListener("click", () => openAssetModal());
    $("cancelAssetBtn").addEventListener("click", () => ($("assetModal").hidden = true));
    $("assetForm").addEventListener("submit", saveAsset);
    $("bulkAssetBtn")?.addEventListener("click", () => {
        $("bulkForm").reset();
        $("bQuantity").value = 20;
        $("bulkModal").hidden = false;
    });
    $("cancelBulkBtn").addEventListener("click", () => ($("bulkModal").hidden = true));
    $("bulkForm").addEventListener("submit", saveBulkAssets);
    $("closeDetailsBtn").addEventListener("click", () => ($("detailsModal").hidden = true));
    $("exportAssetsBtn").addEventListener("click", () => {
        window.location.href = "/api/reports/inventory/export";
    });
}
async function loadAssets() {
    const params = new URLSearchParams({
        q: $("assetSearch").value.trim(),
        category: $("filterCategory").value,
        status: $("filterStatus").value,
        condition: $("filterCondition").value,
        sortBy: sortState.by,
        sortDir: sortState.dir
    });
    try {
        const data = await apiFetch(`/api/assets?${params.toString()}`);
        assetsList = data.assets || [];
        renderSummary(assetsList);
        renderTable(assetsList);
    } catch (err) {
        showToast(err.message, "error");
    }
}
function renderSummary(list) {
    $("totalAssets").textContent = list.length;
    $("availableAssets").textContent = list.filter((a) => a.status === "Available").length;
    $("unavailableAssets").textContent = list.filter((a) => a.status === "Unavailable").length;
    $("maintenanceAssets").textContent = list.filter((a) => a.condition === "Under Maintenance").length;
}
function renderTable(list) {
    const tbody = $("assetsTableBody");
    const isAdmin = window.currentUser?.role === "admin";
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-state">No assets match your filters.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map((a) => {
        const condClass = a.condition === "Under Maintenance" ? "maintenance" : a.condition.toLowerCase();
        return `
        <tr>
            <td><strong>${escapeHtml(a.id)}</strong></td>
            <td>${escapeHtml(a.name)}</td>
            <td>${escapeHtml(a.category)}</td>
            <td>${escapeHtml(a.brand)}${a.model ? " / " + escapeHtml(a.model) : ""}</td>
            <td>${escapeHtml(a.serial_number || "—")}</td>
            <td><span class="status-badge status-${condClass}">${escapeHtml(a.condition)}</span></td>
            <td><span class="status-badge status-${a.status.toLowerCase()}">${escapeHtml(a.status)}</span></td>
            <td>${escapeHtml(a.assigned_employee_name || "Unassigned")}</td>
            <td style="white-space:nowrap;">
                <button type="button" class="secondary-btn" onclick="viewAsset('${escapeHtml(a.id)}')" title="View Details"><i class="fa-solid fa-eye"></i></button>
                ${isAdmin ? `
                    <button type="button" class="secondary-btn" onclick="openAssetModal('${escapeHtml(a.id)}')" title="Edit"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="secondary-btn" style="color:#dc2626;" onclick="deleteAsset('${escapeHtml(a.id)}')" title="Delete"><i class="fa-solid fa-trash"></i></button>
                ` : ""}
            </td>
        </tr>`;
    }).join("");
}
window.openAssetModal = function (id = null) {
    $("assetForm").reset();
    $("editAssetId").value = id || "";
    if (id) {
        const a = assetsList.find((x) => x.id === id);
        if (!a) return;
        $("assetModalTitle").textContent = `Edit Asset (${a.id})`;
        $("aId").value = a.id;
        $("aId").disabled = true;
        $("aName").value = a.name;
        $("aCategory").value = a.category;
        $("aBrand").value = a.brand;
        $("aModel").value = a.model || "";
        $("aSerial").value = a.serial_number || "";
        $("aPurchaseDate").value = a.purchase_date || "";
        $("aCost").value = a.purchase_cost || 0;
        $("aWarranty").value = a.warranty_info || "";
        $("aCondition").value = a.condition || "Good";
        $("aStatus").value = a.status || "Available";
        $("aLocation").value = a.location || "";
        $("aDescription").value = a.description || "";
    } else {
        $("assetModalTitle").textContent = "Add Asset";
        $("aId").disabled = false;
    }
    $("assetModal").hidden = false;
};
async function saveAsset(e) {
    e.preventDefault();
    const editId = $("editAssetId").value;
    const payload = {
        id: $("aId").value.trim(),
        name: $("aName").value.trim(),
        category: $("aCategory").value,
        brand: $("aBrand").value.trim(),
        model: $("aModel").value.trim(),
        serial_number: $("aSerial").value.trim(),
        purchase_date: $("aPurchaseDate").value,
        purchase_cost: Number($("aCost").value || 0),
        warranty_info: $("aWarranty").value.trim(),
        condition: $("aCondition").value,
        status: $("aStatus").value,
        location: $("aLocation").value.trim(),
        description: $("aDescription").value.trim()
    };
    try {
        if (editId) {
            await apiFetch(`/api/assets/${encodeURIComponent(editId)}`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });
            showToast("Asset updated successfully.", "success");
        } else {
            await apiFetch("/api/assets", {
                method: "POST",
                body: JSON.stringify(payload)
            });
            showToast("Asset created successfully.", "success");
        }
        $("assetModal").hidden = true;
        await loadAssets();
    } catch (err) {
        showToast(err.message, "error");
    }
}
async function saveBulkAssets(e) {
    e.preventDefault();
    const btn = $("submitBulkBtn");
    btn.disabled = true;
    btn.textContent = "Creating...";
    const payload = {
        quantity: parseInt($("bQuantity").value, 10),
        name: $("bName").value.trim(),
        category: $("bCategory").value,
        brand: $("bBrand").value.trim(),
        model: $("bModel").value.trim(),
        serial_prefix: $("bSerialPrefix").value.trim(),
        purchase_date: $("bPurchaseDate").value,
        purchase_cost: Number($("bCost").value || 0),
        warranty_info: $("bWarranty").value.trim(),
        location: $("bLocation").value.trim(),
        condition: "New",
        status: "Available"
    };
    try {
        const res = await apiFetch("/api/assets/bulk", {
            method: "POST",
            body: JSON.stringify(payload)
        });
        showToast(res.message || `Created ${res.count} assets.`, "success");
        $("bulkModal").hidden = true;
        await loadAssets();
    } catch (err) {
        showToast(err.message, "error");
    } finally {
        btn.disabled = false;
        btn.textContent = "Create Assets";
    }
}
window.viewAsset = async function (id) {
    try {
        const data = await apiFetch(`/api/assets/${encodeURIComponent(id)}`);
        const a = data.asset;
        $("detailsTitle").textContent = `${a.id} — ${a.name}`;
        const historyHtml = (data.history || []).length
            ? data.history.map((h) => `<li><strong>${escapeHtml(h.action)}</strong>: ${escapeHtml(h.details)} <small style="color:#64748b;">(${escapeHtml(h.created_at)} by ${escapeHtml(h.performed_by)})</small></li>`).join("")
            : "<li>No history recorded.</li>";
        $("detailsContent").innerHTML = `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
                <div><strong>Category:</strong> ${escapeHtml(a.category)}</div>
                <div><strong>Brand / Model:</strong> ${escapeHtml(a.brand)} ${escapeHtml(a.model)}</div>
                <div><strong>Serial Number:</strong> ${escapeHtml(a.serial_number || "—")}</div>
                <div><strong>Availability:</strong> ${escapeHtml(a.status)}</div>
                <div><strong>Condition:</strong> ${escapeHtml(a.condition)}</div>
                <div><strong>Location:</strong> ${escapeHtml(a.location || "—")}</div>
                <div><strong>Purchase Date:</strong> ${formatDate(a.purchase_date)}</div>
                <div><strong>Purchase Cost:</strong> $${Number(a.purchase_cost || 0).toFixed(2)}</div>
                <div><strong>Warranty:</strong> ${escapeHtml(a.warranty_info || "—")}</div>
                <div><strong>Assigned To:</strong> ${escapeHtml(a.assigned_employee_name || "Unassigned")}</div>
            </div>
            ${a.description ? `<p style="margin-bottom:12px;"><strong>Description:</strong> ${escapeHtml(a.description)}</p>` : ""}
            <h4 style="margin-bottom:6px;">Asset History</h4>
            <ul style="padding-left:18px;max-height:180px;overflow-y:auto;">${historyHtml}</ul>
        `;
        $("detailsModal").hidden = false;
    } catch (err) {
        showToast(err.message, "error");
    }
};
window.deleteAsset = async function (id) {
    const ok = await confirmAction("Delete Asset", `Are you sure you want to delete asset ${id}? This cannot be undone.`);
    if (!ok) return;
    try {
        await apiFetch(`/api/assets/${encodeURIComponent(id)}`, { method: "DELETE" });
        showToast("Asset deleted.", "success");
        await loadAssets();
    } catch (err) {
        showToast(err.message, "error");
    }
};
document.addEventListener("DOMContentLoaded", initAssetsPage);
