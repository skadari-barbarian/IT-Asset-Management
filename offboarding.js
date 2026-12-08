const $ = (id) => document.getElementById(id);

async function initOffboarding() {
    const user = await requireSession();
    if (!user) return;
    await loadCases();

    $("newOffboardingBtn")?.addEventListener("click", openOffModal);
    $("cancelOffBtn").addEventListener("click", () => ($("offModal").hidden = true));
    $("offForm").addEventListener("submit", createCase);
}

async function loadCases() {
    try {
        const data = await apiFetch("/api/offboarding");
        const list = data.cases || [];
        const tbody = $("offboardingTableBody");
        const isAdmin = window.currentUser?.role === "admin";

        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" class="empty-state">No offboarding cases found.</td></tr>`;
            return;
        }

        tbody.innerHTML = list.map((c) => {
            const stClass = c.status === "In Progress" ? "inprogress" : c.status.toLowerCase();
            return `
            <tr>
                <td><strong>${escapeHtml(c.id)}</strong></td>
                <td>${escapeHtml(c.employee_name || c.employee_id)}</td>
                <td>${escapeHtml(c.department || "—")}</td>
                <td>${formatDate(c.exit_date)}</td>
                <td><span class="status-badge status-${(c.asset_returnable || "yes").toLowerCase()}">${escapeHtml(c.asset_returnable || "Yes")}</span></td>
                <td>${Number(c.pending_assets || 0)}</td>
                <td><span class="status-badge status-${stClass}">${escapeHtml(c.status)}</span></td>
                <td>
                    ${isAdmin && c.status !== "Completed"
                        ? `<button type="button" class="secondary-btn" onclick="markCompleted('${escapeHtml(c.id)}')">Mark Completed</button>`
                        : "—"}
                </td>
            </tr>`;
        }).join("");
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function openOffModal() {
    try {
        const res = await apiFetch("/api/employees");
        const emps = res.employees || [];
        $("offEmp").innerHTML = emps.map((e) => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.id)} — ${escapeHtml(e.name)}</option>`).join("");
        $("offDate").value = new Date().toISOString().slice(0, 10);
        $("offModal").hidden = false;
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function createCase(e) {
    e.preventDefault();
    try {
        await apiFetch("/api/offboarding", {
            method: "POST",
            body: JSON.stringify({
                employee_id: $("offEmp").value,
                exit_date: $("offDate").value,
                reason: $("offReason").value.trim(),
                notes: $("offNotes").value.trim()
            })
        });
        showToast("Offboarding case created.", "success");
        $("offModal").hidden = true;
        await loadCases();
    } catch (err) {
        showToast(err.message, "error");
    }
}

window.markCompleted = async function (id) {
    try {
        await apiFetch(`/api/offboarding/${encodeURIComponent(id)}`, {
            method: "PUT",
            body: JSON.stringify({ status: "Completed" })
        });
        showToast("Case marked as Completed.", "success");
        await loadCases();
    } catch (err) {
        showToast(err.message, "error");
    }
};

document.addEventListener("DOMContentLoaded", initOffboarding);
