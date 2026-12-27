
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
    ArrowLeft,
    ArrowRight,
    Award,
    BookOpen,
    CheckCircle,
    CircleAlert,
    Clock,
    FileText,
    Loader2,
    Lock,
    Send,
    ShieldCheck,
    XCircle,
} from "lucide-react";

import "./PasserExamen.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

// ======================================================
// OUTILS
// ======================================================

const formaterTemps = (secondes) => {
    const heures = Math.floor(secondes / 3600);
    const minutes = Math.floor((secondes % 3600) / 60);
    const reste = secondes % 60;

    if (heures > 0) {
        return `${String(heures).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(reste).padStart(2, "0")}`;
    }

    return `${String(minutes).padStart(2, "0")}:${String(reste).padStart(2, "0")}`;
};

const obtenirToken = () => localStorage.getItem("token");

const lireErreur = async (response) => {
    try {
        const data = await response.json();
        return data.message || "Une erreur est survenue.";
    } catch {
        return "Impossible de communiquer avec le serveur.";
    }
};

// ======================================================
// COMPOSANT PRINCIPAL
// ======================================================

const PasserExamen = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [exercice, setExercice] = useState(null);
    const [tentativeId, setTentativeId] = useState(null);
    const [reponses, setReponses] = useState({});
    const [resultat, setResultat] = useState(null);
    const [corrections, setCorrections] = useState([]);
    const [tempsRestant, setTempsRestant] = useState(null);
    const [questionActuelle, setQuestionActuelle] = useState(0);

    const [chargement, setChargement] = useState(true);
    const [demarrage, setDemarrage] = useState(false);
    const [soumission, setSoumission] = useState(false);
    const [termine, setTermine] = useState(false);
    const [erreur, setErreur] = useState("");
    const [message, setMessage] = useState("");
    const [confirmation, setConfirmation] = useState(false);
    const [tempsEcoule, setTempsEcoule] = useState(false);

    // ==================================================
    // QUESTIONS
    // ==================================================

    const questions = exercice?.questions || [];
    const question = questions[questionActuelle];
    const nombreQuestions = questions.length;

    const nombreReponses = useMemo(() => {
        return Object.values(reponses).filter((reponse) => {
            if (typeof reponse === "string") {
                return reponse.trim().length > 0;
            }

            return reponse !== null && reponse !== undefined;
        }).length;
    }, [reponses]);

    const progression = nombreQuestions > 0
        ? Math.round(
            ((questionActuelle + 1) / nombreQuestions) * 100
        )
        : 0;

    const examenEnCours = tentativeId !== null && !termine;

    // ==================================================
    // CHARGER L'EXAMEN
    // ==================================================

    const chargerExamen = useCallback(async () => {
        try {
            setChargement(true);
            setErreur("");

            const token = obtenirToken();

            if (!token) {
                navigate("/connexion");
                return;
            }

            const response = await fetch(
                `${API_URL}/api/exercices/${id}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            if (!response.ok) {
                throw new Error(await lireErreur(response));
            }

            const data = await response.json();

            if (!data.success || !data.exercice) {
                throw new Error("Impossible de charger cet examen.");
            }

            setExercice(data.exercice);

        } catch (error) {
            console.error("ERREUR CHARGEMENT EXAMEN :", error);
            setErreur(error.message);
        } finally {
            setChargement(false);
        }
    }, [id, navigate]);

    useEffect(() => {
        chargerExamen();
    }, [chargerExamen]);

    // ==================================================
    // DÉMARRER UNE TENTATIVE
    // ==================================================

    const demarrerExamen = async () => {
        try {
            setDemarrage(true);
            setErreur("");
            setMessage("");

            const token = obtenirToken();

            if (!token) {
                navigate("/connexion");
                return;
            }

            const response = await fetch(
                `${API_URL}/api/exercices/${id}/tentatives`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({}),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                if (response.status === 409 && data.tentative_id) {
                    throw new Error(
                        "Une tentative est déjà en cours pour cet examen. Elle ne peut pas être reprise automatiquement."
                    );
                }

                throw new Error(
                    data.message || "Impossible de démarrer l'examen."
                );
            }

            if (!data.tentative?.id) {
                throw new Error(
                    "Le serveur n'a pas retourné l'identifiant de la tentative."
                );
            }

            setTentativeId(data.tentative.id);

            const duree = Number(data.exercice?.duree_minutes);

            if (Number.isFinite(duree) && duree > 0) {
                setTempsRestant(Math.floor(duree * 60));
            } else {
                setTempsRestant(null);
            }

            setReponses({});
            setQuestionActuelle(0);

        } catch (error) {
            console.error("ERREUR DEMARRAGE EXAMEN :", error);
            setErreur(error.message);
        } finally {
            setDemarrage(false);
        }
    };

    // ==================================================
    // CHRONOMÈTRE
    // ==================================================

    useEffect(() => {
        if (!examenEnCours || tempsRestant === null) {
            return;
        }

        if (tempsRestant <= 0) {
            setTempsEcoule(true);
            setConfirmation(false);
            return;
        }

        const timer = setTimeout(() => {
            setTempsRestant((ancien) => {
                if (ancien === null) return null;
                return Math.max(0, ancien - 1);
            });
        }, 1000);

        return () => clearTimeout(timer);
    }, [examenEnCours, tempsRestant]);

    // ==================================================
    // ENREGISTRER LES RÉPONSES
    // ==================================================

    const choisirReponse = (questionId, reponseId) => {
        if (!examenEnCours || soumission) return;

        setReponses((ancien) => ({
            ...ancien,
            [questionId]: reponseId,
        }));
    };

    const saisirReponseCourte = (questionId, texte) => {
        if (!examenEnCours || soumission) return;

        setReponses((ancien) => ({
            ...ancien,
            [questionId]: texte,
        }));
    };

    // ==================================================
    // CONSTRUIRE LES RÉPONSES POUR LE BACKEND
    // ==================================================

    const construireReponses = () => {
        return questions
            .map((q) => {
                const valeur = reponses[q.id];

                if (q.type_question === "reponse_courte") {
                    if (
                        typeof valeur !== "string" ||
                        !valeur.trim()
                    ) {
                        return null;
                    }

                    return {
                        question_id: q.id,
                        texte_reponse: valeur.trim(),
                    };
                }

                if (valeur === undefined || valeur === null) {
                    return null;
                }

                return {
                    question_id: q.id,
                    reponse_id: Number(valeur),
                };
            })
            .filter(Boolean);
    };

    // ==================================================
    // SOUMETTRE L'EXAMEN
    // ==================================================

    const soumettreExamen = async () => {
        if (!tentativeId || soumission || termine) return;

        try {
            setSoumission(true);
            setErreur("");

            const token = obtenirToken();
            const reponsesEnvoyees = construireReponses();

            const response = await fetch(
                `${API_URL}/api/exercices/tentatives/${tentativeId}/soumettre`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        reponses: reponsesEnvoyees,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Erreur lors de la soumission."
                );
            }

            if (!data.resultat) {
                throw new Error(
                    "Le serveur n'a pas retourné le résultat de l'examen."
                );
            }

            setResultat(data.resultat);
            setCorrections(data.resultat.corrections || []);
            setTermine(true);
            setConfirmation(false);
            setTempsEcoule(false);

            window.scrollTo({
                top: 0,
                behavior: "smooth",
            });

        } catch (error) {
            console.error("ERREUR SOUMISSION :", error);
            setErreur(error.message);
        } finally {
            setSoumission(false);
        }
    };

    // ==================================================
    // NAVIGATION ENTRE LES QUESTIONS
    // ==================================================

    const allerQuestion = (index) => {
        if (index < 0 || index >= nombreQuestions) return;

        setQuestionActuelle(index);

        window.scrollTo({
            top: 0,
            behavior: "smooth",
        });
    };

    const questionRepondue = (questionId) => {
        const valeur = reponses[questionId];

        if (typeof valeur === "string") {
            return valeur.trim().length > 0;
        }

        return valeur !== undefined && valeur !== null;
    };

    // ==================================================
    // CHARGEMENT
    // ==================================================

    if (chargement) {
        return (
            <div className="examen-loading">
                <Loader2 className="spin" size={42} />
                <h3>Chargement de votre examen...</h3>
                <p>Veuillez patienter.</p>
            </div>
        );
    }

    // ==================================================
    // ERREUR
    // ==================================================

    if (!exercice) {
        return (
            <div className="examen-page">
                <div className="examen-error-card">
                    <CircleAlert size={45} />
                    <h2>Examen indisponible</h2>

                    <p>
                        {erreur || "Impossible de récupérer cet examen."}
                    </p>

                    <button
                        className="examen-btn-primary"
                        onClick={() => navigate(-1)}
                    >
                        <ArrowLeft size={18} />
                        Retour
                    </button>
                </div>
            </div>
        );
    }

    // ==================================================
    // RÉSULTAT FINAL
    // ==================================================

    if (termine && resultat) {
        const pourcentage = Number(resultat.pourcentage || 0);
        const reussi = resultat.reussi === true;

        return (
            <div className="examen-page">
                <div className="examen-result-container">

                    <div className={`examen-result-banner ${reussi ? "success" : "failed"}`}>
                        <div className="result-icon">
                            {reussi ? (
                                <Award size={55} />
                            ) : (
                                <XCircle size={55} />
                            )}
                        </div>

                        <h1>
                            {reussi
                                ? "Félicitations ! 🎉"
                                : "Examen terminé"}
                        </h1>

                        <p>
                            {reussi
                                ? "Bravo ! Vous avez réussi votre examen. Votre travail, votre persévérance et vos efforts portent leurs fruits. Continuez à apprendre et à progresser !"
                                : "Ne vous découragez pas ! Chaque difficulté est une occasion d'apprendre. Continuez vos efforts et préparez-vous pour votre prochaine réussite."}
                        </p>
                    </div>

                    <div className="examen-result-card">
                        <h2>{exercice.titre}</h2>

                        <div className="result-score">
                            <span>Votre note</span>
                            <strong>{pourcentage.toFixed(2)}%</strong>

                            <div className="result-progress">
                                <div
                                    style={{
                                        width: `${Math.min(100, Math.max(0, pourcentage))}%`,
                                    }}
                                />
                            </div>

                            <p>
                                {resultat.note_obtenue} / {resultat.note_totale} points
                            </p>
                        </div>

                        <div className="result-statistics">
                            <div>
                                <CheckCircle size={23} />
                                <strong>
                                    {corrections.filter(c => c.correcte).length}
                                </strong>
                                <span>Bonnes réponses</span>
                            </div>

                            <div>
                                <XCircle size={23} />
                                <strong>
                                    {corrections.filter(c => !c.correcte).length}
                                </strong>
                                <span>Réponses incorrectes</span>
                            </div>

                            <div>
                                <Award size={23} />
                                <strong>
                                    {reussi ? "Réussi" : "Échoué"}
                                </strong>
                                <span>Résultat final</span>
                            </div>
                        </div>
                    </div>

                    {/* CERTIFICAT DISPONIBLE APRÈS RÉUSSITE */}

                    {reussi ? (
                        <div className="examen-certificate-success">
                            <div className="certificate-success-icon">
                                <Award size={42} />
                            </div>

                            <h2>Vous avez mérité votre certificat !</h2>

                            <p>
                                Félicitations pour cette belle réussite !
                                Vous avez atteint le seuil nécessaire pour
                                obtenir votre certificat de formation.
                                Votre parcours est une preuve de votre
                                détermination et de votre volonté de réussir.
                            </p>

                            <button
                                type="button"
                                className="examen-btn-primary examen-certificate-btn"
                                onClick={() => navigate("/mes-certificats")}
                            >
                                <Award size={21} />
                                Obtenir mon certificat
                                <ArrowRight size={20} />
                            </button>
                        </div>
                    ) : (
                        <div className="examen-certificate-locked">
                            <Lock size={30} />

                            <h2>Certificat non disponible</h2>

                            <p>
                                Vous devez réussir l'examen avec au moins
                                80 % pour pouvoir demander votre certificat.
                                Continuez à apprendre : vous pouvez y arriver !
                            </p>
                        </div>
                    )}

                    {/* CORRECTIONS */}

                    <div className="examen-corrections">
                        <div className="corrections-heading">
                            <div>
                                <h2>Correction de l'examen</h2>
                                <p>
                                    Consultez vos résultats question par question.
                                </p>
                            </div>

                            <FileText size={28} />
                        </div>

                        {questions.map((q, index) => {
                            const correction = corrections.find(
                                (c) => Number(c.question_id) === Number(q.id)
                            );

                            const estCorrecte = correction?.correcte === true;

                            return (
                                <div
                                    key={q.id}
                                    className={`correction-item ${estCorrecte ? "correct" : "incorrect"}`}
                                >
                                    <div className="correction-title">
                                        <span className="correction-number">
                                            Question {index + 1}
                                        </span>

                                        {estCorrecte ? (
                                            <span className="correction-status good">
                                                <CheckCircle size={16} />
                                                Correcte
                                            </span>
                                        ) : (
                                            <span className="correction-status bad">
                                                <XCircle size={16} />
                                                Incorrecte
                                            </span>
                                        )}
                                    </div>

                                    <h3>{q.enonce}</h3>

                                    <div className="correction-points">
                                        Points obtenus :{" "}
                                        <strong>
                                            {correction?.points_obtenus ?? 0}
                                        </strong>
                                        {" / "}
                                        {correction?.points ?? q.points}
                                    </div>

                                    {correction?.explication && (
                                        <div className="correction-explanation">
                                            <strong>Explication :</strong>
                                            <p>{correction.explication}</p>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <button
                        className="examen-btn-primary result-back-btn"
                        onClick={() => navigate(-1)}
                    >
                        <ArrowLeft size={18} />
                        Retour à la formation
                    </button>

                </div>
            </div>
        );
    }

    // ==================================================
    // PRÉSENTATION AVANT DÉMARRAGE
    // ==================================================

    if (!examenEnCours) {
        return (
            <div className="examen-page">
                <div className="examen-intro-container">

                    <button
                        className="examen-back-link"
                        onClick={() => navigate(-1)}
                    >
                        <ArrowLeft size={18} />
                        Retour
                    </button>

                    <div className="examen-intro-card">
                        <div className="examen-intro-icon">
                            <BookOpen size={45} />
                        </div>

                        <span className="examen-label">
                            EXAMEN DE FORMATION
                        </span>

                        <h1>{exercice.titre}</h1>

                        <p className="examen-description">
                            {exercice.description ||
                                "Évaluez vos connaissances en répondant aux questions de cet examen."}
                        </p>

                        {exercice.instructions && (
                            <div className="examen-instructions">
                                <strong>Instructions</strong>
                                <p>{exercice.instructions}</p>
                            </div>
                        )}

                        <div className="examen-info-grid">
                            <div className="examen-info-item">
                                <Clock size={23} />
                                <div>
                                    <strong>
                                        {exercice.duree_minutes
                                            ? `${exercice.duree_minutes} minutes`
                                            : "Sans limite"}
                                    </strong>
                                    <span>Durée</span>
                                </div>
                            </div>

                            <div className="examen-info-item">
                                <FileText size={23} />
                                <div>
                                    <strong>{nombreQuestions}</strong>
                                    <span>Questions</span>
                                </div>
                            </div>

                            <div className="examen-info-item">
                                <Award size={23} />
                                <div>
                                    <strong>
                                        {exercice.note_maximale || "Selon les questions"}
                                    </strong>
                                    <span>Note maximale</span>
                                </div>
                            </div>

                            <div className="examen-info-item">
                                <ShieldCheck size={23} />
                                <div>
                                    <strong>80 %</strong>
                                    <span>Seuil de réussite</span>
                                </div>
                            </div>
                        </div>

                        <div className="examen-warning">
                            <CircleAlert size={21} />
                            <p>
                                Une fois commencé, répondez à toutes les questions
                                et soumettez votre examen. Vérifiez vos réponses
                                avant la validation définitive.
                            </p>
                        </div>

                        {erreur && (
                            <div className="examen-alert error">
                                <CircleAlert size={18} />
                                {erreur}
                            </div>
                        )}

                        <button
                            className="examen-btn-primary examen-start-btn"
                            onClick={demarrerExamen}
                            disabled={demarrage || nombreQuestions === 0}
                        >
                            {demarrage ? (
                                <>
                                    <Loader2 className="spin" size={20} />
                                    Démarrage...
                                </>
                            ) : (
                                <>
                                    <BookOpen size={20} />
                                    Commencer l'examen
                                </>
                            )}
                        </button>

                        {nombreQuestions === 0 && (
                            <p className="examen-no-question">
                                Cet examen ne contient aucune question.
                            </p>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // ==================================================
    // INTERFACE DE L'EXAMEN
    // ==================================================

    return (
        <div className="examen-page">
            <div className="examen-container">

                {/* EN-TÊTE */}

                <div className="examen-header">
                    <div className="examen-header-title">
                        <span>EXAMEN EN COURS</span>
                        <h1>{exercice.titre}</h1>
                    </div>

                    {tempsRestant !== null && (
                        <div className={`examen-timer ${tempsRestant <= 60 ? "danger" : ""}`}>
                            <Clock size={22} />
                            <div>
                                <span>Temps restant</span>
                                <strong>
                                    {formaterTemps(tempsRestant)}
                                </strong>
                            </div>
                        </div>
                    )}
                </div>

                {/* PROGRESSION */}

                <div className="examen-progress-card">
                    <div className="examen-progress-top">
                        <span>
                            Question {questionActuelle + 1} sur {nombreQuestions}
                        </span>
                        <strong>{progression}%</strong>
                    </div>

                    <div className="examen-progress-bar">
                        <div style={{ width: `${progression}%` }} />
                    </div>

                    <div className="examen-progress-bottom">
                        <span>
                            {nombreReponses} réponse(s) renseignée(s)
                        </span>
                        <span>
                            {nombreQuestions - nombreReponses} restante(s)
                        </span>
                    </div>
                </div>

                {/* ERREURS */}

                {erreur && (
                    <div className="examen-alert error">
                        <CircleAlert size={18} />
                        {erreur}
                    </div>
                )}

                {/* QUESTION */}

                {question && (
                    <div className="examen-question-card">
                        <div className="examen-question-heading">
                            <span className="question-badge">
                                Question {questionActuelle + 1}
                            </span>
                            <span className="question-points">
                                {question.points} point(s)
                            </span>
                        </div>

                        <h2>{question.enonce}</h2>

                        {(question.type_question === "qcm" ||
                            question.type_question === "vrai_faux") && (
                            <div className="examen-options">
                                {question.reponses?.map((reponse, index) => {
                                    const selectionnee =
                                        String(reponses[question.id]) === String(reponse.id);

                                    return (
                                        <label
                                            key={reponse.id}
                                            className={`examen-option ${selectionnee ? "selected" : ""}`}
                                        >
                                            <input
                                                type="radio"
                                                name={`question-${question.id}`}
                                                value={reponse.id}
                                                checked={selectionnee}
                                                onChange={() =>
                                                    choisirReponse(
                                                        question.id,
                                                        reponse.id
                                                    )
                                                }
                                            />

                                            <span className="option-letter">
                                                {String.fromCharCode(65 + index)}
                                            </span>

                                            <span className="option-text">
                                                {reponse.texte}
                                            </span>

                                            {selectionnee && (
                                                <CheckCircle
                                                    className="option-check"
                                                    size={21}
                                                />
                                            )}
                                        </label>
                                    );
                                })}

                                {(!question.reponses ||
                                    question.reponses.length === 0) && (
                                    <p className="examen-no-question">
                                        Aucune réponse disponible pour cette question.
                                    </p>
                                )}
                            </div>
                        )}

                        {question.type_question === "reponse_courte" && (
                            <div className="examen-short-answer">
                                <label htmlFor={`reponse-${question.id}`}>
                                    Votre réponse
                                </label>

                                <textarea
                                    id={`reponse-${question.id}`}
                                    value={reponses[question.id] || ""}
                                    onChange={(event) =>
                                        saisirReponseCourte(
                                            question.id,
                                            event.target.value
                                        )
                                    }
                                    placeholder="Écrivez votre réponse ici..."
                                    rows={5}
                                />
                            </div>
                        )}
                    </div>
                )}

                {/* NAVIGATION */}

                <div className="examen-navigation">
                    <button
                        className="examen-btn-secondary"
                        onClick={() => allerQuestion(questionActuelle - 1)}
                        disabled={questionActuelle === 0}
                    >
                        <ArrowLeft size={18} />
                        Précédent
                    </button>

                    {questionActuelle < nombreQuestions - 1 ? (
                        <button
                            className="examen-btn-primary"
                            onClick={() => allerQuestion(questionActuelle + 1)}
                        >
                            Question suivante
                            <ArrowRight size={18} />
                        </button>
                    ) : (
                        <button
                            className="examen-btn-submit"
                            onClick={() => setConfirmation(true)}
                        >
                            <Send size={18} />
                            Soumettre l'examen
                        </button>
                    )}
                </div>

                {/* NUMÉROS DES QUESTIONS */}

                <div className="examen-question-numbers">
                    <h3>Navigation des questions</h3>

                    <div className="question-numbers-grid">
                        {questions.map((q, index) => (
                            <button
                                key={q.id}
                                className={`
                                    question-number
                                    ${questionActuelle === index ? "active" : ""}
                                    ${questionRepondue(q.id) ? "answered" : ""}
                                `}
                                onClick={() => allerQuestion(index)}
                            >
                                {index + 1}
                            </button>
                        ))}
                    </div>

                    <div className="question-legend">
                        <span>
                            <i className="legend-active" />
                            Actuelle
                        </span>
                        <span>
                            <i className="legend-answered" />
                            Répondue
                        </span>
                        <span>
                            <i className="legend-empty" />
                            Non répondue
                        </span>
                    </div>
                </div>

                {/* TEMPS ÉCOULÉ */}

                {tempsEcoule && (
                    <div className="examen-modal-overlay">
                        <div className="examen-confirm-modal">
                            <div className="modal-icon warning">
                                <Clock size={35} />
                            </div>

                            <h2>Temps écoulé</h2>

                            <p>
                                Le temps prévu pour cet examen est écoulé.
                                Soumettez vos réponses enregistrées.
                            </p>

                            <button
                                className="examen-btn-submit"
                                onClick={soumettreExamen}
                                disabled={soumission}
                            >
                                {soumission ? (
                                    <>
                                        <Loader2 className="spin" size={19} />
                                        Soumission...
                                    </>
                                ) : (
                                    <>
                                        <Send size={18} />
                                        Soumettre maintenant
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )}

                {/* CONFIRMATION */}

                {confirmation && (
                    <div className="examen-modal-overlay">
                        <div className="examen-confirm-modal">
                            <div className="modal-icon">
                                <Send size={35} />
                            </div>

                            <h2>Soumettre votre examen ?</h2>

                            <p>
                                Vous avez répondu à{" "}
                                <strong>{nombreReponses}</strong>{" "}
                                question(s) sur{" "}
                                <strong>{nombreQuestions}</strong>.
                            </p>

                            {nombreReponses < nombreQuestions && (
                                <div className="modal-warning">
                                    <CircleAlert size={19} />
                                    <span>
                                        Certaines questions sont sans réponse.
                                        Elles seront comptées comme incorrectes.
                                    </span>
                                </div>
                            )}

                            <p className="modal-final-warning">
                                Cette action est définitive.
                            </p>

                            <div className="modal-actions">
                                <button
                                    className="examen-btn-secondary"
                                    onClick={() => setConfirmation(false)}
                                    disabled={soumission}
                                >
                                    Continuer
                                </button>

                                <button
                                    className="examen-btn-submit"
                                    onClick={soumettreExamen}
                                    disabled={soumission}
                                >
                                    {soumission ? (
                                        <>
                                            <Loader2 className="spin" size={18} />
                                            Envoi...
                                        </>
                                    ) : (
                                        <>
                                            <Send size={18} />
                                            Confirmer
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PasserExamen;
