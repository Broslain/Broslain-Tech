import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import { Link } from "react-router-dom";

import {
    BookOpen,
    CalendarDays,
    CheckCircle2,
    Clock,
    FileText,
    GraduationCap,
    LoaderCircle,
    RefreshCw,
    Search,
    TrendingUp,
    XCircle,
    AlertCircle,
    Trophy,
} from "lucide-react";

import "./HistoriqueExamens.css";

// ======================================================
// CONFIGURATION
// ======================================================

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

// ======================================================
// FONCTIONS UTILITAIRES
// ======================================================

const formatDate = (date) => {
    if (!date) return "Non disponible";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Non disponible";
    }

    return parsedDate.toLocaleString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const getStatusInfo = (tentative) => {
    const status = String(
        tentative.statut || ""
    ).toLowerCase();

    if (
        tentative.reussi === true ||
        status === "reussi" ||
        status === "termine_reussi"
    ) {
        return {
            label: "Réussi",
            className: "he-status-success",
            icon: <CheckCircle2 size={16} />,
        };
    }

    if (
        status === "en_cours" ||
        status === "en_attente"
    ) {
        return {
            label: "En cours",
            className: "he-status-progress",
            icon: <Clock size={16} />,
        };
    }

    if (
        tentative.reussi === false ||
        status === "echoue" ||
        status === "termine_echoue"
    ) {
        return {
            label: "Non réussi",
            className: "he-status-failed",
            icon: <XCircle size={16} />,
        };
    }

    return {
        label: status || "Terminé",
        className: "he-status-neutral",
        icon: <FileText size={16} />,
    };
};

// ======================================================
// COMPOSANT PRINCIPAL
// ======================================================

