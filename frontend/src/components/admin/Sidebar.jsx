import React, { useState, useEffect, useCallback } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
    LayoutDashboard,
    Mail,
    FileText,
    Users,
    Package,
    GraduationCap,
    Newspaper,
    ChartNoAxesCombined,
    ShieldCheck,
    Settings,
    LogOut,
    X,
    BookOpen,
    ClipboardList,
    Award,
    CreditCard,
    ShieldAlert,
    History,
    Bell
} from "lucide-react";

import { useSettings } from "../../context/SettingsContext";

import "./Sidebar.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Sidebar({
    isOpen = false,
    onClose = () => {},
    messagesCount = 0,
    devisCount = 0
}) {
    const navigate = useNavigate();

    const { settings, logoUrl } = useSettings();

    const [notificationsCount, setNotificationsCount] = useState(0);

    // ==================================================
    // RÉCUPÉRER LES NOTIFICATIONS NON LUES
    // ==================================================

    const fetchNotificationsCount = useCallback(async () => {
        const token = localStorage.getItem("token");

        if (!token) return;

        try {
            const response = await fetch(
                `${API_URL}/api/admin/notifications/unread-count`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error(
                    "Impossible de récupérer les notifications."
                );
            }

            const data = await response.json();

            const count = Number(
                data.total ??
                data.count ??
                data.unreadCount ??
                data.totalNonLues ??
                0
            );

            setNotificationsCount(
                Number.isFinite(count) ? count : 0
            );

        } catch (error) {
            console.error(
                "ERREUR COMPTEUR SIDEBAR :",
                error
            );
        }
    }, []);

    // ==================================================
    // ACTUALISATION AUTOMATIQUE
    // ==================================================

    useEffect(() => {
        fetchNotificationsCount();

        const interval = setInterval(() => {
            fetchNotificationsCount();
        }, 30000);

        const handleFocus = () => {
            fetchNotificationsCount();
        };

        window.addEventListener("focus", handleFocus);

        // Actualisation après modification d'une notification
        window.addEventListener(
            "admin-notifications-updated",
            fetchNotificationsCount
        );

        return () => {
            clearInterval(interval);

            window.removeEventListener(
                "focus",
                handleFocus
            );

            window.removeEventListener(
                "admin-notifications-updated",
                fetchNotificationsCount
            );
        };
    }, [fetchNotificationsCount]);

    // ==================================================
    // MENUS ADMINISTRATION
    // ==================================================

    const menuItems = [
        {
            title: "Tableau de bord",
            icon: LayoutDashboard,
            path: "/admin",
            end: true
        },
        {
            title: "Messages de contact",
            icon: Mail,
            path: "/admin/messages",
            badge: messagesCount
        },
        {
            title: "Demandes de devis",
            icon: FileText,
            path: "/admin/devis",
            badge: devisCount
        },
        {
            title: "Notifications",
            icon: Bell,
            path: "/admin/notifications",
            badge: notificationsCount,
            notification: true
        },
        {
            title: "Gestion des utilisateurs",
            icon: Users,
            path: "/admin/users"
        },
        {
            title: "Gestion des produits",
            icon: Package,
            path: "/admin/products"
        },
        {
            title: "Gestion des formations",
            icon: GraduationCap,
            path: "/admin/formations"
        },
        {
            title: "Chapitres & Leçons",
            icon: BookOpen,
            path: "/admin/chapitres"
        },
        {
            title: "Gestion des exercices",
            icon: ClipboardList,
            path: "/admin/exercices"
        },
        {
            title: "Gestion des certificats",
            icon: Award,
            path: "/admin/certificats"
        },
        {
            title: "Articles & Blog",
            icon: Newspaper,
            path: "/admin/articles"
        },
        {
            title: "Gestion des paiements",
            icon: CreditCard,
            path: "/admin/paiements"
        },
        {
            title: "Statistiques & Rapports",
            icon: ChartNoAxesCombined,
            path: "/admin/reports"
        },
        {
            title: "Administrateurs",
            icon: ShieldCheck,
            path: "/admin/administrateurs"
        },
        {
            title: "Historique des connexions",
            icon: History,
            path: "/admin/historique-connexions"
        },
        {
            title: "Alertes de sécurité",
            icon: ShieldAlert,
            path: "/admin/alertes-securite"
        },
        {
            title: "Paramètres",
            icon: Settings,
            path: "/admin/settings"
        }
    ];

    // ==================================================
    // DÉCONNEXION
    // ==================================================

    const handleLogout = () => {
        onClose();
        navigate("/admin/logout");
    };

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <>
            {isOpen && (
                <div
                    className="sidebar-overlay"
                    onClick={onClose}
                />
            )}

            <aside
                className={`admin-sidebar ${
                    isOpen ? "open" : ""
                }`}
            >

                {/* IDENTITÉ */}

                <div className="sidebar-brand">

                    <button
                        type="button"
                        className="sidebar-close"
                        onClick={onClose}
                        aria-label="Fermer le menu"
                    >
                        <X size={22} />
                    </button>

                    <div className="sidebar-logo">
                        <img
                            src={logoUrl}
                            alt={settings.platformName}
                        />
                    </div>

                    <h2>{settings.platformName}</h2>

                    <span>Administration</span>

                </div>

                {/* NAVIGATION */}

                <nav className="sidebar-navigation">

                    {menuItems.map((item) => {
                        const Icon = item.icon;

                        return (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.end || false}
                                onClick={onClose}
                                className={({ isActive }) =>
                                    `sidebar-link ${
                                        isActive ? "active" : ""
                                    } ${
                                        item.notification
                                            ? "sidebar-notification-link"
                                            : ""
                                    }`
                                }
                            >

                                <Icon size={20} />

                                <span>{item.title}</span>

                                {item.badge > 0 && (
                                    <small
                                        className={`sidebar-badge ${
                                            item.notification
                                                ? "sidebar-notification-badge"
                                                : ""
                                        }`}
                                    >
                                        {item.badge > 99
                                            ? "99+"
                                            : item.badge}
                                    </small>
                                )}

                            </NavLink>
                        );
                    })}

                </nav>

                {/* DÉCONNEXION */}

                <div className="sidebar-logout">

                    <button
                        type="button"
                        className="sidebar-link logout-link"
                        onClick={handleLogout}
                    >
                        <LogOut size={20} />
                        <span>Déconnexion</span>
                    </button>

                </div>

                {/* CARTE PROMOTIONNELLE */}

                <div className="sidebar-promo">

                    <div className="sidebar-rocket">🚀</div>

                    <h3>{settings.platformName}</h3>

                    <p>{settings.slogan}</p>

                </div>

            </aside>
        </>
    );
}

export default Sidebar;