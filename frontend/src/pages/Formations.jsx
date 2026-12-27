
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Search,
  GraduationCap,
  Clock,
  BookOpen,
  Award,
  ArrowRight,
  CheckCircle,
  PlayCircle,
  UserCircle,
  Trophy,
  BarChart3,
  Headphones,
  Monitor,
  X,
  LogOut,
  Settings,
  Laptop,
  Gift,
  ClipboardCheck,
  Video,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Menu,
  LockKeyhole,
  RefreshCw,
  BookMarked,
  CircleHelp,
  Sparkles,
} from "lucide-react";

import "./Formations.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).trim().replace(/\/+$/, "");

const WHATSAPP_NUMBER = "235XXXXXXXX";

// ==================================================
// OUTILS
// ==================================================

const getArray = (data, keys = []) => {
  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) {
      return data[key];
    }
  }

  return [];
};

const getTitle = (formation) =>
  formation.titre ||
  formation.nom ||
  formation.title ||
  "Formation sans titre";

const getImage = (formation) =>
  formation.image ||
  formation.image_url ||
  formation.photo ||
  formation.thumbnail ||
  "";

const getImageUrl = (image) => {
  if (!image) return "";

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  return `${API_URL}/${image.replace(/^\/+/, "")}`;
};

const normalize = (value = "") =>
  String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

const getLevelClass = (level = "") => {
  const value = normalize(level);

  if (value.includes("inter")) return "level-intermediate";
  if (value.includes("avanc")) return "level-advanced";

  return "level-beginner";
};

const getUser = () => {
  const keys = ["user", "utilisateur", "currentUser"];

  for (const key of keys) {
    try {
      const value = localStorage.getItem(key);

      if (value) {
        const parsed = JSON.parse(value);
        return parsed?.user || parsed;
      }
    } catch {
      // Ignorer les données utilisateur invalides.
    }
  }

  return null;
};

// ==================================================
// QUESTIONS FRÉQUENTES
// ==================================================

const FAQS = [
  {
    question: "Les formations sont-elles gratuites ?",
    answer:
      "Oui. Les formations proposées sur Broslain Tech Academy sont accessibles gratuitement. Vous pouvez apprendre et suivre les cours sans acheter une formation.",
  },
  {
    question: "Comment commencer une formation ?",
    answer:
      "Créez un compte, connectez-vous, choisissez une formation dans le catalogue et commencez votre apprentissage.",
  },
  {
    question: "Puis-je suivre les cours à mon rythme ?",
    answer:
      "Oui. Vous pouvez organiser votre apprentissage selon votre disponibilité et consulter votre progression dans votre espace apprenant.",
  },
  {
    question: "Comment fonctionnent les exercices et examens ?",
    answer:
      "Les exercices permettent de vérifier vos connaissances. L'examen devient accessible lorsque les conditions de suivi des leçons sont remplies.",
  },
  {
    question: "Quand puis-je demander mon certificat ?",
    answer:
      "Vous pouvez demander votre certificat lorsque vous remplissez les conditions de réussite, notamment une note minimale de 80 %.",
  },
  {
    question: "Le certificat est-il gratuit ?",
    answer:
      "Les formations sont gratuites. Le certificat de réussite est payant et sa délivrance intervient après les étapes de demande, de paiement et de validation.",
  },
];

// ==================================================
// COMPOSANT PRINCIPAL
// ==================================================

