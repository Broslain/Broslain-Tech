import { useEffect, useState } from "react";

import {
    ArrowLeft,
    BookOpen,
    Clock,
    GraduationCap,
    CheckCircle,
    LoaderCircle,
    AlertCircle,
    ChevronDown,
    ChevronUp,
    PlayCircle,
    FileText,
    BookText,
    Award,
    Lock,
} from "lucide-react";

import { useNavigate, useParams } from "react-router-dom";

import "./DetailFormation.css";

// =============================================
// CONFIGURATION API
// =============================================

const API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000"
).trim().replace(/\/+$/, "");

// =============================================
// UTILITAIRES
// =============================================

const getCertificatePrice = (price) => {

    const montant = Number(price ?? 5000);

    if (montant <= 0) {
        return "Gratuit";
    }

    return `${montant.toLocaleString("fr-FR")} FCFA`;
};

const hasCertificate = (formation) => {

    return (
        formation?.certificat_actif === true ||
        formation?.certificat_actif === 1 ||
        formation?.certificat_actif === "true" ||
        formation?.certificat_actif === "t"
    );
};

// =============================================
// COMPOSANT
// =============================================

function DetailFormation() {

    const { id } = useParams();

    const navigate = useNavigate();

    const [formation, setFormation] = useState(null);

    const [chapitres, setChapitres] = useState([]);

    const [loading, setLoading] = useState(true);

    const [loadingChapitres, setLoadingChapitres] = useState(true);

    const [error, setError] = useState("");

    const [programmeError, setProgrammeError] = useState("");

    const [chapitreOuvert, setChapitreOuvert] = useState(null);

    const [token, setToken] = useState(
        localStorage.getItem("token")
    );

    // =========================================
    // HEADERS API
    // =========================================

    const getHeaders = () => {

        const headers = {
            "Content-Type": "application/json",
        };

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        return headers;
    };

    // =========================================
    // CHARGEMENT FORMATION
    // =========================================

    useEffect(() => {

        const controller = new AbortController();

        const loadFormation = async () => {

            try {

                setLoading(true);

                setError("");

                const response = await fetch(
                    `${API_URL}/api/formations/${id}`,
                    {
                        method: "GET",
                        signal: controller.signal,
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {

                    throw new Error(
                        data.message ||
                        "Formation introuvable."
                    );
                }

                setFormation(data.formation);

            } catch (err) {

                if (err.name !== "AbortError") {

                    console.error(
                        "Erreur formation :",
                        err
                    );

                    setError(err.message);
                }

            } finally {

                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        if (id) {
            loadFormation();
        }

        return () => controller.abort();

    }, [id]);

    // =========================================
    // CHARGEMENT CHAPITRES ET LEÇONS
    // =========================================

    useEffect(() => {

        const controller = new AbortController();

        const loadChapitres = async () => {

            try {

                setLoadingChapitres(true);

                setProgrammeError("");

                const urlChapitres =
                    `${API_URL}/api/chapitres?formation_id=${encodeURIComponent(id)}`;

                const response = await fetch(
                    urlChapitres,
                    {
                        method: "GET",
                        headers: getHeaders(),
                        signal: controller.signal,
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {

                    throw new Error(
                        data.message ||
                        "Impossible de charger les chapitres."
                    );
                }

                const listeChapitres =
                    data.chapitres ||
                    data.data ||
                    [];

                const chapitresComplets = await Promise.all(

                    listeChapitres.map(async (chapitre) => {

                        const urlLecons =
                            `${API_URL}/api/lecons?chapitre_id=${encodeURIComponent(chapitre.id)}`;

                        const responseLecons = await fetch(
                            urlLecons,
                            {
                                method: "GET",
                                headers: getHeaders(),
                                signal: controller.signal,
                            }
                        );

                        const dataLecons =
                            await responseLecons.json();

                        if (
                            !responseLecons.ok ||
                            !dataLecons.success
                        ) {

                            throw new Error(
                                dataLecons.message ||
                                `Impossible de charger les leçons du chapitre ${chapitre.titre}.`
                            );
                        }

                        return {
                            ...chapitre,
                            lecons:
                                dataLecons.lecons ||
                                dataLecons.data ||
                                [],
                        };
                    })
                );

                if (!controller.signal.aborted) {

                    setChapitres(chapitresComplets);

                    if (chapitresComplets.length > 0) {
                        setChapitreOuvert(chapitresComplets[0].id);
                    }
                }

            } catch (err) {

                if (err.name !== "AbortError") {

                    console.error(
                        "Erreur chargement programme :",
                        err
                    );

                    setProgrammeError(err.message);

                    setChapitres([]);
                }

            } finally {

                if (!controller.signal.aborted) {
                    setLoadingChapitres(false);
                }
            }
        };

        if (id) {
            loadChapitres();
        }

        return () => controller.abort();

    }, [id, token]);

    // =========================================
    // URL IMAGE ET FICHIER
    // =========================================

    const getFileUrl = (file) => {

        if (!file) return "";

        if (/^https?:\/\//i.test(file)) {
            return file;
        }

        return `${API_URL}/${file.replace(/^\/+/, "")}`;
    };

    // =========================================
    // OUVRIR / FERMER CHAPITRE
    // =========================================

    const toggleChapitre = (chapitreId) => {

        setChapitreOuvert((previous) =>
            previous === chapitreId
                ? null
                : chapitreId
        );
    };

    // =========================================
    // ICÔNES DES LEÇONS
    // =========================================

    const getLeconIcon = (type) => {

        switch (type) {

            case "video":
                return <PlayCircle size={21} />;

            case "pdf":
                return <FileText size={21} />;

            case "texte":
                return <BookText size={21} />;

            case "lien":
                return <Lock size={21} />;

            default:
                return <BookOpen size={21} />;
        }
    };

    // =========================================
    // OUVRIR UNE LEÇON
    // =========================================

    const ouvrirLecon = (lecon) => {

    if (!token) {

        navigate("/connexion", {
            state: {
                redirect: `/formations/${id}`,
            },
        });

        return;
    }

    navigate(`/espace-apprentissage/${id}`, {
        state: {
            leconId: lecon.id,
        },
    });
};

    // =========================================
    // DEMANDE DE CERTIFICAT
    // =========================================

    const demanderCertificat = () => {

        if (!token) {

            navigate("/connexion", {
                state: {
                    redirect: `/formations/${id}`,
                },
            });

            return;
        }

        navigate("/mes-certificats", {
            state: {
                formationId: formation.id,
                formationTitre:
                    formation.nom || formation.titre,
                prixCertificat:
                    formation.prix_certificat,
            },
        });
    };

    // =========================================
    // CHARGEMENT
    // =========================================

    if (loading) {

        return (
            <div className="detail-loading">

                <LoaderCircle
                    size={42}
                    className="loading-icon"
                />

                <p>Chargement de la formation...</p>

            </div>
        );
    }

    // =========================================
    // ERREUR
    // =========================================

    if (error || !formation) {

        return (
            <div className="detail-error">

                <AlertCircle size={45} />

                <h2>Formation introuvable</h2>

                <p>
                    {error ||
                        "Cette formation n'est pas disponible."}
                </p>

                <button onClick={() => navigate("/formations")}>
                    Retour aux formations
                </button>

            </div>
        );
    }

    // =========================================
    // AFFICHAGE PRINCIPAL
    // =========================================

    return (

        <main className="detail-formation-page">

            <div className="detail-container">

                {/* RETOUR */}

                <button
                    className="back-button"
                    onClick={() => navigate("/formations")}
                >
                    <ArrowLeft size={18} />
                    Retour aux formations
                </button>

                {/* INFORMATIONS FORMATION */}

                <section className="formation-detail-hero">

                    <div className="formation-detail-content">

                        <span className="formation-category">
                            {formation.categorie || "Formation"}
                        </span>

                        <h1>
                            {formation.nom ||
                                formation.titre ||
                                "Formation"}
                        </h1>

                        <p className="formation-description">
                            {formation.description ||
                                "Découvrez cette formation avec Broslain Tech Academy."}
                        </p>

                        <div className="formation-infos">

                            <div>
                                <GraduationCap size={20} />

                                <span>
                                    {formation.niveau ||
                                        "Tous niveaux"}
                                </span>
                            </div>

                            <div>
                                <Clock size={20} />

                                <span>
                                    {formation.duree ||
                                        "Durée non définie"}
                                </span>
                            </div>

                            <div>
                                <BookOpen size={20} />

                                <span>
                                    Formation en ligne
                                </span>
                            </div>

                        </div>

                        <div className="formation-detail-price">

                            <span>
                                Accès à la formation
                            </span>

                            <strong>GRATUIT</strong>

                        </div>

                    </div>

                    <div className="formation-detail-image">

                        {formation.image ? (

                            <img
                                src={getFileUrl(formation.image)}
                                alt={
                                    formation.nom ||
                                    formation.titre
                                }
                            />

                        ) : (

                            <div className="formation-image-placeholder">
                                <GraduationCap size={75} />
                            </div>

                        )}

                    </div>

                </section>

                {/* PROGRAMME */}

                <section className="formation-programme">

                    <div className="programme-heading">

                        <div>

                            <h2>
                                Programme de la formation
                            </h2>

                            <p>
                                Tous les chapitres et les leçons
                                sont accessibles gratuitement.
                            </p>

                        </div>

                        <div className="programme-total">

                            <BookOpen size={20} />

                            <span>
                                {chapitres.length} chapitre(s)
                            </span>

                        </div>

                    </div>

                    {loadingChapitres ? (

                        <div className="programme-loading">

                            <LoaderCircle
                                size={32}
                                className="loading-icon"
                            />

                            <p>
                                Chargement du programme...
                            </p>

                        </div>

                    ) : programmeError ? (

                        <div className="programme-placeholder">

                            <AlertCircle size={40} />

                            <h3>
                                Impossible de charger le programme
                            </h3>

                            <p>{programmeError}</p>

                            {!token && (

                                <button
                                    className="certificate-button"
                                    onClick={() =>
                                        navigate("/connexion", {
                                            state: {
                                                redirect:
                                                    `/formations/${id}`,
                                            },
                                        })
                                    }
                                >
                                    Se connecter pour consulter les cours
                                </button>

                            )}

                        </div>

                    ) : chapitres.length === 0 ? (

                        <div className="programme-placeholder">

                            <BookOpen size={48} />

                            <h3>
                                Aucun chapitre disponible
                            </h3>

                            <p>
                                Le programme de cette formation
                                sera bientôt disponible.
                            </p>

                        </div>

                    ) : (

                        <div className="chapitres-list">

                            {chapitres.map((chapitre, index) => (

                                <div
                                    className="chapitre-card"
                                    key={chapitre.id}
                                >

                                    <button
                                        type="button"
                                        className="chapitre-header"
                                        onClick={() =>
                                            toggleChapitre(chapitre.id)
                                        }
                                    >

                                        <div className="chapitre-number">
                                            {index + 1}
                                        </div>

                                        <div className="chapitre-info">

                                            <h3>
                                                {chapitre.titre}
                                            </h3>

                                            <p>
                                                {chapitre.description ||
                                                    "Découvrez le contenu de ce chapitre."}
                                            </p>

                                            <span>
                                                {chapitre.lecons?.length || 0}
                                                {" "}leçon(s)
                                            </span>

                                        </div>

                                        {chapitreOuvert === chapitre.id
                                            ? <ChevronUp size={22} />
                                            : <ChevronDown size={22} />
                                        }

                                    </button>

                                    {chapitreOuvert === chapitre.id && (

                                        <div className="lecons-list">

                                            {chapitre.lecons?.length > 0 ? (

                                                chapitre.lecons.map((lecon) => (

                                                    <div
                                                        className="lecon-item"
                                                        key={lecon.id}
                                                    >

                                                        <div className="lecon-icon">
                                                            {getLeconIcon(
                                                                lecon.type_contenu
                                                            )}
                                                        </div>

                                                        <div className="lecon-info">

                                                            <h4>
                                                                {lecon.titre}
                                                            </h4>

                                                            <p>
                                                                {lecon.duree_minutes
                                                                    ? `${lecon.duree_minutes} minutes`
                                                                    : "Durée non définie"}
                                                            </p>

                                                        </div>

                                                        <span className="lecon-free-label">
                                                            Gratuit
                                                        </span>

                                                        <button
                                                            className="lecon-button"
                                                            onClick={() =>
                                                                ouvrirLecon(lecon)
                                                            }
                                                        >
                                                            {token
                                                                ? "Commencer"
                                                                : "Se connecter"}
                                                        </button>

                                                    </div>

                                                ))

                                            ) : (

                                                <p className="no-lecons">
                                                    Aucune leçon disponible
                                                    dans ce chapitre.
                                                </p>

                                            )}

                                        </div>

                                    )}

                                </div>

                            ))}

                        </div>

                    )}

                </section>

                {/* CERTIFICAT */}

                {hasCertificate(formation) && (

                    <section className="formation-certificate-section">

                        <div className="certificate-icon">
                            <Award size={45} />
                        </div>

                        <div className="certificate-content">

                            <span className="certificate-label">
                                CERTIFICATION
                            </span>

                            <h2>
                                Obtenez votre certificat de fin de formation
                            </h2>

                            <p>
                                Suivez gratuitement tous les cours,
                                terminez les leçons et réussissez
                                l'évaluation finale pour pouvoir
                                demander votre certificat.
                            </p>

                            <div className="certificate-price">
                                {getCertificatePrice(
                                    formation.prix_certificat
                                )}
                            </div>

                            <button
                                className="certificate-button"
                                onClick={demanderCertificat}
                            >
                                <Award size={18} />
                                Découvrir mon certificat
                            </button>

                        </div>

                    </section>

                )}

                {/* AVANTAGES */}

                <section className="formation-benefits">

                    <h2>
                        Les avantages de cette formation
                    </h2>

                    <div className="benefits-grid">

                        <div>
                            <CheckCircle />
                            <span>
                                Cours structurés et gratuits
                            </span>
                        </div>

                        <div>
                            <CheckCircle />
                            <span>
                                Ressources pédagogiques
                            </span>
                        </div>

                        <div>
                            <CheckCircle />
                            <span>
                                Exercices pratiques
                            </span>
                        </div>

                        <div>
                            <CheckCircle />
                            <span>
                                Apprentissage progressif
                            </span>
                        </div>

                    </div>

                </section>

            </div>

        </main>
    );
}

export default DetailFormation;