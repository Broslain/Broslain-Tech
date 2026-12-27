
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
    Award,
    BookOpen,
    CheckCircle,
    ChevronLeft,
    ChevronRight,
    Clock,
    FileText,
    GraduationCap,
    History,
    Loader2,
    Play,
    RefreshCw,
    Search,
    Send,
    Target,
    XCircle,
    AlertCircle,
    Trophy,
    RotateCcw,
    ListChecks,
} from "lucide-react";

import "./MesExercices.css";

// ======================================================
// CONFIGURATION
// ======================================================

const API_URL = (
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000"
).replace(/\/$/, "");

const API = `${API_URL}/api`;

// ======================================================
// OUTILS
// ======================================================

const lireToken = () => localStorage.getItem("token");

const obtenirIdValide = (objet) => {
    const id = Number(
        objet?.id ?? objet?.exercice_id
    );

    return Number.isSafeInteger(id) && id > 0
        ? id
        : null;
};

const lireDonnees = async (url, options = {}) => {
    const token = lireToken();

    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...options.headers,
        },
    });

    let data = {};

    try {
        data = await response.json();
    } catch {
        throw new Error(
            "Le serveur a retourné une réponse invalide."
        );
    }

    if (!response.ok || data.success === false) {
        throw new Error(
            data.message ||
            `Erreur serveur (${response.status}).`
        );
    }

    return data;
};

const obtenirTableau = (data, cle) => {
    if (Array.isArray(data)) return data;

    if (Array.isArray(data?.[cle])) {
        return data[cle];
    }

    return [];
};

const formatDuree = (minutes) => {
    const valeur = Number(minutes);

    if (!Number.isFinite(valeur) || valeur <= 0) {
        return "Durée non définie";
    }

    return `${valeur} min`;
};

