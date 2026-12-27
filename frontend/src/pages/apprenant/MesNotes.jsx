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
    CheckCircle2,
    Clock,
    FileText,
    GraduationCap,
    RefreshCw,
    Search,
    Target,
    Trophy,
    XCircle,
    TrendingUp,
    CalendarDays,
    Filter,
    ChevronDown,
    AlertCircle,
    ArrowRight,
    BarChart3,
} from "lucide-react";

import "./MesNotes.css";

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

const lireToken = () => {
    return localStorage.getItem("token");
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

const formatNombre = (nombre, decimals = 0) => {
    const valeur = Number(nombre || 0);

    return valeur.toLocaleString("fr-FR", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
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
    });
};

const formatHeure = (date) => {
    if (!date) return "";

    const valeur = new Date(date);

    if (Number.isNaN(valeur.getTime())) {
        return "";
    }

    return valeur.toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
    });
};

const obtenirPourcentage = (resultat) => {
    const valeur = Number(resultat.pourcentage);

    if (Number.isFinite(valeur)) {
        return Math.min(100, Math.max(0, valeur));
    }

    const obtenue = Number(resultat.note_obtenue || 0);
    const totale = Number(resultat.note_totale || 0);

    if (totale <= 0) return 0;

    return Math.min(
        100,
        Math.max(0, (obtenue / totale) * 100)
    );
};

// ======================================================
// COMPOSANT
// ======================================================

