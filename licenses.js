const $ = (id) => document.getElementById(id);

let licensesList = [];

async function initLicensesPage() {
    const user = await requireSession();
    if (!user) return;

    await loadLicenses();

    $("licSearch").addEventListener("input", loadLicenses);
    $("filterLicStatus").addEventListener("change", loadLicenses);

    $("addLicenseBtn")?.addEventListener("click", () => openLicModal());
    $("cancelLicBtn").addEventListener("click", () => ($("licModal").hidden = true));
    $("licForm").addEventListener("submit", saveLicense);
}

async function loadLicenses() {
    const params = new URLSearchParams({
        q: $("licSearch").value.trim(),
        status: $("filterLicStatus").value
    });

    try {
        const data = await apiFetch(`/api/licenses?${params.toString()}`);
        licensesList = data.licenses || [];
        renderSummary(licensesList);
        renderTable(licensesList);
    } catch (err) {
        showToast(err.message, "error");
    }
}

function renderSummary(list) {
    $("totalLicenses").textContent = list.length;
    $("activeLicenses").textContent = list.filter((l) => l.status === "Active").length;
    $("expiringLicenses").textContent = list.filter((l) => l.status === "Expiring").length;
    $("expiredLicenses").textContent = list.filter((l) => l.status === "Expired").length;
}

function renderTable(list) {
    const tbody = $("licensesTableBody");
    const isAdmin = window.currentUser?.role === "admin";

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-state">No licenses found.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map((l) => `
        <tr>
            <td><strong>${escapeHtml(l.id)}</strong></td>
            <td>${escapeHtml(l.name)}</td>
            <td>${escapeHtml(l.vendor)}</td>
            <td><code>${escapeHtml(l.license_key)}</code></td>
            <td>${l.seats_assigned} / ${l.seats_purchased}</td>
            <td>${formatDate(l.expiration_date)}</td>
            <td>$${Number(l.cost || 0).toFixed(2)}</td>
            <td><span class="status-badge status-${l.status.toLowerCase()}">${escapeHtml(l.status)}</span></td>
            <td style="white-space:nowrap;">
                ${isAdmin ? `
                    <button type="button" class="secondary-btn" onclick="openLicModal('${escapeHtml(l.id)}')" title="Edit"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="secondary-btn" style="color:#dc2626;" onclick="deleteLicense('${escapeHtml(l.id)}')" title="Delete"><i class="fa-solid fa-trash"></i></button>
                ` : "—"}
            </td>
        </tr>
    `).join("");
}

window.openLicModal = function (id = null) {
    $("licForm").reset();
    $("editLicId").value = id || "";
    if (id) {
        const l = licensesList.find((x) => x.id === id);
        if (!l) return;
        $("licModalTitle").textContent = `Edit License (${l.id})`;
        $("lName").value = l.name;
        $("lVendor").value = l.vendor;
        $("lKey").value = l.license_key;
        $("lType").value = l.license_type || "Subscription";
        $("lPurchaseDate").value = l.purchase_date || "";
        $("lExpirationDate").value = l.expiration_date || "";
        $("lSeatsPurchased").value = l.seats_purchased;
        $("lSeatsAssigned").value = l.seats_assigned;
        $("lCost").value = l.cost || 0;
        $("lRenewal").value = l.renewal_info || "";
    } else {
        $("licModalTitle").textContent = "Add License";
    }
    $("licModal").hidden = false;
};

async function saveLicense(e) {
    e.preventDefault();
    const editId = $("editLicId").value;
    const payload = {
        name: $("lName").value.trim(),
        vendor: $("lVendor").value.trim(),
        license_key: $("lKey").value.trim(),
        license_type: $("lType").value,
        purchase_date: $("lPurchaseDate").value,
        expiration_date: $("lExpirationDate").value,
        seats_purchased: parseInt($("lSeatsPurchased").value, 10),
        seats_assigned: parseInt($("lSeatsAssigned").value, 10),
        cost: Number($("lCost").value || 0),
        renewal_info: $("lRenewal").value.trim()
    };

    try {
        if (editId) {
            await apiFetch(`/api/licenses/${encodeURIComponent(editId)}`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });
            showToast("License updated.", "success");
        } else {
            await apiFetch("/api/licenses", {
                method: "POST",
                body: JSON.stringify(payload)
            });
            showToast("License added.", "success");
        }
        $("licModal").hidden = true;
        await loadLicenses();
    } catch (err) {
        showToast(err.message, "error");
    }
}

window.deleteLicense = async function (id) {
    const ok = await confirmAction("Delete License", `Are you sure you want to delete license ${id}?`);
    if (!ok) return;
    try {
        await apiFetch(`/api/licenses/${encodeURIComponent(id)}`, { method: "DELETE" });
        showToast("License deleted.", "success");
        await loadLicenses();
    } catch (err) {
        showToast(err.message, "error");
    }
};

document.addEventListener("DOMContentLoaded", initLicensesPage);