function HistoriqueExamens() {
    // --------------------------------------------------
    // ÉTATS
    // --------------------------------------------------

    const [tentatives, setTentatives] = useState([]);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    const [search, setSearch] = useState("");

    const [filter, setFilter] = useState("tous");

    // --------------------------------------------------
    // TOKEN
    // --------------------------------------------------

    const token = localStorage.getItem("token");

    // --------------------------------------------------
    // CHARGER L'HISTORIQUE
    // --------------------------------------------------

    const fetchHistorique = useCallback(async () => {
        if (!token) {
            setError(
                "Votre session a expiré. Veuillez vous reconnecter."
            );

            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await fetch(
                `${API_URL}/api/exercices/mes-tentatives`,
                {
                    method: "GET",

                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Impossible de charger votre historique."
                );
            }

            setTentatives(
                Array.isArray(data.tentatives)
                    ? data.tentatives
                    : []
            );

        } catch (err) {
            console.error(
                "ERREUR HISTORIQUE EXAMENS :",
                err
            );

            setError(
                err.message ||
                "Une erreur est survenue lors du chargement."
            );

        } finally {
            setLoading(false);
        }
    }, [token]);

    // --------------------------------------------------
    // CHARGEMENT INITIAL
    // --------------------------------------------------

    useEffect(() => {
        fetchHistorique();
    }, [fetchHistorique]);

    // --------------------------------------------------
    // STATISTIQUES
    // --------------------------------------------------

    const statistiques = useMemo(() => {
        const reussis = tentatives.filter(
            (tentative) => tentative.reussi === true
        );

        const echecs = tentatives.filter(
            (tentative) => tentative.reussi === false
        );

        const terminees = tentatives.filter(
            (tentative) =>
                tentative.statut !== "en_cours"
        );

        const pourcentages = terminees
            .map((tentative) =>
                Number(tentative.pourcentage)
            )
            .filter(Number.isFinite);

        const moyenne = pourcentages.length > 0
            ? pourcentages.reduce(
                (total, note) => total + note,
                0
            ) / pourcentages.length
            : 0;

        return {
            total: tentatives.length,
            reussis: reussis.length,
            echecs: echecs.length,
            moyenne,
        };
    }, [tentatives]);

    // --------------------------------------------------
    // RECHERCHE ET FILTRAGE
    // --------------------------------------------------

    const tentativesFiltrees = useMemo(() => {
        return tentatives.filter((tentative) => {
            const recherche = search
                .toLowerCase()
                .trim();

            const correspondRecherche =
                !recherche ||
                String(tentative.exercice_titre || "")
                    .toLowerCase()
                    .includes(recherche) ||

                String(tentative.formation_titre || "")
                    .toLowerCase()
                    .includes(recherche) ||

                String(tentative.chapitre_titre || "")
                    .toLowerCase()
                    .includes(recherche);

            const correspondFiltre =
                filter === "tous" ||

                (
                    filter === "reussis" &&
                    tentative.reussi === true
                ) ||

                (
                    filter === "echecs" &&
                    tentative.reussi === false
                ) ||

                (
                    filter === "en_cours" &&
                    tentative.statut === "en_cours"
                );

            return (
                correspondRecherche &&
                correspondFiltre
            );
        });
    }, [tentatives, search, filter]);

    // --------------------------------------------------
    // CHARGEMENT
    // --------------------------------------------------

    if (loading) {
        return (
            <div className="he-loading">
                <LoaderCircle
                    className="he-spinner"
                    size={42}
                />

                <p>
                    Chargement de votre historique...
                </p>
            </div>
        );
    }

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <main className="he-page">

            <div className="he-container">

                {/* ======================================
                    BANNIÈRE
                ====================================== */}

                <section className="he-banner">

                    <div>
                        <span className="he-banner-label">
                            BROSLAIN TECH ACADEMY
                        </span>

                        <h1>
                            Historique de mes examens
                        </h1>

                        <p>
                            Retrouvez vos examens, vos résultats
                            et votre progression.
                        </p>
                    </div>

                    <div className="he-banner-icon">
                        <GraduationCap size={66} />
                    </div>

                </section>

                {/* ======================================
                    MESSAGE D'ERREUR
                ====================================== */}

                {error && (
                    <div className="he-error">

                        <AlertCircle size={20} />

                        <span>{error}</span>

                        <button
                            onClick={fetchHistorique}
                            type="button"
                        >
                            Réessayer
                        </button>

                    </div>
                )}

                {/* ======================================
                    STATISTIQUES
                ====================================== */}

                <section className="he-stats">

                    {/* TOTAL */}

                    <div className="he-stat-card">

                        <div className="he-stat-icon he-blue">
                            <FileText size={23} />
                        </div>

                        <div>
                            <span>
                                Examens passés
                            </span>

                            <strong>
                                {statistiques.total}
                            </strong>
                        </div>

                    </div>

                    {/* RÉUSSITES */}

                    <div className="he-stat-card">

                        <div className="he-stat-icon he-green">
                            <CheckCircle2 size={23} />
                        </div>

                        <div>
                            <span>
                                Examens réussis
                            </span>

                            <strong>
                                {statistiques.reussis}
                            </strong>
                        </div>

                    </div>

                    {/* ÉCHECS */}

                    <div className="he-stat-card">

                        <div className="he-stat-icon he-red">
                            <XCircle size={23} />
                        </div>

                        <div>
                            <span>
                                Examens non réussis
                            </span>

                            <strong>
                                {statistiques.echecs}
                            </strong>
                        </div>

                    </div>

                    {/* MOYENNE */}

                    <div className="he-stat-card">

                        <div className="he-stat-icon he-orange">
                            <TrendingUp size={23} />
                        </div>

                        <div>
                            <span>
                                Moyenne générale
                            </span>

                            <strong>
                                {statistiques.moyenne.toFixed(1)}%
                            </strong>
                        </div>

                    </div>

                </section>

                {/* ======================================
                    CONTENU PRINCIPAL
                ====================================== */}

                <section className="he-content">

                    {/* EN-TÊTE */}

                    <div className="he-section-header">

                        <div>
                            <h2>
                                Mes tentatives
                            </h2>

                            <p>
                                Consultez les résultats de vos examens.
                            </p>
                        </div>

                        <button
                            className="he-refresh"
                            onClick={fetchHistorique}
                            type="button"
                        >
                            <RefreshCw size={18} />

                            Actualiser
                        </button>

                    </div>

                    {/* ==================================
                        RECHERCHE ET FILTRES
                    ================================== */}

                    <div className="he-toolbar">

                        <div className="he-search">

                            <Search size={19} />

                            <input
                                type="text"
                                placeholder="Rechercher un examen ou une formation..."
                                value={search}
                                onChange={(e) =>
                                    setSearch(e.target.value)
                                }
                            />

                        </div>

                        <select
                            value={filter}
                            onChange={(e) =>
                                setFilter(e.target.value)
                            }
                            className="he-filter"
                        >
                            <option value="tous">
                                Tous les examens
                            </option>

                            <option value="reussis">
                                Réussis
                            </option>

                            <option value="echecs">
                                Non réussis
                            </option>

                            <option value="en_cours">
                                En cours
                            </option>

                        </select>

                    </div>

                    {/* ==================================
                        LISTE DES EXAMENS
                    ================================== */}

                    {tentativesFiltrees.length === 0 ? (

                        <div className="he-empty">

                            <div className="he-empty-icon">
                                <BookOpen size={38} />
                            </div>

                            <h3>
                                {tentatives.length === 0
                                    ? "Aucun examen passé"
                                    : "Aucun résultat trouvé"}
                            </h3>

                            <p>
                                {tentatives.length === 0
                                    ? "Vos résultats apparaîtront ici après votre premier examen."
                                    : "Essayez de modifier votre recherche ou votre filtre."}
                            </p>

                            <Link
                                to="/mes-formations"
                                className="he-primary-btn"
                            >
                                Voir mes formations
                            </Link>

                        </div>

                    ) : (

                        <div className="he-table-wrapper">

                            <table className="he-table">

                                <thead>
                                    <tr>
                                        <th>Examen</th>
                                        <th>Formation</th>
                                        <th>Tentative</th>
                                        <th>Note</th>
                                        <th>Résultat</th>
                                        <th>Date</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {tentativesFiltrees.map(
                                        (tentative) => {

                                            const status =
                                                getStatusInfo(tentative);

                                            const pourcentage =
                                                Number(
                                                    tentative.pourcentage || 0
                                                );

                                            return (
                                                <tr
                                                    key={
                                                        tentative.tentative_id
                                                    }
                                                >

                                                    {/* EXAMEN */}

                                                    <td>
                                                        <div className="he-exam-name">

                                                            <div className="he-row-icon">
                                                                <FileText size={19} />
                                                            </div>

                                                            <div>
                                                                <strong>
                                                                    {tentative.exercice_titre ||
                                                                        "Examen sans titre"}
                                                                </strong>

                                                                <small>
                                                                    {tentative.chapitre_titre ||
                                                                        "Chapitre non renseigné"}
                                                                </small>
                                                            </div>

                                                        </div>
                                                    </td>

                                                    {/* FORMATION */}

                                                    <td>
                                                        <span className="he-formation">
                                                            {tentative.formation_titre ||
                                                                "Formation"}
                                                        </span>
                                                    </td>

                                                    {/* NUMÉRO */}

                                                    <td>
                                                        <span className="he-attempt">
                                                            N°{" "}
                                                            {tentative.numero_tentative || 1}
                                                        </span>
                                                    </td>

                                                    {/* NOTE */}

                                                    <td>
                                                        <div className="he-score">

                                                            <strong>
                                                                {tentative.note_obtenue ?? 0}
                                                                {" / "}
                                                                {tentative.note_totale ?? 0}
                                                            </strong>

                                                            <span>
                                                                {pourcentage.toFixed(1)}%
                                                            </span>

                                                        </div>
                                                    </td>

                                                    {/* RÉSULTAT */}

                                                    <td>
                                                        <span
                                                            className={`he-status ${status.className}`}
                                                        >
                                                            {status.icon}

                                                            {status.label}
                                                        </span>
                                                    </td>

                                                    {/* DATE */}

                                                    <td>
                                                        <div className="he-date">

                                                            <CalendarDays size={16} />

                                                            <span>
                                                                {formatDate(
                                                                    tentative.date_soumission ||
                                                                    tentative.date_debut
                                                                )}
                                                            </span>

                                                        </div>
                                                    </td>

                                                </tr>
                                            );
                                        }
                                    )}

                                </tbody>

                            </table>

                        </div>

                    )}

                </section>

                {/* ======================================
                    CONSEIL
                ====================================== */}

                <div className="he-tip">

                    <Trophy size={23} />

                    <div>

                        <strong>
                            Continuez vos efforts !
                        </strong>

                        <p>
                            Révisez vos leçons et entraînez-vous
                            régulièrement pour améliorer vos résultats.
                        </p>

                    </div>

                </div>

            </div>

        </main>
    );
}

export default HistoriqueExamens;