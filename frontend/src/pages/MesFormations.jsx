import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
    BookOpen,
    GraduationCap,
    Clock,
    Award,
    Play,
    CheckCircle,
    Search,
    RefreshCw,
    LoaderCircle,
    AlertCircle,
    ArrowRight,
    BookMarked,
    TrendingUp,
} from "lucide-react";

import { API_ORIGIN as API_URL } from "../config/api";

import "./MesFormations.css";

// ==================================================
// AUTHENTIFICATION APPRENANT
// ==================================================

const getToken = () =>
    localStorage.getItem("userToken") ||
    sessionStorage.getItem("userToken");

const getHeaders = () => ({
    Authorization: `Bearer ${getToken()}`,
    "Content-Type": "application/json",
});

const clearUserSession = () => {
    localStorage.removeItem("userToken");
    localStorage.removeItem("userUser");
    localStorage.removeItem("utilisateur");

    sessionStorage.removeItem("userToken");
    sessionStorage.removeItem("userUser");
    sessionStorage.removeItem("utilisateur");
};

// ==================================================
// COMPOSANT PRINCIPAL
// ==================================================

const MesFormations = () => {
    const navigate = useNavigate();

    const [formations, setFormations] = useState([]);

    const [statistiques, setStatistiques] = useState({
        total_lecons: 0,
        lecons_commencees: 0,
        lecons_terminees: 0,
        lecons_en_cours: 0,
        progression_moyenne: 0,
    });

    const [recherche, setRecherche] = useState("");
    const [filtre, setFiltre] = useState("toutes");

    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState("");

    // =========================================
    // CHARGEMENT DES FORMATIONS DE L'APPRENANT
    // =========================================

    const chargerFormations = useCallback(async () => {
        const token = getToken();

        if (!token) {
            navigate("/connexion", {
                replace: true,
                state: {
                    redirect: "/mes-formations",
                },
            });

            return;
        }

        try {
            setChargement(true);
            setErreur("");

            // RÉCUPÉRER LES PROGRESSIONS

            const progressionResponse = await fetch(
                `${API_URL}/api/progression`,
                {
                    headers: getHeaders(),
                }
            );

            if (progressionResponse.status === 401) {
                clearUserSession();

                navigate("/connexion", {
                    replace: true,
                    state: {
                        redirect: "/mes-formations",
                    },
                });

                return;
            }

            if (!progressionResponse.ok) {
                throw new Error(
                    "Impossible de récupérer vos formations."
                );
            }

            const progressionData =
                await progressionResponse.json();

            if (!progressionData.success) {
                throw new Error(
                    progressionData.message ||
                    "Erreur de récupération des progressions."
                );
            }

            const progressions =
                progressionData.progression || [];

            // RÉCUPÉRER LES STATISTIQUES

            const statistiquesResponse = await fetch(
                `${API_URL}/api/progression/statistiques`,
                {
                    headers: getHeaders(),
                }
            );

            if (statistiquesResponse.status === 401) {
                clearUserSession();

                navigate("/connexion", {
                    replace: true,
                    state: {
                        redirect: "/mes-formations",
                    },
                });

                return;
            }

            if (!statistiquesResponse.ok) {
                throw new Error(
                    "Impossible de récupérer les statistiques."
                );
            }

            const statistiquesData =
                await statistiquesResponse.json();

            if (!statistiquesData.success) {
                throw new Error(
                    statistiquesData.message ||
                    "Erreur de chargement des statistiques."
                );
            }

            setStatistiques(
                statistiquesData.statistiques || {}
            );

            // REGROUPER LES LEÇONS PAR FORMATION

            const groupes = {};

            progressions.forEach((lecon) => {
                const formationId = lecon.formation_id;

                if (!groupes[formationId]) {
                    groupes[formationId] = {
                        id: formationId,

                        titre:
                            lecon.formation_titre ||
                            lecon.formation_nom ||
                            "Formation sans titre",

                        lecons: [],
                    };
                }

                groupes[formationId].lecons.push(lecon);
            });

            // CONSTRUIRE LES DONNÉES DES FORMATIONS

            const formationsPreparees = Object.values(
                groupes
            ).map((formation) => {
                const total = formation.lecons.length;

                const terminees =
                    formation.lecons.filter(
                        (lecon) =>
                            lecon.statut === "terminee" ||
                            Number(lecon.progression) >= 100
                    ).length;

                const commencees =
                    formation.lecons.filter(
                        (lecon) =>
                            Number(lecon.progression) > 0
                    ).length;

                const progression =
                    total > 0
                        ? Math.round(
                            (terminees / total) * 100
                        )
                        : 0;

                const derniereLecon =
                    [...formation.lecons].sort(
                        (a, b) =>
                            new Date(
                                b.updated_at ||
                                b.date_debut ||
                                0
                            ) -
                            new Date(
                                a.updated_at ||
                                a.date_debut ||
                                0
                            )
                    )[0];

                const prochaineLecon =
                    formation.lecons.find(
                        (lecon) =>
                            Number(lecon.progression) < 100
                    ) || formation.lecons[0];

                return {
                    ...formation,
                    total,
                    terminees,
                    commencees,
                    progression,
                    derniereLecon,
                    prochaineLecon,

                    statut:
                        progression === 100
                            ? "terminee"
                            : commencees > 0
                                ? "en_cours"
                                : "non_commencee",
                };
            });

            setFormations(formationsPreparees);

        } catch (error) {
            console.error(
                "Erreur MesFormations :",
                error
            );

            setErreur(
                error.message ||
                "Une erreur est survenue."
            );

        } finally {
            setChargement(false);
        }
    }, [navigate]);

    useEffect(() => {
        chargerFormations();
    }, [chargerFormations]);

    // =========================================
    // FILTRAGE
    // =========================================

    const formationsFiltrees = useMemo(() => {
        return formations.filter((formation) => {
            const correspondRecherche =
                formation.titre
                    .toLowerCase()
                    .includes(recherche.toLowerCase());

            const correspondFiltre =
                filtre === "toutes" ||
                formation.statut === filtre;

            return (
                correspondRecherche &&
                correspondFiltre
            );
        });
    }, [formations, recherche, filtre]);

    // =========================================
    // CONTINUER UNE FORMATION
    // =========================================

    const continuerFormation = (formation) => {
        navigate(
            `/espace-apprentissage/${formation.id}`,
            {
                state: {
                    leconId:
                        formation.prochaineLecon?.lecon_id,
                },
            }
        );
    };

    // =========================================
    // ÉCRAN DE CHARGEMENT
    // =========================================

    if (chargement) {
        return (
            <div className="mes-formations-loading">
                <LoaderCircle
                    size={42}
                    className="spin"
                />

                <p>
                    Chargement de vos formations...
                </p>
            </div>
        );
    }

    // =========================================
    // ERREUR
    // =========================================

    if (erreur) {
        return (
            <div className="mes-formations-error">

                <AlertCircle size={45} />

                <h2>
                    Impossible de charger vos formations
                </h2>

                <p>{erreur}</p>

                <button onClick={chargerFormations}>
                    <RefreshCw size={17} />
                    Réessayer
                </button>

            </div>
        );
    }

    // =========================================
    // STATISTIQUES
    // =========================================

    const nombreFormations = formations.length;

    const nombreTerminees = formations.filter(
        (formation) =>
            formation.statut === "terminee"
    ).length;

    const nombreEnCours = formations.filter(
        (formation) =>
            formation.statut === "en_cours"
    ).length;

    return (
        <div className="mes-formations-page">

            {/* HEADER */}

            <section className="mes-formations-header">

                <div>
                    <span className="mes-formations-label">
                        ESPACE APPRENANT
                    </span>

                    <h1>Mes formations</h1>

                    <p>
                        Retrouvez vos apprentissages et
                        continuez votre progression.
                    </p>
                </div>

                <div className="header-icon">
                    <GraduationCap size={55} />
                </div>

            </section>

            {/* STATISTIQUES */}

            <section className="mes-formations-stats">

                <div className="stat-card">

                    <div className="stat-icon blue">
                        <BookOpen size={23} />
                    </div>

                    <div>
                        <h3>{nombreFormations}</h3>
                        <p>Mes formations</p>
                    </div>

                </div>

                <div className="stat-card">

                    <div className="stat-icon orange">
                        <Clock size={23} />
                    </div>

                    <div>
                        <h3>{nombreEnCours}</h3>
                        <p>En cours</p>
                    </div>

                </div>

                <div className="stat-card">

                    <div className="stat-icon green">
                        <CheckCircle size={23} />
                    </div>

                    <div>
                        <h3>{nombreTerminees}</h3>
                        <p>Terminées</p>
                    </div>

                </div>

                <div className="stat-card">

                    <div className="stat-icon purple">
                        <TrendingUp size={23} />
                    </div>

                    <div>
                        <h3>
                            {statistiques.progression_moyenne || 0}%
                        </h3>

                        <p>Progression globale</p>
                    </div>

                </div>

            </section>

            {/* PROGRESSION GLOBALE */}

            <section className="mes-formations-overview">

                <div className="overview-heading">

                    <div>
                        <h2>Votre évolution</h2>

                        <p>
                            Suivez votre avancement dans
                            votre parcours de formation.
                        </p>
                    </div>

                    <Award size={35} />

                </div>

                <div className="overview-numbers">

                    <div>
                        <strong>
                            {statistiques.lecons_terminees || 0}
                        </strong>

                        <span>Leçons terminées</span>
                    </div>

                    <div>
                        <strong>
                            {statistiques.total_lecons || 0}
                        </strong>

                        <span>Total des leçons</span>
                    </div>

                    <div>
                        <strong>
                            {statistiques.lecons_en_cours || 0}
                        </strong>

                        <span>Leçons en cours</span>
                    </div>

                </div>

                <div className="overview-progress">

                    <div
                        className="overview-progress-fill"
                        style={{
                            width: `${statistiques.progression_moyenne || 0}%`,
                        }}
                    />

                </div>

                <div className="overview-progress-footer">

                    <span>Progression moyenne</span>

                    <strong>
                        {statistiques.progression_moyenne || 0}%
                    </strong>

                </div>

            </section>

            {/* FORMATIONS */}

            <section className="mes-formations-list-section">

                <div className="mes-formations-toolbar">

                    <div>
                        <h2>Mon parcours</h2>

                        <p>
                            {nombreFormations} formation(s) disponible(s)
                            dans votre espace.
                        </p>
                    </div>

                    <div className="formation-search">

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

                </div>

                {/* FILTRES */}

                <div className="formation-filters">

                    <button
                        className={
                            filtre === "toutes" ? "active" : ""
                        }
                        onClick={() => setFiltre("toutes")}
                    >
                        Toutes
                    </button>

                    <button
                        className={
                            filtre === "en_cours" ? "active" : ""
                        }
                        onClick={() => setFiltre("en_cours")}
                    >
                        En cours
                    </button>

                    <button
                        className={
                            filtre === "terminee" ? "active" : ""
                        }
                        onClick={() => setFiltre("terminee")}
                    >
                        Terminées
                    </button>

                    <button
                        className={
                            filtre === "non_commencee" ? "active" : ""
                        }
                        onClick={() => setFiltre("non_commencee")}
                    >
                        Non commencées
                    </button>

                </div>

                {/* CARTES */}

                {formationsFiltrees.length === 0 ? (

                    <div className="mes-formations-empty">

                        <BookMarked size={55} />

                        <h3>
                            {formations.length === 0
                                ? "Vous n'avez pas encore de formation"
                                : "Aucune formation trouvée"}
                        </h3>

                        <p>
                            {formations.length === 0
                                ? "Découvrez notre catalogue et commencez gratuitement votre apprentissage."
                                : "Essayez une autre recherche ou un autre filtre."}
                        </p>

                        {formations.length === 0 && (
                            <button
                                onClick={() =>
                                    navigate("/formations")
                                }
                            >
                                Découvrir les formations
                                <ArrowRight size={18} />
                            </button>
                        )}

                    </div>

                ) : (

                    <div className="mes-formations-grid">

                        {formationsFiltrees.map((formation) => (

                            <article
                                className="mes-formation-card"
                                key={formation.id}
                            >

                                <div className="formation-card-top">

                                    <div className="formation-card-icon">
                                        <GraduationCap size={30} />
                                    </div>

                                    <span
                                        className={`formation-status ${formation.statut}`}
                                    >
                                        {formation.statut === "terminee"
                                            ? "Terminée"
                                            : formation.statut === "en_cours"
                                                ? "En cours"
                                                : "Non commencée"}
                                    </span>

                                </div>

                                <div className="formation-card-content">

                                    <h3>{formation.titre}</h3>

                                    <div className="formation-card-details">

                                        <span>
                                            <BookOpen size={16} />
                                            {formation.total} leçon(s)
                                        </span>

                                        <span>
                                            <CheckCircle size={16} />
                                            {formation.terminees} terminée(s)
                                        </span>

                                    </div>

                                    <div className="formation-card-progress-header">

                                        <span>
                                            Votre progression
                                        </span>

                                        <strong>
                                            {formation.progression}%
                                        </strong>

                                    </div>

                                    <div className="formation-card-progress">

                                        <div
                                            className="formation-card-progress-fill"
                                            style={{
                                                width: `${formation.progression}%`,
                                            }}
                                        />

                                    </div>

                                    <div className="formation-card-footer">

                                        <span>
                                            {formation.terminees}/{formation.total}
                                            {" "}leçons
                                        </span>

                                        <button
                                            onClick={() =>
                                                continuerFormation(formation)
                                            }
                                        >
                                            {formation.statut === "terminee"
                                                ? "Revoir"
                                                : formation.statut === "en_cours"
                                                    ? "Continuer"
                                                    : "Commencer"}

                                            <Play size={15} />
                                        </button>

                                    </div>

                                </div>

                                {formation.statut === "terminee" && (
                                    <div className="certificate-notice">

                                        <Award size={17} />

                                        <span>
                                            Formation achevée.
                                            Certificat payant après réussite.
                                        </span>

                                    </div>
                                )}

                            </article>

                        ))}

                    </div>

                )}

            </section>

        </div>
    );
};

export default MesFormations;