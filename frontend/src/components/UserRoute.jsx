import { Navigate, Outlet } from "react-router-dom";

function UserRoute() {
    const token = localStorage.getItem("userToken");

    let user = null;
    let payload = null;

    try {
        user = JSON.parse(
            localStorage.getItem("userUser")
        );

        if (!token || !user) {
            throw new Error("Session utilisateur absente");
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

        if (payload.role !== "user") {
            throw new Error("Accès utilisateur refusé");
        }

    } catch (error) {
        // Nettoyage de la session UTILISATEUR uniquement
        localStorage.removeItem("userToken");
        localStorage.removeItem("userUser");

        sessionStorage.removeItem("userToken");
        sessionStorage.removeItem("userUser");

        return (
            <Navigate
                to="/connexion"
                replace
            />
        );
    }

    return <Outlet />;
}

export default UserRoute;