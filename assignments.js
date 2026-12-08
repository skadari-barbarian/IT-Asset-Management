const $ = (id) => document.getElementById(id);

let assignmentsList = [];

async function initAssignmentsPage() {
    const user = await requireSession();
    if (!user) return;

    await loadAssignments();

    $("assignSearch").addEventListener("input", loadAssignments);
    $("filterAssignStatus").addEventListener("change", loadAssignments);
    $("filterOverdue").addEventListener("change", loadAssignments);

    $("newAssignmentBtn")?.addEventListener("click", openNewAssignmentModal);
    $("cancelAssignBtn").addEventListener("click", () => ($("assignModal").hidden = true));
    $("assignForm").addEventListener("submit", createAssignment);

    $("cancelReturnBtn").addEventListener("click", () => ($("returnModal").hidden = true));
    $("returnForm").addEventListener("submit", completeReturn);
}

async function loadAssignments() {
    const params = new URLSearchParams({
        q: $("assignSearch").value.trim(),
        status: $("filterAssignStatus").value,
        overdue: $("filterOverdue").checked ? "true" : ""
    });

    try {
        const data = await apiFetch(`/api/assignments?${params.toString()}`);
        assignmentsList = data.assignments || [];
        renderSummary(assignmentsList);
        renderTable(assignmentsList);
    } catch (err) {
        showToast(err.message, "error");
    }
}

function isOverdue(a) {
    if (a.status !== "Active" || !a.expected_return_date) return false;
    return a.expected_return_date < new Date().toISOString().slice(0, 10);
}

function renderSummary(list) {
    $("totalAssignments").textContent = list.length;
    $("activeAssignments").textContent = list.filter((a) => a.status === "Active").length;
    $("returnedAssignments").textContent = list.filter((a) => a.status === "Returned").length;
    $("overdueAssignments").textContent = list.filter(isOverdue).length;
}

function renderTable(list) {
    const tbody = $("assignmentsTableBody");
    const isAdmin = window.currentUser?.role === "admin";

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state">No assignment records found.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map((a) => {
        const overdue = isOverdue(a);
        const badgeClass = overdue ? "unavailable" : a.status.toLowerCase();
        const badgeText = overdue ? "Overdue" : a.status;
        return `
        <tr>
            <td><strong>${escapeHtml(a.id)}</strong></td>
            <td>${escapeHtml(a.asset_id)} — ${escapeHtml(a.asset_name || "")}</td>
            <td>${escapeHtml(a.employee_name || a.employee_id)}</td>
            <td>${formatDate(a.assigned_date)}</td>
            <td>${formatDate(a.expected_return_date)}</td>
            <td>${formatDate(a.actual_return_date)}</td>
            <td><span class="status-badge status-${badgeClass}">${badgeText}</span></td>
            <td>
                ${isAdmin && a.status === "Active"
                    ? `<button type="button" class="primary-btn" style="padding:5px 10px;font-size:12px;" onclick="openReturnModal('${escapeHtml(a.id)}')">Return</button>`
                    : "—"}
            </td>
        </tr>`;
    }).join("");
}

async function openNewAssignmentModal() {
    try {
        const [assetsRes, empRes] = await Promise.all([
            apiFetch("/api/assets?status=Available"),
            apiFetch("/api/employees?status=Active")
        ]);
        const availableAssets = assetsRes.assets || [];
        const activeEmployees = empRes.employees || [];

        $("asgAsset").innerHTML = availableAssets.length
            ? availableAssets.map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.id)} — ${escapeHtml(a.name)} (${escapeHtml(a.brand)})</option>`).join("")
            : `<option value="">No available assets</option>`;

        $("asgEmployee").innerHTML = activeEmployees.length
            ? activeEmployees.map((e) => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.id)} — ${escapeHtml(e.name)} (${escapeHtml(e.department)})</option>`).join("")
            : `<option value="">No active employees</option>`;

        $("asgDate").value = new Date().toISOString().slice(0, 10);
        $("asgExpectedReturn").value = "";
        $("asgNotes").value = "";
        $("assignModal").hidden = false;
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function createAssignment(e) {
    e.preventDefault();
    const payload = {
        asset_id: $("asgAsset").value,
        employee_id: $("asgEmployee").value,
        assigned_date: $("asgDate").value,
        expected_return_date: $("asgExpectedReturn").value,
        notes: $("asgNotes").value.trim()
    };

    try {
        await apiFetch("/api/assignments", {
            method: "POST",
            body: JSON.stringify(payload)
        });
        showToast("Asset assigned successfully.", "success");
        $("assignModal").hidden = true;
        await loadAssignments();
    } catch (err) {
        showToast(err.message, "error");
    }
}

window.openReturnModal = function (id) {
    $("returnAssignId").value = id;
    $("retDate").value = new Date().toISOString().slice(0, 10);
    $("retCondition").value = "Good";
    $("returnModal").hidden = false;
};

async function completeReturn(e) {
    e.preventDefault();
    const id = $("returnAssignId").value;
    const payload = {
        actual_return_date: $("retDate").value,
        condition: $("retCondition").value
    };

    try {
        await apiFetch(`/api/assignments/${encodeURIComponent(id)}/return`, {
            method: "POST",
            body: JSON.stringify(payload)
        });
        showToast("Asset returned successfully.", "success");
        $("returnModal").hidden = true;
        await loadAssignments();
    } catch (err) {
        showToast(err.message, "error");
    }
}

document.addEventListener("DOMContentLoaded", initAssignmentsPage);
