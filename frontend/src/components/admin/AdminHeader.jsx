import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";

import {
    Menu,
    Search,
    Bell,
    ChevronDown,
    User,
    Settings,
    LogOut,
    X,
    ShieldCheck,
    Check,
    CheckCheck,
    ExternalLink,
    RefreshCw
} from "lucide-react";

import { useSettings } from "../../context/SettingsContext";

import { API_ORIGIN as API_URL } from "../../config/api";

import "./AdminHeader.css";


function getImageUrl(photo) {
    if (!photo) return "";

    if (/^https?:\/\//i.test(photo)) return photo;

    return `${API_URL}/${photo.replace(/^\/+/, "")}`;
}

function AdminHeader({
    title = "Tableau de bord",
    onToggleSidebar,
    onMenuClick,
    notificationCount = 0,
    onSearch
}) {
    const navigate = useNavigate();

    const { settings, logoUrl } = useSettings();

    const [admin, setAdmin] = useState(null);

    const [profileOpen, setProfileOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [search, setSearch] = useState("");

    // NOTIFICATIONS
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(notificationCount);
    const [loadingNotifications, setLoadingNotifications] = useState(false);
    const [notificationError, setNotificationError] = useState("");

    const profileRef = useRef(null);
    const notificationRef = useRef(null);

    const toggleSidebar = onToggleSidebar || onMenuClick;

    // ==================================================
    // RÉCUPÉRER LE TOKEN
    // ==================================================

    const getToken = () => {
        return localStorage.getItem("adminToken");
    };

    // ==================================================
    // RÉCUPÉRER LES NOTIFICATIONS
    // ==================================================

    const fetchNotifications = useCallback(async () => {
        const token = getToken();

        if (!token) return;

        try {
            setLoadingNotifications(true);
            setNotificationError("");

            const headers = {
                Authorization: `Bearer ${token}`
            };

            const [notificationsResponse, countResponse] =
                await Promise.all([
                    fetch(`${API_URL}/api/admin/notifications?limit=20`, {
                        method: "GET",
                        headers
                    }),

                    fetch(`${API_URL}/api/admin/notifications/unread-count`, {
                        method: "GET",
                        headers
                    })
                ]);

            if (
                notificationsResponse.status === 401 ||
                notificationsResponse.status === 403 ||
                countResponse.status === 401 ||
                countResponse.status === 403
            ) {
                throw new Error("Session administrateur expirée.");
            }

            if (!notificationsResponse.ok || !countResponse.ok) {
                throw new Error("Impossible de charger les notifications.");
            }

            const notificationsData = await notificationsResponse.json();
            const countData = await countResponse.json();

            setNotifications(
                Array.isArray(notificationsData.notifications)
                    ? notificationsData.notifications
                    : []
            );

            const count = Number(
                countData.total ??
                countData.count ??
                countData.unreadCount ??
                countData.totalNonLues ??
                0
            );

            setUnreadCount(Number.isFinite(count) ? count : 0);

        } catch (error) {
            console.error("ERREUR NOTIFICATIONS :", error);
            setNotificationError(error.message);

        } finally {
            setLoadingNotifications(false);
        }
    }, []);

    // ==================================================
    // CHARGEMENT INITIAL ET ACTUALISATION
    // ==================================================

    useEffect(() => {
        fetchNotifications();

        const interval = setInterval(() => {
            fetchNotifications();
        }, 30000);

        const handleFocus = () => {
            fetchNotifications();
        };

        window.addEventListener("focus", handleFocus);

        return () => {
            clearInterval(interval);
            window.removeEventListener("focus", handleFocus);
        };
    }, [fetchNotifications]);

    // ==================================================
    // ADMINISTRATEUR
    // ==================================================

    useEffect(() => {
        try {
            const savedUser = localStorage.getItem("adminUser");

            if (savedUser) {
                setAdmin(JSON.parse(savedUser));
            }
        } catch (error) {
            console.error("Erreur utilisateur :", error);
            localStorage.removeItem("adminUser");
        }
    }, []);

    // ==================================================
    // FERMETURE DES MENUS
    // ==================================================

    // ==================================================
// ADMINISTRATEUR
// ==================================================

useEffect(() => {
    const loadAdmin = () => {
        try {
            const savedUser = localStorage.getItem("adminUser");

            if (savedUser) {
                setAdmin(JSON.parse(savedUser));
            }
        } catch (error) {
            console.error("Erreur utilisateur :", error);
            localStorage.removeItem("adminUser");
        }
    };

    loadAdmin();

    window.addEventListener(
        "admin-profile-updated",
        loadAdmin
    );

    return () => {
        window.removeEventListener(
            "admin-profile-updated",
            loadAdmin
        );
    };
}, []);

    // ==================================================
    // INFORMATIONS ADMIN
    // ==================================================

    const adminName = admin
        ? `${admin.prenom || ""} ${admin.nom || ""}`.trim() ||
          admin.email ||
          "Administrateur"
        : "Administrateur";

    const adminEmail = admin?.email || "Compte administrateur";

    const adminInitial = adminName.charAt(0).toUpperCase();

    // ==================================================
    // RECHERCHE
    // ==================================================

    const handleSearch = (e) => {
        const value = e.target.value;

        setSearch(value);

        if (onSearch) onSearch(value);
    };

    const clearSearch = () => {
        setSearch("");

        if (onSearch) onSearch("");
    };

    // ==================================================
    // DÉCONNEXION
    // ==================================================

    const handleLogout = () => {
        setProfileOpen(false);
        setNotificationsOpen(false);

        navigate("/admin/logout");
    };

    // ==================================================
    // NAVIGATION
    // ==================================================

    const handleNavigation = (path) => {
        setProfileOpen(false);
        setNotificationsOpen(false);

        navigate(path);
    };

    // ==================================================
    // MARQUER UNE NOTIFICATION COMME LUE
    // ==================================================

    const markAsRead = async (notification) => {
        if (notification.lu) {
            if (notification.lien) {
                handleNavigation(notification.lien);
            }

            return;
        }

        try {
            const response = await fetch(
                `${API_URL}/api/admin/notifications/${notification.id}/read`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${getToken()}`,
                        "Content-Type": "application/json"
                    }
                }
            );

            if (!response.ok) {
                throw new Error("Impossible de marquer comme lue.");
            }

            setNotifications((previous) =>
                previous.map((item) =>
                    item.id === notification.id
                        ? { ...item, lu: true }
                        : item
                )
            );

            setUnreadCount((previous) => Math.max(0, previous - 1));

            if (notification.lien) {
                handleNavigation(notification.lien);
            }

        } catch (error) {
            console.error("ERREUR MARQUAGE NOTIFICATION :", error);
            setNotificationError(error.message);
        }
    };

    // ==================================================
    // TOUT MARQUER COMME LU
    // ==================================================

    const markAllAsRead = async () => {
        if (unreadCount === 0) return;

        try {
            const response = await fetch(
                `${API_URL}/api/admin/notifications/read-all`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${getToken()}`,
                        "Content-Type": "application/json"
                    }
                }
            );

            if (!response.ok) {
                throw new Error("Impossible de mettre à jour les notifications.");
            }

            setNotifications((previous) =>
                previous.map((item) => ({
                    ...item,
                    lu: true
                }))
            );

            setUnreadCount(0);

        } catch (error) {
            console.error("ERREUR NOTIFICATIONS :", error);
            setNotificationError(error.message);
        }
    };

    // ==================================================
    // DATE NOTIFICATION
    // ==================================================

    const formatNotificationDate = (date) => {
        if (!date) return "";

        const notificationDate = new Date(date);

        if (Number.isNaN(notificationDate.getTime())) {
            return "";
        }

        return notificationDate.toLocaleString("fr-FR", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    // ==================================================
    // ICÔNES DES NOTIFICATIONS
    // ==================================================

    const getNotificationIcon = (type) => {
        switch (type) {
            case "devis":
                return "📋";

            case "paiement":
                return "💳";

            case "paiement_confirme":
                return "✅";

            case "paiement_rejete":
                return "❌";

            case "certificat":
                return "🎓";

            case "securite":
                return "🛡️";

            default:
                return "🔔";
        }
    };

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <header className="admin-header">

            <div className="admin-header-left">

                <button
                    type="button"
                    className="admin-menu-toggle"
                    onClick={toggleSidebar}
                    aria-label="Ouvrir le menu"
                >
                    <Menu size={25} />
                </button>

                <div className="admin-header-title">

                    <img
                        src={logoUrl}
                        alt={settings.platformName}
                        className="admin-header-logo"
                    />

                    <div>
                        <h2>{title}</h2>
                        <small>{settings.platformName}</small>
                    </div>

                </div>

            </div>

            <div className="admin-header-right">

                {/* RECHERCHE */}

                <div className="admin-header-search">

                    <Search size={20} />

                    <input
                        type="search"
                        placeholder="Rechercher..."
                        value={search}
                        onChange={handleSearch}
                    />

                    {search && (
                        <button
                            type="button"
                            className="search-clear"
                            onClick={clearSearch}
                        >
                            <X size={16} />
                        </button>
                    )}

                </div>

                {/* NOTIFICATIONS */}

                <div
                    className="admin-notification-wrapper"
                    ref={notificationRef}
                >

                    <button
                        type="button"
                        className="admin-notification-button"
                        onClick={() => {
                            setNotificationsOpen(!notificationsOpen);
                            setProfileOpen(false);

                            if (!notificationsOpen) {
                                fetchNotifications();
                            }
                        }}
                        aria-label="Afficher les notifications"
                        aria-expanded={notificationsOpen}
                    >
                        <Bell size={23} />

                        {unreadCount > 0 && (
                            <span className="notification-badge">
                                {unreadCount > 99
                                    ? "99+"
                                    : unreadCount}
                            </span>
                        )}
                    </button>

                    {notificationsOpen && (
                        <div className="admin-notification-dropdown">

                            <div className="dropdown-heading">

                                <div>
                                    <h3>Notifications</h3>
                                    <small>
                                        {unreadCount} non lue(s)
                                    </small>
                                </div>

                                <button
                                    type="button"
                                    className="notification-refresh"
                                    onClick={fetchNotifications}
                                    title="Actualiser"
                                >
                                    <RefreshCw
                                        size={16}
                                        className={
                                            loadingNotifications
                                                ? "notification-spinning"
                                                : ""
                                        }
                                    />
                                </button>

                            </div>

                            {unreadCount > 0 && (
                                <button
                                    type="button"
                                    className="notification-mark-all"
                                    onClick={markAllAsRead}
                                >
                                    <CheckCheck size={16} />
                                    Tout marquer comme lu
                                </button>
                            )}

                            {notificationError && (
                                <div className="notification-error">
                                    {notificationError}
                                </div>
                            )}

                            <div className="notification-list">

                                {loadingNotifications &&
                                notifications.length === 0 ? (

                                    <div className="notification-empty">
                                        <RefreshCw size={25} />
                                        <p>Chargement des notifications...</p>
                                    </div>

                                ) : notifications.length > 0 ? (

                                    notifications.map((notification) => (

                                        <button
                                            type="button"
                                            key={notification.id}
                                            className={`notification-item ${
                                                notification.lu
                                                    ? "notification-read"
                                                    : "notification-unread"
                                            }`}
                                            onClick={() =>
                                                markAsRead(notification)
                                            }
                                        >

                                            <div className="notification-item-icon">
                                                {getNotificationIcon(
                                                    notification.type
                                                )}
                                            </div>

                                            <div className="notification-item-content">

                                                <strong>
                                                    {notification.titre}
                                                </strong>

                                                <p>
                                                    {notification.message}
                                                </p>

                                                <small>
                                                    {formatNotificationDate(
                                                        notification.created_at
                                                    )}
                                                </small>

                                            </div>

                                            <div className="notification-item-status">

                                                {notification.lu ? (
                                                    <Check size={15} />
                                                ) : (
                                                    <span className="notification-unread-dot" />
                                                )}

                                            </div>

                                        </button>

                                    ))

                                ) : (

                                    <div className="notification-empty">
                                        <Bell size={28} />
                                        <p>Aucune notification.</p>
                                    </div>

                                )}

                            </div>

                            <button
                                type="button"
                                className="notification-footer"
                                onClick={() =>
                                    handleNavigation("/admin/notifications")
                                }
                            >
                                Voir toutes les notifications
                                <ExternalLink size={15} />
                            </button>

                        </div>
                    )}

                </div>

                {/* PROFIL */}

                <div
                    className="admin-profile-wrapper"
                    ref={profileRef}
                >

                    <button
                        type="button"
                        className="admin-profile-button"
                        onClick={() => {
                            setProfileOpen(!profileOpen);
                            setNotificationsOpen(false);
                        }}
                        aria-expanded={profileOpen}
                    >

                        <div className="admin-avatar">

                            {admin?.photo ? (
                                <img
                                    src={getImageUrl(admin.photo)}
                                    alt="Administrateur"
                                />
                            ) : adminInitial}

                        </div>

                        <div className="admin-profile-info">
                            <strong>{adminName}</strong>
                            <span>Administrateur</span>
                        </div>

                        <ChevronDown
                            size={17}
                            className={profileOpen ? "rotate-arrow" : ""}
                        />

                    </button>

                    {profileOpen && (
                        <div className="admin-profile-dropdown">

                            <div className="profile-dropdown-header">

                                <div className="admin-avatar dropdown-avatar">

                                    {admin?.photo ? (
                                        <img
                                            src={getImageUrl(admin.photo)}
                                            alt="Administrateur"
                                        />
                                    ) : adminInitial}

                                </div>

                                <div className="profile-user-details">
                                    <strong>{adminName}</strong>
                                    <span>{adminEmail}</span>
                                    <small>Administrateur</small>
                                </div>

                            </div>

                            <div className="dropdown-divider" />

                            <button
                                type="button"
                                onClick={() => handleNavigation("/admin/profil")}
                            >
                                <User size={19} />
                                <span>Mon profil</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => handleNavigation("/admin/settings")}
                            >
                                <Settings size={19} />
                                <span>Paramètres</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => handleNavigation("/admin/securite")}
                            >
                                <ShieldCheck size={19} />
                                <span>Sécurité</span>
                            </button>

                            <div className="dropdown-divider" />

                            <button
                                type="button"
                                className="dropdown-logout"
                                onClick={handleLogout}
                            >
                                <LogOut size={19} />
                                <span>Déconnexion</span>
                            </button>

                        </div>
                    )}

                </div>

            </div>

        </header>
    );
}

export default AdminHeader;
