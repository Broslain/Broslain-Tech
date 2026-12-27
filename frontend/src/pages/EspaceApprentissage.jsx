import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import {
    useNavigate,
    useParams,
    useLocation,
} from "react-router-dom";

import {
    ArrowLeft,
    BookOpen,
    Menu,
    RefreshCw,
    AlertCircle,
    CheckCircle,
    ChevronRight,
    Lock,
    FileText,
    ClipboardCheck,
    History,
    GraduationCap,
    PlayCircle,
    Clock,
    Award,
} from "lucide-react";

import "./EspaceApprentissage.css";

import VideoPlayer from "../components/formation/VideoPlayer";
import CourseSidebar from "../components/formation/CourseSidebar";
import ProgressionBar from "../components/formation/ProgressionBar";

// ======================================================
// CONFIGURATION
// ======================================================

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

// ======================================================
// OUTILS DE LECTURE DES RÉPONSES API
// ======================================================

/**
 * Récupère un tableau même lorsque l'API renvoie :
 *
 * [...]
 * { chapitres: [...] }
 * { data: [...] }
 * { data: { chapitres: [...] } }
 * { success: true, data: { lecons: [...] } }
 */
const extraireTableau = (payload, cles = []) => {
    if (Array.isArray(payload)) {
        return payload;
    }

    if (!payload || typeof payload !== "object") {
        return [];
    }

    for (const cle of cles) {
        if (Array.isArray(payload[cle])) {
            return payload[cle];
        }
    }

    for (const cle of cles) {
        if (
            payload[cle] &&
            typeof payload[cle] === "object"
        ) {
            const resultat = extraireTableau(
                payload[cle],
                cles
            );

            if (resultat.length > 0) {
                return resultat;
            }
        }
    }

    // Recherche complémentaire dans les propriétés imbriquées.
    for (const valeur of Object.values(payload)) {
        if (
            valeur &&
            typeof valeur === "object" &&
            !Array.isArray(valeur)
        ) {
            const resultat = extraireTableau(
                valeur,
                cles
            );

            if (resultat.length > 0) {
                return resultat;
            }
        }
    }

    return [];
};

/**
 * Normalise la progression d'une leçon.
 */
const normaliserProgression = (item) => {
    const leconId = Number(
        item.lecon_id ??
        item.id_lecon ??
        item.id
    );

    const progression = Number(
        item.progression ??
        item.pourcentage ??
        0
    );

    const statutInitial = String(
        item.statut || ""
    ).toLowerCase();

    const terminee =
        statutInitial === "terminee" ||
        statutInitial === "terminée" ||
        statutInitial === "termine" ||
        statutInitial === "completed" ||
        progression >= 100;

    return {
        lecon_id: leconId,
        progression: terminee
            ? 100
            : Math.min(100, Math.max(0, progression)),
        statut: terminee
            ? "terminee"
            : statutInitial || "non_commencee",
    };
};

// ======================================================
// COMPOSANT PRINCIPAL
// ======================================================

