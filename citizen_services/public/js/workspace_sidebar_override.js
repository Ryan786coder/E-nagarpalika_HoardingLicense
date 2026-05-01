(function () {
    const hidden = [
        "Marriage Certificates",
        "Mobile Toilet",
        "Auditorium Public Amusement Public Garden",
        "Septic tank and Sewerage Cleaning",
        "Funeral Van (Hearse)",
        "Water Tanker",
        "Tree Cutting-Tree Transit",
        "Road Cutting",
        "Citizen Services Configuration",
        "Movie Shooting",
        "Litter Collection",
        "Debris Collection",
        "Fire Extinguisher",
        "Hoarding License",
        "Citizen Grievance",
        "Road Cutting Configuration",
        "Hoarding License Configuration",
        "Service On Request Configuration",
    ].map(s => s.toString().trim().toLowerCase());

    function is_hidden_page(p) {
        if (!p) return false;
        const name = (p.name || "").toString().toLowerCase();
        const title = (p.title || "").toString().toLowerCase();
        // Match by name or title
        return hidden.includes(name) || hidden.includes(title);
    }

    function patch_make_sidebar() {
        if (!window.frappe?.views?.Workspace) return false;

        const proto = frappe.views.Workspace.prototype;
        if (!proto || proto.__cs_sidebar_safe_patched) return false;

        const original_make_sidebar = proto.make_sidebar;

        proto.make_sidebar = function () {
            // Save originals (may be undefined)
            const orig_public = Array.isArray(this.public_pages) ? this.public_pages : undefined;
            const orig_private = Array.isArray(this.private_pages) ? this.private_pages : undefined;

            try {
                // Use filtered *copies* for rendering only
                if (Array.isArray(orig_public)) {
                    this.public_pages = orig_public.filter(p => !is_hidden_page(p));
                }
                if (Array.isArray(orig_private)) {
                    this.private_pages = orig_private.filter(p => !is_hidden_page(p));
                }

                // Call original make_sidebar which will render using the filtered arrays
                return original_make_sidebar.call(this);
            } catch (e) {
                console.error("workspace_sidebar_override: make_sidebar failed", e);
                // On error, try to run original with originals
                if (typeof original_make_sidebar === "function") {
                    try {
                        return original_make_sidebar.call(this);
                    } catch (err2) {
                        console.error("workspace_sidebar_override: fallback original failed", err2);
                    }
                }
            } finally {
                // Always restore original arrays so router and show_page still work
                if (orig_public !== undefined) this.public_pages = orig_public;
                if (orig_private !== undefined) this.private_pages = orig_private;
            }
        };

        proto.__cs_sidebar_safe_patched = true;
        return true;
    }

    // Poll until frappe.views.Workspace exists, then patch (up to ~5 seconds)
    let attempts = 0;
    const maxAttempts = 50;
    const interval = setInterval(() => {
        attempts++;
        const ok = patch_make_sidebar();
        if (ok || attempts >= maxAttempts) {
            clearInterval(interval);
            if (!ok) {
                console.warn("workspace_sidebar_override: failed to patch within timeout");
            }
        }
    }, 100);
})();