export default function Formations() {
  const navigate = useNavigate();

  // FORMATIONS
  const [formations, setFormations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // FILTRES
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Toutes catégories");
  const [level, setLevel] = useState("Tous niveaux");
  const [sort, setSort] = useState("recent");

  // UTILISATEUR
  const [user, setUser] = useState(null);

  // PROGRESSION
  const [statistiques, setStatistiques] = useState({
    total_lecons: 0,
    lecons_terminees: 0,
    lecons_en_cours: 0,
  });

  const [certificatsObtenus, setCertificatsObtenus] = useState(0);

  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");

  // FAQ
  const [activeFaq, setActiveFaq] = useState(0);

  // ==================================================
  // CHARGER LES FORMATIONS
  // ==================================================

  const chargerFormations = async (signal) => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/api/formations`,
        {
          method: "GET",
          signal,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Impossible de charger les formations."
        );
      }

      const liste = getArray(data, [
        "formations",
        "data",
        "results",
        "rows",
      ]);

      const publiees = liste.filter((formation) => {
        const statut = normalize(formation.statut || "");

        return (
          !statut ||
          statut === "publie" ||
          statut === "publiee"
        );
      });

      setFormations(publiees);
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error("Erreur formations :", err);
        setError(err.message);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    chargerFormations(controller.signal);

    return () => controller.abort();
  }, []);

  // ==================================================
  // CHARGER LE PROFIL ET LA PROGRESSION
  // ==================================================

  useEffect(() => {
    const controller = new AbortController();

    const chargerEspaceApprenant = async () => {
      const storedUser = getUser();

      setUser(storedUser);

      const token = localStorage.getItem("token");

      if (!token) {
        setDashboardLoading(false);
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      };

      try {
        setDashboardLoading(true);
        setDashboardError("");

        // PROGRESSION

        const progressionResponse = await fetch(
          `${API_URL}/api/progression/statistiques`,
          {
            headers,
            signal: controller.signal,
          }
        );

        const progressionData = await progressionResponse.json();

        if (!progressionResponse.ok) {
          throw new Error(
            progressionData.message ||
              "Impossible de récupérer votre progression."
          );
        }

        const stats =
          progressionData.statistiques ||
          progressionData.stats ||
          progressionData.data ||
          progressionData;

        setStatistiques({
          total_lecons: Number(stats.total_lecons || 0),
          lecons_terminees: Number(stats.lecons_terminees || 0),
          lecons_en_cours: Number(stats.lecons_en_cours || 0),
        });

        // CERTIFICATS

        const certificatResponse = await fetch(
          `${API_URL}/api/certificats/mes-certificats`,
          {
            headers,
            signal: controller.signal,
          }
        );

        const certificatData = await certificatResponse.json();

        if (!certificatResponse.ok) {
          throw new Error(
            certificatData.message ||
              "Impossible de récupérer vos certificats."
          );
        }

        const certificats = getArray(certificatData, [
          "certificats",
          "data",
          "results",
        ]);

        setCertificatsObtenus(
          certificats.filter(
            (item) =>
              normalize(item.statut) === "genere"
          ).length
        );
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Erreur espace apprenant :", err);
          setDashboardError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setDashboardLoading(false);
        }
      }
    };

    chargerEspaceApprenant();

    return () => controller.abort();
  }, []);

  // ==================================================
  // CATÉGORIES ET NIVEAUX
  // ==================================================

  const categories = useMemo(() => {
    const values = formations
      .map((item) => item.categorie)
      .filter(Boolean);

    return [
      "Toutes catégories",
      ...new Set(values),
    ];
  }, [formations]);

  const levels = useMemo(() => {
    const values = formations
      .map((item) => item.niveau)
      .filter(Boolean);

    return [
      "Tous niveaux",
      ...new Set(values),
    ];
  }, [formations]);

  // ==================================================
  // FILTRAGE
  // ==================================================

  const filteredFormations = useMemo(() => {
    let result = [...formations];

    if (search.trim()) {
      const keyword = normalize(search);

      result = result.filter((item) => {
        const content = normalize(
          [
            getTitle(item),
            item.description,
            item.categorie,
            item.niveau,
          ]
            .filter(Boolean)
            .join(" ")
        );

        return content.includes(keyword);
      });
    }

    if (category !== "Toutes catégories") {
      result = result.filter(
        (item) => item.categorie === category
      );
    }

    if (level !== "Tous niveaux") {
      result = result.filter(
        (item) => item.niveau === level
      );
    }

    if (sort === "recent") {
      result.sort(
        (a, b) =>
          new Date(b.created_at || 0) -
          new Date(a.created_at || 0)
      );
    }

    return result;
  }, [formations, search, category, level, sort]);

  // ==================================================
  // PROGRESSION
  // ==================================================

  const totalLessons = statistiques.total_lecons;
  const completedLessons = statistiques.lecons_terminees;

  const progress =
    totalLessons > 0
      ? Math.min(
          100,
          Math.round(
            (completedLessons / totalLessons) * 100
          )
        )
      : 0;

  // ==================================================
  // NAVIGATION
  // ==================================================

  const handleDetails = (formation) => {
    navigate(`/formations/${formation.id}`);
  };

  const handleWhatsApp = () => {
    const message = encodeURIComponent(
      "Bonjour Broslain Tech Academy, je souhaite obtenir des informations sur vos formations."
    );

    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("utilisateur");
    navigate("/connexion");
  };

  const fullName = user
    ? `${user.prenom || ""} ${user.nom || ""}`.trim()
    : "";

  const initial = (
    user?.prenom?.[0] ||
    user?.nom?.[0] ||
    "A"
  ).toUpperCase();

  // ==================================================
  // RENDU
  // ==================================================

  return (
    <main className="formations-page">

      {/* =========================================
          HERO
      ========================================= */}

      <section className="academy-hero">

        <div className="academy-hero-bg-circle circle-a"></div>
        <div className="academy-hero-bg-circle circle-b"></div>

        <div className="academy-container academy-hero-grid">

          <div className="academy-hero-content">

            <span className="academy-eyebrow">
              <Sparkles size={16} />
              BROSLAIN TECH ACADEMY
            </span>

            <h1>
              Apprenez aujourd'hui,
              <span> réussissez demain.</span>
            </h1>

            <p>
              Développez vos compétences grâce à des formations
              professionnelles en informatique, développement,
              réseaux et cybersécurité.
            </p>

            <div className="academy-hero-actions">

              <button
                type="button"
                className="academy-btn academy-btn-primary"
                onClick={() =>
                  document
                    .getElementById("catalogue")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                Explorer les formations
                <ArrowRight size={19} />
              </button>

              <button
                type="button"
                className="academy-btn academy-btn-outline"
                onClick={handleWhatsApp}
              >
                Nous contacter
              </button>

            </div>

            <div className="academy-hero-points">

              <span>
                <CheckCircle size={17} />
                Formations gratuites
              </span>

              <span>
                <CheckCircle size={17} />
                Apprentissage en ligne
              </span>

              <span>
                <CheckCircle size={17} />
                Exercices pratiques
              </span>

            </div>

          </div>

          <div className="academy-hero-visual">

            <div className="academy-visual-decoration decoration-one"></div>
            <div className="academy-visual-decoration decoration-two"></div>

            <div className="academy-main-visual">

              <div className="academy-visual-top">
                <span className="academy-live-dot"></span>
                PLATEFORME D'APPRENTISSAGE
              </div>

              <div className="academy-visual-icon">
                <GraduationCap size={88} />
              </div>

              <h2>Learn. Practice. Succeed.</h2>

              <p>
                Votre avenir commence ici.
              </p>

              <div className="academy-visual-features">

                <span>
                  <Video size={17} />
                  Cours vidéo
                </span>

                <span>
                  <ClipboardCheck size={17} />
                  Exercices
                </span>

                <span>
                  <Award size={17} />
                  Certificats
                </span>

              </div>

            </div>

            <div className="academy-floating-card floating-top">
              <BookOpen size={21} />
              <div>
                <strong>Apprendre</strong>
                <small>À votre rythme</small>
              </div>
            </div>

            <div className="academy-floating-card floating-bottom">
              <Trophy size={23} />
              <div>
                <strong>Réussir</strong>
                <small>Valorisez vos compétences</small>
              </div>
            </div>

          </div>

        </div>

      </section>

      {/* =========================================
          STATISTIQUES
      ========================================= */}

      <section className="academy-container academy-statistics">

        <div className="academy-stat-card">
          <div className="academy-stat-icon">
            <GraduationCap />
          </div>

          <div>
            <strong>{formations.length}</strong>
            <span>Formations publiées</span>
          </div>
        </div>

        <div className="academy-stat-card">
          <div className="academy-stat-icon">
            <BookOpen />
          </div>

          <div>
            <strong>
              {dashboardLoading ? "..." : statistiques.total_lecons}
            </strong>
            <span>Leçons suivies dans votre espace</span>
          </div>
        </div>

        <div className="academy-stat-card">
          <div className="academy-stat-icon">
            <CheckCircle />
          </div>

          <div>
            <strong>
              {dashboardLoading ? "..." : statistiques.lecons_terminees}
            </strong>
            <span>Leçons terminées</span>
          </div>
        </div>

        <div className="academy-stat-card">
          <div className="academy-stat-icon">
            <Award />
          </div>

          <div>
            <strong>
              {dashboardLoading ? "..." : certificatsObtenus}
            </strong>
            <span>Vos certificats délivrés</span>
          </div>
        </div>

      </section>

      {/* =========================================
          ESPACE APPRENANT
      ========================================= */}

      {user && (

        <section className="academy-container academy-learner">

          <div className="academy-learner-heading">

            <div>
              <span className="academy-section-label">
                ESPACE PERSONNEL
              </span>

              <h2>
                Bonjour {user.prenom || "Apprenant"} !
              </h2>

              <p>
                Retrouvez votre apprentissage et vos activités.
              </p>
            </div>

            <div className="academy-user-avatar">
              {initial}
            </div>

          </div>

          {dashboardError && (
            <div className="academy-dashboard-error">
              <span>{dashboardError}</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
              >
                <RefreshCw size={15} />
                Réessayer
              </button>
            </div>
          )}

          <div className="academy-learner-grid">

            <div className="academy-progress-card">

              <div className="academy-progress-header">
                <div>
                  <span>MA PROGRESSION</span>
                  <h3>Votre apprentissage</h3>
                </div>

                <BarChart3 size={25} />
              </div>

              {dashboardLoading ? (
                <div className="academy-dashboard-loading">
                  Chargement de votre progression...
                </div>
              ) : (
                <>
                  <div className="academy-progress-number">
                    {progress}%
                  </div>

                  <div className="academy-progress-track">
                    <div
                      className="academy-progress-fill"
                      style={{ width: `${progress}%` }}
                    ></div>
                  </div>

                  <div className="academy-progress-details">

                    <span>
                      <CheckCircle size={16} />
                      {completedLessons} leçons terminées
                    </span>

                    <span>
                      <PlayCircle size={16} />
                      {statistiques.lecons_en_cours} en cours
                    </span>

                  </div>
                </>
              )}

            </div>

            <div className="academy-shortcuts">

              <h3>Accès rapides</h3>

              <button
                type="button"
                onClick={() => navigate("/mes-formations")}
              >
                <BookOpen />
                <span>Mes formations</span>
                <ChevronRight />
              </button>

              <button
                type="button"
                onClick={() => navigate("/mes-exercices")}
              >
                <ClipboardCheck />
                <span>Mes exercices</span>
                <ChevronRight />
              </button>

              <button
                type="button"
                onClick={() => navigate("/mes-certificats")}
              >
                <Award />
                <span>Mes certificats</span>
                <ChevronRight />
              </button>

              <button
                type="button"
                onClick={() => navigate("/mes-notes")}
              >
                <Trophy />
                <span>Mes notes</span>
                <ChevronRight />
              </button>

            </div>

            <div className="academy-profile-card">

              <div className="academy-profile-avatar">
                {initial}
              </div>

              <h3>{fullName || "Mon compte"}</h3>

              <span>Apprenant Broslain Tech</span>

              <div className="academy-profile-actions">

                <button
                  type="button"
                  onClick={() => navigate("/parametres")}
                >
                  <Settings size={16} />
                  Paramètres
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                >
                  <LogOut size={16} />
                  Déconnexion
                </button>

              </div>

            </div>

          </div>

        </section>

      )}

      {/* =========================================
          AVANTAGES
      ========================================= */}

      <section className="academy-container academy-benefits">

        <div className="academy-section-heading">

          <span className="academy-section-label">
            POURQUOI BROSLain TECH ACADEMY ?
          </span>

          <h2>
            Apprenez avec les bons outils
          </h2>

          <p>
            Une expérience pensée pour développer vos compétences
            et progresser étape par étape.
          </p>

        </div>

        <div className="academy-benefits-grid">

          <article className="academy-benefit-card">
            <div className="academy-benefit-icon">
              <Gift />
            </div>

            <h3>Formations gratuites</h3>

            <p>
              Accédez aux formations sans payer de frais
              d'inscription à la formation.
            </p>
          </article>

          <article className="academy-benefit-card">
            <div className="academy-benefit-icon">
              <Monitor />
            </div>

            <h3>Apprentissage en ligne</h3>

            <p>
              Consultez vos cours depuis votre ordinateur,
              tablette ou téléphone.
            </p>
          </article>

          <article className="academy-benefit-card">
            <div className="academy-benefit-icon">
              <Video />
            </div>

            <h3>Cours vidéo</h3>

            <p>
              Apprenez progressivement avec les contenus
              vidéo disponibles dans vos formations.
            </p>
          </article>

          <article className="academy-benefit-card">
            <div className="academy-benefit-icon">
              <ClipboardCheck />
            </div>

            <h3>Exercices pratiques</h3>

            <p>
              Testez vos connaissances et évaluez
              votre compréhension.
            </p>
          </article>

          <article className="academy-benefit-card">
            <div className="academy-benefit-icon">
              <BarChart3 />
            </div>

            <h3>Suivi de progression</h3>

            <p>
              Retrouvez les leçons terminées et celles
              qui restent à étudier.
            </p>
          </article>

          <article className="academy-benefit-card">
            <div className="academy-benefit-icon">
              <Award />
            </div>

            <h3>Certificat de réussite</h3>

            <p>
              Demandez votre certificat après avoir
              satisfait aux conditions de réussite.
            </p>
          </article>

        </div>

      </section>

      {/* =========================================
          CATALOGUE
      ========================================= */}

      <section
        className="academy-catalogue"
        id="catalogue"
      >

        <div className="academy-container">

          <div className="academy-section-heading academy-catalogue-heading">

            <span className="academy-section-label">
              NOTRE CATALOGUE
            </span>

            <h2>
              Découvrez nos formations
            </h2>

            <p>
              Choisissez une formation et commencez à développer
              vos compétences dès maintenant.
            </p>

          </div>

          {/* RECHERCHE */}

          <div className="academy-toolbar">

            <div className="academy-search">
              <Search size={20} />

              <input
                type="text"
                placeholder="Rechercher une formation..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Effacer"
                >
                  <X size={17} />
                </button>
              )}
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            >
              {levels.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recent">Plus récentes</option>
              <option value="popularite">Ordre initial</option>
            </select>

          </div>

          <div className="academy-results-count">
            <span>
              {filteredFormations.length} formation(s) disponible(s)
            </span>

            {(search ||
              category !== "Toutes catégories" ||
              level !== "Tous niveaux") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategory("Toutes catégories");
                  setLevel("Tous niveaux");
                }}
              >
                Réinitialiser les filtres
                <X size={15} />
              </button>
            )}
          </div>

          {/* CHARGEMENT */}

          {loading && (
            <div className="academy-empty">
              <div className="academy-spinner"></div>
              <p>Chargement des formations...</p>
            </div>
          )}

          {/* ERREUR */}

          {!loading && error && (
            <div className="academy-empty academy-error">
              <CircleHelp size={45} />
              <h3>Impossible de charger les formations</h3>
              <p>{error}</p>

              <button
                type="button"
                onClick={() => chargerFormations()}
              >
                <RefreshCw size={17} />
                Réessayer
              </button>
            </div>
          )}

          {/* AUCUN RÉSULTAT */}

          {!loading &&
            !error &&
            filteredFormations.length === 0 && (
              <div className="academy-empty">
                <BookOpen size={48} />
                <h3>Aucune formation trouvée</h3>
                <p>
                  Essayez de modifier votre recherche ou vos filtres.
                </p>
              </div>
            )}

          {/* CARTES */}

          {!loading &&
            !error &&
            filteredFormations.length > 0 && (

              <div className="academy-course-grid">

                {filteredFormations.map((formation) => {
                  const image = getImageUrl(getImage(formation));

                  return (
                    <article
                      className="academy-course-card"
                      key={formation.id}
                    >

                      <div className="academy-course-image">

                        {image ? (
                          <img
                            src={image}
                            alt={getTitle(formation)}
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="academy-course-placeholder">
                            <GraduationCap size={55} />
                          </div>
                        )}

                        <span className="academy-course-free">
                          <Gift size={14} />
                          GRATUIT
                        </span>

                        <span
                          className={`academy-course-level ${getLevelClass(
                            formation.niveau
                          )}`}
                        >
                          {formation.niveau || "Tous niveaux"}
                        </span>

                      </div>

                      <div className="academy-course-content">

                        <span className="academy-course-category">
                          {formation.categorie || "Informatique"}
                        </span>

                        <h3>{getTitle(formation)}</h3>

                        <p>
                          {formation.description ||
                            "Découvrez le contenu de cette formation et développez vos compétences."}
                        </p>

                        <div className="academy-course-meta">

                          <span>
                            <Clock size={16} />
                            {formation.duree || "Durée non précisée"}
                          </span>

                          <span>
                            <BookOpen size={16} />
                            Formation en ligne
                          </span>

                        </div>

                        <div className="academy-course-footer">

                          <strong>Accès gratuit</strong>

                          <button
                            type="button"
                            onClick={() => handleDetails(formation)}
                          >
                            Découvrir
                            <ArrowRight size={17} />
                          </button>

                        </div>

                      </div>

                    </article>
                  );
                })}

              </div>

            )}

        </div>

      </section>

      {/* =========================================
          PARCOURS D'APPRENTISSAGE
      ========================================= */}

      <section className="academy-container academy-process">

        <div className="academy-section-heading">

          <span className="academy-section-label">
            VOTRE PARCOURS
          </span>

          <h2>
            Comment apprendre sur notre plateforme ?
          </h2>

          <p>
            Cinq étapes pour transformer votre apprentissage
            en réussite.
          </p>

        </div>

        <div className="academy-process-grid">

          <article className="academy-process-card">
            <span className="academy-process-number">01</span>

            <div className="academy-process-icon">
              <UserCircle />
            </div>

            <h3>Créez votre compte</h3>

            <p>
              Inscrivez-vous et accédez à votre espace apprenant.
            </p>
          </article>

          <article className="academy-process-card">
            <span className="academy-process-number">02</span>

            <div className="academy-process-icon">
              <Search />
            </div>

            <h3>Choisissez une formation</h3>

            <p>
              Parcourez le catalogue et sélectionnez votre programme.
            </p>
          </article>

          <article className="academy-process-card">
            <span className="academy-process-number">03</span>

            <div className="academy-process-icon">
              <Laptop />
            </div>

            <h3>Suivez les cours</h3>

            <p>
              Regardez les vidéos et terminez les leçons.
            </p>
          </article>

          <article className="academy-process-card">
            <span className="academy-process-number">04</span>

            <div className="academy-process-icon">
              <ClipboardCheck />
            </div>

            <h3>Réussissez l'examen</h3>

            <p>
              Réalisez les exercices et obtenez au moins 80 %.
            </p>
          </article>

          <article className="academy-process-card">
            <span className="academy-process-number">05</span>

            <div className="academy-process-icon">
              <Award />
            </div>

            <h3>Demandez votre certificat</h3>

            <p>
              Effectuez la demande et les étapes de paiement et validation.
            </p>
          </article>

        </div>

      </section>

      {/* =========================================
          CERTIFICAT
      ========================================= */}

      <section className="academy-certificate">

        <div className="academy-container academy-certificate-grid">

          <div>
            <span className="academy-section-label">
              VALORISEZ VOS COMPÉTENCES
            </span>

            <h2>
              Votre réussite mérite d'être reconnue.
            </h2>

            <p>
              Après avoir terminé votre formation et obtenu
              une note minimale de 80 %, vous pouvez demander
              votre certificat de réussite.
            </p>

            <div className="academy-certificate-points">

              <span>
                <CheckCircle size={18} />
                Formation gratuite
              </span>

              <span>
                <CheckCircle size={18} />
                Réussite à partir de 80 %
              </span>

              <span>
                <CheckCircle size={18} />
                Certificat après paiement et validation
              </span>

            </div>

            <button
              type="button"
              onClick={() => navigate("/mes-certificats")}
            >
              Consulter mes certificats
              <ArrowRight size={18} />
            </button>
          </div>

          <div className="academy-certificate-visual">

            <div className="academy-certificate-paper">

              <Award size={65} />

              <span>BROSLAIN TECH ACADEMY</span>

              <h3>CERTIFICAT</h3>

              <div className="academy-certificate-line"></div>

              <p>Certificat de réussite</p>

              <strong>Votre nom ici</strong>

              <small>Après validation de votre parcours</small>

            </div>

          </div>

        </div>

      </section>

      {/* =========================================
          FAQ
      ========================================= */}

      <section className="academy-container academy-faq">

        <div className="academy-section-heading">

          <span className="academy-section-label">
            BESOIN D'AIDE ?
          </span>

          <h2>
            Questions fréquentes
          </h2>

          <p>
            Retrouvez les réponses aux questions les plus courantes.
          </p>

        </div>

        <div className="academy-faq-list">

          {FAQS.map((faq, index) => (

            <article
              className={`academy-faq-item ${
                activeFaq === index ? "active" : ""
              }`}
              key={index}
            >

              <button
                type="button"
                onClick={() =>
                  setActiveFaq(
                    activeFaq === index ? -1 : index
                  )
                }
                aria-expanded={activeFaq === index}
              >
                <span>{faq.question}</span>

                <ChevronDown size={20} />
              </button>

              {activeFaq === index && (
                <div className="academy-faq-answer">
                  {faq.answer}
                </div>
              )}

            </article>

          ))}

        </div>

      </section>

      {/* =========================================
          BANNIÈRE FINALE
      ========================================= */}

      <section className="academy-final-cta">

        <div className="academy-container academy-final-content">

          <div className="academy-final-icon">
            <GraduationCap size={60} />
          </div>

          <span>BROSLAIN TECH ACADEMY</span>

          <h2>
            Votre prochaine compétence commence ici.
          </h2>

          <p>
            Explorez nos formations gratuites et construisez
            votre avenir professionnel avec Broslain Tech.
          </p>

          <div className="academy-final-actions">

            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("catalogue")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              Commencer maintenant
              <ArrowRight size={18} />
            </button>

            <button
              type="button"
              onClick={handleWhatsApp}
            >
              Contacter notre équipe
            </button>

          </div>

        </div>

      </section>

    </main>
  );
}