
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
    ResponsiveContainer,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    PieChart,
    Pie,
    Cell,
} from "recharts";

import {
    Mail,
    FileText,
    Users,
    ShoppingCart,
    GraduationCap,
    Package,
    ChartNoAxesCombined,
    MessageCircle,
    Eye,
    RefreshCw,
    TrendingUp,
    Bell,
    Clock,
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";
import StatCard from "../../components/admin/StatCard";

import "./Dashboard.css";

// =====================================================
// DONNÉES INITIALES
// =====================================================

const emptyData = {
    stats: {
        messages: 0,
        devis: 0,
        devisEnAttente: 0,
        notificationsNonLues: 0,
        utilisateurs: 0,
        commandes: 0,
        produits: 0,
        formations: 0,
    },

    activities: [],
    chartData: [],
    distribution: [],
    recentMessages: [],
    recentDevis: [],
};

const PIE_COLORS = ["#0866e9", "#0caf77", "#7029dc"];

// =====================================================
// URL DE L'API
// =====================================================

function getApiBaseUrl() {
    const configuredUrl = (
        import.meta.env.VITE_API_URL || "http://localhost:5000"
    ).replace(/\/+$/, "");

    return configuredUrl.endsWith("/api")
        ? configuredUrl
        : `${configuredUrl}/api`;
}

// =====================================================
// FORMATAGE DES DATES
// =====================================================

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString("fr-FR");
}

