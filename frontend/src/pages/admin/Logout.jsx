import { useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    LogOut,
    ShieldCheck,
    LockKeyhole,
    X,
    ArrowRightFromLine
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import "./Logout.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

function Logout() {
    const navigate = useNavigate();

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // ANNULER
    const handleCancel = () => {
        navigate("/admin", { replace: true });
    };

    // NETTOYER LES DONNÉES
    const clearAuthentication = () => {
        const authKeys = [
            "token",
            "adminToken",
            "accessToken",
            "user",
            "admin",
            "currentUser",
            "userInfo"
        ];

        authKeys.forEach((key) => {
            localStorage.removeItem(key);
            sessionStorage.removeItem(key);
        });
    };

    // DÉCONNEXION
    const handleLogout = async () => {
        if (loading) return;

        setLoading(true);
        setError("");

        const token =
            localStorage.getItem("token") ||
            localStorage.getItem("adminToken") ||
            localStorage.getItem("accessToken") ||
            sessionStorage.getItem("token") ||
            sessionStorage.getItem("adminToken") ||
            sessionStorage.getItem("accessToken");

        try {
            if (!token) {
                throw new Error("Aucun token d'authentification trouvé.");
            }

            const response = await fetch(
                `${API_URL}/api/auth/logout`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Impossible de terminer la session."
                );
            }

            console.log("Déconnexion réussie :", data.message);

        } catch (err) {
            console.error("Erreur déconnexion :", err);

            // Même si le serveur est indisponible,
            // on supprime les identifiants locaux.
        } finally {
            clearAuthentication();

            setLoading(false);

            navigate("/admin/login", {
                replace: true
            });
        }
    };

    return (
        <div className="logout-layout">

            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <main className="logout-main">

                <AdminHeader
                    title="Déconnexion"
                    onToggleSidebar={() =>
                        setSidebarOpen(!sidebarOpen)
                    }
                    notificationCount={0}
                />

                <div className="logout-background">

                    <div className="logout-content">

                        <div className="logout-modal">

                            <div className="logout-illustration">

                                <div className="logout-shield">

                                    <ShieldCheck
                                        size={120}
                                        strokeWidth={1.5}
                                    />

                                    <LockKeyhole
                                        className="logout-lock"
                                        size={48}
                                    />

                                </div>

                            </div>

                            <div className="logout-details">

                                <div className="logout-icon">
                                    <ArrowRightFromLine size={58} />
                                </div>

                                <h1>Déconnexion</h1>

                                <p>
                                    Êtes-vous sûr de vouloir vous déconnecter
                                    <br />
                                    de votre compte ?
                                </p>

                                <div className="logout-divider" />

                                {error && (
                                    <div className="logout-error">
                                        {error}
                                    </div>
                                )}

                                <div className="logout-actions">

                                    <button
                                        type="button"
                                        className="logout-cancel"
                                        onClick={handleCancel}
                                        disabled={loading}
                                    >
                                        <X size={25} strokeWidth={3} />
                                        Annuler
                                    </button>

                                    <button
                                        type="button"
                                        className="logout-confirm"
                                        onClick={handleLogout}
                                        disabled={loading}
                                    >
                                        <LogOut size={27} />

                                        {loading
                                            ? "Déconnexion..."
                                            : "Se déconnecter"}
                                    </button>

                                </div>

                                <div className="logout-security">

                                    <ShieldCheck size={17} />

                                    Votre compte est protégé par Broslain Tech.

                                </div>

                            </div>

                        </div>

                    </div>

                </div>

            </main>

        </div>
    );
}

export default Logout;