import React, {
    useCallback,
    useEffect,
    useMemo,
    useState
} from "react";

import { useNavigate } from "react-router-dom";

import {
    Bell,
    Check,
    CheckCheck,
    RefreshCw,
    Search,
    ShieldAlert,
    FileText,
    CreditCard,
    Award,
    Settings,
    Info,
    Clock,
    ExternalLink,
    Inbox,
    AlertCircle,
    Trash2
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import { API_ORIGIN as API_URL } from "../../config/api";

import "./Notifications.css";


function Notifications() {

    const navigate = useNavigate();

    // =====================================================
    // ÉTAT DE LA SIDEBAR MOBILE
    // =====================================================

    const [sidebarOpen, setSidebarOpen] = useState(false);

    const toggleSidebar = () => {
        setSidebarOpen((previous) => !previous);
    };

    const closeSidebar = () => {
        setSidebarOpen(false);
    };

    // =====================================================
    // ÉTATS DES NOTIFICATIONS
    // =====================================================

    const [notifications, setNotifications] = useState([]);

    const [loading, setLoading] = useState(true);

    const [refreshing, setRefreshing] = useState(false);

    const [error, setError] = useState("");

    const [search, setSearch] = useState("");

    const [filterType, setFilterType] = useState("tous");

    const [filterStatus, setFilterStatus] = useState("toutes");

    const [unreadCount, setUnreadCount] = useState(0);

    const token =
        localStorage.getItem("adminToken") ||
        localStorage.getItem("token");

    // =====================================================
    // AUTHENTIFICATION
    // =====================================================

    const getHeaders = useCallback(() => ({
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
    }), [token]);

    // =====================================================
    // TYPES DE NOTIFICATIONS
    // =====================================================

    const getNotificationConfig = (type) => {

        const configs = {

            devis: {
                label: "Devis",
                icon: FileText,
                color: "devis"
            },

            paiement: {
                label: "Paiement",
                icon: CreditCard,
                color: "paiement"
            },

            paiement_confirme: {
                label: "Paiement confirmé",
                icon: CheckCheck,
                color: "success"
            },

            paiement_rejete: {
                label: "Paiement rejeté",
                icon: AlertCircle,
                color: "danger"
            },

            certificat: {
                label: "Certificat",
                icon: Award,
                color: "certificat"
            },

            securite: {
                label: "Sécurité",
                icon: ShieldAlert,
                color: "securite"
            },

            systeme: {
                label: "Système",
                icon: Settings,
                color: "systeme"
            }

        };

        return configs[type] || {
            label: type || "Information",
            icon: Info,
            color: "default"
        };
    };

    // =====================================================
    // CHARGER LES NOTIFICATIONS
    // =====================================================

    const fetchNotifications = useCallback(async (showLoader = true) => {

        if (!token) {

            setError(
                "Votre session a expiré. Veuillez vous reconnecter."
            );

            setLoading(false);

            return;
        }

        try {

            if (showLoader) {
                setLoading(true);
            } else {
                setRefreshing(true);
            }

            setError("");

            const [notificationsResponse, countResponse] =
                await Promise.all([

                    fetch(
                        `${API_URL}/api/admin/notifications?limit=100&offset=0`,
                        {
                            method: "GET",
                            headers: getHeaders()
                        }
                    ),

                    fetch(
                        `${API_URL}/api/admin/notifications/unread-count`,
                        {
                            method: "GET",
                            headers: getHeaders()
                        }
                    )

                ]);

            if (
                notificationsResponse.status === 401 ||
                notificationsResponse.status === 403 ||
                countResponse.status === 401 ||
                countResponse.status === 403
            ) {

                throw new Error(
                    "Accès refusé. Veuillez vérifier votre session administrateur."
                );
            }

            if (!notificationsResponse.ok) {

                throw new Error(
                    "Impossible de récupérer les notifications."
                );
            }

            if (!countResponse.ok) {

                throw new Error(
                    "Impossible de récupérer le compteur des notifications."
                );
            }

            const notificationsData =
                await notificationsResponse.json();

            const countData =
                await countResponse.json();

            const notificationList = Array.isArray(notificationsData)
                ? notificationsData
                : notificationsData.notifications || [];

            setNotifications(notificationList);

            const count = Number(
                countData.total ??
                countData.count ??
                countData.unreadCount ??
                countData.totalNonLues ??
                0
            );

            setUnreadCount(
                Number.isFinite(count) ? count : 0
            );

        } catch (err) {

            console.error(
                "Erreur notifications :",
                err
            );

            setError(
                err.message || "Une erreur est survenue."
            );

        } finally {

            setLoading(false);

            setRefreshing(false);
        }

    }, [token, getHeaders]);

    // =====================================================
    // CHARGEMENT INITIAL ET ACTUALISATION
    // =====================================================

    useEffect(() => {

        fetchNotifications();

        const interval = setInterval(() => {
            fetchNotifications(false);
        }, 30000);

        const handleFocus = () => {
            fetchNotifications(false);
        };

        const handleNotificationUpdate = () => {
            fetchNotifications(false);
        };

        window.addEventListener(
            "focus",
            handleFocus
        );

        window.addEventListener(
            "admin-notifications-updated",
            handleNotificationUpdate
        );

        return () => {

            clearInterval(interval);

            window.removeEventListener(
                "focus",
                handleFocus
            );

            window.removeEventListener(
                "admin-notifications-updated",
                handleNotificationUpdate
            );

        };

    }, [fetchNotifications]);

    // =====================================================
    // MARQUER UNE NOTIFICATION COMME LUE
    // =====================================================

    const markAsRead = async (notification) => {

        if (notification.lu) return;

        try {

            const response = await fetch(
                `${API_URL}/api/admin/notifications/${notification.id}/read`,
                {
                    method: "PATCH",
                    headers: getHeaders()
                }
            );

            if (!response.ok) {

                throw new Error(
                    "Impossible de marquer cette notification comme lue."
                );
            }

            setNotifications((previous) =>
                previous.map((item) =>
                    item.id === notification.id
                        ? { ...item, lu: true }
                        : item
                )
            );

            setUnreadCount((previous) =>
                Math.max(0, previous - 1)
            );

            window.dispatchEvent(
                new Event("admin-notifications-updated")
            );

        } catch (err) {

            console.error(err);

            alert(err.message);
        }
    };

    // =====================================================
    // MARQUER TOUTES LES NOTIFICATIONS COMME LUES
    // =====================================================

    const markAllAsRead = async () => {

        if (unreadCount === 0) return;

        try {

            const response = await fetch(
                `${API_URL}/api/admin/notifications/read-all`,
                {
                    method: "PATCH",
                    headers: getHeaders()
                }
            );

            if (!response.ok) {

                throw new Error(
                    "Impossible de mettre à jour les notifications."
                );
            }

            setNotifications((previous) =>
                previous.map((item) => ({
                    ...item,
                    lu: true
                }))
            );

            setUnreadCount(0);

            window.dispatchEvent(
                new Event("admin-notifications-updated")
            );

        } catch (err) {

            console.error(err);

            alert(err.message);
        }
    };

    // =====================================================
    // SUPPRIMER UNE NOTIFICATION
    // =====================================================

    const deleteNotification = async (notification) => {

        const confirmation = window.confirm(
            `Voulez-vous vraiment supprimer "${notification.titre}" ?`
        );

        if (!confirmation) return;

        try {

            const response = await fetch(
                `${API_URL}/api/admin/notifications/${notification.id}`,
                {
                    method: "DELETE",
                    headers: getHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok) {

                throw new Error(
                    data.message ||
                    "Impossible de supprimer cette notification."
                );
            }

            setNotifications((previous) =>
                previous.filter(
                    (item) => item.id !== notification.id
                )
            );

            if (!notification.lu) {

                setUnreadCount((previous) =>
                    Math.max(0, previous - 1)
                );
            }

            window.dispatchEvent(
                new Event("admin-notifications-updated")
            );

        } catch (err) {

            console.error(
                "Erreur suppression :",
                err
            );

            alert(err.message);
        }
    };

    // =====================================================
    // NAVIGATION VERS UNE NOTIFICATION
    // =====================================================

    const openNotification = async (notification) => {

        if (!notification.lu) {
            await markAsRead(notification);
        }

        if (notification.lien) {

            closeSidebar();

            navigate(notification.lien);
        }
    };

    // =====================================================
    // FORMATAGE DE LA DATE
    // =====================================================

    const formatDate = (date) => {

        if (!date) return "";

        const value = new Date(date);

        if (Number.isNaN(value.getTime())) {
            return "";
        }

        return new Intl.DateTimeFormat("fr-FR", {
            day: "2-digit",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }).format(value);
    };

    // =====================================================
    // FILTRAGE DES NOTIFICATIONS
    // =====================================================

    const filteredNotifications = useMemo(() => {

        return notifications.filter((notification) => {

            const matchesSearch =
                `${notification.titre || ""} ${notification.message || ""}`
                    .toLowerCase()
                    .includes(search.toLowerCase());

            const matchesType =
                filterType === "tous" ||
                notification.type === filterType;

            const matchesStatus =
                filterStatus === "toutes" ||
                (
                    filterStatus === "non_lues" &&
                    !notification.lu
                ) ||
                (
                    filterStatus === "lues" &&
                    notification.lu
                );

            return (
                matchesSearch &&
                matchesType &&
                matchesStatus
            );

        });

    }, [
        notifications,
        search,
        filterType,
        filterStatus
    ]);

    // =====================================================
    // STATISTIQUES
    // =====================================================

    const totalNotifications = notifications.length;

    const readCount = notifications.filter(
        (notification) => notification.lu
    ).length;

    // =====================================================
    // AFFICHAGE
    // =====================================================

    return (

        <div className="admin-layout notifications-admin-layout">

            {/* SIDEBAR */}

            <Sidebar
                isOpen={sidebarOpen}
                onClose={closeSidebar}
            />

            {/* CONTENU PRINCIPAL */}

            <main className="admin-main notifications-main">

                {/* HEADER */}

                <AdminHeader
                    title="Centre de notifications"
                    onToggleSidebar={toggleSidebar}
                />

                <div className="notifications-page">

                    {/* BANNIÈRE */}

                    <section className="notifications-banner">

                        <div className="notifications-banner-content">

                            <span className="notifications-banner-label">
                                BROSLAIN TECH ADMINISTRATION
                            </span>

                            <h1>
                                Centre de notifications
                            </h1>

                            <p>
                                Retrouvez toutes les activités et les alertes
                                importantes de votre plateforme.
                            </p>

                        </div>

                        <div className="notifications-banner-icon">

                            <Bell size={48} />

                            <span>{unreadCount}</span>

                        </div>

                    </section>

                    {/* STATISTIQUES */}

                    <section className="notifications-stats">

                        <div className="notification-stat-card">

                            <div className="notification-stat-icon blue">
                                <Bell size={23} />
                            </div>

                            <div>
                                <span>Total notifications</span>
                                <h2>{totalNotifications}</h2>
                            </div>

                        </div>

                        <div className="notification-stat-card">

                            <div className="notification-stat-icon orange">
                                <Clock size={23} />
                            </div>

                            <div>
                                <span>Non lues</span>
                                <h2>{unreadCount}</h2>
                            </div>

                        </div>

                        <div className="notification-stat-card">

                            <div className="notification-stat-icon green">
                                <CheckCheck size={23} />
                            </div>

                            <div>
                                <span>Lues</span>
                                <h2>{readCount}</h2>
                            </div>

                        </div>

                    </section>

                    {/* CONTENEUR DES NOTIFICATIONS */}

                    <section className="notifications-container">

                        <div className="notifications-section-header">

                            <div>

                                <h2>
                                    <Inbox size={22} />
                                    Toutes les notifications
                                </h2>

                                <p>
                                    Consultez et gérez les activités récentes.
                                </p>

                            </div>

                            <div className="notifications-header-actions">

                                <button
                                    className="notification-refresh-btn"
                                    onClick={() => fetchNotifications(false)}
                                    disabled={refreshing}
                                >

                                    <RefreshCw
                                        size={16}
                                        className={
                                            refreshing
                                                ? "notification-spinning"
                                                : ""
                                        }
                                    />

                                    Actualiser

                                </button>

                                <button
                                    className="notification-read-all-btn"
                                    onClick={markAllAsRead}
                                    disabled={unreadCount === 0}
                                >

                                    <CheckCheck size={16} />

                                    Tout marquer comme lu

                                </button>

                            </div>

                        </div>

                        {/* FILTRES */}

                        <div className="notifications-filters">

                            <div className="notifications-search">

                                <Search size={18} />

                                <input
                                    type="text"
                                    placeholder="Rechercher une notification..."
                                    value={search}
                                    onChange={(e) =>
                                        setSearch(e.target.value)
                                    }
                                />

                            </div>

                            <select
                                value={filterType}
                                onChange={(e) =>
                                    setFilterType(e.target.value)
                                }
                            >

                                <option value="tous">
                                    Toutes les catégories
                                </option>

                                <option value="devis">
                                    Devis
                                </option>

                                <option value="paiement">
                                    Paiements
                                </option>

                                <option value="paiement_confirme">
                                    Paiements confirmés
                                </option>

                                <option value="paiement_rejete">
                                    Paiements rejetés
                                </option>

                                <option value="certificat">
                                    Certificats
                                </option>

                                <option value="securite">
                                    Sécurité
                                </option>

                                <option value="systeme">
                                    Système
                                </option>

                            </select>

                            <select
                                value={filterStatus}
                                onChange={(e) =>
                                    setFilterStatus(e.target.value)
                                }
                            >

                                <option value="toutes">
                                    Toutes
                                </option>

                                <option value="non_lues">
                                    Non lues
                                </option>

                                <option value="lues">
                                    Lues
                                </option>

                            </select>

                        </div>

                        {/* CONTENU */}

                        {loading ? (

                            <div className="notifications-state">

                                <RefreshCw
                                    className="notification-spinning"
                                    size={32}
                                />

                                <p>
                                    Chargement des notifications...
                                </p>

                            </div>

                        ) : error ? (

                            <div className="notifications-error">

                                <AlertCircle size={24} />

                                <p>{error}</p>

                                <button
                                    onClick={() => fetchNotifications()}
                                >
                                    Réessayer
                                </button>

                            </div>

                        ) : filteredNotifications.length === 0 ? (

                            <div className="notifications-empty">

                                <div className="notifications-empty-icon">
                                    <Inbox size={42} />
                                </div>

                                <h3>
                                    Aucune notification trouvée
                                </h3>

                                <p>
                                    Aucune notification ne correspond à vos critères.
                                </p>

                            </div>

                        ) : (

                            <div className="notifications-list">

                                {filteredNotifications.map((notification) => {

                                    const config =
                                        getNotificationConfig(notification.type);

                                    const Icon = config.icon;

                                    return (

                                        <article
                                            key={notification.id}
                                            className={`notification-item ${
                                                !notification.lu
                                                    ? "unread"
                                                    : "read"
                                            }`}
                                        >

                                            <div
                                                className={`notification-item-icon ${config.color}`}
                                            >
                                                <Icon size={23} />
                                            </div>

                                            <div className="notification-item-content">

                                                <div className="notification-item-top">

                                                    <div className="notification-item-title">

                                                        <h3>
                                                            {notification.titre}
                                                        </h3>

                                                        {!notification.lu && (

                                                            <span className="notification-new-badge">
                                                                Nouveau
                                                            </span>

                                                        )}

                                                    </div>

                                                    <span
                                                        className={`notification-category ${config.color}`}
                                                    >
                                                        {config.label}
                                                    </span>

                                                </div>

                                                <p>
                                                    {notification.message}
                                                </p>

                                                <div className="notification-item-bottom">

                                                    <span className="notification-date">

                                                        <Clock size={14} />

                                                        {formatDate(
                                                            notification.created_at
                                                        )}

                                                    </span>

                                                    <div className="notification-actions">

                                                        <button
                                                            type="button"
                                                            className="notification-delete-btn"
                                                            onClick={() =>
                                                                deleteNotification(notification)
                                                            }
                                                            title="Supprimer cette notification"
                                                        >

                                                            <Trash2 size={15} />

                                                            Supprimer

                                                        </button>

                                                        {!notification.lu && (

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    markAsRead(notification)
                                                                }
                                                                title="Marquer comme lue"
                                                            >

                                                                <Check size={15} />

                                                                Marquer comme lue

                                                            </button>

                                                        )}

                                                        {notification.lien && (

                                                            <button
                                                                type="button"
                                                                className="notification-open-btn"
                                                                onClick={() =>
                                                                    openNotification(notification)
                                                                }
                                                            >

                                                                Ouvrir

                                                                <ExternalLink size={14} />

                                                            </button>

                                                        )}

                                                    </div>

                                                </div>

                                            </div>

                                        </article>

                                    );

                                })}

                            </div>

                        )}

                        {/* PIED DE PAGE */}

                        {!loading &&
                            !error &&
                            filteredNotifications.length > 0 && (

                                <div className="notifications-footer">

                                    Affichage de {filteredNotifications.length}
                                    {" "}notification(s) sur {totalNotifications}.

                                </div>

                            )}

                    </section>

                </div>

            </main>

        </div>

    );

}

export default Notifications;