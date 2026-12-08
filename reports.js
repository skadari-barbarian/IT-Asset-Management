const $ = (id) => document.getElementById(id);

async function initReportsPage() {
    const user = await requireSession();
    if (!user) return;

    await runReport();

    $("runReportBtn").addEventListener("click", runReport);
    $("reportType").addEventListener("change", runReport);
    $("exportReportBtn").addEventListener("click", () => {
        const type = $("reportType").value;
        const params = new URLSearchParams({
            from: $("reportFrom").value,
            to: $("reportTo").value
        });
        window.location.href = `/api/reports/${encodeURIComponent(type)}/export?${params.toString()}`;
    });
}

async function runReport() {
    const type = $("reportType").value;
    const params = new URLSearchParams({
        from: $("reportFrom").value,
        to: $("reportTo").value
    });

    try {
        const data = await apiFetch(`/api/reports/${encodeURIComponent(type)}?${params.toString()}`);
        const rows = data.rows || [];
        $("reportMeta").textContent = `Showing ${rows.length} record(s) for "${$("reportType").selectedOptions[0].text}".`;

        if (rows.length === 0) {
            $("reportHead").innerHTML = "";
            $("reportBody").innerHTML = `<tr><td class="empty-state">No records found for this report.</td></tr>`;
            return;
        }

        const cols = Object.keys(rows[0]);
        $("reportHead").innerHTML = `<tr>${cols.map((c) => `<th>${escapeHtml(c.replace(/_/g, " ").toUpperCase())}</th>`).join("")}</tr>`;
        $("reportBody").innerHTML = rows.map((r) => `
            <tr>${cols.map((c) => `<td>${escapeHtml(r[c] ?? "—")}</td>`).join("")}</tr>
        `).join("");
    } catch (err) {
        showToast(err.message, "error");
    }
}

document.addEventListener("DOMContentLoaded", initReportsPage);
