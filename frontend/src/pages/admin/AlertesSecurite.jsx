
import React, { useCallback, useEffect, useMemo, useState } from "react";

import {
    ShieldAlert,
    ShieldCheck,
    AlertTriangle,
    AlertCircle,
    Clock,
    Search,
    RefreshCw,
    CheckCircle,
    XCircle,
    Eye,
    Filter,
    Globe,
    User,
    Calendar,
    Activity,
    LoaderCircle
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import "./AlertesSecurite.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AlertesSecurite() {
    const [alerts, setAlerts] = useState([]);

    const [statistics, setStatistics] = useState({
        total: 0,
        nouvelles: 0,
        en_cours: 0,
        resolues: 0,
        ignorees: 0,
        critiques: 0,
        elevees: 0
    });

    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState(null);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [severityFilter, setSeverityFilter] = useState("");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [selectedAlert, setSelectedAlert] = useState(null);

    const token = localStorage.getItem("token");

    // ==================================================
    // AUTHENTIFICATION
    // ==================================================

    const getHeaders = () => ({
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
    });

    // ==================================================
    // CHARGEMENT DES ALERTES
    // ==================================================

    const fetchAlerts = useCallback(async () => {
        if (!token) {
            window.location.href = "/admin/login";
            return;
        }

        try {
            setLoading(true);
            setError("");

            const params = new URLSearchParams({
                limit: "100",
                offset: "0"
            });

            if (statusFilter) {
                params.append("statut", statusFilter);
            }

            if (severityFilter) {
                params.append("severity", severityFilter);
            }

            const [alertsResponse, statsResponse] = await Promise.all([
                fetch(
                    `${API_URL}/api/admin/security-alerts?${params}`,
                    { headers: getHeaders() }
                ),
                fetch(
                    `${API_URL}/api/admin/security-alerts/statistics`,
                    { headers: getHeaders() }
                )
            ]);

            if (
                [401, 403].includes(alertsResponse.status) ||
                [401, 403].includes(statsResponse.status)
            ) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");

                window.location.href = "/admin/login";
                return;
            }

            const alertsData = await alertsResponse.json();
            const statsData = await statsResponse.json();

            if (!alertsResponse.ok || !alertsData.success) {
                throw new Error(
                    alertsData.message || "Erreur de chargement des alertes."
                );
            }

            if (!statsResponse.ok || !statsData.success) {
                throw new Error(
                    statsData.message || "Erreur de chargement des statistiques."
                );
            }

            setAlerts(alertsData.alerts || []);

            setStatistics({
                total: Number(statsData.statistics?.total || 0),
                nouvelles: Number(statsData.statistics?.nouvelles || 0),
                en_cours: Number(statsData.statistics?.en_cours || 0),
                resolues: Number(statsData.statistics?.resolues || 0),
                ignorees: Number(statsData.statistics?.ignorees || 0),
                critiques: Number(statsData.statistics?.critiques || 0),
                elevees: Number(statsData.statistics?.elevees || 0)
            });

        } catch (err) {
            console.error("Erreur alertes :", err);
            setError(err.message || "Impossible de charger les alertes.");
        } finally {
            setLoading(false);
        }
    }, [token, statusFilter, severityFilter]);

    useEffect(() => {
        fetchAlerts();
    }, [fetchAlerts]);

    // ==================================================
    // MODIFICATION DU STATUT
    // ==================================================

    const updateStatus = async (id, statut) => {
        try {
            setUpdatingId(id);
            setError("");
            setSuccess("");

            const response = await fetch(
                `${API_URL}/api/admin/security-alerts/${id}/status`,
                {
                    method: "PATCH",
                    headers: getHeaders(),
                    body: JSON.stringify({ statut })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Impossible de modifier cette alerte."
                );
            }

            setSuccess(data.message);
            setSelectedAlert(null);

            await fetchAlerts();

        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            setUpdatingId(null);
        }
    };

    // ==================================================
    // RECHERCHE
    // ==================================================

    const filteredAlerts = useMemo(() => {
        const value = search.toLowerCase().trim();

        if (!value) return alerts;

        return alerts.filter((alert) => {
            const fullName =
                `${alert.prenom || ""} ${alert.nom || ""}`.toLowerCase();

            return (
                (alert.email || "").toLowerCase().includes(value) ||
                (alert.ip_address || "").toLowerCase().includes(value) ||
                (alert.type || "").toLowerCase().includes(value) ||
                (alert.message || "").toLowerCase().includes(value) ||
                fullName.includes(value)
            );
        });
    }, [alerts, search]);

    // ==================================================
    // FORMATAGE
    // ==================================================

    const formatDate = (date) => {
        if (!date) return "Non disponible";

        return new Date(date).toLocaleString("fr-FR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    const getSeverityLabel = (severity) => {
        const labels = {
            critique: "Critique",
            elevee: "Élevée",
            moyenne: "Moyenne",
            faible: "Faible"
        };

        return labels[severity] || severity;
    };

    const getStatusLabel = (status) => {
        const labels = {
            nouvelle: "Nouvelle",
            en_cours: "En cours",
            resolue: "Résolue",
            ignoree: "Ignorée"
        };

        return labels[status] || status;
    };

    // ==================================================
    // STATISTIQUES
    // ==================================================

    const statCards = [
        {
            title: "Total des alertes",
            value: statistics.total,
            icon: ShieldAlert,
            color: "blue"
        },
        {
            title: "Alertes nouvelles",
            value: statistics.nouvelles,
            icon: AlertCircle,
            color: "orange"
        },
        {
            title: "Alertes critiques",
            value: statistics.critiques,
            icon: AlertTriangle,
            color: "red"
        },
        {
            title: "En cours",
            value: statistics.en_cours,
            icon: Clock,
            color: "purple"
        },
        {
            title: "Résolues",
            value: statistics.resolues,
            icon: ShieldCheck,
            color: "green"
        },
        {
            title: "Alertes ignorées",
            value: statistics.ignorees,
            icon: XCircle,
            color: "gray"
        }
    ];

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <div className="admin-layout security-layout">

            <Sidebar />

            <main className="admin-main security-admin-main">

                <AdminHeader title="Alertes de sécurité" />

                <div className="security-page">

                    {/* BANNIÈRE */}

                    <section className="security-banner">

                        <div className="security-banner-content">

                            <span className="security-banner-label">
                                <ShieldCheck size={15} />
                                CENTRE DE SÉCURITÉ
                            </span>

                            <h1>Alertes de sécurité</h1>

                            <p>
                                Surveillez les activités suspectes et
                                protégez votre plateforme Broslain Tech.
                            </p>

                        </div>

                        <div className="security-banner-icon">
                            <ShieldAlert size={65} />
                        </div>

                    </section>

                    {/* MESSAGES */}

                    {error && (
                        <div className="security-message error">
                            <AlertCircle size={19} />
                            <span>{error}</span>

                            <button onClick={() => setError("")}>
                                ×
                            </button>
                        </div>
                    )}

                    {success && (
                        <div className="security-message success">
                            <CheckCircle size={19} />
                            <span>{success}</span>

                            <button onClick={() => setSuccess("")}>
                                ×
                            </button>
                        </div>
                    )}

                    {/* STATISTIQUES */}

                    <section className="security-stats">

                        {statCards.map((item, index) => {
                            const Icon = item.icon;

                            return (
                                <div
                                    className="security-stat-card"
                                    key={index}
                                >
                                    <div className={`security-stat-icon ${item.color}`}>
                                        <Icon size={23} />
                                    </div>

                                    <div className="security-stat-info">
                                        <p>{item.title}</p>
                                        <h2>{item.value}</h2>
                                    </div>
                                </div>
                            );
                        })}

                    </section>

                    {/* TABLEAU */}

                    <section className="security-table-container">

                        <div className="security-table-header">

                            <div>
                                <h2>
                                    <Activity size={21} />
                                    Surveillance des alertes
                                </h2>

                                <p>
                                    Gestion et suivi des événements de sécurité.
                                </p>
                            </div>

                            <button
                                className="security-refresh-btn"
                                onClick={fetchAlerts}
                                disabled={loading}
                            >
                                <RefreshCw
                                    size={17}
                                    className={loading ? "spinning" : ""}
                                />
                                Actualiser
                            </button>

                        </div>

                        {/* FILTRES */}

                        <div className="security-filters">

                            <div className="security-search">
                                <Search size={19} />

                                <input
                                    type="text"
                                    placeholder="Rechercher email, IP, utilisateur..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>

                            <div className="security-filter-select">
                                <Filter size={17} />

                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                >
                                    <option value="">Tous les statuts</option>
                                    <option value="nouvelle">Nouvelles</option>
                                    <option value="en_cours">En cours</option>
                                    <option value="resolue">Résolues</option>
                                    <option value="ignoree">Ignorées</option>
                                </select>
                            </div>

                            <div className="security-filter-select">
                                <AlertTriangle size={17} />

                                <select
                                    value={severityFilter}
                                    onChange={(e) => setSeverityFilter(e.target.value)}
                                >
                                    <option value="">Toutes les gravités</option>
                                    <option value="critique">Critique</option>
                                    <option value="elevee">Élevée</option>
                                    <option value="moyenne">Moyenne</option>
                                    <option value="faible">Faible</option>
                                </select>
                            </div>

                        </div>

                        {/* CONTENU */}

                        {loading ? (

                            <div className="security-loading">
                                <LoaderCircle className="spinning" size={35} />
                                <p>Chargement des alertes...</p>
                            </div>

                        ) : filteredAlerts.length === 0 ? (

                            <div className="security-empty">
                                <ShieldCheck size={55} />

                                <h3>Aucune alerte trouvée</h3>

                                <p>
                                    Aucune alerte ne correspond aux critères sélectionnés.
                                </p>
                            </div>

                        ) : (

                            <div className="security-table-wrapper">

                                <table className="security-table">

                                    <thead>
                                        <tr>
                                            <th>Événement</th>
                                            <th>Utilisateur</th>
                                            <th>Adresse IP</th>
                                            <th>Gravité</th>
                                            <th>Statut</th>
                                            <th>Date</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>

                                    <tbody>

                                        {filteredAlerts.map((alert) => (

                                            <tr key={alert.id}>

                                                <td>
                                                    <div className="security-event">
                                                        <strong>
                                                            {alert.type?.replaceAll("_", " ")}
                                                        </strong>

                                                        <span>
                                                            {alert.message}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="security-user">
                                                        <User size={17} />
                                                        <span>
                                                            {alert.email || "Inconnu"}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="security-ip">
                                                        <Globe size={16} />
                                                        {alert.ip_address || "Inconnue"}
                                                    </div>
                                                </td>

                                                <td>
                                                    <span className={`security-severity ${alert.severity}`}>
                                                        {getSeverityLabel(alert.severity)}
                                                    </span>
                                                </td>

                                                <td>
                                                    <span className={`security-status ${alert.statut}`}>
                                                        {getStatusLabel(alert.statut)}
                                                    </span>
                                                </td>

                                                <td>
                                                    <div className="security-date">
                                                        <Calendar size={15} />
                                                        {formatDate(alert.created_at)}
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="security-actions">

                                                        <button
                                                            title="Voir les détails"
                                                            className="security-action view"
                                                            onClick={() => setSelectedAlert(alert)}
                                                        >
                                                            <Eye size={17} />
                                                        </button>

                                                        {alert.statut !== "resolue" && (
                                                            <button
                                                                title="Résoudre"
                                                                className="security-action resolve"
                                                                disabled={updatingId === alert.id}
                                                                onClick={() => updateStatus(alert.id, "resolue")}
                                                            >
                                                                <CheckCircle size={17} />
                                                            </button>
                                                        )}

                                                        {alert.statut === "nouvelle" && (
                                                            <button
                                                                title="Prendre en charge"
                                                                className="security-action progress"
                                                                disabled={updatingId === alert.id}
                                                                onClick={() => updateStatus(alert.id, "en_cours")}
                                                            >
                                                                <Clock size={17} />
                                                            </button>
                                                        )}

                                                        {alert.statut !== "ignoree" && (
                                                            <button
                                                                title="Ignorer"
                                                                className="security-action ignore"
                                                                disabled={updatingId === alert.id}
                                                                onClick={() => updateStatus(alert.id, "ignoree")}
                                                            >
                                                                <XCircle size={17} />
                                                            </button>
                                                        )}

                                                    </div>
                                                </td>

                                            </tr>

                                        ))}

                                    </tbody>

                                </table>

                            </div>

                        )}

                        <div className="security-table-footer">
                            <span>
                                {filteredAlerts.length} alerte(s) affichée(s)
                            </span>
                        </div>

                    </section>

                </div>

            </main>

            {/* MODALE DÉTAILS */}

            {selectedAlert && (

                <div
                    className="security-modal-overlay"
                    onClick={() => setSelectedAlert(null)}
                >

                    <div
                        className="security-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <div className="security-modal-header">

                            <h2>
                                <ShieldAlert size={22} />
                                Détails de l'alerte
                            </h2>

                            <button onClick={() => setSelectedAlert(null)}>
                                ×
                            </button>

                        </div>

                        <div className="security-modal-body">

                            <div>
                                <label>Identifiant</label>
                                <strong>#{selectedAlert.id}</strong>
                            </div>

                            <div>
                                <label>Type d'événement</label>
                                <strong>{selectedAlert.type}</strong>
                            </div>

                            <div>
                                <label>Email</label>
                                <strong>{selectedAlert.email || "Inconnu"}</strong>
                            </div>

                            <div>
                                <label>Adresse IP</label>
                                <strong>{selectedAlert.ip_address || "Inconnue"}</strong>
                            </div>

                            <div>
                                <label>Gravité</label>
                                <strong>
                                    {getSeverityLabel(selectedAlert.severity)}
                                </strong>
                            </div>

                            <div>
                                <label>Statut</label>
                                <strong>
                                    {getStatusLabel(selectedAlert.statut)}
                                </strong>
                            </div>

                            <div>
                                <label>Date de création</label>
                                <strong>{formatDate(selectedAlert.created_at)}</strong>
                            </div>

                            <div>
                                <label>Date de résolution</label>
                                <strong>{formatDate(selectedAlert.resolved_at)}</strong>
                            </div>

                            <div className="security-modal-message">
                                <label>Description</label>
                                <p>{selectedAlert.message}</p>
                            </div>

                        </div>

                        <div className="security-modal-actions">

                            {selectedAlert.statut === "nouvelle" && (
                                <button
                                    disabled={updatingId === selectedAlert.id}
                                    onClick={() => updateStatus(selectedAlert.id, "en_cours")}
                                >
                                    <Clock size={17} />
                                    Prendre en charge
                                </button>
                            )}

                            {selectedAlert.statut !== "resolue" && (
                                <button
                                    className="resolve-btn"
                                    disabled={updatingId === selectedAlert.id}
                                    onClick={() => updateStatus(selectedAlert.id, "resolue")}
                                >
                                    <CheckCircle size={17} />
                                    Résoudre
                                </button>
                            )}

                            {selectedAlert.statut !== "ignoree" && (
                                <button
                                    className="ignore-btn"
                                    disabled={updatingId === selectedAlert.id}
                                    onClick={() => updateStatus(selectedAlert.id, "ignoree")}
                                >
                                    <XCircle size={17} />
                                    Ignorer
                                </button>
                            )}

                        </div>

                    </div>

                </div>

            )}

        </div>
    );
}