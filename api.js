// Shared API client, Auth Guard, Toast Notifications, Confirmation Modal & Helpers

window.currentUser = null;

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[ch]));
}

function formatDate(dateStr) {
    if (!dateStr) return "—";
    const parts = String(dateStr).split("-");
    if (parts.length === 3 && parts[0].length === 4) {
        return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return dateStr;
}

async function apiFetch(url, options = {}) {
    const config = {
        credentials: "same-origin",
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        },
        ...options
    };

    const res = await fetch(url, config);
    if (res.status === 401) {
        window.location.href = "login.html";
        throw new Error("Session expired. Redirecting to login...");
    }

    const contentType = res.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await res.json() : await res.text();

    if (!res.ok) {
        const msg = (data && data.error) ? data.error : `Request failed (${res.status})`;
        throw new Error(msg);
    }
    return data;
}

function showToast(message, type = "info") {
    let container = document.getElementById("toastContainer");
    if (!container) {
        container = document.createElement("div");
        container.id = "toastContainer";
        container.style.cssText = "position:fixed;top:20px;right:20px;z-index:9999;display:flex;flex-direction:column;gap:10px;max-width:360px;";
        document.body.appendChild(container);
    }

    const colors = {
        success: { bg: "#ecfdf5", border: "#10b981", text: "#065f46" },
        error: { bg: "#fef2f2", border: "#ef4444", text: "#991b1b" },
        info: { bg: "#eff6ff", border: "#3b82f6", text: "#1e40af" }
    };
    const c = colors[type] || colors.info;

    const toast = document.createElement("div");
    toast.style.cssText = `background:${c.bg};color:${c.text};border-left:4px solid ${c.border};padding:12px 16px;border-radius:8px;box-shadow:0 8px 20px rgba(0,0,0,0.12);font-size:13px;font-weight:500;display:flex;align-items:center;justify-content:space-between;gap:12px;`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span><button type="button" style="background:none;border:none;color:${c.text};cursor:pointer;font-size:16px;line-height:1;">&times;</button>`;
    toast.querySelector("button").onclick = () => toast.remove();
    container.appendChild(toast);

    setTimeout(() => {
        if (toast.parentNode) toast.remove();
    }, 4500);
}

function confirmAction(title, message) {
    return new Promise((resolve) => {
        const overlay = document.createElement("div");
        overlay.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px;";
        overlay.innerHTML = `
            <div style="background:#fff;border-radius:12px;max-width:420px;width:100%;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.25);">
                <h3 style="margin:0 0 8px;font-size:18px;color:#0f172a;">${escapeHtml(title)}</h3>
                <p style="margin:0 0 20px;font-size:14px;color:#475569;line-height:1.5;">${escapeHtml(message)}</p>
                <div style="display:flex;justify-content:flex-end;gap:10px;">
                    <button type="button" id="confirmCancelBtn" style="padding:8px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#334155;cursor:pointer;font-weight:600;">Cancel</button>
                    <button type="button" id="confirmOkBtn" style="padding:8px 16px;border-radius:8px;border:none;background:#dc2626;color:#fff;cursor:pointer;font-weight:600;">Confirm</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        overlay.querySelector("#confirmCancelBtn").onclick = () => {
            overlay.remove();
            resolve(false);
        };
        overlay.querySelector("#confirmOkBtn").onclick = () => {
            overlay.remove();
            resolve(true);
        };
    });
}

async function logout() {
    try {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } finally {
        window.location.href = "login.html";
    }
}

function setupSidebarAndResponsive() {
    const sidebar = document.querySelector(".sidebar");
    if (!sidebar) return;

    // Add mobile menu toggle button if not present
    const header = document.querySelector("header, .page-header");
    if (header && !document.getElementById("mobileMenuBtn")) {
        const btn = document.createElement("button");
        btn.id = "mobileMenuBtn";
        btn.type = "button";
        btn.className = "mobile-menu-btn";
        btn.setAttribute("aria-label", "Toggle navigation");
        btn.innerHTML = '<i class="fa-solid fa-bars"></i>';
        btn.onclick = () => sidebar.classList.toggle("open");
        header.insertBefore(btn, header.firstChild);
    }

    // Add user badge & logout button in sidebar if not present
    if (!document.getElementById("sidebarUserFooter")) {
        const footer = document.createElement("div");
        footer.id = "sidebarUserFooter";
        footer.style.cssText = "margin-top:auto;padding:14px 16px;border-top:1px solid rgba(255,255,255,0.12);display:flex;flex-direction:column;gap:8px;";
        const user = window.currentUser || { full_name: "User", role: "staff" };
        footer.innerHTML = `
            <div style="font-size:12px;color:#cbd5e1;">
                <div style="font-weight:600;color:#fff;">${escapeHtml(user.full_name)}</div>
                <div style="text-transform:uppercase;font-size:10px;letter-spacing:0.5px;color:#94a3b8;">Role: ${escapeHtml(user.role)}</div>
            </div>
            <button type="button" id="sidebarLogoutBtn" style="padding:7px 10px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;cursor:pointer;font-size:12px;text-align:left;">
                <i class="fa-solid fa-right-from-bracket"></i> Sign Out
            </button>
        `;
        sidebar.appendChild(footer);
        footer.querySelector("#sidebarLogoutBtn").onclick = logout;
    }

    const profileMenu = document.getElementById("profileMenu");
    if (profileMenu) {
        profileMenu.addEventListener("change", (e) => {
            if (e.target.value === "Logout") logout();
        });
    }
}

async function requireSession() {
    try {
        const data = await apiFetch("/api/auth/me");
        window.currentUser = data.user;
        setupSidebarAndResponsive();

        if (window.currentUser.role !== "admin") {
            document.querySelectorAll(".admin-only").forEach((el) => {
                el.style.display = "none";
            });
        }
        return window.currentUser;
    } catch {
        window.location.href = "login.html";
        return null;
    }
}
