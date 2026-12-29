import { useEffect, useMemo, useState } from "react";

import {
    Search,
    CalendarDays,
    User,
    ArrowRight,
    Clock,
    X,
    BookOpen,
    RefreshCw,
    Share2,
    Newspaper
} from "lucide-react";

import { API_ORIGIN as API_URL } from "../config/api";

import "./Blog.css";

// ======================================================
// URL DES IMAGES
// ======================================================

function getImageUrl(image) {
    if (!image) return "";

    if (
        image.startsWith("http://") ||
        image.startsWith("https://") ||
        image.startsWith("data:")
    ) {
        return image;
    }

    return `${API_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

// ======================================================
// FORMATAGE DES DATES
// ======================================================

function formatDate(date) {
    if (!date) return "Date inconnue";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Date inconnue";
    }

    return parsedDate.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

// ======================================================
// COMPOSANT BLOG
// ======================================================

function Blog() {
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("Toutes");

    const [selectedArticle, setSelectedArticle] = useState(null);

    // ==================================================
    // CHARGER LES ARTICLES PUBLICS
    // ==================================================

    const fetchArticles = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(
                `${API_URL}/api/articles/public`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Erreur de chargement des articles."
                );
            }

            setArticles(
                Array.isArray(data.articles)
                    ? data.articles
                    : []
            );

        } catch (err) {
            console.error("Erreur Blog :", err);
            setError(err.message || "Impossible de charger les articles.");

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchArticles();
    }, []);

    // ==================================================
    // CATÉGORIES DISPONIBLES
    // ==================================================

    const categories = useMemo(() => {
        const values = articles
            .map(article => article.categorie)
            .filter(Boolean);

        return ["Toutes", ...new Set(values)];
    }, [articles]);

    // ==================================================
    // FILTRER LES ARTICLES
    // ==================================================

    const filteredArticles = useMemo(() => {
        return articles.filter(article => {
            const text = [
                article.titre,
                article.description,
                article.contenu,
                article.categorie
            ]
                .join(" ")
                .toLowerCase();

            const matchesSearch = text.includes(
                search.toLowerCase()
            );

            const matchesCategory =
                category === "Toutes" ||
                article.categorie === category;

            return matchesSearch && matchesCategory;
        });
    }, [articles, search, category]);

    const featuredArticle = filteredArticles[0];

    const otherArticles = filteredArticles.slice(1);

    // ==================================================
    // PARTAGER UN ARTICLE
    // ==================================================

    const shareArticle = async (article) => {
        const url = `${window.location.origin}/blog`;

        try {
            if (navigator.share) {
                await navigator.share({
                    title: article.titre,
                    text: article.description || article.titre,
                    url
                });
            } else {
                await navigator.clipboard.writeText(url);
                alert("Lien copié !");
            }
        } catch (error) {
            if (error.name !== "AbortError") {
                console.error("Erreur de partage :", error);
            }
        }
    };

    // ==================================================
    // OUVRIR UN ARTICLE
    // ==================================================

    const openArticle = (article) => {
        setSelectedArticle(article);
        document.body.style.overflow = "hidden";
    };

    // ==================================================
    // FERMER UN ARTICLE
    // ==================================================

    const closeArticle = () => {
        setSelectedArticle(null);
        document.body.style.overflow = "";
    };

    useEffect(() => {
        return () => {
            document.body.style.overflow = "";
        };
    }, []);

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <main className="public-blog">

            {/* HERO */}

            <section className="blog-hero">

                <div className="blog-hero-overlay"></div>

                <div className="blog-hero-content">

                    <span className="blog-eyebrow">
                        <Newspaper size={16} />
                        BROSLAIN TECH MAGAZINE
                    </span>

                    <h1>
                        Actualités, innovations
                        <span> & technologies</span>
                    </h1>

                    <p>
                        Découvrez nos actualités, conseils,
                        analyses et innovations dans le domaine
                        du numérique.
                    </p>

                    <a href="#blog-content" className="blog-hero-button">
                        Découvrir nos articles
                        <ArrowRight size={18} />
                    </a>

                </div>

            </section>

            {/* INTRODUCTION */}

            <section className="blog-intro">

                <span className="blog-section-label">
                    NOTRE BLOG
                </span>

                <h2>
                    Explorez notre univers technologique
                </h2>

                <p>
                    Des contenus utiles pour comprendre les
                    nouvelles technologies et accompagner
                    votre transformation numérique.
                </p>

                <div className="blog-count">
                    <BookOpen size={20} />
                    {articles.length} article(s) publié(s)
                </div>

            </section>

            {/* CONTENU */}

            <section
                className="blog-content"
                id="blog-content"
            >

                {/* RECHERCHE */}

                <div className="blog-toolbar">

                    <div className="blog-search">

                        <Search size={20} />

                        <input
                            type="search"
                            placeholder="Rechercher un article..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />

                    </div>

                    <button
                        className="blog-refresh"
                        onClick={fetchArticles}
                        disabled={loading}
                    >
                        <RefreshCw size={18} />
                        Actualiser
                    </button>

                </div>

                {/* CATÉGORIES */}

                <div className="blog-categories">

                    {categories.map((item) => (
                        <button
                            key={item}
                            className={
                                category === item
                                    ? "active"
                                    : ""
                            }
                            onClick={() => setCategory(item)}
                        >
                            {item}
                        </button>
                    ))}

                </div>

                {/* ERREUR */}

                {error && (
                    <div className="blog-error">

                        <p>{error}</p>

                        <button onClick={fetchArticles}>
                            Réessayer
                        </button>

                    </div>
                )}

                {/* CHARGEMENT */}

                {loading && (
                    <div className="blog-loading">

                        <RefreshCw
                            className="blog-spinner"
                            size={30}
                        />

                        <p>Chargement des articles...</p>

                    </div>
                )}

                {/* AUCUN ARTICLE */}

                {!loading &&
                    !error &&
                    filteredArticles.length === 0 && (

                        <div className="blog-empty">

                            <BookOpen size={45} />

                            <h3>Aucun article trouvé</h3>

                            <p>
                                Aucun article ne correspond à votre recherche.
                            </p>

                            <button
                                onClick={() => {
                                    setSearch("");
                                    setCategory("Toutes");
                                }}
                            >
                                Réinitialiser les filtres
                            </button>

                        </div>
                    )}

                {/* ARTICLE À LA UNE */}

                {!loading && !error && featuredArticle && (

                    <article className="blog-featured">

                        <div className="blog-featured-image">

                            {featuredArticle.image ? (

                                <img
                                    src={getImageUrl(featuredArticle.image)}
                                    alt={featuredArticle.titre}
                                />

                            ) : (

                                <div className="blog-placeholder">
                                    <Newspaper size={65} />
                                </div>

                            )}

                            <span className="blog-featured-badge">
                                À LA UNE
                            </span>

                        </div>

                        <div className="blog-featured-info">

                            <span className="blog-category">
                                {featuredArticle.categorie}
                            </span>

                            <h2>
                                {featuredArticle.titre}
                            </h2>

                            <p>
                                {featuredArticle.description ||
                                    featuredArticle.contenu?.slice(0, 180)}
                            </p>

                            <div className="blog-meta">

                                <span>
                                    <User size={15} />
                                    {featuredArticle.auteur || "Broslain Tech"}
                                </span>

                                <span>
                                    <CalendarDays size={15} />
                                    {formatDate(
                                        featuredArticle.date_publication ||
                                        featuredArticle.created_at
                                    )}
                                </span>

                            </div>

                            <div className="blog-featured-actions">

                                <button
                                    onClick={() => openArticle(featuredArticle)}
                                >
                                    Lire l'article
                                    <ArrowRight size={18} />
                                </button>

                                <button
                                    className="blog-share"
                                    onClick={() => shareArticle(featuredArticle)}
                                    title="Partager"
                                >
                                    <Share2 size={18} />
                                </button>

                            </div>

                        </div>

                    </article>

                )}

                {/* AUTRES ARTICLES */}

                {!loading && !error && otherArticles.length > 0 && (

                    <div className="blog-grid">

                        {otherArticles.map(article => (

                            <article
                                className="blog-card"
                                key={article.id}
                            >

                                <div className="blog-card-image">

                                    {article.image ? (

                                        <img
                                            src={getImageUrl(article.image)}
                                            alt={article.titre}
                                            loading="lazy"
                                        />

                                    ) : (

                                        <div className="blog-placeholder">
                                            <Newspaper size={45} />
                                        </div>

                                    )}

                                </div>

                                <div className="blog-card-body">

                                    <span className="blog-category">
                                        {article.categorie}
                                    </span>

                                    <h3>{article.titre}</h3>

                                    <p>
                                        {article.description ||
                                            article.contenu?.slice(0, 130)}
                                    </p>

                                    <div className="blog-card-meta">

                                        <span>
                                            <CalendarDays size={14} />
                                            {formatDate(
                                                article.date_publication ||
                                                article.created_at
                                            )}
                                        </span>

                                        <span>
                                            <Clock size={14} />
                                            Lecture
                                        </span>

                                    </div>

                                    <div className="blog-card-actions">

                                        <button
                                            onClick={() => openArticle(article)}
                                        >
                                            Lire la suite
                                            <ArrowRight size={17} />
                                        </button>

                                        <button
                                            onClick={() => shareArticle(article)}
                                            title="Partager"
                                        >
                                            <Share2 size={17} />
                                        </button>

                                    </div>

                                </div>

                            </article>

                        ))}

                    </div>

                )}

            </section>

            {/* BANNIÈRE CONTACT */}

            <section className="blog-contact">

                <div>

                    <span>RESTONS CONNECTÉS</span>

                    <h2>
                        Vous avez un projet technologique ?
                    </h2>

                    <p>
                        Notre équipe est disponible pour vous accompagner.
                    </p>

                </div>

                <a href="/contact">
                    Contactez-nous
                    <ArrowRight size={18} />
                </a>

            </section>

            {/* MODALE DE LECTURE */}

            {selectedArticle && (

                <div
                    className="blog-modal-overlay"
                    onClick={closeArticle}
                >

                    <article
                        className="blog-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <button
                            className="blog-modal-close"
                            onClick={closeArticle}
                        >
                            <X size={23} />
                        </button>

                        {selectedArticle.image && (

                            <img
                                className="blog-modal-image"
                                src={getImageUrl(selectedArticle.image)}
                                alt={selectedArticle.titre}
                            />

                        )}

                        <div className="blog-modal-content">

                            <span className="blog-category">
                                {selectedArticle.categorie}
                            </span>

                            <h1>{selectedArticle.titre}</h1>

                            <div className="blog-modal-meta">

                                <span>
                                    <User size={16} />
                                    {selectedArticle.auteur || "Broslain Tech"}
                                </span>

                                <span>
                                    <CalendarDays size={16} />
                                    {formatDate(
                                        selectedArticle.date_publication ||
                                        selectedArticle.created_at
                                    )}
                                </span>

                            </div>

                            {selectedArticle.description && (

                                <p className="blog-modal-description">
                                    {selectedArticle.description}
                                </p>

                            )}

                            <div className="blog-modal-text">
                                {selectedArticle.contenu}
                            </div>

                            <button
                                className="blog-modal-share"
                                onClick={() => shareArticle(selectedArticle)}
                            >
                                <Share2 size={18} />
                                Partager cet article
                            </button>

                        </div>

                    </article>

                </div>

            )}

        </main>
    );
}

export default Blog;