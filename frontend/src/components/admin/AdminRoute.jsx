import { Navigate, Outlet } from "react-router-dom";

function AdminRoute() {
    const token = localStorage.getItem("adminToken");

    let user = null;
    let payload = null;

    try {
        user = JSON.parse(
            localStorage.getItem("adminUser")
        );

        if (!token || !user) {
            throw new Error("Session administrateur absente");
        }

        const parts = token.split(".");

        if (parts.length !== 3) {
            throw new Error("Token invalide");
        }

        const base64 = parts[1]
            .replace(/-/g, "+")
            .replace(/_/g, "/");

        payload = JSON.parse(
            decodeURIComponent(
                atob(base64)
                    .split("")
                    .map(char =>
                        "%" +
                        char.charCodeAt(0)
                            .toString(16)
                            .padStart(2, "0")
                    )
                    .join("")
            )
        );

        if (!payload.exp || payload.exp * 1000 <= Date.now()) {
            throw new Error("Session expirée");
        }

        if (
            !payload.id ||
            String(payload.id) !== String(user.id)
        ) {
            throw new Error("Identité incohérente");
        }

        if (payload.role !== user.role) {
            throw new Error("Rôle incohérent");
        }

        if (
            !["admin", "administrateur"].includes(
                String(payload.role).toLowerCase()
            )
        ) {
            throw new Error("Accès administrateur refusé");
        }

    } catch (error) {
        // Nettoyage de la session ADMIN uniquement
        localStorage.removeItem("adminToken");
        localStorage.removeItem("adminUser");

        sessionStorage.removeItem("adminToken");
        sessionStorage.removeItem("adminUser");

        return (
            <Navigate
                to="/admin/login"
                replace
            />
        );
    }

    return <Outlet />;
}

export default AdminRoute;