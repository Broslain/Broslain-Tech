import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import {
    Award,
    BookOpen,
    CheckCircle,
    Clock,
    CreditCard,
    Download,
    Search,
    RefreshCw,
    AlertCircle,
    X,
    Copy,
    Wallet,
    Smartphone,
    ShieldCheck,
    FileText,
    CalendarDays,
    ChevronRight,
    Info,
    Loader2,
} from "lucide-react";

import { API_URL as API } from "../config/api";

import "./MesCertificats.css";

// ======================================================
// MOYENS DE PAIEMENT
// ======================================================

const MOYENS_PAIEMENT = [
    {
        id: "airtel_money",
        nom: "Airtel Money",
        description: "Paiement mobile Airtel",
        icon: Smartphone,
        couleur: "#e53935",
    },
    {
        id: "moov_money",
        nom: "Moov Money",
        description: "Paiement mobile Moov",
        icon: Wallet,
        couleur: "#087eea",
    },
    {
        id: "crypto",
        nom: "Cryptomonnaie",
        description: "Paiement par adresse crypto",
        icon: CreditCard,
        couleur: "#e09b22",
    },
];

// ======================================================
// FONCTIONS UTILITAIRES
// ======================================================

const obtenirToken = () => localStorage.getItem("userToken");

const apiRequest = async (url, options = {}) => {
    const token = obtenirToken();

    const headers = {
        ...(options.headers || {}),
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    if (
        options.body &&
        !(options.body instanceof FormData)
    ) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${API}${url}`, {
        ...options,
        headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.message ||
            data.error ||
            "Une erreur est survenue."
        );
    }

    return data;
};

const formaterMontant = (montant, devise = "XAF") => {
    const valeur = Number(montant || 0);

    return new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: devise || "XAF",
        maximumFractionDigits: 0,
    }).format(valeur);
};

const formaterDate = (date) => {
    if (!date) return "Non disponible";

    const valeur = new Date(date);

    if (Number.isNaN(valeur.getTime())) {
        return "Non disponible";
    }

    return valeur.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    });
};

const obtenirStatutCertificat = (statut) => {
    const statuts = {
        en_attente: {
            label: "En attente de paiement",
            classe: "mc-status-pending",
            icon: Clock,
        },
        paye: {
            label: "Paiement confirmé",
            classe: "mc-status-paid",
            icon: CheckCircle,
        },
        genere: {
            label: "Certificat disponible",
            classe: "mc-status-generated",
            icon: Award,
        },
        annule: {
            label: "Demande annulée",
            classe: "mc-status-cancelled",
            icon: X,
        },
    };

    return statuts[statut] || {
        label: statut || "Inconnu",
        classe: "mc-status-pending",
        icon: AlertCircle,
    };
};

const obtenirStatutPaiement = (statut) => {
    const statuts = {
        en_attente: "En attente",
        en_verification: "En vérification",
        confirme: "Confirmé",
        echoue: "Échoué",
        annule: "Annulé",
        rembourse: "Remboursé",
    };

    return statuts[statut] || statut || "Inconnu";
};

// ======================================================
// COMPOSANT PRINCIPAL
// ======================================================

function MesCertificats() {

    // --------------------------------------------------
    // ÉTATS
    // --------------------------------------------------

    const [certificats, setCertificats] = useState([]);
    const [paiements, setPaiements] = useState([]);
    const [formations, setFormations] = useState([]);

    const [coordonneesPaiement, setCoordonneesPaiement] = useState({
        airtel_money: "",
        moov_money: "",
        crypto_adresse: "",
    });

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [erreur, setErreur] = useState("");
    const [succes, setSucces] = useState("");

    const [recherche, setRecherche] = useState("");
    const [filtreStatut, setFiltreStatut] = useState("tous");

    const [modalPaiement, setModalPaiement] = useState(false);
    const [selectedCertificat, setSelectedCertificat] = useState(null);

    const [moyenPaiement, setMoyenPaiement] = useState("airtel_money");
    const [referenceTransaction, setReferenceTransaction] = useState("");

    const [copied, setCopied] = useState(false);
    const [loadingPaiement, setLoadingPaiement] = useState(false);
    const [loadingParametres, setLoadingParametres] = useState(false);

    // --------------------------------------------------
    // CHARGEMENT DES CERTIFICATS
    // --------------------------------------------------

    const chargerCertificats = useCallback(async () => {
        const data = await apiRequest(
            "/certificats/mes-certificats"
        );

        setCertificats(data.certificats || []);
    }, []);

    // --------------------------------------------------
    // CHARGEMENT DES PAIEMENTS
    // --------------------------------------------------

    const chargerPaiements = useCallback(async () => {
        const data = await apiRequest(
            "/paiements-certificats/mes-paiements"
        );

        setPaiements(data.paiements || []);
    }, []);

    // --------------------------------------------------
    // CHARGEMENT DES FORMATIONS
    // --------------------------------------------------

    const chargerFormations = useCallback(async () => {
        const data = await apiRequest("/formations");

        setFormations(data.formations || []);
    }, []);

    // --------------------------------------------------
    // CHARGEMENT DES COORDONNÉES DE PAIEMENT
    // --------------------------------------------------

    const chargerParametresPaiement = useCallback(async () => {
        setLoadingParametres(true);

        try {
            const data = await apiRequest(
                "/paiements-certificats/parametres"
            );

            if (!data.success || !data.parametres) {
                throw new Error(
                    "Les coordonnées de paiement sont indisponibles."
                );
            }

            setCoordonneesPaiement({
                airtel_money:
                    data.parametres.airtel_money || "",

                moov_money:
                    data.parametres.moov_money || "",

                crypto_adresse:
                    data.parametres.crypto_adresse || "",
            });
        } finally {
            setLoadingParametres(false);
        }
    }, []);

    // --------------------------------------------------
    // CHARGEMENT GLOBAL
    // --------------------------------------------------

    const chargerDonnees = useCallback(async (actualiser = false) => {

        if (actualiser) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setErreur("");

        try {

            await Promise.all([
                chargerCertificats(),
                chargerPaiements(),
                chargerFormations(),
                chargerParametresPaiement(),
            ]);

        } catch (error) {

            console.error(
                "Erreur chargement certificats :",
                error
            );

            setErreur(
                error.message ||
                "Impossible de charger les données."
            );

        } finally {

            setLoading(false);
            setRefreshing(false);

        }

    }, [
        chargerCertificats,
        chargerPaiements,
        chargerFormations,
        chargerParametresPaiement,
    ]);

    useEffect(() => {
        chargerDonnees();
    }, [chargerDonnees]);

    // --------------------------------------------------
    // STATISTIQUES
    // --------------------------------------------------

    const statistiques = useMemo(() => {

        return {
            total: certificats.length,

            enAttente: certificats.filter(
                (c) => c.statut === "en_attente"
            ).length,

            payes: certificats.filter(
                (c) => c.statut === "paye"
            ).length,

            disponibles: certificats.filter(
                (c) => c.statut === "genere"
            ).length,
        };

    }, [certificats]);

    // --------------------------------------------------
    // FORMATIONS DISPONIBLES
    // --------------------------------------------------

    const formationsDisponibles = useMemo(() => {

        return formations.filter((formation) => {

            const dejaDemande = certificats.some(
                (certificat) =>
                    Number(certificat.formation_id) ===
                    Number(formation.id)
            );

            return (
                !dejaDemande &&
                formation.statut === "publie"
            );

        });

    }, [formations, certificats]);

    // --------------------------------------------------
    // FILTRAGE CERTIFICATS
    // --------------------------------------------------

    const certificatsFiltres = useMemo(() => {

        return certificats.filter((certificat) => {

            const titre = (
                certificat.formation_titre ||
                certificat.titre ||
                certificat.formation_nom ||
                certificat.nom ||
                ""
            ).toLowerCase();

            const correspondRecherche = titre.includes(
                recherche.toLowerCase()
            );

            const correspondStatut =
                filtreStatut === "tous" ||
                certificat.statut === filtreStatut;

            return correspondRecherche && correspondStatut;

        });

    }, [certificats, recherche, filtreStatut]);

    // --------------------------------------------------
    // RECHERCHER LE PAIEMENT D'UN CERTIFICAT
    // --------------------------------------------------

    const trouverPaiement = (certificatId) => {

        return paiements.find(
            (paiement) =>
                Number(paiement.certificat_id) ===
                Number(certificatId)
        );

    };

    // --------------------------------------------------
    // DEMANDER UN CERTIFICAT
    // --------------------------------------------------

    const demanderCertificat = async (formation) => {

        const confirmation = window.confirm(
            `Voulez-vous demander le certificat de la formation "${formation.titre || formation.nom}" ?`
        );

        if (!confirmation) return;

        setErreur("");
        setSucces("");

        try {

            await apiRequest(
                `/certificats/demander/${formation.id}`,
                {
                    method: "POST",
                }
            );

            setSucces(
                "Votre demande de certificat a été enregistrée."
            );

            await chargerDonnees(true);

        } catch (error) {

            setErreur(error.message);

        }

    };

    // --------------------------------------------------
    // OUVRIR MODAL PAIEMENT
    // --------------------------------------------------

    const ouvrirPaiement = (certificat) => {

        if (certificat.statut !== "en_attente") {

            setErreur(
                "Ce certificat n'est pas en attente de paiement."
            );

            return;
        }

        setSelectedCertificat(certificat);
        setMoyenPaiement("airtel_money");
        setReferenceTransaction("");
        setCopied(false);
        setModalPaiement(true);
        setErreur("");
        setSucces("");

    };

    // --------------------------------------------------
    // FERMER MODAL
    // --------------------------------------------------

    const fermerPaiement = () => {

        if (loadingPaiement) return;

        setModalPaiement(false);
        setSelectedCertificat(null);
        setReferenceTransaction("");
        setCopied(false);

    };

    // --------------------------------------------------
    // DESTINATION DE PAIEMENT
    // --------------------------------------------------

    const destinationPaiement = useMemo(() => {

        const destinations = {
            airtel_money: coordonneesPaiement.airtel_money,
            moov_money: coordonneesPaiement.moov_money,
            crypto: coordonneesPaiement.crypto_adresse,
        };

        return destinations[moyenPaiement] || "";

    }, [coordonneesPaiement, moyenPaiement]);

    const libelleDestination =
        moyenPaiement === "crypto"
            ? "Adresse de paiement crypto"
            : "Numéro de paiement";

    // --------------------------------------------------
    // COPIER LES COORDONNÉES
    // --------------------------------------------------

    const copierNumero = async () => {

        if (!destinationPaiement) {

            setErreur(
                "Les coordonnées de ce moyen de paiement ne sont pas configurées."
            );

            return;
        }

        try {

            await navigator.clipboard.writeText(
                destinationPaiement
            );

            setCopied(true);

            setTimeout(() => {
                setCopied(false);
            }, 2500);

        } catch (error) {

            setErreur(
                "Impossible de copier les coordonnées."
            );

        }

    };

    // --------------------------------------------------
    // ENVOYER LE PAIEMENT
    // --------------------------------------------------

    const soumettrePaiement = async (event) => {

        event.preventDefault();

        if (!selectedCertificat) return;

        if (!destinationPaiement) {

            setErreur(
                "Les coordonnées de paiement ne sont pas disponibles. Contactez l'administration."
            );

            return;
        }

        if (!referenceTransaction.trim()) {

            setErreur(
                "Veuillez saisir la référence de votre transaction."
            );

            return;
        }

        if (referenceTransaction.trim().length < 3) {

            setErreur(
                "La référence de transaction est trop courte."
            );

            return;
        }

        setLoadingPaiement(true);
        setErreur("");

        try {

            await apiRequest(
                `/paiements-certificats/${selectedCertificat.id}`,
                {
                    method: "POST",

                    body: JSON.stringify({
                        moyen_paiement: moyenPaiement,

                        reference_transaction:
                            referenceTransaction.trim(),
                    }),
                }
            );

            setModalPaiement(false);
            setSelectedCertificat(null);
            setReferenceTransaction("");

            setSucces(
                "Votre référence de paiement a été envoyée. Votre paiement est maintenant en attente de vérification par l'administration."
            );

            await chargerDonnees(true);

        } catch (error) {

            setErreur(error.message);

        } finally {

            setLoadingPaiement(false);

        }

    };

    // --------------------------------------------------
    // TÉLÉCHARGER CERTIFICAT
    // --------------------------------------------------

    const telechargerCertificat = async (certificat) => {

        try {

            setErreur("");

            const token = obtenirToken();

            const response = await fetch(
                `${API}/certificats/${certificat.id}/telecharger`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {

                const data = await response.json().catch(() => ({}));

                throw new Error(
                    data.message ||
                    "Impossible de télécharger le certificat."
                );

            }

            const blob = await response.blob();

            const url = window.URL.createObjectURL(blob);

            const lien = document.createElement("a");

            lien.href = url;

            lien.download =
                `certificat-${certificat.numero_certificat || certificat.id}.pdf`;

            document.body.appendChild(lien);

            lien.click();

            lien.remove();

            window.URL.revokeObjectURL(url);

        } catch (error) {

            setErreur(error.message);

        }

    };

    // --------------------------------------------------
    // AFFICHAGE CHARGEMENT
    // --------------------------------------------------

    if (loading) {

        return (
            <div className="mc-loading">

                <Loader2 className="mc-loading-icon" />

                <p>
                    Chargement de vos certificats...
                </p>

            </div>
        );

    }

    // --------------------------------------------------
    // RENDU PRINCIPAL
    // --------------------------------------------------

    return (

        <main className="mc-page">

            {/* EN-TÊTE */}

            <section className="mc-header">

                <div>

                    <span className="mc-header-tag">
                        <Award size={16} />
                        BROSLAIN TECH ACADEMY
                    </span>

                    <h1>Mes certificats</h1>

                    <p>
                        Consultez vos demandes, suivez vos paiements
                        et téléchargez vos certificats.
                    </p>

                </div>

                <button
                    className="mc-refresh-btn"
                    onClick={() => chargerDonnees(true)}
                    disabled={refreshing}
                >

                    <RefreshCw
                        size={17}
                        className={refreshing ? "mc-spin" : ""}
                    />

                    Actualiser

                </button>

            </section>

            {/* ALERTES */}

            {erreur && (

                <div className="mc-alert mc-alert-error">

                    <AlertCircle size={19} />

                    <span>{erreur}</span>

                    <button onClick={() => setErreur("")}>
                        <X size={17} />
                    </button>

                </div>

            )}

            {succes && (

                <div className="mc-alert mc-alert-success">

                    <CheckCircle size={19} />

                    <span>{succes}</span>

                    <button onClick={() => setSucces("")}>
                        <X size={17} />
                    </button>

                </div>

            )}

            {/* STATISTIQUES */}

            <section className="mc-stats-grid">

                <div className="mc-stat-card">

                    <div className="mc-stat-icon mc-stat-blue">
                        <Award size={23} />
                    </div>

                    <div>
                        <span>Total des demandes</span>
                        <strong>{statistiques.total}</strong>
                    </div>

                </div>

                <div className="mc-stat-card">

                    <div className="mc-stat-icon mc-stat-orange">
                        <Clock size={23} />
                    </div>

                    <div>
                        <span>En attente</span>
                        <strong>{statistiques.enAttente}</strong>
                    </div>

                </div>

                <div className="mc-stat-card">

                    <div className="mc-stat-icon mc-stat-green">
                        <CheckCircle size={23} />
                    </div>

                    <div>
                        <span>Paiements confirmés</span>
                        <strong>{statistiques.payes}</strong>
                    </div>

                </div>

                <div className="mc-stat-card">

                    <div className="mc-stat-icon mc-stat-purple">
                        <FileText size={23} />
                    </div>

                    <div>
                        <span>Certificats disponibles</span>
                        <strong>{statistiques.disponibles}</strong>
                    </div>

                </div>

            </section>

            {/* FORMATIONS DISPONIBLES */}

            {formationsDisponibles.length > 0 && (

                <section className="mc-section">

                    <div className="mc-section-heading">

                        <div>

                            <span className="mc-section-label">
                                FORMATIONS TERMINÉES
                            </span>

                            <h2>Demander un certificat</h2>

                            <p>
                                Sélectionnez une formation pour demander
                                votre certificat de réussite.
                            </p>

                        </div>

                        <BookOpen size={28} />

                    </div>

                    <div className="mc-formations-grid">

                        {formationsDisponibles.map((formation) => (

                            <article
                                className="mc-formation-card"
                                key={formation.id}
                            >

                                <div className="mc-formation-icon">
                                    <BookOpen size={25} />
                                </div>

                                <div className="mc-formation-content">

                                    <h3>
                                        {formation.titre || formation.nom}
                                    </h3>

                                    <p>
                                        {formation.description ||
                                            "Formation disponible sur Broslain Tech Academy."}
                                    </p>

                                    <span className="mc-free-badge">
                                        FORMATION GRATUITE
                                    </span>

                                </div>

                                <button
                                    className="mc-request-btn"
                                    onClick={() =>
                                        demanderCertificat(formation)
                                    }
                                >

                                    Demander

                                    <ChevronRight size={17} />

                                </button>

                            </article>

                        ))}

                    </div>

                </section>

            )}

            {/* LISTE DES CERTIFICATS */}

            <section className="mc-section">

                <div className="mc-section-heading">

                    <div>

                        <span className="mc-section-label">
                            ESPACE PERSONNEL
                        </span>

                        <h2>Historique de mes certificats</h2>

                        <p>
                            Retrouvez ici toutes vos demandes de certificats.
                        </p>

                    </div>

                    <Award size={28} />

                </div>

                {/* FILTRES */}

                <div className="mc-toolbar">

                    <div className="mc-search">

                        <Search size={18} />

                        <input
                            type="text"
                            placeholder="Rechercher une formation..."
                            value={recherche}
                            onChange={(e) =>
                                setRecherche(e.target.value)
                            }
                        />

                    </div>

                    <select
                        className="mc-filter"
                        value={filtreStatut}
                        onChange={(e) =>
                            setFiltreStatut(e.target.value)
                        }
                    >

                        <option value="tous">
                            Tous les statuts
                        </option>

                        <option value="en_attente">
                            En attente
                        </option>

                        <option value="paye">
                            Paiement confirmé
                        </option>

                        <option value="genere">
                            Disponible
                        </option>

                        <option value="annule">
                            Annulé
                        </option>

                    </select>

                </div>

                {/* CARTES CERTIFICATS */}

                {certificatsFiltres.length > 0 ? (

                    <div className="mc-certificates-grid">

                        {certificatsFiltres.map((certificat) => {

                            const statut = obtenirStatutCertificat(
                                certificat.statut
                            );

                            const IconStatut = statut.icon;

                            const paiement = trouverPaiement(
                                certificat.id
                            );

                            const titre =
                                certificat.formation_titre ||
                                certificat.titre ||
                                certificat.formation_nom ||
                                certificat.nom ||
                                "Formation";

                            return (

                                <article
                                    className="mc-certificate-card"
                                    key={certificat.id}
                                >

                                    <div className="mc-certificate-top">

                                        <div className="mc-certificate-icon">
                                            <Award size={26} />
                                        </div>

                                        <span
                                            className={`mc-status-badge ${statut.classe}`}
                                        >

                                            <IconStatut size={14} />

                                            {statut.label}

                                        </span>

                                    </div>

                                    <div className="mc-certificate-content">

                                        <h3>{titre}</h3>

                                        <div className="mc-certificate-meta">

                                            <span>

                                                <CalendarDays size={15} />

                                                Demande :

                                                {" "}

                                                {formaterDate(
                                                    certificat.date_demande ||
                                                    certificat.created_at
                                                )}

                                            </span>

                                            {certificat.numero_certificat && (

                                                <span>

                                                    <FileText size={15} />

                                                    N° :

                                                    {" "}

                                                    {certificat.numero_certificat}

                                                </span>

                                            )}

                                        </div>

                                        <div className="mc-certificate-price">

                                            <span>
                                                Montant du certificat
                                            </span>

                                            <strong>
                                                {formaterMontant(
                                                    certificat.montant ??
                                                    certificat.prix,
                                                    certificat.devise || "XAF"
                                                )}
                                            </strong>

                                        </div>

                                        {/* INFORMATIONS PAIEMENT */}

                                        {paiement && (

                                            <div className="mc-payment-box">

                                                <div className="mc-payment-row">

                                                    <span>
                                                        Moyen de paiement
                                                    </span>

                                                    <strong>
                                                        {
                                                            MOYENS_PAIEMENT.find(
                                                                (m) =>
                                                                    m.id === paiement.moyen_paiement
                                                            )?.nom ||
                                                            paiement.moyen_paiement
                                                        }
                                                    </strong>

                                                </div>

                                                <div className="mc-payment-row">

                                                    <span>
                                                        Référence
                                                    </span>

                                                    <strong>
                                                        {paiement.reference_transaction ||
                                                            "Non renseignée"}
                                                    </strong>

                                                </div>

                                                <div className="mc-payment-row">

                                                    <span>
                                                        État du paiement
                                                    </span>

                                                    <strong
                                                        className={`mc-payment-status mc-payment-${paiement.statut}`}
                                                    >

                                                        {obtenirStatutPaiement(
                                                            paiement.statut
                                                        )}

                                                    </strong>

                                                </div>

                                            </div>

                                        )}

                                    </div>

                                    <div className="mc-certificate-actions">

                                        {certificat.statut === "en_attente" && (

                                            <button
                                                className="mc-pay-btn"
                                                onClick={() =>
                                                    ouvrirPaiement(certificat)
                                                }
                                            >

                                                <CreditCard size={17} />

                                                Payer mon certificat

                                            </button>

                                        )}

                                        {certificat.statut === "paye" && (

                                            <div className="mc-processing">

                                                <Clock size={17} />

                                                Paiement confirmé. Certificat en préparation.

                                            </div>

                                        )}

                                        {certificat.statut === "genere" && (

                                            <button
                                                className="mc-download-btn"
                                                onClick={() =>
                                                    telechargerCertificat(certificat)
                                                }
                                            >

                                                <Download size={17} />

                                                Télécharger mon certificat

                                            </button>

                                        )}

                                        {certificat.statut === "annule" && (

                                            <div className="mc-cancelled-message">
                                                Cette demande a été annulée.
                                            </div>

                                        )}

                                    </div>

                                </article>

                            );

                        })}

                    </div>

                ) : (

                    <div className="mc-empty">

                        <div className="mc-empty-icon">
                            <Award size={35} />
                        </div>

                        <h3>Aucun certificat trouvé</h3>

                        <p>
                            Vos demandes de certificats apparaîtront ici.
                        </p>

                    </div>

                )}

            </section>

            {/* MODAL PAIEMENT */}

            {modalPaiement && selectedCertificat && (

                <div
                    className="mc-modal-overlay"
                    onMouseDown={(e) => {

                        if (e.target === e.currentTarget) {
                            fermerPaiement();
                        }

                    }}
                >

                    <div className="mc-modal">

                        <div className="mc-modal-header">

                            <div>

                                <span className="mc-section-label">
                                    PAIEMENT DU CERTIFICAT
                                </span>

                                <h2>Finaliser mon paiement</h2>

                            </div>

                            <button
                                className="mc-modal-close"
                                onClick={fermerPaiement}
                                disabled={loadingPaiement}
                            >
                                <X size={21} />
                            </button>

                        </div>

                        {/* RÉSUMÉ */}

                        <div className="mc-payment-summary">

                            <div className="mc-summary-icon">
                                <Award size={25} />
                            </div>

                            <div className="mc-summary-content">

                                <span>
                                    Certificat de réussite
                                </span>

                                <strong>
                                    {
                                        selectedCertificat.formation_titre ||
                                        selectedCertificat.titre ||
                                        selectedCertificat.formation_nom ||
                                        selectedCertificat.nom ||
                                        "Formation"
                                    }
                                </strong>

                            </div>

                            <div className="mc-summary-price">

                                <span>Montant</span>

                                <strong>
                                    {formaterMontant(
                                        selectedCertificat.montant ??
                                        selectedCertificat.prix,
                                        selectedCertificat.devise || "XAF"
                                    )}
                                </strong>

                            </div>

                        </div>

                        <form onSubmit={soumettrePaiement}>

                            {/* CHOIX MOYEN */}

                            <div className="mc-modal-section">

                                <h3>
                                    1. Choisissez votre moyen de paiement
                                </h3>

                                <div className="mc-payment-methods">

                                    {MOYENS_PAIEMENT.map((methode) => {

                                        const Icon = methode.icon;

                                        return (

                                            <button
                                                type="button"
                                                key={methode.id}
                                                className={`mc-payment-method ${
                                                    moyenPaiement === methode.id
                                                        ? "active"
                                                        : ""
                                                }`}
                                                onClick={() => {

                                                    setMoyenPaiement(methode.id);
                                                    setCopied(false);
                                                    setErreur("");

                                                }}
                                            >

                                                <Icon
                                                    size={23}
                                                    style={{
                                                        color: methode.couleur,
                                                    }}
                                                />

                                                <span>

                                                    <strong>
                                                        {methode.nom}
                                                    </strong>

                                                    <small>
                                                        {methode.description}
                                                    </small>

                                                </span>

                                                {moyenPaiement === methode.id && (

                                                    <CheckCircle
                                                        size={18}
                                                        className="mc-method-check"
                                                    />

                                                )}

                                            </button>

                                        );

                                    })}

                                </div>

                            </div>

                            {/* COORDONNÉES */}

                            <div className="mc-modal-section">

                                <h3>
                                    2. Effectuez votre paiement
                                </h3>

                                {loadingParametres ? (

                                    <div className="mc-coordinate-error">

                                        <Loader2
                                            className="mc-spin"
                                            size={18}
                                        />

                                        Chargement des coordonnées...

                                    </div>

                                ) : destinationPaiement ? (

                                    <div className="mc-payment-coordinates">

                                        <div className="mc-coordinates-heading">

                                            <ShieldCheck size={19} />

                                            <span>
                                                Coordonnées officielles de paiement
                                            </span>

                                        </div>

                                        <span className="mc-coordinate-label">
                                            {libelleDestination}
                                        </span>

                                        <div className="mc-coordinates-number">

                                            <strong>
                                                {destinationPaiement}
                                            </strong>

                                            <button
                                                type="button"
                                                className="mc-copy-number"
                                                onClick={copierNumero}
                                            >

                                                {copied ? (

                                                    <>
                                                        <CheckCircle size={16} />
                                                        Copié
                                                    </>

                                                ) : (

                                                    <>
                                                        <Copy size={16} />
                                                        Copier
                                                    </>

                                                )}

                                            </button>

                                        </div>

                                        {moyenPaiement === "crypto" && (

                                            <div className="mc-crypto-warning">

                                                <AlertCircle size={19} />

                                                <div>

                                                    <strong>
                                                        Attention au réseau blockchain
                                                    </strong>

                                                    <p>
                                                        Le réseau blockchain accepté
                                                        n'est pas précisé ici.
                                                        Contactez l'administration
                                                        pour confirmer le réseau avant
                                                        tout transfert. Un transfert
                                                        effectué sur un réseau
                                                        incompatible peut entraîner
                                                        une perte définitive des fonds.
                                                    </p>

                                                </div>

                                            </div>

                                        )}

                                    </div>

                                ) : (

                                    <div className="mc-coordinate-error">

                                        <AlertCircle size={19} />

                                        <span>
                                            Les coordonnées de ce moyen de paiement
                                            ne sont pas configurées. Contactez
                                            l'administration.
                                        </span>

                                    </div>

                                )}

                                <div className="mc-payment-instructions">

                                    <Info size={19} />

                                    <div>

                                        <strong>
                                            Instructions importantes
                                        </strong>

                                        <p>
                                            Effectuez le paiement en utilisant
                                            les coordonnées affichées ci-dessus.
                                            Conservez votre référence de transaction.
                                            L'administration vérifiera votre paiement
                                            avant de valider votre certificat.
                                        </p>

                                    </div>

                                </div>

                            </div>

                            {/* RÉFÉRENCE */}

                            <div className="mc-modal-section">

                                <h3>
                                    3. Confirmez votre transaction
                                </h3>

                                <label
                                    className="mc-reference-label"
                                    htmlFor="reference-transaction"
                                >
                                    Référence de transaction
                                </label>

                                <input
                                    id="reference-transaction"
                                    className="mc-reference-input"
                                    type="text"
                                    placeholder="Exemple : TXN123456789"
                                    value={referenceTransaction}
                                    onChange={(e) =>
                                        setReferenceTransaction(e.target.value)
                                    }
                                    required
                                    minLength={3}
                                />

                                <small className="mc-reference-help">
                                    Saisissez la référence figurant sur votre
                                    confirmation de transaction.
                                </small>

                            </div>

                            {/* ERREUR MODAL */}

                            {erreur && (

                                <div className="mc-alert mc-alert-error">

                                    <AlertCircle size={18} />

                                    <span>{erreur}</span>

                                </div>

                            )}

                            {/* ACTIONS */}

                            <div className="mc-modal-actions">

                                <button
                                    type="button"
                                    className="mc-cancel-btn"
                                    onClick={fermerPaiement}
                                    disabled={loadingPaiement}
                                >
                                    Annuler
                                </button>

                                <button
                                    type="submit"
                                    className="mc-confirm-payment-btn"
                                    disabled={
                                        loadingPaiement ||
                                        loadingParametres ||
                                        !destinationPaiement
                                    }
                                >

                                    {loadingPaiement ? (

                                        <>
                                            <Loader2
                                                size={18}
                                                className="mc-spin"
                                            />

                                            Envoi en cours...
                                        </>

                                    ) : (

                                        <>
                                            <CheckCircle size={18} />

                                            Envoyer ma référence
                                        </>

                                    )}

                                </button>

                            </div>

                        </form>

                    </div>

                </div>

            )}

        </main>

    );

}

export default MesCertificats;