function formatDateTime(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString("fr-FR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

// =====================================================
// NORMALISATION DES ACTIVITÉS
// =====================================================

function normalizeActivity(activity) {
    return {
        id: activity.id,

        type: activity.type || "message",

        title:
            activity.titre ||
            activity.title ||
            "Nouvelle activité",

        description:
            activity.description ||
            activity.message ||
            "",

        date:
            activity.date ||
            activity.created_at ||
            activity.createdAt ||
            null,

        link:
            activity.lien ||
            activity.link ||
            "/admin",
    };
}

// =====================================================
// NORMALISATION DES MESSAGES ET DEVIS
// =====================================================

function normalizeRecord(record) {
    return {
        ...record,

        date:
            record.date ||
            record.created_at ||
            record.createdAt ||
            null,

        nom:
            record.nom ||
            record.name ||
            record.nom_complet ||
            "Non renseigné",

        statut:
            record.statut ||
            record.status ||
            "",
    };
}

// =====================================================
// COMPOSANT DASHBOARD
// =====================================================

function Dashboard() {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [dashboardData, setDashboardData] = useState(emptyData);

    const [loading, setLoading] = useState(true);

    const [serverError, setServerError] = useState(false);

    const [errorMessage, setErrorMessage] = useState("");

    // =================================================
    // CHARGEMENT DES DONNÉES POSTGRESQL
    // =================================================

    const fetchDashboard = useCallback(async () => {
        setLoading(true);
        setErrorMessage("");

        const token = localStorage.getItem("token");

        if (!token) {
            setDashboardData(emptyData);
            setServerError(true);

            setErrorMessage(
                "Aucune session trouvée. Connectez-vous avec votre compte administrateur."
            );

            setLoading(false);
            return;
        }

        try {
            const apiBaseUrl = getApiBaseUrl();

            const response = await fetch(
                `${apiBaseUrl}/admin/stats`,
                {
                    method: "GET",
                    headers: {
                        Accept: "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                if (response.status === 401) {
                    throw new Error(
                        "Session expirée ou jeton invalide. Reconnectez-vous."
                    );
                }

                if (response.status === 403) {
                    throw new Error(
                        "Accès refusé : ce compte ne possède pas les droits administrateur."
                    );
                }

                throw new Error(
                    result.message ||
                    `Erreur du serveur HTTP ${response.status}`
                );
            }

            if (result.success !== true || !result.stats) {
                throw new Error(
                    result.message ||
                    "Le serveur n'a pas renvoyé les statistiques."
                );
            }

            // -----------------------------------------
            // STATISTIQUES
            // -----------------------------------------

            const stats = {
                ...emptyData.stats,
                ...result.stats,
            };

            Object.keys(stats).forEach((key) => {
                stats[key] = Number(stats[key]) || 0;
            });

            // -----------------------------------------
            // RÉPARTITION DES DONNÉES
            // -----------------------------------------

            const distributionSource = [
                {
                    name: "Messages",
                    value: stats.messages,
                },
                {
                    name: "Devis",
                    value: stats.devis,
                },
                {
                    name: "Utilisateurs",
                    value: stats.utilisateurs,
                },
            ];

            const distributionTotal = distributionSource.reduce(
                (sum, item) => sum + item.value,
                0
            );

            const distribution =
                distributionTotal > 0
                    ? distributionSource
                        .filter((item) => item.value > 0)
                        .map((item, index) => ({
                            ...item,

                            percent: Math.round(
                                (item.value / distributionTotal) * 100
                            ),

                            color: PIE_COLORS[index % PIE_COLORS.length],
                        }))
                    : [];

            // -----------------------------------------
            // ACTIVITÉS RÉCENTES
            // -----------------------------------------

            const activities = Array.isArray(result.activities)
                ? result.activities.map(normalizeActivity)
                : [];

            // -----------------------------------------
            // GRAPHIQUE DES 30 DERNIERS JOURS
            // -----------------------------------------

            const chartData = Array.isArray(result.chartData)
                ? result.chartData.map((item) => ({
                    ...item,
                    messages: Number(item.messages) || 0,
                    devis: Number(item.devis) || 0,
                }))
                : [];

            // -----------------------------------------
            // MESSAGES RÉCENTS
            // -----------------------------------------

            const recentMessages = Array.isArray(result.recentMessages)
                ? result.recentMessages.map(normalizeRecord)
                : [];

            // -----------------------------------------
            // DEVIS RÉCENTS
            // -----------------------------------------

            const recentDevis = Array.isArray(result.recentDevis)
                ? result.recentDevis.map(normalizeRecord)
                : [];

            // -----------------------------------------
            // MISE À JOUR DU DASHBOARD
            // -----------------------------------------

            setDashboardData({
                stats,
                distribution,
                activities,
                chartData,
                recentMessages,
                recentDevis,
            });

            setServerError(false);

        } catch (error) {
            console.error("Erreur Dashboard :", error);

            setServerError(true);

            setErrorMessage(
                error.message ||
                "Impossible de contacter le serveur."
            );

        } finally {
            setLoading(false);
        }
    }, []);

    // =================================================
    // CHARGEMENT AUTOMATIQUE
    // =================================================

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    // =================================================
    // RACCOURCIS RAPIDES
    // =================================================

    const shortcuts = [
        {
            title: "Voir Messages",
            icon: MessageCircle,
            link: "/admin/messages",
            color: "blue",
        },
        {
            title: "Voir Devis",
            icon: FileText,
            link: "/admin/devis",
            color: "green",
        },
        {
            title: "Gérer Utilisateurs",
            icon: Users,
            link: "/admin/users",
            color: "purple",
        },
        {
            title: "Produits",
            icon: Package,
            link: "/admin/products",
            color: "orange",
        },
        {
            title: "Formations",
            icon: GraduationCap,
            link: "/admin/formations",
            color: "green",
        },
        {
            title: "Rapports",
            icon: ChartNoAxesCombined,
            link: "/admin/reports",
            color: "blue",
        },
    ];

    // =================================================
    // ICONES DES ACTIVITÉS
    // =================================================

    const activityIcons = {
        message: Mail,
        devis: FileText,
        user: Users,
        commande: ShoppingCart,
    };

    const activityColors = {
        message: "blue",
        devis: "green",
        user: "purple",
        commande: "orange",
    };

    // =================================================
    // TOTAL DE LA RÉPARTITION
    // =================================================

    const distributionTotal = useMemo(
        () =>
            dashboardData.distribution.reduce(
                (sum, item) => sum + item.value,
                0
            ),
        [dashboardData.distribution]
    );

    // =================================================
    // CLASSES DES STATUTS
    // =================================================

    const getStatusClass = (status = "") => {
        const normalized = String(status)
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replaceAll(" ", "-");

        if (
            normalized === "lu" ||
            normalized === "traite" ||
            normalized === "confirme" ||
            normalized === "termine"
        ) {
            return "read";
        }

        if (
            normalized === "non-lu" ||
            normalized === "nouveau"
        ) {
            return "unread";
        }

        if (
            normalized === "en-attente" ||
            normalized === "en_cours"
        ) {
            return "en-attente";
        }

        if (
            normalized === "refuse" ||
            normalized === "rejete"
        ) {
            return "refusé";
        }

        return "read";
    };

    // =================================================
    // AFFICHAGE
    // =================================================

    return (
        <div className="admin-dashboard">

            {/* SIDEBAR */}

            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                messagesCount={dashboardData.stats.messages}
                devisCount={dashboardData.stats.devisEnAttente}
            />

            {/* CONTENU PRINCIPAL */}

            <main className="dashboard-main">

                <AdminHeader
                    title="Tableau de bord"
                    onToggleSidebar={() =>
                        setSidebarOpen((open) => !open)
                    }
                />

                <div className="dashboard-content">

                    {/* =================================
                        BANNIÈRE
                    ================================= */}

                    <section className="dashboard-banner">

                        <div className="banner-content">

                            <h1>
                                Bienvenue sur votre tableau de bord
                            </h1>

                            <h2>Broslain Tech</h2>

                            <p>
                                Gérez efficacement votre plateforme et
                                développez votre activité.
                            </p>

                        </div>

                        <div className="banner-image">

                            <div className="banner-fallback">
                                <span>B</span>
                                <strong>Broslain Tech</strong>
                            </div>

                        </div>

                        <div className="banner-flag">

                            <span>🇹🇩</span>

                            <p>
                                Ensemble
                                <br />
                                pour un Tchad
                                <br />
                                numérique !
                            </p>

                        </div>

                    </section>

                    {/* =================================
                        ERREUR SERVEUR
                    ================================= */}

                    {serverError && (

                        <div className="dashboard-alert">

                            <Bell size={16} />

                            <span>{errorMessage}</span>

                            <button
                                onClick={fetchDashboard}
                                disabled={loading}
                            >
                                <RefreshCw size={14} />
                                Réessayer
                            </button>

                        </div>

                    )}

                    {/* =================================
                        MODE RÉEL
                    ================================= */}

                    {!serverError && !loading && (

                        <div className="demo-label">
                            Mode réel : les compteurs affichés
                            proviennent de PostgreSQL.
                        </div>

                    )}

                    {/* =================================
                        CARTES STATISTIQUES
                    ================================= */}

                    <section className="dashboard-stats">

                        <StatCard
                            title="Messages reçus"
                            value={dashboardData.stats.messages}
                            icon={Mail}
                            color="blue"
                            link="/admin/messages"
                            loading={loading}
                        />

                        <StatCard
                            title="Demandes de devis"
                            value={dashboardData.stats.devis}
                            icon={FileText}
                            color="green"
                            link="/admin/devis"
                            loading={loading}
                        />

                        <StatCard
                            title="Utilisateurs"
                            value={dashboardData.stats.utilisateurs}
                            icon={Users}
                            color="purple"
                            link="/admin/users"
                            loading={loading}
                        />

                        <StatCard
                            title="Commandes"
                            value={dashboardData.stats.commandes}
                            icon={ShoppingCart}
                            color="orange"
                            link="/admin/commandes"
                            loading={loading}
                        />

                    </section>

                    {/* =================================
                        ACTIVITÉS ET GRAPHIQUES
                    ================================= */}

                    <section className="dashboard-middle">

                        {/* ACTIVITÉ RÉCENTE */}

                        <div className="dashboard-panel activity-panel">

                            <div className="panel-header">

                                <h3>
                                    <ChartNoAxesCombined size={20} />
                                    Activité récente
                                </h3>

                                <Link
                                    to="/admin/messages"
                                    className="panel-link"
                                >
                                    Voir toutes →
                                </Link>

                            </div>

                            <div className="activity-list">

                                {dashboardData.activities.length > 0 ? (

                                    dashboardData.activities.map((activity) => {

                                        const Icon =
                                            activityIcons[activity.type] || Clock;

                                        const color =
                                            activityColors[activity.type] || "blue";

                                        return (

                                            <div
                                                className="activity-item"
                                                key={`${activity.type}-${activity.id}`}
                                            >

                                                <div className={`activity-icon ${color}`}>
                                                    <Icon size={21} />
                                                </div>

                                                <div className="activity-description">

                                                    <h4>{activity.title}</h4>

                                                    <p>
                                                        {activity.description}
                                                    </p>

                                                    {activity.date && (
                                                        <small>
                                                            {formatDateTime(activity.date)}
                                                        </small>
                                                    )}

                                                </div>

                                                {activity.link && (

                                                    <Link
                                                        to={activity.link}
                                                        className="table-action"
                                                        title="Voir les détails"
                                                    >
                                                        <Eye size={15} />
                                                    </Link>

                                                )}

                                            </div>

                                        );

                                    })

                                ) : (

                                    <p className="empty-table">
                                        Aucune activité récente disponible.
                                    </p>

                                )}

                            </div>

                        </div>

                        {/* GRAPHIQUE DES 30 DERNIERS JOURS */}

                        <div className="dashboard-panel chart-panel">

                            <div className="panel-header">

                                <h3>
                                    <TrendingUp size={20} />
                                    Statistiques (30 jours)
                                </h3>

                            </div>

                            <div className="line-chart">

                                {dashboardData.chartData.length > 0 ? (

                                    <ResponsiveContainer
                                        width="100%"
                                        height="100%"
                                    >

                                        <LineChart
                                            data={dashboardData.chartData}
                                            margin={{
                                                top: 10,
                                                right: 20,
                                                left: 0,
                                                bottom: 5,
                                            }}
                                        >

                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                vertical={false}
                                                stroke="#e8edf5"
                                            />

                                            <XAxis
                                                dataKey="date"
                                                tick={{ fontSize: 10 }}
                                                axisLine={false}
                                                tickLine={false}
                                                minTickGap={20}
                                            />

                                            <YAxis
                                                allowDecimals={false}
                                                tick={{ fontSize: 10 }}
                                                axisLine={false}
                                                tickLine={false}
                                            />

                                            <Tooltip
                                                contentStyle={{
                                                    borderRadius: "10px",
                                                    border: "1px solid #e8edf5",
                                                }}
                                            />

                                            <Legend
                                                verticalAlign="top"
                                                height={35}
                                            />

                                            <Line
                                                type="monotone"
                                                dataKey="messages"
                                                name="Messages"
                                                stroke="#0caf77"
                                                strokeWidth={2.5}
                                                dot={false}
                                                activeDot={{ r: 5 }}
                                            />

                                            <Line
                                                type="monotone"
                                                dataKey="devis"
                                                name="Devis"
                                                stroke="#7029dc"
                                                strokeWidth={2.5}
                                                dot={false}
                                                activeDot={{ r: 5 }}
                                            />

                                        </LineChart>

                                    </ResponsiveContainer>

                                ) : (

                                    <div className="chart-empty-state">

                                        <TrendingUp size={35} />

                                        <p>
                                            Aucune donnée statistique disponible.
                                        </p>

                                        <span>
                                            Les statistiques des messages et des
                                            devis apparaîtront ici.
                                        </span>

                                    </div>

                                )}

                            </div>

                        </div>

                        {/* RÉPARTITION */}

                        <div className="dashboard-panel distribution-panel">

                            <div className="panel-header">

                                <h3>
                                    <ChartNoAxesCombined size={20} />
                                    Répartition réelle
                                </h3>

                            </div>

                            <div className="distribution-content">

                                {dashboardData.distribution.length > 0 ? (

                                    <>

                                        <div className="pie-container">

                                            <ResponsiveContainer
                                                width="100%"
                                                height="100%"
                                            >

                                                <PieChart>

                                                    <Pie
                                                        data={dashboardData.distribution}
                                                        dataKey="value"
                                                        nameKey="name"
                                                        cx="50%"
                                                        cy="50%"
                                                        innerRadius="58%"
                                                        outerRadius="88%"
                                                        paddingAngle={3}
                                                    >

                                                        {dashboardData.distribution.map(
                                                            (item) => (

                                                                <Cell
                                                                    key={item.name}
                                                                    fill={item.color}
                                                                />

                                                            )
                                                        )}

                                                    </Pie>

                                                    <Tooltip />

                                                </PieChart>

                                            </ResponsiveContainer>

                                            <div className="pie-center">

                                                <strong>
                                                    {distributionTotal}
                                                </strong>

                                                <span>Total</span>

                                            </div>

                                        </div>

                                        <div className="distribution-legend">

                                            {dashboardData.distribution.map((item) => (

                                                <div key={item.name}>

                                                    <span
                                                        className="legend-dot"
                                                        style={{
                                                            background: item.color,
                                                        }}
                                                    />

                                                    <p>
                                                        {item.name}

                                                        <strong>
                                                            {item.percent}%
                                                        </strong>
                                                    </p>

                                                </div>

                                            ))}

                                        </div>

                                    </>

                                ) : (

                                    <p className="empty-table">
                                        Aucune donnée disponible pour établir
                                        la répartition.
                                    </p>

                                )}

                            </div>

                        </div>

                    </section>

                    {/* =================================
                        TABLEAUX
                    ================================= */}

                    <section className="dashboard-bottom">

                        {/* MESSAGES RÉCENTS */}

                        <div className="dashboard-panel table-panel">

                            <div className="panel-header">

                                <h3>
                                    <MessageCircle size={20} />
                                    Messages de contact récents
                                </h3>

                                <Link
                                    to="/admin/messages"
                                    className="panel-link"
                                >
                                    Voir tout →
                                </Link>

                            </div>

                            <div className="table-responsive">

                                <table className="dashboard-table">

                                    <thead>

                                        <tr>
                                            <th>#</th>
                                            <th>Nom</th>
                                            <th>Sujet</th>
                                            <th>Date</th>
                                            <th>Statut</th>
                                            <th>Action</th>
                                        </tr>

                                    </thead>

                                    <tbody>

                                        {dashboardData.recentMessages.length > 0 ? (

                                            dashboardData.recentMessages.map((message) => (

                                                <tr key={message.id}>

                                                    <td>{message.id}</td>

                                                    <td>{message.nom}</td>

                                                    <td>
                                                        {message.sujet ||
                                                            message.objet ||
                                                            message.subject ||
                                                            "—"}
                                                    </td>

                                                    <td>
                                                        {formatDate(message.date)}
                                                    </td>

                                                    <td>

                                                        <span
                                                            className={`table-status ${getStatusClass(
                                                                message.statut
                                                            )}`}
                                                        >
                                                            {message.statut || "—"}
                                                        </span>

                                                    </td>

                                                    <td>

                                                        <Link
                                                            to="/admin/messages"
                                                            className="table-action"
                                                            title="Voir le message"
                                                        >
                                                            <Eye size={15} />
                                                        </Link>

                                                    </td>

                                                </tr>

                                            ))

                                        ) : (

                                            <tr>
                                                <td colSpan="6" className="empty-table">
                                                    Aucun message récent disponible.
                                                </td>
                                            </tr>

                                        )}

                                    </tbody>

                                </table>

                            </div>

                        </div>

                        {/* DEVIS RÉCENTS */}

                        <div className="dashboard-panel table-panel">

                            <div className="panel-header">

                                <h3>
                                    <FileText size={20} />
                                    Demandes de devis récentes
                                </h3>

                                <Link
                                    to="/admin/devis"
                                    className="panel-link"
                                >
                                    Voir tout →
                                </Link>

                            </div>

                            <div className="table-responsive">

                                <table className="dashboard-table">

                                    <thead>

                                        <tr>
                                            <th>#</th>
                                            <th>Nom</th>
                                            <th>Service</th>
                                            <th>Date</th>
                                            <th>Statut</th>
                                            <th>Action</th>
                                        </tr>

                                    </thead>

                                    <tbody>

                                        {dashboardData.recentDevis.length > 0 ? (

                                            dashboardData.recentDevis.map((devis) => (

                                                <tr key={devis.id}>

                                                    <td>{devis.id}</td>

                                                    <td>{devis.nom}</td>

                                                    <td>
                                                        {devis.service ||
                                                            devis.type_service ||
                                                            devis.type ||
                                                            "—"}
                                                    </td>

                                                    <td>
                                                        {formatDate(devis.date)}
                                                    </td>

                                                    <td>

                                                        <span
                                                            className={`table-status ${getStatusClass(
                                                                devis.statut
                                                            )}`}
                                                        >
                                                            {devis.statut || "—"}
                                                        </span>

                                                    </td>

                                                    <td>

                                                        <Link
                                                            to="/admin/devis"
                                                            className="table-action"
                                                            title="Voir le devis"
                                                        >
                                                            <Eye size={15} />
                                                        </Link>

                                                    </td>

                                                </tr>

                                            ))

                                        ) : (

                                            <tr>
                                                <td colSpan="6" className="empty-table">
                                                    Aucune demande de devis récente disponible.
                                                </td>
                                            </tr>

                                        )}

                                    </tbody>

                                </table>

                            </div>

                        </div>

                        {/* RACCOURCIS */}

                        <div className="dashboard-panel shortcuts-panel">

                            <div className="panel-header">

                                <h3>
                                    <TrendingUp size={20} />
                                    Raccourcis rapides
                                </h3>

                            </div>

                            <div className="shortcuts-grid">

                                {shortcuts.map((shortcut) => {

                                    const Icon = shortcut.icon;

                                    return (

                                        <Link
                                            to={shortcut.link}
                                            className={`shortcut-item ${shortcut.color}`}
                                            key={shortcut.title}
                                        >

                                            <Icon size={25} />

                                            <span>{shortcut.title}</span>

                                        </Link>

                                    );

                                })}

                            </div>

                        </div>

                    </section>

                    {/* =================================
                        PIED DE PAGE
                    ================================= */}

                    <footer className="dashboard-footer">

                        <p>
                            © {new Date().getFullYear()} Broslain Tech.
                            Tous droits réservés.
                        </p>

                        <button
                            className="refresh-button"
                            onClick={fetchDashboard}
                            disabled={loading}
                        >

                            <RefreshCw size={15} />

                            {loading
                                ? "Chargement..."
                                : "Actualiser"}

                        </button>

                    </footer>

                </div>

            </main>

        </div>
    );
}

export default Dashboard;