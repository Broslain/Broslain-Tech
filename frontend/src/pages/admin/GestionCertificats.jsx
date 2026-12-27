import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";

import {
    Search,
    RefreshCw,
    CheckCircle,
    XCircle,
    Clock,
    Award,
    CreditCard,
    Smartphone,
    Wallet,
    Bitcoin,
    Eye,
    X,
    AlertCircle,
    LoaderCircle,
    Filter,
    User,
    GraduationCap,
    FileText,
    ShieldCheck,
    Banknote,
    Download
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import "./GestionCertificats.css";

// =====================================================
// CONFIGURATION API
// =====================================================

const API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000"
).trim().replace(/\/+$/, "");

const API = `${API_URL}/api`;

// =====================================================
// MOYENS DE PAIEMENT
// =====================================================

const MOYENS_PAIEMENT = {
    airtel_money: {
        label: "Airtel Money",
        icon: Smartphone,
        className: "gc-airtel"
    },

    moov_money: {
        label: "Moov Money",
        icon: Smartphone,
        className: "gc-moov"
    },

    crypto: {
        label: "Cryptomonnaie",
        icon: Bitcoin,
        className: "gc-crypto"
    },

    carte_bancaire: {
        label: "Carte bancaire",
        icon: CreditCard,
        className: "gc-card"
    }
};

// =====================================================
// STATUTS PAIEMENT
// =====================================================

const STATUTS = {
    en_attente: {
        label: "En attente",
        className: "gc-pending"
    },

    en_verification: {
        label: "À vérifier",
        className: "gc-review"
    },

    confirme: {
        label: "Paiement confirmé",
        className: "gc-confirmed"
    },

    echoue: {
        label: "Paiement rejeté",
        className: "gc-failed"
    },

    annule: {
        label: "Annulé",
        className: "gc-cancelled"
    },

    rembourse: {
        label: "Remboursé",
        className: "gc-refunded"
    }
};

// =====================================================
// STATUTS CERTIFICAT
// =====================================================

const STATUTS_CERTIFICAT = {
    en_attente: {
        label: "En attente de paiement",
        className: "gc-pending"
    },

    paye: {
        label: "Paiement confirmé - À émettre",
        className: "gc-review"
    },

    genere: {
        label: "Certificat généré",
        className: "gc-confirmed"
    },

    annule: {
        label: "Demande annulée",
        className: "gc-cancelled"
    }
};

// =====================================================
// FONCTIONS UTILITAIRES
// =====================================================

function formatDate(date) {
    if (!date) return "Non disponible";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Date invalide";
    }

    return parsedDate.toLocaleString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function formatMontant(montant, devise = "XAF") {
    const valeur = Number(montant || 0);

    try {
        return new Intl.NumberFormat("fr-FR", {
            style: "currency",
            currency: devise || "XAF",
            maximumFractionDigits: 2
        }).format(valeur);
    } catch {
        return `${valeur.toLocaleString("fr-FR")} ${devise || "XAF"}`;
    }
}

function getNomComplet(paiement) {
    return `${paiement.prenom || ""} ${paiement.nom || ""}`.trim()
        || "Apprenant";
}

// =====================================================
// COMPOSANT PRINCIPAL
// =====================================================