function EspaceApprentissage() {
    const { id } = useParams();

    const navigate = useNavigate();

    const location = useLocation();

    const token = localStorage.getItem("token");

    // ==================================================
    // ÉTATS
    // ==================================================

    const [formation, setFormation] = useState(null);

    const [chapitres, setChapitres] = useState([]);

    const [lecons, setLecons] = useState([]);

    const [progressions, setProgressions] = useState({});

    const [leconActive, setLeconActive] = useState(null);

    const [loading, setLoading] = useState(true);

    const [erreur, setErreur] = useState("");

    const [message, setMessage] = useState("");

    const [validationEnCours, setValidationEnCours] =
        useState(false);

    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [exercices, setExercices] = useState([]);

    const [chargementExamens, setChargementExamens] =
        useState(false);

    const [erreurExamens, setErreurExamens] = useState("");

    const [examensCharges, setExamensCharges] =
        useState(false);

    // ==================================================
    // EN-TÊTES API
    // ==================================================

    const headers = useMemo(() => ({
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
    }), [token]);

    // ==================================================
    // FONCTION API
    // ==================================================

    const requeteAPI = useCallback(async (
        url,
        options = {}
    ) => {
        const response = await fetch(
            `${API_URL}${url}`,
            {
                ...options,
                headers: {
                    ...headers,
                    ...(options.headers || {}),
                },
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.message ||
                data.error ||
                `Erreur HTTP ${response.status}`
            );
        }

        return data;
    }, [headers]);

    // ==================================================
    // CHARGER LES INFORMATIONS DE LA FORMATION
    // ==================================================

    const chargerFormation = useCallback(async () => {
        if (!token) {
            setErreur(
                "Votre session a expiré. Veuillez vous reconnecter."
            );

            setLoading(false);
            return;
        }

        if (!id) {
            setErreur("Identifiant de formation introuvable.");
            setLoading(false);
            return;
        }

        setLoading(true);
        setErreur("");

        try {
            // ------------------------------------------
            // 1. CHARGER LA FORMATION
            // ------------------------------------------

            const formationData = await requeteAPI(
                `/api/formations/${id}`
            );

            const formationResultat =
                formationData.formation ||
                formationData.data?.formation ||
                formationData.data ||
                formationData;

            if (
                !formationResultat ||
                typeof formationResultat !== "object"
            ) {
                throw new Error(
                    "Les informations de la formation sont introuvables."
                );
            }

            setFormation(formationResultat);

            // ------------------------------------------
            // 2. CHARGER LES CHAPITRES
            // ------------------------------------------

            const chapitresData = await requeteAPI(
                `/api/chapitres?formation_id=${id}`
            );

            const listeChapitres = extraireTableau(
                chapitresData,
                ["chapitres", "data", "resultats"]
            );

            // ------------------------------------------
            // 3. CHARGER LES LEÇONS DE CHAQUE CHAPITRE
            // ------------------------------------------

            const chapitresComplets = await Promise.all(
                listeChapitres.map(async (chapitre) => {
                    try {
                        const leconsData = await requeteAPI(
                            `/api/lecons?chapitre_id=${chapitre.id}`
                        );

                        const listeLecons = extraireTableau(
                            leconsData,
                            ["lecons", "data", "resultats"]
                        );

                        return {
                            ...chapitre,

                            lecons: listeLecons.map((lecon) => ({
                                ...lecon,

                                id: Number(lecon.id),

                                chapitre_id: Number(
                                    lecon.chapitre_id ??
                                    chapitre.id
                                ),
                            })),
                        };

                    } catch (error) {
                        console.error(
                            `Erreur chargement leçons du chapitre ${chapitre.id}:`,
                            error
                        );

                        return {
                            ...chapitre,
                            lecons: [],
                        };
                    }
                })
            );

            setChapitres(chapitresComplets);

            // ------------------------------------------
            // 4. CONSTRUIRE LA LISTE DES LEÇONS
            // ------------------------------------------

            const toutesLesLecons =
                chapitresComplets.flatMap((chapitre) =>
                    (chapitre.lecons || []).map((lecon) => ({
                        ...lecon,

                        chapitre_id: Number(
                            lecon.chapitre_id ??
                            chapitre.id
                        ),

                        chapitre_titre: chapitre.titre,
                    }))
                );

            setLecons(toutesLesLecons);

            // ------------------------------------------
            // 5. CHARGER LA PROGRESSION POSTGRESQL
            // ------------------------------------------

            await chargerProgression();

            // ------------------------------------------
            // 6. CHARGER LES EXAMENS
            // ------------------------------------------

            await chargerExamens(chapitresComplets);

            // ------------------------------------------
            // 7. SÉLECTIONNER UNE LEÇON
            // ------------------------------------------

            const leconDemandee = Number(
                location.state?.leconId
            );

            const leconDepuisNavigation =
                toutesLesLecons.find(
                    (lecon) =>
                        Number(lecon.id) === leconDemandee
                );

            const premiereLeconNonTerminee =
                toutesLesLecons.find((lecon) => {
                    const progression =
                        progressions[Number(lecon.id)];

                    return progression?.statut !== "terminee";
                });

            const premiereLecon =
                toutesLesLecons[0] || null;

            setLeconActive(
                leconDepuisNavigation ||
                premiereLeconNonTerminee ||
                premiereLecon
            );

        } catch (error) {
            console.error(
                "Erreur chargement formation :",
                error
            );

            setErreur(
                error.message ||
                "Impossible de charger cette formation."
            );

        } finally {
            setLoading(false);
        }
    }, [
        id,
        token,
        requeteAPI,
        location.state,
    ]);

    // ==================================================
    // CHARGER LA PROGRESSION
    // ==================================================

    const chargerProgression = useCallback(async () => {
        try {
            const data = await requeteAPI(
                `/api/progression?formation_id=${id}`
            );

            const listeProgression = extraireTableau(
                data,
                [
                    "progression",
                    "lecons",
                    "data",
                    "resultats",
                ]
            );

            const nouvelleProgression = {};

            listeProgression.forEach((item) => {
                const progression =
                    normaliserProgression(item);

                if (
                    Number.isSafeInteger(
                        progression.lecon_id
                    ) &&
                    progression.lecon_id > 0
                ) {
                    nouvelleProgression[
                        progression.lecon_id
                    ] = progression;
                }
            });

            setProgressions(nouvelleProgression);

            return nouvelleProgression;

        } catch (error) {
            console.error(
                "Erreur chargement progression :",
                error
            );

            setProgressions({});

            return {};
        }
    }, [id, requeteAPI]);

    // ==================================================
    // CHARGER LES EXAMENS
    // ==================================================

    const chargerExamens = useCallback(async (
        listeChapitres
    ) => {
        setChargementExamens(true);
        setErreurExamens("");

        try {
            const resultats = await Promise.all(
                listeChapitres.map(async (chapitre) => {
                    try {
                        const data = await requeteAPI(
                            `/api/exercices?chapitre_id=${chapitre.id}`
                        );

                        return extraireTableau(
                            data,
                            [
                                "exercices",
                                "data",
                                "resultats",
                            ]
                        );

                    } catch (error) {
                        console.error(
                            `Erreur examens chapitre ${chapitre.id}:`,
                            error
                        );

                        return [];
                    }
                })
            );

            // Éviter les doublons.
            const exercicesUniques = new Map();

            resultats.flat().forEach((exercice) => {
                if (exercice?.id) {
                    exercicesUniques.set(
                        Number(exercice.id),
                        exercice
                    );
                }
            });

            setExercices(
                Array.from(exercicesUniques.values())
            );

        } catch (error) {
            console.error(
                "Erreur chargement examens :",
                error
            );

            setErreurExamens(
                "Impossible de charger les examens."
            );

        } finally {
            setChargementExamens(false);
            setExamensCharges(true);
        }
    }, [requeteAPI]);

    // ==================================================
    // CHARGEMENT INITIAL
    // ==================================================

    useEffect(() => {
        chargerFormation();

    }, [chargerFormation]);

    // ==================================================
    // STATISTIQUES DE PROGRESSION
    // ==================================================

    const totalLecons = lecons.length;

    const leconsTerminees = lecons.filter((lecon) => {
        return (
            progressions[Number(lecon.id)]?.statut ===
            "terminee"
        );
    }).length;

    const leconsCommencees = lecons.filter((lecon) => {
        const progression =
            progressions[Number(lecon.id)];

        return (
            progression &&
            progression.progression > 0 &&
            progression.statut !== "terminee"
        );
    }).length;

    const pourcentage = totalLecons > 0
        ? Math.round(
            (leconsTerminees / totalLecons) * 100
        )
        : 0;

    const toutesLeconsTerminees =
        totalLecons > 0 &&
        leconsTerminees === totalLecons;

    // ==================================================
    // SÉLECTIONNER UNE LEÇON
    // ==================================================

    const selectionnerLecon = (lecon) => {
        if (!lecon) return;

        setLeconActive(lecon);

        setSidebarOpen(false);

        setMessage("");

        window.scrollTo({
            top: 0,
            behavior: "smooth",
        });
    };

    // ==================================================
    // TERMINER UNE LEÇON
    // ==================================================

    const terminerLecon = async () => {
        if (!leconActive) return;

        if (validationEnCours) return;

        setValidationEnCours(true);
        setMessage("");
        setErreur("");

        try {
            // ------------------------------------------
            // VÉRIFICATION DU VISIONNAGE VIDÉO
            // ------------------------------------------

            const typeContenu = String(
                leconActive.type_contenu || ""
            ).toLowerCase();

            if (typeContenu === "video") {
                const visionnageData = await requeteAPI(
                    `/api/progression/visionnage/${leconActive.id}`
                );

                if (!visionnageData.valide) {
                    throw new Error(
                        visionnageData.message ||
                        "Vous devez terminer le visionnage de cette vidéo avant de valider la leçon."
                    );
                }
            }

            // ------------------------------------------
            // ENREGISTRER LA PROGRESSION
            // ------------------------------------------

            await requeteAPI(
                "/api/progression",
                {
                    method: "POST",

                    body: JSON.stringify({
                        lecon_id: Number(leconActive.id),
                        progression: 100,
                    }),
                }
            );

            // ------------------------------------------
            // ACTUALISER L'ÉTAT LOCAL
            // ------------------------------------------

            setProgressions((ancienne) => ({
                ...ancienne,

                [Number(leconActive.id)]: {
                    lecon_id: Number(leconActive.id),
                    progression: 100,
                    statut: "terminee",
                },
            }));

            setMessage(
                "Félicitations ! Votre leçon a été terminée et enregistrée."
            );

            // Recharger les données depuis PostgreSQL.
            await chargerProgression();

        } catch (error) {
            console.error(
                "Erreur validation leçon :",
                error
            );

            setErreur(error.message);

        } finally {
            setValidationEnCours(false);
        }
    };

    // ==================================================
    // LEÇON PRÉCÉDENTE
    // ==================================================

    const allerLeconPrecedente = () => {
        if (!leconActive) return;

        const index = lecons.findIndex(
            (lecon) =>
                Number(lecon.id) ===
                Number(leconActive.id)
        );

        if (index > 0) {
            selectionnerLecon(lecons[index - 1]);
        }
    };

    // ==================================================
    // LEÇON SUIVANTE
    // ==================================================

    const allerLeconSuivante = () => {
        if (!leconActive) return;

        const index = lecons.findIndex(
            (lecon) =>
                Number(lecon.id) ===
                Number(leconActive.id)
        );

        if (index >= 0 && index < lecons.length - 1) {
            selectionnerLecon(lecons[index + 1]);
        }
    };

    // ==================================================
    // EXAMEN
    // ==================================================

    const passerExamen = (exercice) => {
        if (!toutesLeconsTerminees) {
            setErreur(
                "Vous devez terminer toutes les leçons avant de passer l'examen."
            );

            return;
        }

        navigate(
            `/passer-examen/${exercice.id}`
        );
    };

    // ==================================================
    // CHARGEMENT
    // ==================================================

    if (loading) {
        return (
            <div className="espace-loading">
                <RefreshCw
                    size={35}
                    className="loading-icon"
                />

                <p>
                    Chargement de votre formation...
                </p>
            </div>
        );
    }

    // ==================================================
    // ERREUR
    // ==================================================

    if (erreur && !formation) {
        return (
            <div className="espace-erreur">
                <AlertCircle size={40} />

                <h2>Impossible de charger la formation</h2>

                <p>{erreur}</p>

                <button
                    onClick={() => navigate("/mes-formations")}
                >
                    <ArrowLeft size={18} />
                    Retour à mes formations
                </button>

                <button
                    onClick={chargerFormation}
                >
                    <RefreshCw size={18} />
                    Réessayer
                </button>
            </div>
        );
    }

    // ==================================================
    // LEÇON ACTIVE
    // ==================================================

    const leconEstTerminee = leconActive
        ? progressions[
            Number(leconActive.id)
        ]?.statut === "terminee"
        : false;

    const indexLeconActive = lecons.findIndex(
        (lecon) =>
            Number(lecon.id) ===
            Number(leconActive?.id)
    );

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <div className="espace-apprentissage">

            {/* ==========================================
                EN-TÊTE
            ========================================== */}

            <header className="apprentissage-header">

                <button
                    className="btn-retour"
                    onClick={() => navigate("/mes-formations")}
                >
                    <ArrowLeft size={19} />
                    Mes formations
                </button>

                <div className="formation-titre-header">
                    <GraduationCap size={23} />

                    <div>
                        <h1>
                            {formation?.titre ||
                                formation?.nom ||
                                "Ma formation"}
                        </h1>

                        <span>
                            Espace d'apprentissage
                        </span>
                    </div>
                </div>

                <button
                    className="btn-menu-mobile"
                    onClick={() =>
                        setSidebarOpen(!sidebarOpen)
                    }
                >
                    <Menu size={23} />
                </button>

            </header>

            {/* ==========================================
                CONTENU PRINCIPAL
            ========================================== */}

            <div className="apprentissage-container">

                {/* ======================================
                    COLONNE PRINCIPALE
                ====================================== */}

                <main className="apprentissage-main">

                    {/* PROGRESSION */}

                    <section className="progression-section">

                        <div className="progression-titre">

                            <div>
                                <h2>
                                    <BookOpen size={21} />
                                    Progression de la formation
                                </h2>

                                <p>
                                    Suivez votre avancement
                                    dans cette formation.
                                </p>
                            </div>

                            <strong>
                                {pourcentage}%
                            </strong>

                        </div>

                        <ProgressionBar
                            totalLecons={totalLecons}
                            leconsTerminees={leconsTerminees}
                        />

                        <div className="progression-statistiques">

                            <div>
                                <CheckCircle size={18} />

                                <span>
                                    {leconsTerminees} leçon(s)
                                    terminée(s)
                                </span>
                            </div>

                            <div>
                                <BookOpen size={18} />

                                <span>
                                    {totalLecons} leçon(s)
                                    au total
                                </span>
                            </div>

                            <div>
                                <Clock size={18} />

                                <span>
                                    {leconsCommencees} en cours
                                </span>
                            </div>

                        </div>

                    </section>

                    {/* MESSAGES */}

                    {erreur && (
                        <div className="apprentissage-message erreur">
                            <AlertCircle size={19} />
                            {erreur}
                        </div>
                    )}

                    {message && (
                        <div className="apprentissage-message succes">
                            <CheckCircle size={19} />
                            {message}
                        </div>
                    )}

                    {/* LEÇONS */}

                    {leconActive ? (

                        <section className="lecon-section">

                            <div className="lecon-entete">

                                <div>
                                    <span className="lecon-chapitre">
                                        {leconActive.chapitre_titre ||
                                            "Chapitre"}
                                    </span>

                                    <h2>
                                        {leconActive.titre ||
                                            "Leçon sans titre"}
                                    </h2>
                                </div>

                                {leconEstTerminee && (
                                    <span className="badge-terminee">
                                        <CheckCircle size={16} />
                                        Terminée
                                    </span>
                                )}

                            </div>

                            {/* CONTENU DE LA LEÇON */}

                            <div className="lecon-contenu">

                                <VideoPlayer
                                    lecon={leconActive}
                                    apiUrl={API_URL}
                                />

                            </div>

                            {/* INFORMATIONS */}

                            <div className="lecon-informations">

                                {leconActive.duree_minutes && (
                                    <span>
                                        <Clock size={17} />
                                        {leconActive.duree_minutes}
                                        {" "}minutes
                                    </span>
                                )}

                                <span>
                                    <FileText size={17} />
                                    Leçon {indexLeconActive + 1}
                                    {" "}sur {totalLecons}
                                </span>

                            </div>

                            {/* ACTIONS */}

                            <div className="lecon-actions">

                                <button
                                    className="btn-lecon-secondaire"
                                    onClick={allerLeconPrecedente}
                                    disabled={indexLeconActive <= 0}
                                >
                                    <ArrowLeft size={18} />
                                    Précédente
                                </button>

                                {!leconEstTerminee ? (

                                    <button
                                        className="btn-terminer-lecon"
                                        onClick={terminerLecon}
                                        disabled={validationEnCours}
                                    >
                                        {validationEnCours ? (
                                            <>
                                                <RefreshCw
                                                    size={18}
                                                    className="loading-icon"
                                                />
                                                Enregistrement...
                                            </>
                                        ) : (
                                            <>
                                                <CheckCircle size={18} />
                                                Terminer cette leçon
                                            </>
                                        )}
                                    </button>

                                ) : (

                                    <span className="lecon-deja-terminee">
                                        <CheckCircle size={18} />
                                        Leçon terminée
                                    </span>

                                )}

                                <button
                                    className="btn-lecon-secondaire"
                                    onClick={allerLeconSuivante}
                                    disabled={
                                        indexLeconActive < 0 ||
                                        indexLeconActive >=
                                        totalLecons - 1
                                    }
                                >
                                    Suivante
                                    <ChevronRight size={18} />
                                </button>

                            </div>

                        </section>

                    ) : (

                        <section className="aucune-lecon">

                            <BookOpen size={45} />

                            <h2>
                                Aucune leçon disponible
                            </h2>

                            <p>
                                {totalLecons === 0
                                    ? "Aucune leçon n'a été trouvée dans les chapitres de cette formation."
                                    : "Sélectionnez une leçon dans le menu pour commencer."
                                }
                            </p>

                            <button
                                onClick={chargerFormation}
                            >
                                <RefreshCw size={17} />
                                Actualiser les leçons
                            </button>

                        </section>

                    )}

                    {/* ==================================
                        EXAMENS
                    ================================== */}

                    <section className="examens-section">

                        <div className="examens-entete">

                            <div>
                                <h2>
                                    <ClipboardCheck size={22} />
                                    Examens et évaluations
                                </h2>

                                <p>
                                    Évaluez vos connaissances
                                    à la fin de votre formation.
                                </p>
                            </div>

                            <span className="examens-compteur">
                                {exercices.length} examen(s)
                            </span>

                        </div>

                        {/* VERROUILLAGE */}

                        {!toutesLeconsTerminees && (

                            <div className="examens-verrouilles">

                                <Lock size={28} />

                                <div>
                                    <h3>
                                        Examens verrouillés
                                    </h3>

                                    <p>
                                        Vous devez terminer toutes
                                        les leçons avant de pouvoir
                                        passer un examen.
                                    </p>

                                    <strong>
                                        {leconsTerminees} / {totalLecons}
                                        {" "}leçon(s) terminée(s)
                                    </strong>
                                </div>

                            </div>

                        )}

                        {/* CHARGEMENT */}

                        {chargementExamens && (
                            <div className="examens-loading">
                                <RefreshCw
                                    size={21}
                                    className="loading-icon"
                                />

                                Chargement des examens...
                            </div>
                        )}

                        {/* ERREUR EXAMENS */}

                        {erreurExamens && (
                            <div className="examens-erreur">
                                <AlertCircle size={18} />
                                {erreurExamens}
                            </div>
                        )}

                        {/* LISTE DES EXAMENS */}

                        {!chargementExamens &&
                            examensCharges &&
                            exercices.length > 0 && (

                                <div className="examens-liste">

                                    {exercices.map((exercice) => (

                                        <article
                                            className="examen-card"
                                            key={exercice.id}
                                        >

                                            <div className="examen-icone">
                                                <ClipboardCheck size={25} />
                                            </div>

                                            <div className="examen-infos">

                                                <h3>
                                                    {exercice.titre ||
                                                        "Examen"}
                                                </h3>

                                                <p>
                                                    {exercice.description ||
                                                        "Évaluation des connaissances."}
                                                </p>

                                                <div className="examen-details">

                                                    {exercice.duree_minutes && (
                                                        <span>
                                                            <Clock size={15} />
                                                            {exercice.duree_minutes}
                                                            {" "}min
                                                        </span>
                                                    )}

                                                    {exercice.type_exercice && (
                                                        <span>
                                                            {exercice.type_exercice}
                                                        </span>
                                                    )}

                                                </div>

                                            </div>

                                            <button
                                                className="btn-passer-examen"
                                                disabled={
                                                    !toutesLeconsTerminees
                                                }
                                                onClick={() =>
                                                    passerExamen(exercice)
                                                }
                                            >
                                                {toutesLeconsTerminees ? (
                                                    <>
                                                        Passer l'examen
                                                        <ChevronRight size={17} />
                                                    </>
                                                ) : (
                                                    <>
                                                        <Lock size={16} />
                                                        Verrouillé
                                                    </>
                                                )}
                                            </button>

                                        </article>

                                    ))}

                                </div>

                            )}

                        {/* AUCUN EXAMEN */}

                        {!chargementExamens &&
                            examensCharges &&
                            exercices.length === 0 && (

                                <div className="aucun-examen">

                                    <ClipboardCheck size={35} />

                                    <h3>
                                        Aucun examen disponible
                                    </h3>

                                    <p>
                                        Aucun examen publié n'est
                                        actuellement associé aux
                                        chapitres de cette formation.
                                    </p>

                                </div>

                            )}

                    </section>

                    {/* ==================================
                        HISTORIQUE
                    ================================== */}

                    <section className="historique-section">

                        <div className="historique-texte">

                            <div className="historique-icone">
                                <History size={23} />
                            </div>

                            <div>
                                <h3>
                                    Historique des examens
                                </h3>

                                <p>
                                    Consultez vos examens passés,
                                    vos notes et vos résultats.
                                </p>
                            </div>

                        </div>

                        <button
                            onClick={() =>
                                navigate("/historique-examens")
                            }
                        >
                            Voir mon historique
                            <ChevronRight size={18} />
                        </button>

                    </section>

                    {/* ==================================
                        CERTIFICAT
                    ================================== */}

                    {toutesLeconsTerminees && (

                        <section className="formation-terminee">

                            <Award size={30} />

                            <div>
                                <h3>
                                    Toutes les leçons sont terminées !
                                </h3>

                                <p>
                                    Vous pouvez maintenant accéder
                                    aux examens disponibles.
                                </p>
                            </div>

                        </section>

                    )}

                </main>

                {/* ======================================
                    BARRE LATÉRALE
                ====================================== */}

                <aside
                    className={`apprentissage-sidebar ${
                        sidebarOpen ? "sidebar-visible" : ""
                    }`}
                >

                    <CourseSidebar
                        chapitres={chapitres}
                        progression={progressions}
                        leconActive={leconActive}
                        onSelectLecon={selectionnerLecon}
                        onClose={() => setSidebarOpen(false)}
                    />

                </aside>

            </div>

        </div>
    );
}

export default EspaceApprentissage;