const formatDate = (date) => {
    if (!date) return "Date inconnue";

    const valeur = new Date(date);

    if (Number.isNaN(valeur.getTime())) {
        return "Date inconnue";
    }

    return valeur.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const estReussi = (valeur) => {
    return (
        valeur === true ||
        valeur === "true" ||
        valeur === 1 ||
        valeur === "1"
    );
};

// ======================================================
// COMPOSANT PRINCIPAL
// ======================================================

export default function MesExercices() {
    const navigate = useNavigate();

    // ==================================================
    // DONNÉES
    // ==================================================

    const [formations, setFormations] = useState([]);
    const [exercices, setExercices] = useState([]);
    const [historique, setHistorique] = useState([]);

    // ==================================================
    // CHARGEMENT
    // ==================================================

    const [chargement, setChargement] = useState(true);
    const [actualisation, setActualisation] = useState(false);

    // ==================================================
    // FILTRES
    // ==================================================

    const [recherche, setRecherche] = useState("");
    const [filtreStatut, setFiltreStatut] = useState("tous");

    const [formationSelectionnee, setFormationSelectionnee] =
        useState("toutes");

    // ==================================================
    // MESSAGES
    // ==================================================

    const [erreur, setErreur] = useState("");
    const [message, setMessage] = useState("");

    // ==================================================
    // EXERCICE ACTIF
    // ==================================================

    const [exerciceActif, setExerciceActif] = useState(null);
    const [tentative, setTentative] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [reponses, setReponses] = useState({});
    const [questionIndex, setQuestionIndex] = useState(0);

    // ==================================================
    // RÉSULTAT
    // ==================================================

    const [correction, setCorrection] = useState(null);

    // ==================================================
    // SOUMISSION
    // ==================================================

    const [soumission, setSoumission] = useState(false);
    const [demarrage, setDemarrage] = useState(false);

    // ==================================================
    // AUTHENTIFICATION
    // ==================================================

    useEffect(() => {
        if (!lireToken()) {
            navigate("/connexion");
        }
    }, [navigate]);

    // ==================================================
    // CHARGEMENT DE L'HISTORIQUE
    // ==================================================

    const chargerHistorique = useCallback(async () => {
        const data = await lireDonnees(
            `${API}/exercices/mes-tentatives`
        );

        const tentatives = obtenirTableau(
            data,
            "tentatives"
        );

        const tentativesTriees = [...tentatives].sort(
            (a, b) => {
                const dateA = new Date(
                    a.date_soumission ||
                    a.date_debut ||
                    0
                ).getTime();

                const dateB = new Date(
                    b.date_soumission ||
                    b.date_debut ||
                    0
                ).getTime();

                return dateB - dateA;
            }
        );

        setHistorique(
            tentativesTriees.map((item) => ({
                ...item,
                reussi: estReussi(item.reussi),
            }))
        );

        return tentativesTriees;
    }, []);

    // ==================================================
    // CHARGEMENT DES EXERCICES ET FORMATIONS
    // ==================================================

    const chargerDonnees = useCallback(
        async (silencieux = false) => {
            if (!lireToken()) {
                navigate("/connexion");
                return;
            }

            if (silencieux) {
                setActualisation(true);
            } else {
                setChargement(true);
            }

            setErreur("");

            try {
                // ------------------------------------------
                // 1. CHARGER LES FORMATIONS
                // ------------------------------------------

                const formationsData = await lireDonnees(
                    `${API}/formations`
                );

                const listeFormations = obtenirTableau(
                    formationsData,
                    "formations"
                );

                setFormations(listeFormations);

                // ------------------------------------------
                // 2. CHARGER LES CHAPITRES ET EXERCICES
                // ------------------------------------------

                const tousLesExercices = [];

                for (const formation of listeFormations) {
                    const formationId = Number(formation.id);

                    if (
                        !Number.isSafeInteger(formationId) ||
                        formationId <= 0
                    ) {
                        continue;
                    }

                    const chapitresData = await lireDonnees(
                        `${API}/chapitres?formation_id=${formationId}`
                    );

                    const chapitres = obtenirTableau(
                        chapitresData,
                        "chapitres"
                    );

                    for (const chapitre of chapitres) {
                        const chapitreId = Number(chapitre.id);

                        if (
                            !Number.isSafeInteger(chapitreId) ||
                            chapitreId <= 0
                        ) {
                            continue;
                        }

                        const exercicesData = await lireDonnees(
                            `${API}/exercices?chapitre_id=${chapitreId}`
                        );

                        const liste = obtenirTableau(
                            exercicesData,
                            "exercices"
                        );

                        liste.forEach((exercice) => {
                            const exerciceId =
                                obtenirIdValide(exercice);

                            if (!exerciceId) {
                                console.error(
                                    "Exercice sans identifiant valide :",
                                    exercice
                                );

                                return;
                            }

                            tousLesExercices.push({
                                ...exercice,

                                id: exerciceId,

                                formation_id: formationId,

                                formation_titre:
                                    formation.titre ||
                                    formation.nom ||
                                    "Formation",

                                chapitre_titre:
                                    chapitre.titre ||
                                    chapitre.nom ||
                                    "Chapitre",
                            });
                        });
                    }
                }

                // ------------------------------------------
                // 3. ÉVITER LES DOUBLONS
                // ------------------------------------------

                const exercicesUniques = Array.from(
                    new Map(
                        tousLesExercices.map((item) => [
                            String(item.id),
                            item,
                        ])
                    ).values()
                );

                setExercices(exercicesUniques);

                // ------------------------------------------
                // 4. CHARGER L'HISTORIQUE
                // ------------------------------------------

                await chargerHistorique();

            } catch (error) {
                console.error(
                    "Erreur chargement des données :",
                    error
                );

                setErreur(error.message);
            } finally {
                setChargement(false);
                setActualisation(false);
            }
        },
        [navigate, chargerHistorique]
    );

    // ==================================================
    // CHARGEMENT INITIAL
    // ==================================================

    useEffect(() => {
        chargerDonnees();
    }, [chargerDonnees]);

    // ==================================================
    // FILTRAGE DES EXERCICES
    // ==================================================

    const exercicesFiltres = useMemo(() => {
        return exercices.filter((exercice) => {
            const texte = recherche.toLowerCase();

            const correspondRecherche =
                !texte ||
                (exercice.titre || "")
                    .toLowerCase()
                    .includes(texte) ||
                (exercice.description || "")
                    .toLowerCase()
                    .includes(texte) ||
                (exercice.formation_titre || "")
                    .toLowerCase()
                    .includes(texte) ||
                (exercice.chapitre_titre || "")
                    .toLowerCase()
                    .includes(texte);

            const correspondFormation =
                formationSelectionnee === "toutes" ||
                String(exercice.formation_id) ===
                    String(formationSelectionnee);

            const resultat = historique.find(
                (item) =>
                    String(item.exercice_id) ===
                    String(exercice.id)
            );

            let correspondStatut = true;

            if (filtreStatut === "reussi") {
                correspondStatut =
                    resultat?.reussi === true;
            }

            if (filtreStatut === "non_reussi") {
                correspondStatut =
                    resultat?.reussi === false;
            }

            if (filtreStatut === "non_passe") {
                correspondStatut = !resultat;
            }

            return (
                correspondRecherche &&
                correspondFormation &&
                correspondStatut
            );
        });
    }, [
        exercices,
        recherche,
        formationSelectionnee,
        filtreStatut,
        historique,
    ]);

    // ==================================================
    // STATISTIQUES
    // ==================================================

    const statistiques = useMemo(() => {
        const total = exercices.length;

        const effectues = historique.length;

        const reussis = historique.filter(
            (item) => item.reussi === true
        ).length;

        const taux = effectues
            ? Math.round((reussis / effectues) * 100)
            : 0;

        return {
            total,
            effectues,
            reussis,
            taux,
        };
    }, [exercices, historique]);

    // ==================================================
    // DÉMARRER UN EXERCICE
    // ==================================================

    const demarrerExercice = async (exercice) => {
        const exerciceId = obtenirIdValide(exercice);

        console.log(
            "Exercice sélectionné :",
            exercice
        );

        console.log(
            "Identifiant transmis :",
            exerciceId
        );

        if (!exerciceId) {
            setErreur(
                "Identifiant de l'exercice invalide. Actualise la page et réessaie."
            );

            return;
        }

        if (demarrage) return;

        setDemarrage(true);
        setErreur("");
        setMessage("");

        try {
            // ------------------------------------------
            // 1. RÉCUPÉRER LE DÉTAIL DE L'EXERCICE
            // ------------------------------------------

            const detailData = await lireDonnees(
                `${API}/exercices/${exerciceId}`
            );

            const detail =
                detailData.exercice || detailData;

            const listeQuestions = Array.isArray(
                detail.questions
            )
                ? detail.questions
                : [];

            if (listeQuestions.length === 0) {
                throw new Error(
                    "Cet exercice ne contient aucune question."
                );
            }

            // ------------------------------------------
            // 2. VÉRIFIER LES QUESTIONS
            // ------------------------------------------

            for (const question of listeQuestions) {
                if (!question.id || !question.enonce) {
                    throw new Error(
                        "Une question de cet exercice est incomplète."
                    );
                }

                const type = question.type_question;

                if (
                    type !== "reponse_courte" &&
                    (
                        !Array.isArray(question.reponses) ||
                        question.reponses.length === 0
                    )
                ) {
                    throw new Error(
                        `La question « ${question.enonce} » ne contient aucune réponse.`
                    );
                }
            }

            // ------------------------------------------
            // 3. DÉMARRER LA TENTATIVE
            // ------------------------------------------

            const tentativeData = await lireDonnees(
                `${API}/exercices/${exerciceId}/tentatives`,
                {
                    method: "POST",
                    body: JSON.stringify({}),
                }
            );

            const tentativeId = Number(
                tentativeData.tentative?.id
            );

            if (
                !tentativeData.success ||
                !Number.isSafeInteger(tentativeId) ||
                tentativeId <= 0
            ) {
                throw new Error(
                    tentativeData.message ||
                    "Impossible de démarrer cette tentative."
                );
            }

            // ------------------------------------------
            // 4. INITIALISER L'EXERCICE
            // ------------------------------------------

            setExerciceActif({
                ...exercice,
                ...detail,

                id: exerciceId,

                formation_titre:
                    exercice.formation_titre ||
                    detail.formation_titre ||
                    "Formation",
            });

            setQuestions(listeQuestions);
            setTentative(tentativeData.tentative);
            setReponses({});
            setQuestionIndex(0);
            setCorrection(null);

            window.scrollTo({
                top: 0,
                behavior: "smooth",
            });

        } catch (error) {
            console.error(
                "Erreur démarrage exercice :",
                error
            );

            setErreur(error.message);
        } finally {
            setDemarrage(false);
        }
    };

    // ==================================================
    // GESTION DES RÉPONSES
    // ==================================================

    const choisirReponse = (
        questionId,
        reponseId
    ) => {
        setReponses((precedentes) => ({
            ...precedentes,
            [questionId]: {
                reponse_id: reponseId,
            },
        }));
    };

    const saisirReponseCourte = (
        questionId,
        texte
    ) => {
        setReponses((precedentes) => ({
            ...precedentes,
            [questionId]: {
                texte_reponse: texte,
            },
        }));
    };

    const obtenirReponse = (questionId) => {
        return reponses[questionId] || {};
    };

    // ==================================================
    // SOUMISSION DE L'EXERCICE
    // ==================================================

    const soumettreExercice = async () => {
        if (!tentative?.id) {
            setErreur("Aucune tentative active.");
            return;
        }

        const questionsSansReponse = questions.filter(
            (question) => {
                const reponse = obtenirReponse(
                    question.id
                );

                if (
                    question.type_question ===
                    "reponse_courte"
                ) {
                    return !reponse.texte_reponse?.trim();
                }

                return !reponse.reponse_id;
            }
        );

        if (questionsSansReponse.length > 0) {
            const confirmer = window.confirm(
                `Tu n'as pas répondu à ${questionsSansReponse.length} question(s). Veux-tu vraiment soumettre l'exercice ?`
            );

            if (!confirmer) return;
        } else {
            const confirmer = window.confirm(
                "Veux-tu vraiment soumettre tes réponses ? Cette action est définitive."
            );

            if (!confirmer) return;
        }

        setSoumission(true);
        setErreur("");

        try {
            // ------------------------------------------
            // CONSTRUIRE LES RÉPONSES
            // ------------------------------------------

            const listeReponses = questions.map(
                (question) => {
                    const reponse = obtenirReponse(
                        question.id
                    );

                    return {
                        question_id: question.id,

                        ...(reponse.reponse_id
                            ? {
                                reponse_id:
                                    reponse.reponse_id,
                            }
                            : {}),

                        ...(reponse.texte_reponse !==
                        undefined
                            ? {
                                texte_reponse:
                                    reponse.texte_reponse,
                            }
                            : {}),
                    };
                }
            );

            // ------------------------------------------
            // ENVOYER LES RÉPONSES AU BACKEND
            // ------------------------------------------

            const data = await lireDonnees(
                `${API}/exercices/tentatives/${tentative.id}/soumettre`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        reponses: listeReponses,
                    }),
                }
            );

            if (!data.success || !data.resultat) {
                throw new Error(
                    data.message ||
                    "Impossible de corriger cet exercice."
                );
            }

            const resultat = data.resultat;

            // ------------------------------------------
            // AFFICHER LA CORRECTION
            // ------------------------------------------

            setCorrection({
                ...resultat,

                corrections:
                    data.corrections ||
                    resultat.corrections ||
                    [],
            });

            // ------------------------------------------
            // ACTUALISER L'HISTORIQUE
            // ------------------------------------------

            await chargerHistorique();

            window.scrollTo({
                top: 0,
                behavior: "smooth",
            });

        } catch (error) {
            console.error(
                "Erreur soumission :",
                error
            );

            setErreur(error.message);
        } finally {
            setSoumission(false);
        }
    };

    // ==================================================
    // QUITTER L'EXERCICE
    // ==================================================

    const quitterExercice = () => {
        const confirmer = window.confirm(
            "Veux-tu quitter cet exercice ? Ta tentative peut rester en cours."
        );

        if (!confirmer) return;

        setExerciceActif(null);
        setTentative(null);
        setQuestions([]);
        setReponses({});
        setCorrection(null);
        setQuestionIndex(0);
        setErreur("");

        chargerDonnees(true);
    };

    // ==================================================
    // RETOUR AU CATALOGUE
    // ==================================================

    const retournerCatalogue = () => {
        setExerciceActif(null);
        setTentative(null);
        setQuestions([]);
        setReponses({});
        setCorrection(null);
        setQuestionIndex(0);
        setErreur("");
        setMessage("");

        chargerDonnees(true);
    };

    // ==================================================
    // QUESTIONS
    // ==================================================

    const questionActuelle = questions[questionIndex];

    const nombreReponses = Object.keys(reponses).filter(
        (id) => {
            const reponse = reponses[id];

            return (
                reponse.reponse_id ||
                reponse.texte_reponse?.trim()
            );
        }
    ).length;

    const progressionQuestions = questions.length
        ? Math.round(
            (nombreReponses / questions.length) * 100
        )
        : 0;

    // ==================================================
    // ÉCRAN DE CHARGEMENT
    // ==================================================

    if (chargement) {
        return (
            <div className="me-page me-loading-page">
                <Loader2
                    className="me-spinner"
                    size={42}
                />

                <p>
                    Chargement de tes exercices...
                </p>
            </div>
        );
    }

    // ==================================================
    // ÉCRAN RÉSULTAT
    // ==================================================

    if (exerciceActif && correction) {
        const pourcentage = Number(
            correction.pourcentage || 0
        );

        const reussi = estReussi(
            correction.reussi
        );

        return (
            <div className="me-page">
                <div className="me-result-container">

                    <div
                        className={`me-result-banner ${
                            reussi ? "success" : "failed"
                        }`}
                    >
                        <div className="me-result-icon">
                            {reussi ? (
                                <Trophy size={48} />
                            ) : (
                                <Target size={48} />
                            )}
                        </div>

                        <h1>
                            {reussi
                                ? "Félicitations !"
                                : "Exercice terminé"}
                        </h1>

                        <p>
                            {reussi
                                ? "Tu as réussi cet exercice."
                                : "Tu peux continuer à apprendre et progresser."}
                        </p>
                    </div>

                    <div className="me-result-card">
                        <div className="me-score-circle">
                            <strong>
                                {pourcentage.toFixed(1)}%
                            </strong>

                            <span>
                                Score obtenu
                            </span>
                        </div>

                        <div className="me-result-details">

                            <div>
                                <span>Note obtenue</span>

                                <strong>
                                    {correction.note_obtenue ?? 0}
                                </strong>
                            </div>

                            <div>
                                <span>Note maximale</span>

                                <strong>
                                    {correction.note_totale ?? 0}
                                </strong>
                            </div>

                            <div>
                                <span>Résultat</span>

                                <strong
                                    className={
                                        reussi
                                            ? "me-text-success"
                                            : "me-text-danger"
                                    }
                                >
                                    {reussi
                                        ? "Réussi"
                                        : "Non réussi"}
                                </strong>
                            </div>

                        </div>
                    </div>

                    <div className="me-correction-section">
                        <h2>
                            <ListChecks size={22} />
                            Correction
                        </h2>

                        {questions.map(
                            (question, index) => {
                                const correctionQuestion =
                                    correction.corrections?.find(
                                        (item) =>
                                            String(
                                                item.question_id
                                            ) ===
                                            String(question.id)
                                    );

                                const correcte = estReussi(
                                    correctionQuestion?.est_correcte
                                );

                                return (
                                    <div
                                        className="me-correction-item"
                                        key={question.id}
                                    >
                                        <div className="me-correction-heading">
                                            <span>
                                                Question {index + 1}
                                            </span>

                                            {correcte ? (
                                                <CheckCircle
                                                    size={20}
                                                    className="me-text-success"
                                                />
                                            ) : (
                                                <XCircle
                                                    size={20}
                                                    className="me-text-danger"
                                                />
                                            )}
                                        </div>

                                        <p>
                                            {question.enonce}
                                        </p>

                                        <small>
                                            Points obtenus :{" "}
                                            {correctionQuestion?.points_obtenus ?? 0}
                                        </small>
                                    </div>
                                );
                            }
                        )}
                    </div>

                    <div className="me-result-actions">
                        <button
                            className="me-btn me-btn-primary"
                            onClick={retournerCatalogue}
                        >
                            <ChevronLeft size={18} />
                            Retour aux exercices
                        </button>
                    </div>

                </div>
            </div>
        );
    }

    // ==================================================
    // ÉCRAN DE PASSAGE DE L'EXERCICE
    // ==================================================

    if (exerciceActif && questionActuelle) {
        const reponseActuelle = obtenirReponse(
            questionActuelle.id
        );

        return (
            <div className="me-page">
                <div className="me-player-container">

                    <div className="me-player-header">
                        <button
                            className="me-back-button"
                            onClick={quitterExercice}
                        >
                            <ChevronLeft size={18} />
                            Quitter
                        </button>

                        <div>
                            <span>
                                {exerciceActif.formation_titre}
                            </span>

                            <h1>
                                {exerciceActif.titre}
                            </h1>
                        </div>
                    </div>

                    <div className="me-progress-box">
                        <div className="me-progress-infos">
                            <span>
                                Question {questionIndex + 1} sur{" "}
                                {questions.length}
                            </span>

                            <span>
                                {nombreReponses} réponse(s)
                            </span>
                        </div>

                        <div className="me-progress-track">
                            <div
                                style={{
                                    width: `${progressionQuestions}%`,
                                }}
                            />
                        </div>
                    </div>

                    <div className="me-question-card">
                        <div className="me-question-number">
                            QUESTION {questionIndex + 1}
                        </div>

                        <h2>
                            {questionActuelle.enonce}
                        </h2>

                        {questionActuelle.type_question ===
                        "reponse_courte" ? (
                            <div className="me-short-answer">
                                <label htmlFor="me-answer">
                                    Ta réponse
                                </label>

                                <textarea
                                    id="me-answer"
                                    value={
                                        reponseActuelle.texte_reponse ||
                                        ""
                                    }
                                    onChange={(event) =>
                                        saisirReponseCourte(
                                            questionActuelle.id,
                                            event.target.value
                                        )
                                    }
                                    placeholder="Écris ta réponse ici..."
                                    rows={5}
                                />
                            </div>
                        ) : (
                            <div className="me-options">
                                {(
                                    questionActuelle.reponses || []
                                ).map((reponse) => {
                                    const selectionnee =
                                        String(
                                            reponseActuelle.reponse_id
                                        ) ===
                                        String(reponse.id);

                                    return (
                                        <button
                                            type="button"
                                            key={reponse.id}
                                            className={`me-option ${
                                                selectionnee
                                                    ? "selected"
                                                    : ""
                                            }`}
                                            onClick={() =>
                                                choisirReponse(
                                                    questionActuelle.id,
                                                    reponse.id
                                                )
                                            }
                                        >
                                            <span className="me-option-radio">
                                                {selectionnee && (
                                                    <span />
                                                )}
                                            </span>

                                            <span>
                                                {reponse.texte}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {erreur && (
                        <div className="me-alert me-alert-error">
                            <AlertCircle size={18} />
                            {erreur}
                        </div>
                    )}

                    <div className="me-question-navigation">
                        <button
                            className="me-btn me-btn-light"
                            disabled={questionIndex === 0}
                            onClick={() =>
                                setQuestionIndex(
                                    (index) => index - 1
                                )
                            }
                        >
                            <ChevronLeft size={18} />
                            Précédent
                        </button>

                        {questionIndex < questions.length - 1 ? (
                            <button
                                className="me-btn me-btn-primary"
                                onClick={() =>
                                    setQuestionIndex(
                                        (index) => index + 1
                                    )
                                }
                            >
                                Question suivante
                                <ChevronRight size={18} />
                            </button>
                        ) : (
                            <button
                                className="me-btn me-btn-submit"
                                onClick={soumettreExercice}
                                disabled={soumission}
                            >
                                {soumission ? (
                                    <>
                                        <Loader2
                                            className="me-spinner"
                                            size={18}
                                        />
                                        Correction...
                                    </>
                                ) : (
                                    <>
                                        <Send size={18} />
                                        Soumettre l'exercice
                                    </>
                                )}
                            </button>
                        )}
                    </div>

                    <div className="me-question-dots">
                        {questions.map((question, index) => {
                            const repondu = Boolean(
                                reponses[question.id]?.reponse_id ||
                                reponses[question.id]?.texte_reponse?.trim()
                            );

                            return (
                                <button
                                    key={question.id}
                                    type="button"
                                    className={[
                                        index === questionIndex
                                            ? "active"
                                            : "",
                                        repondu
                                            ? "answered"
                                            : "",
                                    ].join(" ")}
                                    onClick={() =>
                                        setQuestionIndex(index)
                                    }
                                    title={`Question ${index + 1}`}
                                >
                                    {index + 1}
                                </button>
                            );
                        })}
                    </div>

                </div>
            </div>
        );
    }

    // ==================================================
    // CATALOGUE DES EXERCICES
    // ==================================================

    return (
        <div className="me-page">

            {/* EN-TÊTE */}

            <div className="me-hero">
                <div className="me-hero-content">
                    <div className="me-hero-label">
                        <GraduationCap size={18} />
                        ESPACE APPRENANT
                    </div>

                    <h1>Mes exercices</h1>

                    <p>
                        Entraîne-toi, évalue tes connaissances
                        et mesure ta progression.
                    </p>
                </div>

                <div className="me-hero-icon">
                    <BookOpen size={76} />
                </div>
            </div>

            {/* ERREUR */}

            {erreur && (
                <div className="me-alert me-alert-error">
                    <AlertCircle size={18} />

                    <span>{erreur}</span>

                    <button
                        onClick={() => setErreur("")}
                    >
                        <XCircle size={18} />
                    </button>
                </div>
            )}

            {/* MESSAGE */}

            {message && (
                <div className="me-alert me-alert-success">
                    <CheckCircle size={18} />
                    {message}
                </div>
            )}

            {/* STATISTIQUES */}

            <div className="me-stats-grid">

                <div className="me-stat-card">
                    <div className="me-stat-icon blue">
                        <FileText size={24} />
                    </div>

                    <div>
                        <span>Exercices disponibles</span>
                        <strong>
                            {statistiques.total}
                        </strong>
                    </div>
                </div>

                <div className="me-stat-card">
                    <div className="me-stat-icon purple">
                        <History size={24} />
                    </div>

                    <div>
                        <span>Tentatives effectuées</span>
                        <strong>
                            {statistiques.effectues}
                        </strong>
                    </div>
                </div>

                <div className="me-stat-card">
                    <div className="me-stat-icon green">
                        <Award size={24} />
                    </div>

                    <div>
                        <span>Exercices réussis</span>
                        <strong>
                            {statistiques.reussis}
                        </strong>
                    </div>
                </div>

                <div className="me-stat-card">
                    <div className="me-stat-icon orange">
                        <Target size={24} />
                    </div>

                    <div>
                        <span>Taux de réussite</span>
                        <strong>
                            {statistiques.taux}%
                        </strong>
                    </div>
                </div>

            </div>

            {/* FILTRES */}

            <div className="me-filter-card">

                <div className="me-search">
                    <Search size={20} />

                    <input
                        type="text"
                        placeholder="Rechercher un exercice..."
                        value={recherche}
                        onChange={(event) =>
                            setRecherche(event.target.value)
                        }
                    />
                </div>

                <select
                    value={formationSelectionnee}
                    onChange={(event) =>
                        setFormationSelectionnee(
                            event.target.value
                        )
                    }
                >
                    <option value="toutes">
                        Toutes les formations
                    </option>

                    {formations.map((formation) => (
                        <option
                            key={formation.id}
                            value={formation.id}
                        >
                            {formation.titre || formation.nom}
                        </option>
                    ))}
                </select>

                <select
                    value={filtreStatut}
                    onChange={(event) =>
                        setFiltreStatut(event.target.value)
                    }
                >
                    <option value="tous">
                        Tous les exercices
                    </option>

                    <option value="non_passe">
                        Non passés
                    </option>

                    <option value="reussi">
                        Réussis
                    </option>

                    <option value="non_reussi">
                        Non réussis
                    </option>
                </select>

                <button
                    className="me-refresh-button"
                    onClick={() => chargerDonnees(true)}
                    disabled={actualisation}
                    title="Actualiser"
                >
                    <RefreshCw
                        size={19}
                        className={
                            actualisation
                                ? "me-spinning"
                                : ""
                        }
                    />
                </button>

            </div>

            {/* LISTE DES EXERCICES */}

            <div className="me-section-heading">
                <div>
                    <h2>Exercices disponibles</h2>

                    <p>
                        {exercicesFiltres.length} exercice(s)
                        trouvé(s)
                    </p>
                </div>
            </div>

            {exercicesFiltres.length === 0 ? (
                <div className="me-empty">
                    <div className="me-empty-icon">
                        <BookOpen size={42} />
                    </div>

                    <h3>
                        Aucun exercice disponible
                    </h3>

                    <p>
                        Aucun exercice ne correspond à ta recherche.
                    </p>

                    <button
                        className="me-btn me-btn-primary"
                        onClick={() => {
                            setRecherche("");
                            setFiltreStatut("tous");
                            setFormationSelectionnee("toutes");
                        }}
                    >
                        Réinitialiser les filtres
                    </button>
                </div>
            ) : (
                <div className="me-exercises-grid">
                    {exercicesFiltres.map((exercice) => {
                        const resultat = historique.find(
                            (item) =>
                                String(item.exercice_id) ===
                                String(exercice.id)
                        );

                        return (
                            <article
                                className="me-exercise-card"
                                key={exercice.id}
                            >
                                <div className="me-exercise-top">
                                    <div className="me-exercise-icon">
                                        <FileText size={26} />
                                    </div>

                                    {resultat ? (
                                        <span
                                            className={`me-badge ${
                                                resultat.reussi
                                                    ? "badge-success"
                                                    : "badge-failed"
                                            }`}
                                        >
                                            {resultat.reussi
                                                ? "Réussi"
                                                : "Effectué"}
                                        </span>
                                    ) : (
                                        <span className="me-badge badge-new">
                                            À faire
                                        </span>
                                    )}
                                </div>

                                <div className="me-exercise-body">
                                    <span className="me-course-name">
                                        {exercice.formation_titre}
                                    </span>

                                    <h3>
                                        {exercice.titre}
                                    </h3>

                                    <p>
                                        {exercice.description ||
                                            "Teste tes connaissances avec cet exercice."}
                                    </p>

                                    <div className="me-exercise-meta">
                                        <span>
                                            <BookOpen size={15} />
                                            {exercice.chapitre_titre}
                                        </span>

                                        <span>
                                            <Clock size={15} />
                                            {formatDuree(
                                                exercice.duree_minutes
                                            )}
                                        </span>
                                    </div>

                                    {resultat && (
                                        <div className="me-last-score">
                                            Dernier score :

                                            <strong>
                                                {" "}
                                                {Number(
                                                    resultat.pourcentage || 0
                                                ).toFixed(1)}
                                                %
                                            </strong>
                                        </div>
                                    )}
                                </div>

                                <div className="me-exercise-footer">
                                    <button
                                        className="me-btn me-btn-primary me-btn-full"
                                        onClick={() =>
                                            demarrerExercice(exercice)
                                        }
                                        disabled={demarrage}
                                    >
                                        {demarrage ? (
                                            <Loader2
                                                size={18}
                                                className="me-spinner"
                                            />
                                        ) : resultat ? (
                                            <RotateCcw size={18} />
                                        ) : (
                                            <Play size={18} />
                                        )}

                                        {resultat
                                            ? "Recommencer"
                                            : "Commencer"}
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* HISTORIQUE DES EXAMENS */}

            <div className="me-history-section">

                <div className="me-section-heading">
                    <div>
                        <h2>
                            <History size={22} />
                            Historique de mes examens
                        </h2>

                        <p>
                            Consulte tous tes exercices réalisés
                            et leurs résultats, même après avoir
                            quitté ton compte.
                        </p>
                    </div>

                    <button
                        className="me-refresh-button"
                        onClick={chargerHistorique}
                        title="Actualiser l'historique"
                    >
                        <RefreshCw size={19} />
                    </button>
                </div>

                {historique.length === 0 ? (
                    <div className="me-history-empty">
                        <History size={32} />

                        <p>
                            Tu n'as pas encore réalisé d'exercice.
                        </p>
                    </div>
                ) : (
                    <div className="me-history-table-wrapper">
                        <table className="me-history-table">

                            <thead>
                                <tr>
                                    <th>Exercice</th>
                                    <th>Formation</th>
                                    <th>Note</th>
                                    <th>Pourcentage</th>
                                    <th>Résultat</th>
                                    <th>Date</th>
                                </tr>
                            </thead>

                            <tbody>
                                {historique.map((item, index) => {
                                    const exercice = exercices.find(
                                        (element) =>
                                            String(element.id) ===
                                            String(item.exercice_id)
                                    );

                                    return (
                                        <tr key={item.id || index}>
                                            <td>
                                                {item.exercice_titre ||
                                                    item.titre ||
                                                    exercice?.titre ||
                                                    "Exercice"}
                                            </td>

                                            <td>
                                                {item.formation_titre ||
                                                    exercice?.formation_titre ||
                                                    "Formation"}
                                            </td>

                                            <td>
                                                {item.note_obtenue ?? 0}
                                                /
                                                {item.note_totale ?? 0}
                                            </td>

                                            <td>
                                                {Number(
                                                    item.pourcentage || 0
                                                ).toFixed(1)}
                                                %
                                            </td>

                                            <td>
                                                <span
                                                    className={`me-badge ${
                                                        item.reussi
                                                            ? "badge-success"
                                                            : "badge-failed"
                                                    }`}
                                                >
                                                    {item.reussi
                                                        ? "Réussi"
                                                        : "Non réussi"}
                                                </span>
                                            </td>

                                            <td>
                                                {formatDate(
                                                    item.date_soumission
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>

                        </table>
                    </div>
                )}

            </div>

        </div>
    );
}