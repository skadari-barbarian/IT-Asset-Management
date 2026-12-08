const $ = (id) => document.getElementById(id);

let dashboardData = null;
let allAssets = [];

async function initDashboard() {
    const user = await requireSession();
    if (!user) return;

    await refreshDashboard();

    const searchInput = $("globalSearch");
    if (searchInput) {
        searchInput.addEventListener("input", () => renderRecentAssets(searchInput.value.trim()));
    }
}

async function refreshDashboard() {
    try {
        const [dash, assetsRes] = await Promise.all([
            apiFetch("/api/dashboard"),
            apiFetch("/api/assets")
        ]);
        dashboardData = dash;
        allAssets = assetsRes.assets || [];
        renderStats(dash);
        renderRecentAssets($("globalSearch")?.value?.trim() || "");
    } catch (err) {
        showToast(err.message, "error");
    }
}

function renderStats(dash) {
    const a = dash.assets;
    const total = a.total || 0;

    if ($("statTotal")) $("statTotal").textContent = total;
    if ($("statAvailable")) $("statAvailable").textContent = a.available;
    if ($("statAssigned")) $("statAssigned").textContent = a.assigned;
    if ($("statReturned")) $("statReturned").textContent = dash.assignments.returned;
    if ($("assetTotal")) $("assetTotal").textContent = total;

    const pct = (val) => (total ? Math.round((val / total) * 100) : 0);
    if ($("pAvailable")) $("pAvailable").textContent = pct(a.available) + "%";
    if ($("pAssigned")) $("pAssigned").textContent = pct(a.assigned) + "%";
    if ($("pMaintenance")) $("pMaintenance").textContent = pct(a.maintenance) + "%";
    if ($("pRetired")) $("pRetired").textContent = pct(a.retired) + "%";
    if ($("pUnavailable")) $("pUnavailable").textContent = pct(a.unavailable) + "%";

    const chart = $("assetDonut");
    if (chart) {
        if (total === 0) {
            chart.style.background = "#e5e7eb";
        } else {
            const p1 = (a.available / total) * 100;
            const p2 = p1 + (a.assigned / total) * 100;
            const p3 = p2 + (a.maintenance / total) * 100;
            const p4 = p3 + (a.retired / total) * 100;
            chart.style.background = `conic-gradient(
                #3b82f6 0% ${p1}%,
                #10b981 ${p1}% ${p2}%,
                #f59e0b ${p2}% ${p3}%,
                #94a3b8 ${p3}% ${p4}%,
                #ef4444 ${p4}% 100%
            )`;
        }
    }

    // Update notification badge with expiring + expired licenses + overdue assignments
    const alertsCount = (dash.licenses.expiring || 0) + (dash.licenses.expired || 0) + (dash.assignments.overdue || 0);
    if ($("notifBadge")) $("notifBadge").textContent = alertsCount;

    // Render license & employee summary if elements exist
    if ($("statLicenses")) $("statLicenses").textContent = dash.licenses.total;
    if ($("statEmployees")) $("statEmployees").textContent = dash.employees.total;
}

function renderRecentAssets(query = "") {
    const tbody = $("assetTableBody") || document.querySelector("table tbody");
    if (!tbody) return;

    const q = query.toLowerCase();
    const filtered = allAssets.filter((a) =>
        !q ||
        a.id.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.brand.toLowerCase().includes(q) ||
        (a.assigned_employee_name || "").toLowerCase().includes(q)
    ).slice(0, 8);

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No assets found.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map((a) => `
        <tr>
            <td><strong>${escapeHtml(a.id)}</strong></td>
            <td>${escapeHtml(a.name)}</td>
            <td>${escapeHtml(a.category)}</td>
            <td>${escapeHtml(a.brand)}</td>
            <td>${escapeHtml(a.assigned_employee_name || "Unassigned")}</td>
            <td><span class="status-badge status-${a.status.toLowerCase()}">${escapeHtml(a.status)}</span></td>
            <td>${formatDate(a.purchase_date)}</td>
        </tr>
    `).join("");
}

document.addEventListener("DOMContentLoaded", initDashboard);
