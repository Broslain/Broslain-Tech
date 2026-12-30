import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    ShieldCheck,
    Monitor,
    Smartphone,
    Clock,
    RefreshCw,
    LogOut,
    AlertTriangle,
    CheckCircle,
    XCircle,
    Loader2,
    Calendar,
    LockKeyhole
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import { API_ORIGIN as API_URL } from "../../config/api";

import "./AdminSecurite.css";



export default function AdminSecurite() {
    const navigate = useNavigate();

    const [sessions, setSessions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [actionId, setActionId] = useState(null);
    const [confirmAll, setConfirmAll] = useState(false);

    const token = localStorage.getItem("adminToken");

    // ==================================================
    // CHARGER LES SESSIONS
    // ==================================================

    const loadSessions = useCallback(async (silent = false) => {
        if (!token) {
            navigate("/admin/login", { replace: true });
            return;
        }

        try {
            if (silent) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const response = await fetch(`${API_URL}/api/auth/sessions`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (response.status === 401) {
                localStorage.removeItem("adminToken");
                localStorage.removeItem("adminUser");

                navigate("/admin/login", { replace: true });
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Impossible de charger les sessions.");
            }

            setSessions(data.sessions || []);

        } catch (err) {
            console.error("Erreur sessions :", err);
            setError(err.message || "Une erreur est survenue.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [navigate, token]);

    useEffect(() => {
        loadSessions();
    }, [loadSessions]);

    // ==================================================
    // DÉCONNECTER UNE SESSION
    // ==================================================

    const revokeSession = async (session) => {
        const confirmed = window.confirm(
            session.is_current
                ? "Attention : tu vas déconnecter cette session. Continuer ?"
                : "Veux-tu vraiment déconnecter cet appareil ?"
        );

        if (!confirmed) return;

        try {
            setActionId(session.id);
            setError("");
            setSuccess("");

            const response = await fetch(
                `${API_URL}/api/auth/sessions/${session.id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Impossible de déconnecter cette session.");
            }

            if (session.is_current) {
                localStorage.removeItem("adminToken");
                localStorage.removeItem("adminUser");

                navigate("/admin/login", { replace: true });
                return;
            }

            setSuccess("L'appareil a été déconnecté avec succès.");

            await loadSessions(true);

        } catch (err) {
            setError(err.message);
        } finally {
            setActionId(null);
        }
    };

    // ==================================================
    // DÉCONNECTER TOUS LES APPAREILS
    // ==================================================

    const revokeAllSessions = async () => {
        try {
            setActionId("all");
            setError("");
            setSuccess("");
            setConfirmAll(false);

            const response = await fetch(`${API_URL}/api/auth/logout-all`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Impossible de déconnecter les appareils.");
            }

            localStorage.removeItem("adminToken");
            localStorage.removeItem("adminUser");

            navigate("/admin/login", { replace: true });

        } catch (err) {
            setError(err.message);
        } finally {
            setActionId(null);
        }
    };

    // ==================================================
    // FORMATAGE DES DATES
    // ==================================================

    const formatDate = (date) => {
        if (!date) return "Non disponible";

        return new Date(date).toLocaleString("fr-FR", {
            day: "2-digit",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    // ==================================================
    // STATISTIQUES
    // ==================================================

    const activeSessions = sessions.filter(
        session => session.status === "active"
    );

    const expiredSessions = sessions.filter(
        session => session.status === "expirée"
    );

    const revokedSessions = sessions.filter(
        session => session.status === "révoquée"
    );

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <div className="admin-layout">

            <Sidebar />

            <main className="admin-main">

                <AdminHeader />

                <div className="security-page">

                    {/* BANNIÈRE */}

                    <div className="security-banner">

                        <div className="security-banner-content">

                            <div className="security-banner-icon">
                                <ShieldCheck size={35} />
                            </div>

                            <div>
                                <h1>Sécurité du compte</h1>

                                <p>
                                    Gérez les connexions et protégez
                                    votre compte Broslain Tech.
                                </p>
                            </div>

                        </div>

                        <button
                            className="security-refresh"
                            onClick={() => loadSessions(true)}
                            disabled={refreshing}
                        >
                            <RefreshCw
                                size={17}
                                className={refreshing ? "security-spinning" : ""}
                            />

                            Actualiser
                        </button>

                    </div>


                    {/* MESSAGES */}

                    {error && (
                        <div className="security-alert security-error">
                            <AlertTriangle size={19} />
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="security-alert security-success">
                            <CheckCircle size={19} />
                            {success}
                        </div>
                    )}


                    {/* STATISTIQUES */}

                    <div className="security-stats">

                        <div className="security-stat-card">
                            <div className="security-stat-icon green">
                                <Monitor size={23} />
                            </div>

                            <div>
                                <span>Sessions actives</span>
                                <h2>{activeSessions.length}</h2>
                            </div>
                        </div>

                        <div className="security-stat-card">
                            <div className="security-stat-icon orange">
                                <Clock size={23} />
                            </div>

                            <div>
                                <span>Sessions expirées</span>
                                <h2>{expiredSessions.length}</h2>
                            </div>
                        </div>

                        <div className="security-stat-card">
                            <div className="security-stat-icon red">
                                <XCircle size={23} />
                            </div>

                            <div>
                                <span>Sessions révoquées</span>
                                <h2>{revokedSessions.length}</h2>
                            </div>
                        </div>

                    </div>


                    {/* CONSEIL DE SÉCURITÉ */}

                    <div className="security-advice">

                        <div className="security-advice-icon">
                            <LockKeyhole size={24} />
                        </div>

                        <div>
                            <h3>Protégez votre compte</h3>

                            <p>
                                Vérifiez régulièrement les sessions de votre compte.
                                Si vous reconnaissez une connexion inconnue,
                                déconnectez-la immédiatement.
                            </p>
                        </div>

                    </div>


                    {/* LISTE DES SESSIONS */}

                    <section className="security-sessions-section">

                        <div className="security-section-header">

                            <div>
                                <h2>Historique des connexions</h2>

                                <p>
                                    Consultez les sessions associées à votre compte.
                                </p>
                            </div>

                            <span className="security-total">
                                {sessions.length} session(s)
                            </span>

                        </div>


                        {loading ? (

                            <div className="security-loading">
                                <Loader2 className="security-spinning" size={32} />
                                <p>Chargement des sessions...</p>
                            </div>

                        ) : sessions.length === 0 ? (

                            <div className="security-empty">
                                <ShieldCheck size={45} />

                                <h3>Aucune session trouvée</h3>

                                <p>
                                    Les connexions de votre compte apparaîtront ici.
                                </p>
                            </div>

                        ) : (

                            <div className="security-session-list">

                                {sessions.map(session => (

                                    <div
                                        className="security-session-card"
                                        key={session.id}
                                    >

                                        <div className="security-device-icon">
                                            {session.is_current ? (
                                                <Monitor size={25} />
                                            ) : (
                                                <Smartphone size={25} />
                                            )}
                                        </div>

                                        <div className="security-session-info">

                                            <div className="security-session-title">

                                                <h3>
                                                    {session.is_current
                                                        ? "Session actuelle"
                                                        : `Session #${session.id}`}
                                                </h3>

                                                {session.is_current && (
                                                    <span className="security-current">
                                                        Cet appareil
                                                    </span>
                                                )}

                                            </div>

                                            <div className="security-session-date">

                                                <span>
                                                    <Calendar size={14} />
                                                    Connexion : {formatDate(session.created_at)}
                                                </span>

                                                <span>
                                                    <Clock size={14} />
                                                    Expiration : {formatDate(session.expires_at)}
                                                </span>

                                            </div>

                                        </div>


                                        <div className="security-session-actions">

                                            <span className={`security-status ${
                                                session.status === "active"
                                                    ? "status-active"
                                                    : session.status === "expirée"
                                                        ? "status-expired"
                                                        : "status-revoked"
                                            }`}>
                                                {session.status === "active" ? (
                                                    <CheckCircle size={14} />
                                                ) : (
                                                    <XCircle size={14} />
                                                )}

                                                {session.status}
                                            </span>

                                            {session.status === "active" && (

                                                <button
                                                    className="security-revoke-button"
                                                    onClick={() => revokeSession(session)}
                                                    disabled={actionId === session.id}
                                                >
                                                    {actionId === session.id ? (
                                                        <Loader2 size={16} className="security-spinning" />
                                                    ) : (
                                                        <LogOut size={16} />
                                                    )}

                                                    Déconnecter
                                                </button>

                                            )}

                                        </div>

                                    </div>

                                ))}

                            </div>

                        )}

                    </section>


                    {/* DÉCONNEXION GLOBALE */}

                    <section className="security-danger-zone">

                        <div className="security-danger-content">

                            <div className="security-danger-icon">
                                <AlertTriangle size={25} />
                            </div>

                            <div>
                                <h3>Déconnecter tous les appareils</h3>

                                <p>
                                    Cette action fermera toutes les sessions de votre compte,
                                    y compris celle que vous utilisez actuellement.
                                    Vous devrez vous reconnecter.
                                </p>
                            </div>

                        </div>

                        <button
                            className="security-danger-button"
                            onClick={() => setConfirmAll(true)}
                            disabled={actionId === "all" || activeSessions.length === 0}
                        >
                            <LogOut size={17} />
                            Déconnecter partout
                        </button>

                    </section>

                </div>

            </main>


            {/* MODALE DE CONFIRMATION */}

            {confirmAll && (

                <div className="security-modal-overlay">

                    <div className="security-modal">

                        <div className="security-modal-icon">
                            <AlertTriangle size={30} />
                        </div>

                        <h2>Déconnecter tous les appareils ?</h2>

                        <p>
                            Toutes les sessions seront révoquées.
                            Tu devras te reconnecter pour accéder à ton compte.
                        </p>

                        <div className="security-modal-actions">

                            <button
                                className="security-cancel-button"
                                onClick={() => setConfirmAll(false)}
                            >
                                Annuler
                            </button>

                            <button
                                className="security-confirm-button"
                                onClick={revokeAllSessions}
                                disabled={actionId === "all"}
                            >
                                {actionId === "all"
                                    ? "Déconnexion..."
                                    : "Confirmer"}
                            </button>

                        </div>

                    </div>

                </div>

            )}

        </div>
    );
}

