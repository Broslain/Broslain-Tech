import React, {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import {
    Search,
    RefreshCw,
    Eye,
    CheckCircle,
    XCircle,
    Clock,
    CreditCard,
    Wallet,
    Smartphone,
    Bitcoin,
    Bell,
    Settings,
    Save,
    Copy,
    X,
    ChevronLeft,
    ChevronRight,
    AlertCircle,
    Users,
    TrendingUp,
    Banknote
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import { API_ORIGIN } from "../../config/api";

import "./GestionPaiements.css";

// ==================================================
// CONFIGURATION API
// ==================================================

const API = `${API_ORIGIN}/api`;

const getToken = () => localStorage.getItem("adminToken");

const formatMontant = (montant, devise = "XAF") => {
    return `${Number(montant || 0).toLocaleString("fr-FR")} ${devise}`;
};

const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("fr-FR", {
        dateStyle: "short",
        timeStyle: "short"
    });
};

const MOYENS = {
    airtel_money: "Airtel Money",
    moov_money: "Moov Money",
    crypto: "Cryptomonnaie",
    carte_bancaire: "Carte bancaire"
};

const STATUTS = {
    en_attente: "En attente",
    en_verification: "En vérification",
    confirme: "Confirmé",
    echoue: "Rejeté",
    annule: "Annulé",
    rembourse: "Remboursé"
};

function GestionPaiements() {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [paiements, setPaiements] = useState([]);

    const [statistiques, setStatistiques] = useState({
        total: 0,
        en_attente: 0,
        confirmes: 0,
        rejetes: 0,
        montant_encaisse: 0
    });

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [recherche, setRecherche] = useState("");
    const [statut, setStatut] = useState("");
    const [moyen, setMoyen] = useState("");

    const [page, setPage] = useState(1);
    const [limite] = useState(10);
    const [totalPages, setTotalPages] = useState(1);

    const [selectedPaiement, setSelectedPaiement] = useState(null);
    const [confirmation, setConfirmation] = useState(null);
    const [processing, setProcessing] = useState(false);

    // Paramètres de paiement
    const [parametres, setParametres] = useState({
        airtel_money: "",
        moov_money: "",
        crypto_adresse: ""
    });

    const [showSettings, setShowSettings] = useState(false);
    const [savingSettings, setSavingSettings] = useState(false);
    const [settingsMessage, setSettingsMessage] = useState("");
    const [settingsError, setSettingsError] = useState("");

    // Notifications
    const [notifications, setNotifications] = useState([]);
    const [totalNotifications, setTotalNotifications] = useState(0);
    const [showNotifications, setShowNotifications] = useState(false);
    const [newPaymentIds, setNewPaymentIds] = useState([]);

    const knownPaymentIds = useRef(new Set());
    const initializedNotifications = useRef(false);

    const headers = {
        Authorization: `Bearer ${getToken()}`,
        "Content-Type": "application/json"
    };

    // ==================================================
    // CHARGER LES PAIEMENTS
    // ==================================================

    const fetchPaiements = useCallback(async (silent = false) => {
        try {
            if (silent) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const params = new URLSearchParams({
                page: String(page),
                limite: String(limite)
            });

            if (recherche.trim()) {
                params.append("recherche", recherche.trim());
            }

            if (statut) {
                params.append("statut", statut);
            }

            if (moyen) {
                params.append("moyen", moyen);
            }

            const response = await fetch(
                `${API}/paiements-certificats/admin?${params}`,
                {
                    headers
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Impossible de récupérer les paiements."
                );
            }

            setPaiements(data.paiements || []);

            setStatistiques({
                total: Number(data.statistiques?.total || 0),
                en_attente: Number(data.statistiques?.en_attente || 0),
                confirmes: Number(data.statistiques?.confirmes || 0),
                rejetes: Number(data.statistiques?.rejetes || 0),
                montant_encaisse: Number(
                    data.statistiques?.montant_encaisse || 0
                )
            });

            setTotalPages(Math.max(1, Number(data.totalPages || 1)));

        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [page, limite, recherche, statut, moyen]);

    // ==================================================
    // CHARGER LES PARAMÈTRES DE PAIEMENT
    // ==================================================

    const fetchParametres = useCallback(async () => {
        try {
            const response = await fetch(
                `${API}/paiements-certificats/admin/parametres`,
                {
                    headers
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message);
            }

            setParametres({
                airtel_money: data.parametres.airtel_money || "",
                moov_money: data.parametres.moov_money || "",
                crypto_adresse: data.parametres.crypto_adresse || ""
            });

        } catch (err) {
            console.error("PARAMÈTRES PAIEMENT :", err);
            setSettingsError(err.message || "Erreur de chargement.");
        }
    }, []);

    // ==================================================
    // MODIFIER LES PARAMÈTRES
    // ==================================================

    const sauvegarderParametres = async (e) => {
        e.preventDefault();

        try {
            setSavingSettings(true);
            setSettingsMessage("");
            setSettingsError("");

            const response = await fetch(
                `${API}/paiements-certificats/admin/parametres`,
                {
                    method: "PUT",
                    headers,
                    body: JSON.stringify(parametres)
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message);
            }

            setParametres({
                airtel_money: data.parametres.airtel_money,
                moov_money: data.parametres.moov_money,
                crypto_adresse: data.parametres.crypto_adresse
            });

            setSettingsMessage(
                "Les coordonnées de paiement ont été mises à jour."
            );

        } catch (err) {
            setSettingsError(
                err.message || "Impossible d'enregistrer les modifications."
            );
        } finally {
            setSavingSettings(false);
        }
    };

    // ==================================================
    // NOTIFICATIONS
    // ==================================================

    const fetchNotifications = useCallback(async () => {
        try {
            const response = await fetch(
                `${API}/paiements-certificats/admin/notifications`,
                {
                    headers
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                return;
            }

            const liste = data.notifications || [];

            setNotifications(liste);
            setTotalNotifications(
                Number(data.total_a_verifier || 0)
            );

            if (!initializedNotifications.current) {
                liste.forEach((item) => {
                    knownPaymentIds.current.add(String(item.id));
                });

                initializedNotifications.current = true;
                return;
            }

            const nouveaux = [];

            liste.forEach((item) => {
                const id = String(item.id);

                if (!knownPaymentIds.current.has(id)) {
                    nouveaux.push(id);
                    knownPaymentIds.current.add(id);
                }
            });

            if (nouveaux.length > 0) {
                setNewPaymentIds((previous) => [
                    ...new Set([...previous, ...nouveaux])
                ]);

                fetchPaiements(true);
            }

        } catch (err) {
            console.error("NOTIFICATIONS :", err);
        }
    }, [fetchPaiements]);

    // ==================================================
    // CONFIRMER / REJETER
    // ==================================================

    const traiterPaiement = async () => {
        if (!confirmation) return;

        try {
            setProcessing(true);

            const { id, action } = confirmation;

            const response = await fetch(
                `${API}/paiements-certificats/${id}/${action}`,
                {
                    method: "PATCH",
                    headers
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message);
            }

            setConfirmation(null);
            setSelectedPaiement(null);

            await fetchPaiements(true);
            await fetchNotifications();

        } catch (err) {
            alert(err.message || "Une erreur est survenue.");
        } finally {
            setProcessing(false);
        }
    };

    // ==================================================
    // COPIER UNE RÉFÉRENCE
    // ==================================================

    const copierTexte = async (texte) => {
        try {
            await navigator.clipboard.writeText(texte);
            alert("Copié dans le presse-papiers.");
        } catch {
            alert("Impossible de copier ce texte.");
        }
    };

    // ==================================================
    // INITIALISATION
    // ==================================================

    useEffect(() => {
        fetchPaiements();
    }, [fetchPaiements]);

    useEffect(() => {
        fetchParametres();
    }, [fetchParametres]);

    useEffect(() => {
        fetchNotifications();

        const interval = setInterval(() => {
            fetchNotifications();
        }, 20000);

        return () => clearInterval(interval);
    }, [fetchNotifications]);

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <div className="gp-layout">

            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <main className="gp-main">

                <AdminHeader
                    title="Gestion des paiements"
                    onMenuClick={() => setSidebarOpen(true)}
                />

                <div className="gp-content">

                    {/* BANNIÈRE */}

                    <section className="gp-banner">
                        <div>
                            <span className="gp-banner-label">
                                ADMINISTRATION
                            </span>

                            <h1>Gestion des paiements</h1>

                            <p>
                                Suivez les transactions et gérez les paiements
                                des certificats de formation.
                            </p>
                        </div>

                        <div className="gp-banner-actions">

                            <button
                                className="gp-notification-button"
                                onClick={() => setShowNotifications(!showNotifications)}
                            >
                                <Bell size={19} />

                                Notifications

                                {totalNotifications > 0 && (
                                    <span className="gp-notification-count">
                                        {totalNotifications}
                                    </span>
                                )}
                            </button>

                            <button
                                className="gp-settings-button"
                                onClick={() => {
                                    setShowSettings(!showSettings);
                                    fetchParametres();
                                }}
                            >
                                <Settings size={18} />
                                Coordonnées
                            </button>

                        </div>
                    </section>

                    {/* NOTIFICATIONS */}

                    {showNotifications && (
                        <section className="gp-notifications-panel">

                            <div className="gp-section-heading">
                                <div>
                                    <h2>
                                        <Bell size={19} />
                                        Paiements à vérifier
                                    </h2>

                                    <p>
                                        Les transactions récemment soumises
                                        par les apprenants.
                                    </p>
                                </div>

                                <button
                                    className="gp-icon-button"
                                    onClick={() => setShowNotifications(false)}
                                >
                                    <X size={19} />
                                </button>
                            </div>

                            {notifications.length === 0 ? (
                                <p className="gp-empty">
                                    Aucune nouvelle transaction à vérifier.
                                </p>
                            ) : (
                                <div className="gp-notification-list">

                                    {notifications.map((item) => (
                                        <button
                                            key={item.id}
                                            className="gp-notification-item"
                                            onClick={() => {
                                                setSelectedPaiement(item);
                                                setShowNotifications(false);
                                            }}
                                        >
                                            <div className="gp-notification-icon">
                                                <CreditCard size={19} />
                                            </div>

                                            <div>
                                                <strong>
                                                    {item.prenom} {item.nom}
                                                </strong>

                                                <span>
                                                    {item.formation_titre}
                                                </span>

                                                <small>
                                                    Référence :{" "}
                                                    {item.reference_transaction || "Non renseignée"}
                                                </small>
                                            </div>

                                            <strong>
                                                {formatMontant(item.montant, item.devise)}
                                            </strong>
                                        </button>
                                    ))}

                                </div>
                            )}

                        </section>
                    )}

                    {/* PARAMÈTRES DE PAIEMENT */}

                    {showSettings && (
                        <section className="gp-settings-panel">

                            <div className="gp-section-heading">
                                <div>
                                    <h2>
                                        <Settings size={20} />
                                        Coordonnées de réception
                                    </h2>

                                    <p>
                                        Les modifications seront visibles
                                        automatiquement dans l'espace étudiant.
                                    </p>
                                </div>

                                <button
                                    className="gp-icon-button"
                                    onClick={() => setShowSettings(false)}
                                >
                                    <X size={19} />
                                </button>
                            </div>

                            {settingsMessage && (
                                <div className="gp-success-message">
                                    <CheckCircle size={18} />
                                    {settingsMessage}
                                </div>
                            )}

                            {settingsError && (
                                <div className="gp-error-message">
                                    <AlertCircle size={18} />
                                    {settingsError}
                                </div>
                            )}

                            <form
                                className="gp-settings-form"
                                onSubmit={sauvegarderParametres}
                            >

                                <div className="gp-form-group">
                                    <label>
                                        <Smartphone size={17} />
                                        Numéro Airtel Money
                                    </label>

                                    <input
                                        type="text"
                                        value={parametres.airtel_money}
                                        onChange={(e) => setParametres({
                                            ...parametres,
                                            airtel_money: e.target.value
                                        })}
                                        required
                                    />
                                </div>

                                <div className="gp-form-group">
                                    <label>
                                        <Wallet size={17} />
                                        Numéro Moov Money
                                    </label>

                                    <input
                                        type="text"
                                        value={parametres.moov_money}
                                        onChange={(e) => setParametres({
                                            ...parametres,
                                            moov_money: e.target.value
                                        })}
                                        required
                                    />
                                </div>

                                <div className="gp-form-group gp-form-full">
                                    <label>
                                        <Bitcoin size={17} />
                                        Adresse crypto
                                    </label>

                                    <input
                                        type="text"
                                        value={parametres.crypto_adresse}
                                        onChange={(e) => setParametres({
                                            ...parametres,
                                            crypto_adresse: e.target.value
                                        })}
                                        required
                                    />

                                    <small>
                                        Le réseau blockchain n'est pas défini
                                        automatiquement. Vérifiez-le avant tout transfert.
                                    </small>
                                </div>

                                <div className="gp-settings-footer">
                                    <button
                                        type="button"
                                        className="gp-secondary-button"
                                        onClick={() => setShowSettings(false)}
                                    >
                                        Annuler
                                    </button>

                                    <button
                                        type="submit"
                                        className="gp-primary-button"
                                        disabled={savingSettings}
                                    >
                                        <Save size={17} />

                                        {savingSettings
                                            ? "Enregistrement..."
                                            : "Enregistrer les coordonnées"}
                                    </button>
                                </div>

                            </form>
                        </section>
                    )}

                    {/* STATISTIQUES */}

                    <section className="gp-stats-grid">

                        <div className="gp-stat-card">
                            <div className="gp-stat-icon blue">
                                <CreditCard size={22} />
                            </div>

                            <div>
                                <span>Total paiements</span>
                                <strong>{statistiques.total}</strong>
                            </div>
                        </div>

                        <div className="gp-stat-card">
                            <div className="gp-stat-icon orange">
                                <Clock size={22} />
                            </div>

                            <div>
                                <span>À vérifier</span>
                                <strong>{statistiques.en_attente}</strong>
                            </div>
                        </div>

                        <div className="gp-stat-card">
                            <div className="gp-stat-icon green">
                                <CheckCircle size={22} />
                            </div>

                            <div>
                                <span>Confirmés</span>
                                <strong>{statistiques.confirmes}</strong>
                            </div>
                        </div>

                        <div className="gp-stat-card">
                            <div className="gp-stat-icon red">
                                <XCircle size={22} />
                            </div>

                            <div>
                                <span>Rejetés</span>
                                <strong>{statistiques.rejetes}</strong>
                            </div>
                        </div>

                        <div className="gp-stat-card gp-stat-large">
                            <div className="gp-stat-icon purple">
                                <TrendingUp size={22} />
                            </div>

                            <div>
                                <span>Montant encaissé</span>

                                <strong>
                                    {formatMontant(statistiques.montant_encaisse)}
                                </strong>
                            </div>
                        </div>

                    </section>

                    {/* TABLEAU */}

                    <section className="gp-table-section">

                        <div className="gp-section-heading">
                            <div>
                                <h2>Historique des transactions</h2>

                                <p>
                                    Consultez les références et vérifiez les paiements.
                                </p>
                            </div>

                            <button
                                className="gp-refresh-button"
                                onClick={() => {
                                    fetchPaiements(true);
                                    fetchNotifications();
                                }}
                                disabled={refreshing}
                            >
                                <RefreshCw
                                    size={17}
                                    className={refreshing ? "gp-spin" : ""}
                                />

                                Actualiser
                            </button>
                        </div>

                        {/* FILTRES */}

                        <div className="gp-filters">

                            <div className="gp-search">
                                <Search size={18} />

                                <input
                                    type="text"
                                    placeholder="Rechercher un apprenant, une référence..."
                                    value={recherche}
                                    onChange={(e) => {
                                        setRecherche(e.target.value);
                                        setPage(1);
                                    }}
                                />
                            </div>

                            <select
                                value={statut}
                                onChange={(e) => {
                                    setStatut(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">Tous les statuts</option>
                                <option value="en_attente">En attente</option>
                                <option value="en_verification">En vérification</option>
                                <option value="confirme">Confirmé</option>
                                <option value="echoue">Rejeté</option>
                                <option value="annule">Annulé</option>
                                <option value="rembourse">Remboursé</option>
                            </select>

                            <select
                                value={moyen}
                                onChange={(e) => {
                                    setMoyen(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">Tous les moyens</option>
                                <option value="airtel_money">Airtel Money</option>
                                <option value="moov_money">Moov Money</option>
                                <option value="crypto">Crypto</option>
                                <option value="carte_bancaire">Carte bancaire</option>
                            </select>

                        </div>

                        {error && (
                            <div className="gp-error-message">
                                <AlertCircle size={18} />
                                {error}
                            </div>
                        )}

                        {/* TABLE */}

                        <div className="gp-table-wrapper">

                            {loading ? (
                                <div className="gp-loading">
                                    <RefreshCw className="gp-spin" size={25} />
                                    <span>Chargement des paiements...</span>
                                </div>
                            ) : paiements.length === 0 ? (
                                <div className="gp-empty">
                                    <CreditCard size={38} />
                                    <strong>Aucun paiement trouvé</strong>
                                    <span>
                                        Les transactions apparaîtront ici.
                                    </span>
                                </div>
                            ) : (
                                <table className="gp-table">

                                    <thead>
                                        <tr>
                                            <th>Apprenant</th>
                                            <th>Formation</th>
                                            <th>Moyen</th>
                                            <th>Montant</th>
                                            <th>Référence</th>
                                            <th>Date</th>
                                            <th>Statut</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {paiements.map((item) => {
                                            const nouveau = newPaymentIds.includes(
                                                String(item.id)
                                            );

                                            return (
                                                <tr
                                                    key={item.id}
                                                    className={nouveau ? "gp-new-row" : ""}
                                                >
                                                    <td>
                                                        <strong>
                                                            {item.prenom} {item.nom}
                                                        </strong>

                                                        <small>{item.email}</small>
                                                    </td>

                                                    <td>
                                                        {item.formation_titre || "—"}
                                                    </td>

                                                    <td>
                                                        <span className="gp-method">
                                                            {MOYENS[item.moyen_paiement] || item.moyen_paiement}
                                                        </span>
                                                    </td>

                                                    <td className="gp-amount">
                                                        {formatMontant(item.montant, item.devise)}
                                                    </td>

                                                    <td>
                                                        <div className="gp-reference">
                                                            <span>
                                                                {item.reference_transaction || "—"}
                                                            </span>

                                                            {item.reference_transaction && (
                                                                <button
                                                                    onClick={() => copierTexte(item.reference_transaction)}
                                                                    title="Copier la référence"
                                                                >
                                                                    <Copy size={14} />
                                                                </button>
                                                            )}
                                                        </div>

                                                        {nouveau && (
                                                            <span className="gp-new-label">
                                                                Nouveau
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td>
                                                        {formatDate(item.created_at)}
                                                    </td>

                                                    <td>
                                                        <span
                                                            className={`gp-status gp-status-${item.statut}`}
                                                        >
                                                            {STATUTS[item.statut] || item.statut}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        <div className="gp-actions">

                                                            <button
                                                                className="gp-action-view"
                                                                title="Détails"
                                                                onClick={() => setSelectedPaiement(item)}
                                                            >
                                                                <Eye size={17} />
                                                            </button>

                                                            {[
                                                                "en_attente",
                                                                "en_verification"
                                                            ].includes(item.statut) && (
                                                                <>
                                                                    <button
                                                                        className="gp-action-confirm"
                                                                        title="Confirmer"
                                                                        onClick={() => setConfirmation({
                                                                            id: item.id,
                                                                            action: "confirmer"
                                                                        })}
                                                                    >
                                                                        <CheckCircle size={17} />
                                                                    </button>

                                                                    <button
                                                                        className="gp-action-reject"
                                                                        title="Rejeter"
                                                                        onClick={() => setConfirmation({
                                                                            id: item.id,
                                                                            action: "rejeter"
                                                                        })}
                                                                    >
                                                                        <XCircle size={17} />
                                                                    </button>
                                                                </>
                                                            )}

                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>

                                </table>
                            )}

                        </div>

                        {/* PAGINATION */}

                        <div className="gp-pagination">

                            <span>
                                Page {page} sur {totalPages}
                            </span>

                            <div>
                                <button
                                    disabled={page <= 1}
                                    onClick={() => setPage((p) => p - 1)}
                                >
                                    <ChevronLeft size={18} />
                                </button>

                                <button
                                    disabled={page >= totalPages}
                                    onClick={() => setPage((p) => p + 1)}
                                >
                                    <ChevronRight size={18} />
                                </button>
                            </div>

                        </div>

                    </section>

                </div>
            </main>

            {/* MODAL DÉTAILS */}

            {selectedPaiement && (
                <div
                    className="gp-modal-overlay"
                    onClick={() => setSelectedPaiement(null)}
                >
                    <div
                        className="gp-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="gp-modal-header">
                            <div>
                                <h2>Détails du paiement</h2>
                                <p>Transaction #{selectedPaiement.id}</p>
                            </div>

                            <button onClick={() => setSelectedPaiement(null)}>
                                <X size={20} />
                            </button>
                        </div>

                        <div className="gp-details-grid">

                            <div>
                                <span>Apprenant</span>
                                <strong>
                                    {selectedPaiement.prenom} {selectedPaiement.nom}
                                </strong>
                            </div>

                            <div>
                                <span>Email</span>
                                <strong>{selectedPaiement.email || "—"}</strong>
                            </div>

                            <div>
                                <span>Formation</span>
                                <strong>
                                    {selectedPaiement.formation_titre || "—"}
                                </strong>
                            </div>

                            <div>
                                <span>Moyen de paiement</span>
                                <strong>
                                    {MOYENS[selectedPaiement.moyen_paiement] || selectedPaiement.moyen_paiement || "—"}
                                </strong>
                            </div>

                            <div>
                                <span>Montant</span>
                                <strong>
                                    {formatMontant(
                                        selectedPaiement.montant,
                                        selectedPaiement.devise
                                    )}
                                </strong>
                            </div>

                            <div>
                                <span>Date d'envoi</span>
                                <strong>
                                    {formatDate(selectedPaiement.created_at)}
                                </strong>
                            </div>

                            <div className="gp-detail-full">
                                <span>Référence de transaction</span>

                                <div className="gp-reference-box">
                                    <strong>
                                        {selectedPaiement.reference_transaction || "Non renseignée"}
                                    </strong>

                                    {selectedPaiement.reference_transaction && (
                                        <button
                                            onClick={() => copierTexte(
                                                selectedPaiement.reference_transaction
                                            )}
                                        >
                                            <Copy size={16} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div>
                                <span>Statut du paiement</span>
                                <strong>
                                    {STATUTS[selectedPaiement.statut] || selectedPaiement.statut || "—"}
                                </strong>
                            </div>

                            <div>
                                <span>Statut du certificat</span>
                                <strong>
                                    {selectedPaiement.statut_certificat || "—"}
                                </strong>
                            </div>

                        </div>

                        {[
                            "en_attente",
                            "en_verification"
                        ].includes(selectedPaiement.statut) && (
                            <div className="gp-modal-actions">

                                <button
                                    className="gp-danger-button"
                                    onClick={() => setConfirmation({
                                        id: selectedPaiement.id,
                                        action: "rejeter"
                                    })}
                                >
                                    <XCircle size={17} />
                                    Rejeter
                                </button>

                                <button
                                    className="gp-primary-button"
                                    onClick={() => setConfirmation({
                                        id: selectedPaiement.id,
                                        action: "confirmer"
                                    })}
                                >
                                    <CheckCircle size={17} />
                                    Confirmer le paiement
                                </button>

                            </div>
                        )}

                    </div>
                </div>
            )}

            {/* MODAL CONFIRMATION */}

            {confirmation && (
                <div className="gp-modal-overlay">
                    <div className="gp-confirm-modal">

                        <div className={
                            confirmation.action === "confirmer"
                                ? "gp-confirm-icon success"
                                : "gp-confirm-icon danger"
                        }>
                            {confirmation.action === "confirmer"
                                ? <CheckCircle size={30} />
                                : <XCircle size={30} />
                            }
                        </div>

                        <h2>
                            {confirmation.action === "confirmer"
                                ? "Confirmer ce paiement ?"
                                : "Rejeter ce paiement ?"
                            }
                        </h2>

                        <p>
                            {confirmation.action === "confirmer"
                                ? "Vérifiez que le transfert a bien été reçu avant de confirmer. Le certificat passera au statut payé."
                                : "Le paiement sera marqué comme échoué. Le certificat restera en attente de paiement."
                            }
                        </p>

                        <div className="gp-confirm-actions">

                            <button
                                className="gp-secondary-button"
                                onClick={() => setConfirmation(null)}
                                disabled={processing}
                            >
                                Annuler
                            </button>

                            <button
                                className={
                                    confirmation.action === "confirmer"
                                        ? "gp-primary-button"
                                        : "gp-danger-button"
                                }
                                onClick={traiterPaiement}
                                disabled={processing}
                            >
                                {processing
                                    ? "Traitement..."
                                    : "Confirmer"}
                            </button>

                        </div>

                    </div>
                </div>
            )}

        </div>
    );
}

export default GestionPaiements;