export default function MesNotes() {
    const navigate = useNavigate();

    const [resultats, setResultats] = useState([]);

    const [chargement, setChargement] = useState(true);
    const [actualisation, setActualisation] = useState(false);

    const [erreur, setErreur] = useState("");

    const [recherche, setRecherche] = useState("");
    const [filtre, setFiltre] = useState("tous");

    const [tri, setTri] = useState("recent");

    // ==================================================
    // AUTHENTIFICATION
    // ==================================================

    useEffect(() => {
        if (!lireToken()) {
            navigate("/connexion");
        }
    }, [navigate]);

    // ==================================================
    // CHARGER LES RÉSULTATS DEPUIS POSTGRESQL
    // ==================================================

    const chargerResultats = useCallback(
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
                const data = await lireDonnees(
                    `${API}/exercices/mes-resultats`
                );

                setResultats(
                    Array.isArray(data.resultats)
                        ? data.resultats
                        : []
                );

            } catch (error) {
                console.error(
                    "Erreur chargement notes :",
                    error
                );

                setErreur(error.message);

            } finally {
                setChargement(false);
                setActualisation(false);
            }
        },
        [navigate]
    );

    useEffect(() => {
        chargerResultats();
    }, [chargerResultats]);

    // ==================================================
    // STATISTIQUES
    // ==================================================

    const statistiques = useMemo(() => {
        const total = resultats.length;

        const reussis = resultats.filter(
            (item) =>
                item.reussi === true ||
                item.reussi === "true"
        ).length;

        const echecs = total - reussis;

        const moyenne = total > 0
            ? resultats.reduce(
                (somme, item) =>
                    somme + obtenirPourcentage(item),
                0
            ) / total
            : 0;

        const tauxReussite = total > 0
            ? (reussis / total) * 100
            : 0;

        return {
            total,
            reussis,
            echecs,
            moyenne,
            tauxReussite,
        };
    }, [resultats]);

    // ==================================================
    // FILTRAGE ET RECHERCHE
    // ==================================================

    const resultatsFiltres = useMemo(() => {
        let liste = [...resultats];

        const terme = recherche
            .trim()
            .toLowerCase();

        if (terme) {
            liste = liste.filter((item) => {
                const exercice = (
                    item.exercice_titre || ""
                ).toLowerCase();

                const formation = (
                    item.formation_titre || ""
                ).toLowerCase();

                return (
                    exercice.includes(terme) ||
                    formation.includes(terme)
                );
            });
        }

        if (filtre === "reussi") {
            liste = liste.filter(
                (item) =>
                    item.reussi === true ||
                    item.reussi === "true"
            );
        }

        if (filtre === "echec") {
            liste = liste.filter(
                (item) =>
                    item.reussi === false ||
                    item.reussi === "false"
            );
        }

        if (tri === "recent") {
            liste.sort(
                (a, b) =>
                    new Date(b.date_soumission || b.date_debut) -
                    new Date(a.date_soumission || a.date_debut)
            );
        }

        if (tri === "ancien") {
            liste.sort(
                (a, b) =>
                    new Date(a.date_soumission || a.date_debut) -
                    new Date(b.date_soumission || b.date_debut)
            );
        }

        if (tri === "meilleure") {
            liste.sort(
                (a, b) =>
                    obtenirPourcentage(b) -
                    obtenirPourcentage(a)
            );
        }

        if (tri === "faible") {
            liste.sort(
                (a, b) =>
                    obtenirPourcentage(a) -
                    obtenirPourcentage(b)
            );
        }

        return liste;
    }, [resultats, recherche, filtre, tri]);

    // ==================================================
    // STATISTIQUE CARDS
    // ==================================================

    const cartesStatistiques = [
        {
            titre: "Examens effectués",
            valeur: statistiques.total,
            description: "Tentatives corrigées",
            icon: FileText,
            couleur: "blue",
        },
        {
            titre: "Examens réussis",
            valeur: statistiques.reussis,
            description: "Résultats à partir de 80 %",
            icon: Trophy,
            couleur: "green",
        },
        {
            titre: "Moyenne générale",
            valeur: `${formatNombre(statistiques.moyenne, 1)} %`,
            description: "Sur l'ensemble des examens",
            icon: Target,
            couleur: "purple",
        },
        {
            titre: "Taux de réussite",
            valeur: `${formatNombre(statistiques.tauxReussite, 1)} %`,
            description: "Examens réussis",
            icon: TrendingUp,
            couleur: "orange",
        },
    ];

    // ==================================================
    // CHARGEMENT
    // ==================================================

    if (chargement) {
        return (
            <div className="mn-page mn-loading">
                <div className="mn-loader"></div>

                <h3>Chargement de tes notes...</h3>

                <p>
                    Récupération de tes résultats depuis la base de données.
                </p>
            </div>
        );
    }

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <div className="mn-page">

            {/* =========================================
                HERO
            ========================================= */}

            <section className="mn-hero">

                <div className="mn-hero-content">

                    <div className="mn-hero-label">
                        <GraduationCap size={17} />
                        Mon espace académique
                    </div>

                    <h1>
                        Mes notes et résultats
                    </h1>

                    <p>
                        Consulte tes résultats, suis tes performances
                        et mesure ta progression dans tes formations.
                    </p>

                    <div className="mn-hero-actions">

                        <button
                            className="mn-btn-light"
                            onClick={() => navigate("/mes-exercices")}
                        >
                            <BookOpen size={18} />
                            Mes exercices
                            <ArrowRight size={17} />
                        </button>

                        <button
                            className="mn-btn-refresh"
                            onClick={() => chargerResultats(true)}
                            disabled={actualisation}
                        >
                            <RefreshCw
                                size={17}
                                className={
                                    actualisation
                                        ? "mn-rotate"
                                        : ""
                                }
                            />

                            Actualiser
                        </button>

                    </div>

                </div>

                <div className="mn-hero-decoration">
                    <Award size={115} />
                </div>

            </section>

            {/* =========================================
                ERREUR
            ========================================= */}

            {erreur && (
                <div className="mn-alert">
                    <AlertCircle size={20} />

                    <div>
                        <strong>Une erreur est survenue</strong>
                        <p>{erreur}</p>
                    </div>

                    <button
                        onClick={() => chargerResultats()}
                    >
                        Réessayer
                    </button>
                </div>
            )}

            {/* =========================================
                STATISTIQUES
            ========================================= */}

            <section className="mn-stats-grid">

                {cartesStatistiques.map((stat, index) => {
                    const Icon = stat.icon;

                    return (
                        <article
                            className="mn-stat-card"
                            key={index}
                        >

                            <div className="mn-stat-top">

                                <div className="mn-stat-text">
                                    <span>{stat.titre}</span>

                                    <strong>{stat.valeur}</strong>
                                </div>

                                <div
                                    className={`mn-stat-icon ${stat.couleur}`}
                                >
                                    <Icon size={24} />
                                </div>

                            </div>

                            <p>{stat.description}</p>

                        </article>
                    );
                })}

            </section>

            {/* =========================================
                RÉSUMÉ
            ========================================= */}

            <section className="mn-summary">

                <div className="mn-summary-header">

                    <div>
                        <span className="mn-section-label">
                            PERFORMANCE
                        </span>

                        <h2>
                            Ton bilan académique
                        </h2>

                        <p>
                            Vue globale de tes examens corrigés.
                        </p>
                    </div>

                    <div className="mn-summary-icon">
                        <BarChart3 size={25} />
                    </div>

                </div>

                <div className="mn-summary-content">

                    <div className="mn-summary-item">

                        <div className="mn-summary-item-title">
                            <CheckCircle2 size={18} />
                            Examens réussis
                        </div>

                        <strong className="mn-green">
                            {statistiques.reussis}
                        </strong>

                    </div>

                    <div className="mn-summary-item">

                        <div className="mn-summary-item-title">
                            <XCircle size={18} />
                            Examens non réussis
                        </div>

                        <strong className="mn-red">
                            {statistiques.echecs}
                        </strong>

                    </div>

                    <div className="mn-summary-item">

                        <div className="mn-summary-item-title">
                            <Target size={18} />
                            Moyenne générale
                        </div>

                        <strong>
                            {formatNombre(statistiques.moyenne, 1)} %
                        </strong>

                    </div>

                </div>

                <div className="mn-progress-info">

                    <div className="mn-progress-label">
                        <span>Taux de réussite</span>

                        <strong>
                            {formatNombre(
                                statistiques.tauxReussite,
                                1
                            )} %
                        </strong>
                    </div>

                    <div className="mn-progress-track">
                        <div
                            className="mn-progress-fill"
                            style={{
                                width: `${statistiques.tauxReussite}%`,
                            }}
                        />
                    </div>

                </div>

            </section>

            {/* =========================================
                HISTORIQUE
            ========================================= */}

            <section className="mn-history">

                <div className="mn-history-heading">

                    <div>
                        <span className="mn-section-label">
                            HISTORIQUE
                        </span>

                        <h2>
                            Tous mes résultats
                        </h2>

                        <p>
                            Tes résultats enregistrés dans Broslain Tech Academy.
                        </p>
                    </div>

                    <div className="mn-total-badge">
                        {resultats.length} résultat(s)
                    </div>

                </div>

                {/* RECHERCHE ET FILTRES */}

                <div className="mn-filters">

                    <div className="mn-search">

                        <Search size={19} />

                        <input
                            type="text"
                            placeholder="Rechercher une formation ou un examen..."
                            value={recherche}
                            onChange={(e) =>
                                setRecherche(e.target.value)
                            }
                        />

                    </div>

                    <div className="mn-filter-select">

                        <Filter size={17} />

                        <select
                            value={filtre}
                            onChange={(e) =>
                                setFiltre(e.target.value)
                            }
                        >
                            <option value="tous">
                                Tous les résultats
                            </option>

                            <option value="reussi">
                                Réussis
                            </option>

                            <option value="echec">
                                Non réussis
                            </option>
                        </select>

                        <ChevronDown size={15} />

                    </div>

                    <div className="mn-filter-select">

                        <select
                            value={tri}
                            onChange={(e) =>
                                setTri(e.target.value)
                            }
                        >
                            <option value="recent">
                                Plus récents
                            </option>

                            <option value="ancien">
                                Plus anciens
                            </option>

                            <option value="meilleure">
                                Meilleures notes
                            </option>

                            <option value="faible">
                                Notes les plus faibles
                            </option>
                        </select>

                        <ChevronDown size={15} />

                    </div>

                </div>

                {/* LISTE */}

                {resultatsFiltres.length === 0 ? (

                    <div className="mn-empty">

                        <div className="mn-empty-icon">
                            <FileText size={42} />
                        </div>

                        {resultats.length === 0 ? (
                            <>
                                <h3>
                                    Aucun résultat pour le moment
                                </h3>

                                <p>
                                    Lorsque tu termineras un examen,
                                    ta note apparaîtra automatiquement ici.
                                </p>

                                <button
                                    onClick={() =>
                                        navigate("/mes-exercices")
                                    }
                                >
                                    <BookOpen size={18} />
                                    Commencer un examen
                                </button>
                            </>
                        ) : (
                            <>
                                <h3>
                                    Aucun résultat trouvé
                                </h3>

                                <p>
                                    Essaie de modifier ta recherche ou tes filtres.
                                </p>

                                <button
                                    onClick={() => {
                                        setRecherche("");
                                        setFiltre("tous");
                                        setTri("recent");
                                    }}
                                >
                                    Réinitialiser les filtres
                                </button>
                            </>
                        )}

                    </div>

                ) : (

                    <div className="mn-results-list">

                        {resultatsFiltres.map((item) => {
                            const pourcentage =
                                obtenirPourcentage(item);

                            const reussi =
                                item.reussi === true ||
                                item.reussi === "true";

                            const date =
                                item.date_soumission ||
                                item.date_debut;

                            return (
                                <article
                                    className="mn-result-card"
                                    key={item.id}
                                >

                                    <div className="mn-result-main">

                                        <div className="mn-result-icon">
                                            <GraduationCap size={25} />
                                        </div>

                                        <div className="mn-result-details">

                                            <h3>
                                                {item.exercice_titre ||
                                                    "Examen sans titre"}
                                            </h3>

                                            <div className="mn-result-formation">
                                                <BookOpen size={15} />

                                                {item.formation_titre ||
                                                    "Formation"}
                                            </div>

                                            <div className="mn-result-meta">

                                                <span>
                                                    <CalendarDays size={14} />
                                                    {formatDate(date)}
                                                </span>

                                                <span>
                                                    <Clock size={14} />
                                                    {formatHeure(date)}
                                                </span>

                                                <span>
                                                    Tentative n°{
                                                        item.numero_tentative || 1
                                                    }
                                                </span>

                                            </div>

                                        </div>

                                    </div>

                                    <div className="mn-result-score">

                                        <div className="mn-score-number">
                                            {formatNombre(
                                                item.note_obtenue,
                                                2
                                            )}

                                            <span>
                                                / {formatNombre(
                                                    item.note_totale,
                                                    2
                                                )}
                                            </span>
                                        </div>

                                        <div className="mn-score-progress">
                                            <div
                                                className={
                                                    reussi
                                                        ? "mn-score-fill success"
                                                        : "mn-score-fill failure"
                                                }
                                                style={{
                                                    width: `${pourcentage}%`,
                                                }}
                                            />
                                        </div>

                                        <strong className="mn-score-percent">
                                            {formatNombre(pourcentage, 1)} %
                                        </strong>

                                    </div>

                                    <div className="mn-result-status">

                                        {reussi ? (
                                            <span className="mn-status success">
                                                <CheckCircle2 size={16} />
                                                Réussi
                                            </span>
                                        ) : (
                                            <span className="mn-status failure">
                                                <XCircle size={16} />
                                                Non réussi
                                            </span>
                                        )}

                                    </div>

                                </article>
                            );
                        })}

                    </div>

                )}

            </section>

            {/* =========================================
                CONSEIL
            ========================================= */}

            <section className="mn-advice">

                <div className="mn-advice-icon">
                    <Trophy size={27} />
                </div>

                <div>
                    <h3>
                        Continue à progresser !
                    </h3>

                    <p>
                        Le seuil de réussite de tes examens est de 80 %.
                        Continue tes apprentissages pour améliorer tes résultats.
                    </p>
                </div>

                <button
                    onClick={() => navigate("/mes-exercices")}
                >
                    Mes exercices
                    <ArrowRight size={17} />
                </button>

            </section>

        </div>
    );
}