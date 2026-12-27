
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState
} from "react";

import {
    Activity,
    RefreshCw,
    Search,
    ShieldCheck,
    ShieldAlert,
    CalendarDays,
    Clock,
    Globe,
    Monitor,
    CheckCircle,
    XCircle,
    ChevronLeft,
    ChevronRight,
    Loader2,
    AlertCircle
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import "./HistoriqueConnexions.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

const PAGE_SIZE = 50;

export default function HistoriqueConnexions() {

    const [history, setHistory] = useState([]);

    const [statistics, setStatistics] = useState({
        total: 0,
        connexions_reussies: 0,
        connexions_echouees: 0,
        tentatives_aujourd_hui: 0
    });

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("tous");

    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(false);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    // ==================================================
    // AUTHENTIFICATION
    // ==================================================

    const getToken = () => localStorage.getItem("token");

    const handleUnauthorized = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        window.location.href = "/admin/login";
    };

    // ==================================================
    // CHARGEMENT HISTORIQUE
    // ==================================================

    const fetchHistory = useCallback(async (currentOffset = 0) => {

        try {

            const token = getToken();

            if (!token) {
                handleUnauthorized();
                return;
            }

            setError("");

            const response = await fetch(
                `${API_URL}/api/admin/login-history?limit=${PAGE_SIZE}&offset=${currentOffset}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.status === 401 || response.status === 403) {
                handleUnauthorized();
                return;
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Impossible de récupérer l'historique."
                );
            }

            setHistory(
                Array.isArray(data.history) ? data.history : []
            );

            setHasMore(Boolean(data.pagination?.hasMore));

        } catch (err) {

            console.error("Erreur historique :", err);

            setError(
                err.message || "Erreur de chargement de l'historique."
            );

        } finally {

            setLoading(false);
            setRefreshing(false);

        }

    }, []);

    // ==================================================
    // CHARGEMENT STATISTIQUES
    // ==================================================

    const fetchStatistics = useCallback(async () => {

        try {

            const token = getToken();

            if (!token) return;

            const response = await fetch(
                `${API_URL}/api/admin/login-history/statistics`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.status === 401 || response.status === 403) {
                handleUnauthorized();
                return;
            }

            const data = await response.json();

            if (data.success && data.statistics) {
                setStatistics(data.statistics);
            }

        } catch (err) {

            console.error("Erreur statistiques :", err);

        }

    }, []);

    // ==================================================
    // CHARGEMENT INITIAL
    // ==================================================

    useEffect(() => {

        fetchHistory(0);
        fetchStatistics();

    }, [fetchHistory, fetchStatistics]);

    // ==================================================
    // ACTUALISATION
    // ==================================================

    const handleRefresh = () => {

        setRefreshing(true);
        setLoading(true);
        setError("");
        setOffset(0);

        fetchHistory(0);
        fetchStatistics();

    };

    // ==================================================
    // RECHERCHE ET FILTRES
    // ==================================================

    const filteredHistory = useMemo(() => {

        return history.filter((item) => {

            const searchText = search.toLowerCase().trim();

            const fullName =
                `${item.prenom || ""} ${item.nom || ""}`.toLowerCase();

            const matchesSearch =
                !searchText ||
                String(item.email || "").toLowerCase().includes(searchText) ||
                fullName.includes(searchText) ||
                String(item.ip_address || "").toLowerCase().includes(searchText) ||
                String(item.motif || "").toLowerCase().includes(searchText);

            const matchesStatus =
                statusFilter === "tous" ||
                item.statut === statusFilter;

            return matchesSearch && matchesStatus;

        });

    }, [history, search, statusFilter]);

    // ==================================================
    // PAGINATION
    // ==================================================

    const nextPage = () => {

        if (!hasMore || loading) return;

        const newOffset = offset + PAGE_SIZE;

        setOffset(newOffset);
        setLoading(true);

        fetchHistory(newOffset);

    };

    const previousPage = () => {

        if (offset <= 0 || loading) return;

        const newOffset = Math.max(0, offset - PAGE_SIZE);

        setOffset(newOffset);
        setLoading(true);

        fetchHistory(newOffset);

    };

    // ==================================================
    // FORMATAGE DES DATES
    // ==================================================

    const formatDate = (date) => {

        if (!date) return "Date inconnue";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Date invalide";
        }

        return parsedDate.toLocaleDateString("fr-FR", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });

    };

    const formatTime = (date) => {

        if (!date) return "--:--";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "--:--";
        }

        return parsedDate.toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        });

    };

    // ==================================================
    // NAVIGATEUR
    // ==================================================

    const getBrowser = (userAgent) => {

        if (!userAgent) return "Inconnu";

        const ua = userAgent.toLowerCase();

        if (ua.includes("edg/")) return "Microsoft Edge";

        if (ua.includes("opr/") || ua.includes("opera")) {
            return "Opera";
        }

        if (ua.includes("firefox/")) return "Firefox";

        if (ua.includes("chrome/") && !ua.includes("chromium")) {
            return "Google Chrome";
        }

        if (ua.includes("safari/") && !ua.includes("chrome/")) {
            return "Safari";
        }

        return "Autre navigateur";

    };

    // ==================================================
    // APPAREIL
    // ==================================================

    const getDevice = (userAgent) => {

        if (!userAgent) return "Inconnu";

        const ua = userAgent.toLowerCase();

        if (/android|iphone|ipad|ipod|mobile/.test(ua)) {
            return "Mobile / Tablette";
        }

        if (/windows|macintosh|linux/.test(ua)) {
            return "Ordinateur";
        }

        return "Appareil inconnu";

    };

    // ==================================================
    // STATISTIQUES
    // ==================================================

    const statCards = [
        {
            title: "Total des tentatives",
            value: statistics.total,
            subtitle: "Historique enregistré",
            icon: Activity,
            color: "blue"
        },
        {
            title: "Connexions réussies",
            value: statistics.connexions_reussies,
            subtitle: "Authentifications validées",
            icon: CheckCircle,
            color: "green"
        },
        {
            title: "Connexions échouées",
            value: statistics.connexions_echouees,
            subtitle: "Tentatives refusées",
            icon: ShieldAlert,
            color: "red"
        },
        {
            title: "Aujourd'hui",
            value: statistics.tentatives_aujourd_hui,
            subtitle: "Tentatives du jour",
            icon: CalendarDays,
            color: "orange"
        }
    ];

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (

        <div className="admin-layout history-layout">

            <Sidebar />

            <main className="admin-main history-admin-main">

                <AdminHeader title="Historique des connexions" />

                <div className="history-page">

                    {/* BANNIÈRE */}

                    <section className="history-banner">

                        <div className="history-banner-text">

                            <span className="history-eyebrow">
                                <ShieldCheck size={15} />
                                SÉCURITÉ ET SURVEILLANCE
                            </span>

                            <h1>
                                Historique des connexions
                            </h1>

                            <p>
                                Surveillez les activités de connexion
                                et identifiez les tentatives suspectes
                                sur Broslain Tech.
                            </p>

                        </div>

                        <div className="history-banner-icon">
                            <Activity size={62} />
                        </div>

                    </section>

                    {/* STATISTIQUES */}

                    <section className="history-stats">

                        {statCards.map((item, index) => {

                            const Icon = item.icon;

                            return (

                                <div
                                    className="history-stat-card"
                                    key={index}
                                >

                                    <div className={`history-stat-icon ${item.color}`}>
                                        <Icon size={24} />
                                    </div>

                                    <div className="history-stat-info">

                                        <span>{item.title}</span>

                                        <h2>
                                            {Number(item.value || 0).toLocaleString("fr-FR")}
                                        </h2>

                                        <small>{item.subtitle}</small>

                                    </div>

                                </div>

                            );

                        })}

                    </section>

                    {/* TABLEAU */}

                    <section className="history-table-section">

                        {/* EN-TÊTE */}

                        <div className="history-table-header">

                            <div>

                                <h2>
                                    <Activity size={21} />
                                    Activités récentes
                                </h2>

                                <p>
                                    Consultez les dernières tentatives
                                    de connexion à la plateforme.
                                </p>

                            </div>

                            <button
                                className="history-refresh-button"
                                onClick={handleRefresh}
                                disabled={refreshing || loading}
                            >

                                <RefreshCw
                                    size={17}
                                    className={refreshing ? "history-spin" : ""}
                                />

                                Actualiser

                            </button>

                        </div>

                        {/* FILTRES */}

                        <div className="history-filters">

                            <div className="history-search">

                                <Search size={18} />

                                <input
                                    type="text"
                                    placeholder="Rechercher par email, nom ou IP..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />

                            </div>

                            <div className="history-filter-select">

                                <Activity size={17} />

                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                >

                                    <option value="tous">
                                        Tous les statuts
                                    </option>

                                    <option value="reussie">
                                        Connexions réussies
                                    </option>

                                    <option value="echouee">
                                        Connexions échouées
                                    </option>

                                </select>

                            </div>

                        </div>

                        {/* ERREUR */}

                        {error && (

                            <div className="history-error">

                                <AlertCircle size={19} />

                                <span>{error}</span>

                                <button onClick={() => setError("")}>
                                    ×
                                </button>

                            </div>

                        )}

                        {/* CHARGEMENT */}

                        {loading ? (

                            <div className="history-loading">

                                <Loader2
                                    className="history-spin"
                                    size={36}
                                />

                                <p>
                                    Chargement de l'historique...
                                </p>

                            </div>

                        ) : (

                            <>

                                {/* TABLEAU */}

                                <div className="history-table-wrapper">

                                    <table className="history-table">

                                        <thead>

                                            <tr>
                                                <th>Utilisateur</th>
                                                <th>Adresse IP</th>
                                                <th>Navigateur</th>
                                                <th>Appareil</th>
                                                <th>Statut</th>
                                                <th>Motif</th>
                                                <th>Date</th>
                                            </tr>

                                        </thead>

                                        <tbody>

                                            {filteredHistory.length > 0 ? (

                                                filteredHistory.map((item) => (

                                                    <tr key={item.id}>

                                                        {/* UTILISATEUR */}

                                                        <td>

                                                            <div className="history-user">

                                                                <div className="history-avatar">

                                                                    {(
                                                                        item.prenom?.[0] ||
                                                                        item.email?.[0] ||
                                                                        "U"
                                                                    ).toUpperCase()}

                                                                </div>

                                                                <div className="history-user-info">

                                                                    <strong>
                                                                        {item.prenom || item.nom
                                                                            ? `${item.prenom || ""} ${item.nom || ""}`.trim()
                                                                            : "Utilisateur inconnu"}
                                                                    </strong>

                                                                    <small>
                                                                        {item.email || "Email inconnu"}
                                                                    </small>

                                                                </div>

                                                            </div>

                                                        </td>

                                                        {/* IP */}

                                                        <td>

                                                            <div className="history-ip">

                                                                <Globe size={15} />

                                                                {item.ip_address || "Inconnue"}

                                                            </div>

                                                        </td>

                                                        {/* NAVIGATEUR */}

                                                        <td>

                                                            <span className="history-browser">
                                                                {getBrowser(item.user_agent)}
                                                            </span>

                                                        </td>

                                                        {/* APPAREIL */}

                                                        <td>

                                                            <div className="history-device">

                                                                <Monitor size={15} />

                                                                {getDevice(item.user_agent)}

                                                            </div>

                                                        </td>

                                                        {/* STATUT */}

                                                        <td>

                                                            {item.statut === "reussie" ? (

                                                                <span className="history-status success">
                                                                    <CheckCircle size={14} />
                                                                    Réussie
                                                                </span>

                                                            ) : (

                                                                <span className="history-status failed">
                                                                    <XCircle size={14} />
                                                                    Échouée
                                                                </span>

                                                            )}

                                                        </td>

                                                        {/* MOTIF */}

                                                        <td>

                                                            <span
                                                                className="history-reason"
                                                                title={item.motif || ""}
                                                            >
                                                                {item.motif || "Aucun motif"}
                                                            </span>

                                                        </td>

                                                        {/* DATE */}

                                                        <td>

                                                            <div className="history-date">

                                                                <strong>
                                                                    {formatDate(item.created_at)}
                                                                </strong>

                                                                <small>
                                                                    <Clock size={12} />
                                                                    {formatTime(item.created_at)}
                                                                </small>

                                                            </div>

                                                        </td>

                                                    </tr>

                                                ))

                                            ) : (

                                                <tr>

                                                    <td colSpan="7">

                                                        <div className="history-empty">

                                                            <ShieldCheck size={45} />

                                                            <h3>
                                                                Aucune connexion trouvée
                                                            </h3>

                                                            <p>
                                                                Aucun résultat ne correspond
                                                                aux critères de recherche.
                                                            </p>

                                                        </div>

                                                    </td>

                                                </tr>

                                            )}

                                        </tbody>

                                    </table>

                                </div>

                            </>

                        )}

                        {/* PAGINATION */}

                        <div className="history-pagination">

                            <span>
                                {history.length > 0
                                    ? `${offset + 1} à ${offset + history.length}`
                                    : "0 résultat"}
                            </span>

                            <div>

                                <button
                                    onClick={previousPage}
                                    disabled={offset === 0 || loading}
                                >
                                    <ChevronLeft size={17} />
                                    Précédent
                                </button>

                                <button
                                    onClick={nextPage}
                                    disabled={!hasMore || loading}
                                >
                                    Suivant
                                    <ChevronRight size={17} />
                                </button>

                            </div>

                        </div>

                    </section>

                    {/* INFORMATION SÉCURITÉ */}

                    <section className="history-security-info">

                        <div className="history-security-icon">
                            <ShieldCheck size={27} />
                        </div>

                        <div>

                            <h3>
                                Surveillance de la sécurité
                            </h3>

                            <p>
                                Les tentatives de connexion sont enregistrées
                                pour faciliter la détection des activités
                                inhabituelles et renforcer la sécurité
                                de Broslain Tech.
                            </p>

                        </div>

                    </section>

                </div>

            </main>

        </div>

    );

}
