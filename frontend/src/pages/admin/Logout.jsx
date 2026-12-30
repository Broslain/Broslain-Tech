// ======================================================
// BROSLAIN TECH — DÉCONNEXION ADMINISTRATEUR
// ======================================================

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

import { apiUrl } from "../../config/api";

import "./Logout.css";

function Logout() {
    const navigate = useNavigate();

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [loading, setLoading] = useState(false);

    // ======================================================
    // ANNULER
    // ======================================================

    const handleCancel = () => {
        navigate("/admin", { replace: true });
    };

    // ======================================================
    // NETTOYER UNIQUEMENT LA SESSION ADMIN
    // ======================================================

    const clearAdminSession = () => {
        const adminKeys = [
            "adminToken",
            "adminUser"
        ];

        adminKeys.forEach(key => {
            localStorage.removeItem(key);
            sessionStorage.removeItem(key);
        });
    };

    // ======================================================
    // DÉCONNEXION ADMINISTRATEUR
    // ======================================================

    const handleLogout = async () => {
        if (loading) return;

        setLoading(true);

        const token =
            localStorage.getItem("adminToken") ||
            sessionStorage.getItem("adminToken");

        try {
            if (token) {
                const response = await fetch(
                    apiUrl("auth/logout"),
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                if (!response.ok) {
                    const data = await response
                        .json()
                        .catch(() => ({}));

                    console.error(
                        "Erreur serveur déconnexion :",
                        data.message
                    );
                }
            }

        } catch (error) {
            console.error(
                "Erreur lors de la déconnexion :",
                error
            );

        } finally {
            // Ne jamais supprimer la session utilisateur
            clearAdminSession();

            setLoading(false);

            navigate("/admin/login", {
                replace: true
            });
        }
    };

    // ======================================================
    // AFFICHAGE
    // ======================================================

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
                                    de votre compte administrateur ?
                                </p>

                                <div className="logout-divider" />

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