function GestionCertificats() {

    // =====================================================
    // STATES
    // =====================================================

    const [paiements, setPaiements] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");

    const [filterStatut, setFilterStatut] = useState("tous");
    const [filterMoyen, setFilterMoyen] = useState("tous");

    const [selectedPaiement, setSelectedPaiement] = useState(null);

    const [processingId, setProcessingId] = useState(null);

    const [sidebarOpen, setSidebarOpen] = useState(false);

    const notificationTimer = useRef(null);

    const token = localStorage.getItem("token");

    // =====================================================
    // HEADERS API
    // =====================================================

    const getHeaders = useCallback(() => {

        return {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        };

    }, [token]);

    // =====================================================
    // REQUETE API
    // =====================================================

    const apiRequest = useCallback(async (url, options = {}) => {

        const response = await fetch(url, {
            ...options,
            headers: {
                ...getHeaders(),
                ...options.headers
            }
        });

        let result = {};

        try {
            result = await response.json();
        } catch {
            result = {};
        }

        if (!response.ok || result.success === false) {
            throw new Error(
                result.message ||
                result.error ||
                "Une erreur est survenue."
            );
        }

        return result;

    }, [getHeaders]);

    // =====================================================
    // NOTIFICATIONS
    // =====================================================

    const showSuccess = useCallback((message) => {

        setSuccess(message);
        setError("");

        if (notificationTimer.current) {
            window.clearTimeout(notificationTimer.current);
        }

        notificationTimer.current = window.setTimeout(() => {
            setSuccess("");
        }, 5000);

    }, []);

    useEffect(() => {

        return () => {
            if (notificationTimer.current) {
                window.clearTimeout(notificationTimer.current);
            }
        };

    }, []);

    // =====================================================
    // CHARGEMENT DES PAIEMENTS
    // =====================================================

    const fetchPaiements = useCallback(async (showLoader = true) => {

        try {

            if (!token) {
                throw new Error(
                    "Votre session a expiré. Veuillez vous reconnecter."
                );
            }

            if (showLoader) {
                setLoading(true);
            } else {
                setRefreshing(true);
            }

            setError("");

            const result = await apiRequest(
                `${API}/paiements-certificats/admin`,
                {
                    method: "GET"
                }
            );

            setPaiements(
                Array.isArray(result.paiements)
                    ? result.paiements
                    : []
            );

        } catch (err) {

            console.error("ERREUR CHARGEMENT PAIEMENTS :", err);

            setError(
                err.message || "Impossible de récupérer les paiements."
            );

        } finally {

            setLoading(false);
            setRefreshing(false);

        }

    }, [token, apiRequest]);

    // =====================================================
    // CHARGEMENT INITIAL
    // =====================================================

    useEffect(() => {

        fetchPaiements();

    }, [fetchPaiements]);

    // =====================================================
    // CONFIRMER UN PAIEMENT
    // =====================================================

    const confirmerPaiement = async (paiement) => {

        const confirmation = window.confirm(
            `Confirmer le paiement de ${getNomComplet(paiement)} ?\n\n` +
            `Montant : ${formatMontant(paiement.montant, paiement.devise)}\n` +
            `Moyen : ${MOYENS_PAIEMENT[paiement.moyen_paiement]?.label || paiement.moyen_paiement}\n` +
            `Référence : ${paiement.reference_transaction || "Non renseignée"}`
        );

        if (!confirmation) return;

        try {

            setProcessingId(paiement.id);
            setError("");

            const result = await apiRequest(
                `${API}/paiements-certificats/${paiement.id}/confirmer`,
                {
                    method: "PATCH"
                }
            );

            showSuccess(
                result.message || "Paiement confirmé avec succès."
            );

            setSelectedPaiement(null);

            await fetchPaiements(false);

        } catch (err) {

            console.error("ERREUR CONFIRMATION :", err);

            setError(err.message);

        } finally {

            setProcessingId(null);

        }

    };

    // =====================================================
    // REJETER UN PAIEMENT
    // =====================================================

    const rejeterPaiement = async (paiement) => {

        const confirmation = window.confirm(
            `Voulez-vous réellement rejeter le paiement de ${getNomComplet(paiement)} ?`
        );

        if (!confirmation) return;

        try {

            setProcessingId(paiement.id);
            setError("");

            const result = await apiRequest(
                `${API}/paiements-certificats/${paiement.id}/rejeter`,
                {
                    method: "PATCH"
                }
            );

            showSuccess(
                result.message || "Paiement rejeté avec succès."
            );

            setSelectedPaiement(null);

            await fetchPaiements(false);

        } catch (err) {

            console.error("ERREUR REJET :", err);

            setError(err.message);

        } finally {

            setProcessingId(null);

        }

    };

    // =====================================================
    // VERIFIER SI LE CERTIFICAT PEUT ETRE GENERE
    // =====================================================

    const certificatEligible = (paiement) => {

        return (
            paiement.statut === "confirme" &&
            paiement.statut_certificat === "paye"
        );

    };

    // =====================================================
    // GENERER LE CERTIFICAT PDF
    // =====================================================

    const genererCertificatPDF = async (paiement) => {

        if (!paiement.certificat_id) {

            setError("Aucun certificat associé à ce paiement.");

            return;
        }

        if (paiement.statut !== "confirme") {

            setError(
                "Le paiement doit être confirmé avant la génération du certificat."
            );

            return;
        }

        if (paiement.statut_certificat === "genere") {

            setError("Ce certificat a déjà été généré.");

            return;
        }

        if (paiement.statut_certificat !== "paye") {

            setError(
                "Le certificat doit avoir le statut « payé » avant sa génération."
            );

            return;
        }

        const confirmation = window.confirm(
            `Générer le certificat PDF de ${getNomComplet(paiement)} ?\n\n` +
            `Formation : ${paiement.titre || paiement.formation_nom || "Formation"}\n` +
            `Numéro de paiement : ${paiement.id}`
        );

        if (!confirmation) return;

        try {

            setProcessingId(paiement.id);
            setError("");

            const result = await apiRequest(
                `${API}/certificats/${paiement.certificat_id}/generer-pdf`,
                {
                    method: "POST"
                }
            );

            showSuccess(
                result.message || "Certificat PDF généré avec succès."
            );

            setSelectedPaiement(null);

            await fetchPaiements(false);

        } catch (err) {

            console.error("ERREUR GENERATION CERTIFICAT :", err);

            setError(err.message);

        } finally {

            setProcessingId(null);

        }

    };

    // =====================================================
    // FILTRAGE
    // =====================================================

    const paiementsFiltres = useMemo(() => {

        return paiements.filter((paiement) => {

            const recherche = search.toLowerCase().trim();

            const texteRecherche = [
                paiement.nom,
                paiement.prenom,
                paiement.email,
                paiement.telephone,
                paiement.reference_transaction,
                paiement.numero_certificat,
                paiement.titre,
                paiement.formation_nom
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            const correspondRecherche =
                !recherche ||
                texteRecherche.includes(recherche);

            const correspondStatut =
                filterStatut === "tous" ||
                paiement.statut === filterStatut;

            const correspondMoyen =
                filterMoyen === "tous" ||
                paiement.moyen_paiement === filterMoyen;

            return (
                correspondRecherche &&
                correspondStatut &&
                correspondMoyen
            );

        });

    }, [
        paiements,
        search,
        filterStatut,
        filterMoyen
    ]);

    // =====================================================
    // STATISTIQUES
    // =====================================================

    const statistiques = useMemo(() => {

        const total = paiements.length;

        const enAttente = paiements.filter(
            (p) =>
                ["en_attente", "en_verification"].includes(p.statut)
        ).length;

        const confirmes = paiements.filter(
            (p) => p.statut === "confirme"
        ).length;

        const rejetes = paiements.filter(
            (p) => p.statut === "echoue"
        ).length;

        const montantConfirme = paiements
            .filter(
                (p) =>
                    p.statut === "confirme" &&
                    (p.devise || "XAF") === "XAF"
            )
            .reduce(
                (total, p) => total + Number(p.montant || 0),
                0
            );

        const certificatsAEmettre = paiements.filter(
            (p) => certificatEligible(p)
        ).length;

        const certificatsGeneres = paiements.filter(
            (p) =>
                p.statut === "confirme" &&
                p.statut_certificat === "genere"
        ).length;

        return {
            total,
            enAttente,
            confirmes,
            rejetes,
            montantConfirme,
            certificatsAEmettre,
            certificatsGeneres
        };

    }, [paiements]);

    // =====================================================
    // MOYEN DE PAIEMENT
    // =====================================================

    const renderMoyenPaiement = (moyen) => {

        const config = MOYENS_PAIEMENT[moyen];

        if (!config) {
            return moyen || "Inconnu";
        }

        const Icon = config.icon;

        return (
            <span className={`gc-payment-method ${config.className}`}>

                <Icon size={17} />

                {config.label}

            </span>
        );

    };

    // =====================================================
    // STATUT PAIEMENT
    // =====================================================

    const renderStatut = (statut) => {

        const config = STATUTS[statut] || {
            label: statut || "Inconnu",
            className: ""
        };

        return (
            <span className={`gc-status ${config.className}`}>

                {statut === "confirme" ? (
                    <CheckCircle size={15} />
                ) : statut === "echoue" ? (
                    <XCircle size={15} />
                ) : (
                    <Clock size={15} />
                )}

                {config.label}

            </span>
        );

    };

    // =====================================================
    // STATUT CERTIFICAT
    // =====================================================

    const renderStatutCertificat = (statut) => {

        const config = STATUTS_CERTIFICAT[statut] || {
            label: statut || "Non disponible",
            className: ""
        };

        return (
            <span className={`gc-status ${config.className}`}>

                {statut === "genere" ? (
                    <Award size={15} />
                ) : statut === "paye" ? (
                    <ShieldCheck size={15} />
                ) : (
                    <Clock size={15} />
                )}

                {config.label}

            </span>
        );

    };

    // =====================================================
    // PAIEMENT EN ATTENTE
    // =====================================================

    const paiementEnAttente = (paiement) => {

        return [
            "en_attente",
            "en_verification"
        ].includes(paiement.statut);

    };

    // =====================================================
    // FERMER MODALE
    // =====================================================

    const fermerModal = () => {

        if (processingId !== null) return;

        setSelectedPaiement(null);

    };

    // =====================================================
    // AFFICHAGE
    // =====================================================

    return (

        <div className="gc-admin-layout">

            {/* =================================================
                SIDEBAR
            ================================================= */}

            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            {/* =================================================
                CONTENU PRINCIPAL
            ================================================= */}

            <main className="gc-main">

                {/* HEADER ADMIN */}

                <AdminHeader
                    title="Gestion des certificats"
                    onToggleSidebar={() =>
                        setSidebarOpen((prev) => !prev)
                    }
                    notificationCount={statistiques.enAttente}
                />

                <div className="gc-page">

                    {/* =================================================
                        BANNIERE
                    ================================================= */}

                    <div className="gc-header">

                        <div className="gc-header-left">

                            <div className="gc-banner-icon">
                                <Award size={42} />
                            </div>

                            <div>

                                <span className="gc-eyebrow">
                                    ADMINISTRATION
                                </span>

                                <h1>Gestion des certificats</h1>

                                <p>
                                    Gérez les demandes, vérifiez les paiements
                                    et générez les certificats de formation.
                                </p>

                            </div>

                        </div>

                        <div className="gc-header-decoration">
                            <Award size={85} />
                        </div>

                    </div>

                    {/* =================================================
                        NOTIFICATIONS
                    ================================================= */}

                    {success && (

                        <div className="gc-alert gc-alert-success">

                            <CheckCircle size={19} />

                            <span>{success}</span>

                            <button
                                type="button"
                                onClick={() => setSuccess("")}
                                aria-label="Fermer"
                            >
                                <X size={17} />
                            </button>

                        </div>

                    )}

                    {error && (

                        <div className="gc-alert gc-alert-error">

                            <AlertCircle size={19} />

                            <span>{error}</span>

                            <button
                                type="button"
                                onClick={() => setError("")}
                                aria-label="Fermer"
                            >
                                <X size={17} />
                            </button>

                        </div>

                    )}

                    {/* =================================================
                        STATISTIQUES
                    ================================================= */}

                    <div className="gc-stats-grid">

                        <div className="gc-stat-card">

                            <div className="gc-stat-icon gc-stat-blue">
                                <Wallet size={23} />
                            </div>

                            <div>
                                <span>Total paiements</span>
                                <strong>{statistiques.total}</strong>
                            </div>

                        </div>

                        <div className="gc-stat-card">

                            <div className="gc-stat-icon gc-stat-orange">
                                <Clock size={23} />
                            </div>

                            <div>
                                <span>À vérifier</span>
                                <strong>{statistiques.enAttente}</strong>
                            </div>

                        </div>

                        <div className="gc-stat-card">

                            <div className="gc-stat-icon gc-stat-green">
                                <CheckCircle size={23} />
                            </div>

                            <div>
                                <span>Paiements confirmés</span>
                                <strong>{statistiques.confirmes}</strong>
                            </div>

                        </div>

                        <div className="gc-stat-card">

                            <div className="gc-stat-icon gc-stat-purple">
                                <FileText size={23} />
                            </div>

                            <div>
                                <span>Certificats à émettre</span>
                                <strong>{statistiques.certificatsAEmettre}</strong>
                            </div>

                        </div>

                    </div>

                    {/* =================================================
                        MONTANT ENCAISSE
                    ================================================= */}

                    <div className="gc-revenue-card">

                        <div className="gc-revenue-icon">
                            <Banknote size={27} />
                        </div>

                        <div className="gc-revenue-content">

                            <span>
                                Total des paiements confirmés en XAF
                            </span>

                            <strong>
                                {formatMontant(
                                    statistiques.montantConfirme,
                                    "XAF"
                                )}
                            </strong>

                        </div>

                    </div>

                    {/* =================================================
                        FILTRES
                    ================================================= */}

                    <div className="gc-filters">

                        <div className="gc-search-box">

                            <Search size={19} />

                            <input
                                type="text"
                                placeholder="Rechercher un apprenant, une référence..."
                                value={search}
                                onChange={(e) =>
                                    setSearch(e.target.value)
                                }
                            />

                            {search && (

                                <button
                                    type="button"
                                    onClick={() => setSearch("")}
                                    aria-label="Effacer la recherche"
                                >
                                    <X size={17} />
                                </button>

                            )}

                        </div>

                        <div className="gc-filter-select">

                            <Filter size={17} />

                            <select
                                value={filterStatut}
                                onChange={(e) =>
                                    setFilterStatut(e.target.value)
                                }
                            >

                                <option value="tous">Tous les statuts</option>
                                <option value="en_attente">En attente</option>
                                <option value="en_verification">À vérifier</option>
                                <option value="confirme">Confirmés</option>
                                <option value="echoue">Rejetés</option>
                                <option value="annule">Annulés</option>
                                <option value="rembourse">Remboursés</option>

                            </select>

                        </div>

                        <div className="gc-filter-select">

                            <CreditCard size={17} />

                            <select
                                value={filterMoyen}
                                onChange={(e) =>
                                    setFilterMoyen(e.target.value)
                                }
                            >

                                <option value="tous">Tous les moyens</option>
                                <option value="airtel_money">Airtel Money</option>
                                <option value="moov_money">Moov Money</option>
                                <option value="crypto">Cryptomonnaie</option>
                                <option value="carte_bancaire">Carte bancaire</option>

                            </select>

                        </div>

                        <button
                            type="button"
                            className="gc-refresh-button"
                            onClick={() => fetchPaiements(false)}
                            disabled={refreshing}
                        >

                            <RefreshCw
                                size={18}
                                className={refreshing ? "gc-spin" : ""}
                            />

                            Actualiser

                        </button>

                    </div>

                    {/* =================================================
                        TABLEAU DES PAIEMENTS
                    ================================================= */}

                    <div className="gc-table-container">

                        <div className="gc-table-header">

                            <div>

                                <h2>
                                    <CreditCard size={20} />
                                    Historique des paiements
                                </h2>

                                <span>
                                    {paiementsFiltres.length} résultat(s)
                                </span>

                            </div>

                        </div>

                        {loading ? (

                            <div className="gc-loading">

                                <LoaderCircle
                                    size={35}
                                    className="gc-spin"
                                />

                                <p>Chargement des paiements...</p>

                            </div>

                        ) : paiementsFiltres.length === 0 ? (

                            <div className="gc-empty">

                                <Wallet size={45} />

                                <h3>Aucun paiement trouvé</h3>

                                <p>
                                    {error
                                        ? "Vérifiez votre connexion et réessayez."
                                        : "Les demandes de paiement apparaîtront ici."}
                                </p>

                                {error && (

                                    <button
                                        type="button"
                                        onClick={() => fetchPaiements()}
                                    >
                                        Réessayer
                                    </button>

                                )}

                            </div>

                        ) : (

                            <div className="gc-table-scroll">

                                <table className="gc-table">

                                    <thead>

                                        <tr>
                                            <th>Apprenant</th>
                                            <th>Formation</th>
                                            <th>Moyen de paiement</th>
                                            <th>Montant</th>
                                            <th>Référence</th>
                                            <th>Statut paiement</th>
                                            <th>Certificat</th>
                                            <th>Date</th>
                                            <th>Actions</th>
                                        </tr>

                                    </thead>

                                    <tbody>

                                        {paiementsFiltres.map((paiement) => (

                                            <tr key={paiement.id}>

                                                {/* APPRENANT */}

                                                <td>

                                                    <div className="gc-user-cell">

                                                        <div className="gc-avatar">
                                                            <User size={19} />
                                                        </div>

                                                        <div>

                                                            <strong>
                                                                {getNomComplet(paiement)}
                                                            </strong>

                                                            <small>
                                                                {paiement.email || "Email non renseigné"}
                                                            </small>

                                                        </div>

                                                    </div>

                                                </td>

                                                {/* FORMATION */}

                                                <td>

                                                    <span className="gc-formation-name">
                                                        {paiement.titre ||
                                                            paiement.formation_nom ||
                                                            "Formation"}
                                                    </span>

                                                </td>

                                                {/* MOYEN */}

                                                <td>
                                                    {renderMoyenPaiement(
                                                        paiement.moyen_paiement
                                                    )}
                                                </td>

                                                {/* MONTANT */}

                                                <td>

                                                    <strong className="gc-amount">
                                                        {formatMontant(
                                                            paiement.montant,
                                                            paiement.devise
                                                        )}
                                                    </strong>

                                                </td>

                                                {/* REFERENCE */}

                                                <td>

                                                    <span className="gc-reference">
                                                        {paiement.reference_transaction ||
                                                            "Non renseignée"}
                                                    </span>

                                                </td>

                                                {/* STATUT PAIEMENT */}

                                                <td>
                                                    {renderStatut(paiement.statut)}
                                                </td>

                                                {/* STATUT CERTIFICAT */}

                                                <td>
                                                    {renderStatutCertificat(
                                                        paiement.statut_certificat
                                                    )}
                                                </td>

                                                {/* DATE */}

                                                <td>

                                                    <span className="gc-date">
                                                        {formatDate(paiement.created_at)}
                                                    </span>

                                                </td>

                                                {/* ACTIONS */}

                                                <td>

                                                    <div className="gc-actions">

                                                        <button
                                                            type="button"
                                                            className="gc-action-view"
                                                            title="Voir les détails"
                                                            onClick={() =>
                                                                setSelectedPaiement(paiement)
                                                            }
                                                        >
                                                            <Eye size={17} />
                                                        </button>

                                                        {paiementEnAttente(paiement) && (

                                                            <>

                                                                <button
                                                                    type="button"
                                                                    className="gc-action-confirm"
                                                                    title="Confirmer le paiement"
                                                                    disabled={processingId === paiement.id}
                                                                    onClick={() =>
                                                                        confirmerPaiement(paiement)
                                                                    }
                                                                >
                                                                    <CheckCircle size={17} />
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    className="gc-action-reject"
                                                                    title="Rejeter le paiement"
                                                                    disabled={processingId === paiement.id}
                                                                    onClick={() =>
                                                                        rejeterPaiement(paiement)
                                                                    }
                                                                >
                                                                    <XCircle size={17} />
                                                                </button>

                                                            </>

                                                        )}

                                                        {certificatEligible(paiement) && (

                                                            <button
                                                                type="button"
                                                                className="gc-action-confirm"
                                                                title="Générer le certificat PDF"
                                                                disabled={processingId === paiement.id}
                                                                onClick={() =>
                                                                    genererCertificatPDF(paiement)
                                                                }
                                                            >

                                                                {processingId === paiement.id ? (
                                                                    <LoaderCircle
                                                                        size={17}
                                                                        className="gc-spin"
                                                                    />
                                                                ) : (
                                                                    <Award size={17} />
                                                                )}

                                                            </button>

                                                        )}

                                                        {paiement.statut_certificat === "genere" && (

                                                            <span
                                                                className="gc-status gc-confirmed"
                                                                title="Certificat déjà généré"
                                                            >
                                                                <CheckCircle size={15} />
                                                                PDF prêt
                                                            </span>

                                                        )}

                                                    </div>

                                                </td>

                                            </tr>

                                        ))}

                                    </tbody>

                                </table>

                            </div>

                        )}

                    </div>

                    {/* =================================================
                        MODALE DETAILS
                    ================================================= */}

                    {selectedPaiement && (

                        <div
                            className="gc-modal-overlay"
                            onClick={fermerModal}
                        >

                            <div
                                className="gc-modal"
                                onClick={(e) => e.stopPropagation()}
                            >

                                {/* EN-TETE */}

                                <div className="gc-modal-header">

                                    <div>

                                        <span>DÉTAILS DU PAIEMENT</span>

                                        <h2>
                                            Paiement #{selectedPaiement.id}
                                        </h2>

                                    </div>

                                    <button
                                        type="button"
                                        onClick={fermerModal}
                                        aria-label="Fermer"
                                        disabled={processingId !== null}
                                    >
                                        <X size={22} />
                                    </button>

                                </div>

                                {/* CONTENU */}

                                <div className="gc-modal-body">

                                    {/* APPRENANT */}

                                    <div className="gc-detail-user">

                                        <div className="gc-detail-avatar">
                                            <User size={28} />
                                        </div>

                                        <div>

                                            <h3>
                                                {getNomComplet(selectedPaiement)}
                                            </h3>

                                            <p>
                                                {selectedPaiement.email ||
                                                    "Email non renseigné"}
                                            </p>

                                            <small>
                                                {selectedPaiement.telephone ||
                                                    "Téléphone non renseigné"}
                                            </small>

                                        </div>

                                    </div>

                                    {/* FORMATION */}

                                    <div className="gc-detail-section">

                                        <h3>
                                            <GraduationCap size={19} />
                                            Formation
                                        </h3>

                                        <p>
                                            {selectedPaiement.titre ||
                                                selectedPaiement.formation_nom ||
                                                "Formation"}
                                        </p>

                                    </div>

                                    {/* INFORMATIONS */}

                                    <div className="gc-detail-grid">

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
                                            <span>Moyen de paiement</span>

                                            <strong>
                                                {MOYENS_PAIEMENT[
                                                    selectedPaiement.moyen_paiement
                                                ]?.label ||
                                                    selectedPaiement.moyen_paiement}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Référence transaction</span>

                                            <strong>
                                                {selectedPaiement.reference_transaction ||
                                                    "Non renseignée"}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Numéro certificat</span>

                                            <strong>
                                                {selectedPaiement.numero_certificat ||
                                                    "Non attribué"}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Date de demande</span>

                                            <strong>
                                                {formatDate(selectedPaiement.created_at)}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Date de paiement</span>

                                            <strong>
                                                {formatDate(selectedPaiement.date_paiement)}
                                            </strong>
                                        </div>

                                    </div>

                                    {/* STATUTS */}

                                    <div className="gc-detail-status">

                                        <div>

                                            <span>Statut du paiement</span>

                                            {renderStatut(selectedPaiement.statut)}

                                        </div>

                                        <div>

                                            <span>Statut du certificat</span>

                                            {renderStatutCertificat(
                                                selectedPaiement.statut_certificat
                                            )}

                                        </div>

                                    </div>

                                    {/* NOTIFICATION PAIEMENT CONFIRME */}

                                    {selectedPaiement.statut === "confirme" && (

                                        <div className="gc-issuance-notice">

                                            <ShieldCheck size={23} />

                                            <div>

                                                <strong>
                                                    Paiement confirmé
                                                </strong>

                                                <p>
                                                    Le paiement a été validé.
                                                    Vous pouvez maintenant générer
                                                    le certificat PDF si celui-ci
                                                    n'a pas encore été émis.
                                                </p>

                                            </div>

                                        </div>

                                    )}

                                    {/* CERTIFICAT GENERE */}

                                    {selectedPaiement.statut_certificat === "genere" && (

                                        <div className="gc-issuance-notice">

                                            <Award size={23} />

                                            <div>

                                                <strong>
                                                    Certificat déjà généré
                                                </strong>

                                                <p>
                                                    Le certificat PDF a été émis
                                                    avec succès. L'apprenant peut
                                                    maintenant le télécharger depuis
                                                    son espace personnel.
                                                </p>

                                            </div>

                                        </div>

                                    )}

                                </div>

                                {/* PIED MODALE */}

                                <div className="gc-modal-footer">

                                    <button
                                        type="button"
                                        className="gc-close-button"
                                        onClick={fermerModal}
                                        disabled={processingId !== null}
                                    >
                                        Fermer
                                    </button>

                                    {/* REJETER */}

                                    {paiementEnAttente(selectedPaiement) && (

                                        <button
                                            type="button"
                                            className="gc-reject-button"
                                            disabled={processingId === selectedPaiement.id}
                                            onClick={() =>
                                                rejeterPaiement(selectedPaiement)
                                            }
                                        >

                                            {processingId === selectedPaiement.id ? (
                                                <LoaderCircle
                                                    size={17}
                                                    className="gc-spin"
                                                />
                                            ) : (
                                                <XCircle size={17} />
                                            )}

                                            Rejeter

                                        </button>

                                    )}

                                    {/* CONFIRMER */}

                                    {paiementEnAttente(selectedPaiement) && (

                                        <button
                                            type="button"
                                            className="gc-confirm-button"
                                            disabled={processingId === selectedPaiement.id}
                                            onClick={() =>
                                                confirmerPaiement(selectedPaiement)
                                            }
                                        >

                                            {processingId === selectedPaiement.id ? (
                                                <LoaderCircle
                                                    size={17}
                                                    className="gc-spin"
                                                />
                                            ) : (
                                                <CheckCircle size={17} />
                                            )}

                                            Confirmer le paiement

                                        </button>

                                    )}

                                    {/* GENERER PDF */}

                                    {certificatEligible(selectedPaiement) && (

                                        <button
                                            type="button"
                                            className="gc-confirm-button"
                                            disabled={processingId === selectedPaiement.id}
                                            onClick={() =>
                                                genererCertificatPDF(selectedPaiement)
                                            }
                                        >

                                            {processingId === selectedPaiement.id ? (
                                                <LoaderCircle
                                                    size={17}
                                                    className="gc-spin"
                                                />
                                            ) : (
                                                <Award size={17} />
                                            )}

                                            Générer le certificat PDF

                                        </button>

                                    )}

                                    {/* CERTIFICAT DEJA GENERE */}

                                    {selectedPaiement.statut_certificat === "genere" && (

                                        <span className="gc-status gc-confirmed">
                                            <CheckCircle size={16} />
                                            Certificat disponible
                                        </span>

                                    )}

                                </div>

                            </div>

                        </div>

                    )}

                </div>

            </main>

        </div>

    );

}

export default GestionCertificats;