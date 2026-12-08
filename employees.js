const $ = (id) => document.getElementById(id);

let employeesList = [];

async function initEmployeesPage() {
    const user = await requireSession();
    if (!user) return;

    await loadEmployees();

    $("empSearch").addEventListener("input", loadEmployees);
    $("filterEmpStatus").addEventListener("change", loadEmployees);
    $("filterReturnable").addEventListener("change", loadEmployees);

    $("addEmployeeBtn")?.addEventListener("click", () => openEmpModal());
    $("cancelEmpBtn").addEventListener("click", () => ($("empModal").hidden = true));
    $("empForm").addEventListener("submit", saveEmployee);
    $("closeEmpDetailsBtn").addEventListener("click", () => ($("empDetailsModal").hidden = true));
}

async function loadEmployees() {
    const params = new URLSearchParams({
        q: $("empSearch").value.trim(),
        status: $("filterEmpStatus").value,
        asset_returnable: $("filterReturnable").value
    });

    try {
        const data = await apiFetch(`/api/employees?${params.toString()}`);
        employeesList = data.employees || [];
        renderSummary(employeesList);
        renderTable(employeesList);
    } catch (err) {
        showToast(err.message, "error");
    }
}

function renderSummary(list) {
    $("totalEmployees").textContent = list.length;
    $("activeEmployees").textContent = list.filter((e) => e.status === "Active").length;
    $("returnableYes").textContent = list.filter((e) => e.asset_returnable === "Yes").length;
    $("returnableNo").textContent = list.filter((e) => e.asset_returnable === "No").length;
}

function renderTable(list) {
    const tbody = $("employeesTableBody");
    const isAdmin = window.currentUser?.role === "admin";

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-state">No employees found.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map((e) => `
        <tr>
            <td><strong>${escapeHtml(e.id)}</strong></td>
            <td>${escapeHtml(e.name)}</td>
            <td>${escapeHtml(e.email)}</td>
            <td>${escapeHtml(e.department)}</td>
            <td>${escapeHtml(e.designation || "—")}</td>
            <td><span class="status-badge status-${e.status.toLowerCase()}">${escapeHtml(e.status)}</span></td>
            <td><span class="status-badge status-${e.asset_returnable.toLowerCase()}">${escapeHtml(e.asset_returnable)}</span></td>
            <td>${Number(e.active_assets_count || 0)}</td>
            <td style="white-space:nowrap;">
                <button type="button" class="secondary-btn" onclick="viewEmployee('${escapeHtml(e.id)}')" title="View Details"><i class="fa-solid fa-eye"></i></button>
                ${isAdmin ? `
                    <button type="button" class="secondary-btn" onclick="openEmpModal('${escapeHtml(e.id)}')" title="Edit"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="secondary-btn" style="color:#dc2626;" onclick="deleteEmployee('${escapeHtml(e.id)}')" title="Delete"><i class="fa-solid fa-trash"></i></button>
                ` : ""}
            </td>
        </tr>
    `).join("");
}

window.openEmpModal = function (id = null) {
    $("empForm").reset();
    $("editEmpId").value = id || "";
    if (id) {
        const e = employeesList.find((x) => x.id === id);
        if (!e) return;
        $("empModalTitle").textContent = `Edit Employee (${e.id})`;
        $("eId").value = e.id;
        $("eId").disabled = true;
        $("eName").value = e.name;
        $("eEmail").value = e.email;
        $("eDept").value = e.department;
        $("eDesignation").value = e.designation || "";
        $("ePhone").value = e.phone || "";
        $("eJoiningDate").value = e.joining_date || "";
        $("eStatus").value = e.status || "Active";
        $("eReturnable").value = e.asset_returnable || "Yes";
    } else {
        $("empModalTitle").textContent = "Add Employee";
        $("eId").disabled = false;
    }
    $("empModal").hidden = false;
};

async function saveEmployee(ev) {
    ev.preventDefault();
    const editId = $("editEmpId").value;
    const payload = {
        id: $("eId").value.trim(),
        name: $("eName").value.trim(),
        email: $("eEmail").value.trim(),
        department: $("eDept").value.trim(),
        designation: $("eDesignation").value.trim(),
        phone: $("ePhone").value.trim(),
        joining_date: $("eJoiningDate").value,
        status: $("eStatus").value,
        asset_returnable: $("eReturnable").value
    };

    try {
        if (editId) {
            await apiFetch(`/api/employees/${encodeURIComponent(editId)}`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });
            showToast("Employee updated.", "success");
        } else {
            await apiFetch("/api/employees", {
                method: "POST",
                body: JSON.stringify(payload)
            });
            showToast("Employee added.", "success");
        }
        $("empModal").hidden = true;
        await loadEmployees();
    } catch (err) {
        showToast(err.message, "error");
    }
}

window.viewEmployee = async function (id) {
    try {
        const data = await apiFetch(`/api/employees/${encodeURIComponent(id)}`);
        const e = data.employee;
        $("empDetailsTitle").textContent = `${e.id} — ${e.name}`;
        const assetsHtml = (data.assignedAssets || []).length
            ? data.assignedAssets.map((a) => `<li><strong>${escapeHtml(a.id)}</strong> — ${escapeHtml(a.name)} (${escapeHtml(a.brand)}) <small>Assigned: ${formatDate(a.assigned_date)}</small></li>`).join("")
            : "<li>No currently assigned assets.</li>";

        $("empDetailsContent").innerHTML = `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
                <div><strong>Email:</strong> ${escapeHtml(e.email)}</div>
                <div><strong>Department:</strong> ${escapeHtml(e.department)}</div>
                <div><strong>Designation:</strong> ${escapeHtml(e.designation || "—")}</div>
                <div><strong>Phone:</strong> ${escapeHtml(e.phone || "—")}</div>
                <div><strong>Joining Date:</strong> ${formatDate(e.joining_date)}</div>
                <div><strong>Status:</strong> ${escapeHtml(e.status)}</div>
                <div><strong>Asset Returnable:</strong> <span class="status-badge status-${e.asset_returnable.toLowerCase()}">${escapeHtml(e.asset_returnable)}</span></div>
            </div>
            <h4 style="margin-bottom:6px;">Currently Assigned Assets</h4>
            <ul style="padding-left:18px;">${assetsHtml}</ul>
        `;
        $("empDetailsModal").hidden = false;
    } catch (err) {
        showToast(err.message, "error");
    }
};

window.deleteEmployee = async function (id) {
    const ok = await confirmAction("Delete Employee", `Are you sure you want to delete employee ${id}?`);
    if (!ok) return;
    try {
        await apiFetch(`/api/employees/${encodeURIComponent(id)}`, { method: "DELETE" });
        showToast("Employee deleted.", "success");
        await loadEmployees();
    } catch (err) {
        showToast(err.message, "error");
    }
};

document.addEventListener("DOMContentLoaded", initEmployeesPage);
