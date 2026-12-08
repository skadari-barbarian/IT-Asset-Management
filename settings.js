const $ = (id) => document.getElementById(id);

async function initSettings() {
    const user = await requireSession();
    if (!user) return;

    if (user.role === "admin") {
        try {
            const data = await apiFetch("/api/settings");
            const s = data.settings || {};
            $("sCompanyName").value = s.company_name || "Acme Corp IT";
            $("sAssetPrefix").value = s.asset_id_prefix || "AST-";
            $("sWarningDays").value = s.license_expiry_warning_days || "30";
            $("sCurrency").value = s.default_currency || "USD";
        } catch (err) {
            showToast(err.message, "error");
        }
    }

    $("settingsForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
            await apiFetch("/api/settings", {
                method: "PUT",
                body: JSON.stringify({
                    company_name: $("sCompanyName").value.trim(),
                    asset_id_prefix: $("sAssetPrefix").value.trim(),
                    license_expiry_warning_days: $("sWarningDays").value,
                    default_currency: $("sCurrency").value.trim()
                })
            });
            showToast("Settings saved.", "success");
        } catch (err) {
            showToast(err.message, "error");
        }
    });

    $("passwordForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
            await apiFetch("/api/auth/change-password", {
                method: "POST",
                body: JSON.stringify({
                    currentPassword: $("pCurrent").value,
                    newPassword: $("pNew").value
                })
            });
            showToast("Password updated successfully.", "success");
            $("passwordForm").reset();
        } catch (err) {
            showToast(err.message, "error");
        }
    });
}

document.addEventListener("DOMContentLoaded", initSettings);
