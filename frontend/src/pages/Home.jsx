import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  Code2,
  Smartphone,
  Cloud,
  GraduationCap,
  ShieldCheck,
  Headset,
  Users,
  Laptop,
  Trophy,
  ShoppingCart,
  ArrowRight,
  LoaderCircle
} from "lucide-react";

import { API_ORIGIN as API_URL } from "../config/api";

import "./Home.css";

// ======================================
// IMAGES
// ======================================

const getImageUrl = (image) => {
  if (!image) return "/images/product-placeholder.png";

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  return `${API_URL}/${image.replace(/^\/+/, "")}`;
};

const handleImageError = (event) => {
  event.currentTarget.onerror = null;
  event.currentTarget.src = "/images/product-placeholder.png";
};

// ======================================
// SERVICES
// ======================================

const services = [
  {
    icon: Code2,
    title: "Développement Web",
    desc: "Sites web modernes et applications web."
  },
  {
    icon: Smartphone,
    title: "Applications Mobiles",
    desc: "Applications Android et iOS avec Flutter."
  },
  {
    icon: Cloud,
    title: "Solutions Cloud",
    desc: "Hébergement et services cloud."
  },
  {
    icon: GraduationCap,
    title: "Formation IT",
    desc: "Apprendre à coder et à innover."
  },
  {
    icon: ShieldCheck,
    title: "Cybersécurité",
    desc: "Protégez vos données et vos systèmes."
  },
  {
    icon: Headset,
    title: "Assistance Technique",
    desc: "Un support rapide et professionnel."
  }
];

// ======================================
// NOTRE MÉTHODE
// ======================================

const steps = [
  {
    title: "Écoute",
    desc: "Nous étudions vos besoins et vos objectifs."
  },
  {
    title: "Conception",
    desc: "Nous préparons une solution et une maquette."
  },
  {
    title: "Réalisation",
    desc: "Nous développons et testons votre projet."
  },
  {
    title: "Accompagnement",
    desc: "Nous vous formons et assurons le suivi."
  }
];

// ======================================
// EXTRACTION DES DONNÉES API
// ======================================

const extractData = (response) => {
  if (Array.isArray(response)) return response;

  return (
    response?.products ||
    response?.produits ||
    response?.formations ||
    response?.data ||
    []
  );
};

// ======================================
// COMPOSANT HOME
// ======================================

function Home() {
  const [products, setProducts] = useState([]);
  const [formations, setFormations] = useState([]);

  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingFormations, setLoadingFormations] = useState(true);

  const [errorProducts, setErrorProducts] = useState("");
  const [errorFormations, setErrorFormations] = useState("");

  // ======================================
  // CHARGEMENT DES PRODUITS
  // ======================================

  useEffect(() => {
    const controller = new AbortController();

    const fetchProducts = async () => {
      try {
        setLoadingProducts(true);
        setErrorProducts("");

        const response = await fetch(
          `${API_URL}/api/products`,
          { signal: controller.signal }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Impossible de charger les produits."
          );
        }

        setProducts(extractData(result).slice(0, 6));

      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Erreur produits :", error);
          setErrorProducts(error.message);
        }

      } finally {
        if (!controller.signal.aborted) {
          setLoadingProducts(false);
        }
      }
    };

    fetchProducts();

    return () => controller.abort();
  }, []);

  // ======================================
  // CHARGEMENT DES FORMATIONS
  // ======================================

  useEffect(() => {
    const controller = new AbortController();

    const fetchFormations = async () => {
      try {
        setLoadingFormations(true);
        setErrorFormations("");

        const response = await fetch(
          `${API_URL}/api/formations`,
          { signal: controller.signal }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Impossible de charger les formations."
          );
        }

        const data = extractData(result);

        console.log("Formations reçues :", data);

        const publiees = data.filter((formation) => {
          const statut = String(formation.statut || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

          return (
            !statut ||
            statut === "publie" ||
            statut === "publiee"
          );
        });

        setFormations(publiees.slice(0, 6));

      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Erreur formations :", error);
          setErrorFormations(error.message);
        }

      } finally {
        if (!controller.signal.aborted) {
          setLoadingFormations(false);
        }
      }
    };

    fetchFormations();

    return () => controller.abort();
  }, []);

  return (
    <main className="home">

      {/* ======================================
          HERO
      ====================================== */}

      <section className="hero-home">
        <div className="hero-overlay">

          <div className="hero-text">

            <h1>
              Broslain <span>Tech</span>
            </h1>

            <h2>
              Votre partenaire en informatique
              <br />
              et technologie
            </h2>

            <p>
              Des solutions innovantes pour apprendre,
              développer et réussir dans le monde numérique.
            </p>

            <div className="hero-buttons">

              <Link to="/services" className="hero-btn">
                🚀 Découvrir nos services →
              </Link>

              <Link to="/demo" className="video-btn">
                ▶ Voir la vidéo
              </Link>

            </div>

          </div>

          <div className="hero-features">
            <p>☑ Innovation</p>
            <p>☑ Qualité</p>
            <p>☑ Performance</p>
            <p>☑ Sécurité</p>
          </div>

        </div>
      </section>

      {/* ======================================
          SERVICES
      ====================================== */}

      <section className="services-section">

        <div className="section-title">
          <span></span>
          <h2>Nos Services</h2>
          <span></span>
        </div>

        <div className="services-grid">

          {services.map((service, index) => {
            const Icon = service.icon;

            return (
              <article className="service-card" key={index}>

                <div className="service-icon">
                  <Icon size={32} />
                </div>

                <h3>{service.title}</h3>

                <p>{service.desc}</p>

                <Link to="/services">
                  En savoir plus →
                </Link>

              </article>
            );
          })}

        </div>
      </section>

      {/* ======================================
          STATISTIQUES
      ====================================== */}

      <section className="stats-section">

        <div className="stat-item">
          <Users size={35} />

          <div>
            <strong>10K+</strong>
            <small>Clients satisfaits</small>
          </div>
        </div>

        <div className="stat-item">
          <Laptop size={35} />

          <div>
            <strong>500+</strong>
            <small>Projets réalisés</small>
          </div>
        </div>

        <div className="stat-item">
          <Trophy size={35} />

          <div>
            <strong>5+</strong>
            <small>Ans d'expérience</small>
          </div>
        </div>

        <div className="stat-item">
          <Headset size={35} />

          <div>
            <strong>24/7</strong>
            <small>Support client</small>
          </div>
        </div>

      </section>

      {/* ======================================
          COMMENT NOUS TRAVAILLONS
      ====================================== */}

      <section className="process-section">

        <h2>Comment nous travaillons</h2>
        <p>De votre idée à la solution, en 4 étapes.</p>

        <ol className="process-grid">
          {steps.map((step, index) => (
            <li className="process-step" key={step.title}>
              <span className="process-number">{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.desc}</p>
            </li>
          ))}
        </ol>

        <Link to="/contact" className="process-btn">
          Parlons de votre projet →
        </Link>

      </section>

      {/* ======================================
          À PROPOS
      ====================================== */}

      <section className="about-section">

        <div className="about-content">

          <h2>À propos de Broslain Tech</h2>

          <p>
            Broslain Tech est une entreprise innovante spécialisée
            en informatique et technologie. Nous développons des
            solutions digitales pour les particuliers, les entreprises
            et les institutions.
          </p>

          <ul>
            <li>✅ Qualité garantie</li>
            <li>✅ Innovation continue</li>
            <li>✅ Accompagnement personnalisé</li>
          </ul>

          <Link to="/apropos" className="about-btn">
            En savoir plus →
          </Link>

        </div>

        <div className="about-image">

          <img
            src="https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=900"
            alt="Espace de travail informatique"
          />

        </div>

      </section>

      {/* ======================================
          PRODUITS
      ====================================== */}

      <section className="products-section">

        <div className="products-heading">

          <h2>Produits récents</h2>

          <Link to="/produits">
            Voir tous <ArrowRight size={16} />
          </Link>

        </div>

        {loadingProducts ? (

          <div className="home-loading">
            <LoaderCircle className="loading-icon" />
            Chargement des produits...
          </div>

        ) : errorProducts ? (

          <p className="home-error">
            {errorProducts}
          </p>

        ) : products.length === 0 ? (

          <p className="home-empty">
            Aucun produit disponible pour le moment.
          </p>

        ) : (

          <div className="products-grid">

            {products.map((product, index) => {

              const name =
                product.nom ||
                product.name ||
                product.titre ||
                "Produit";

              const price =
                product.prix ??
                product.price ??
                0;

              const image =
                product.image ||
                product.image_url ||
                product.photo ||
                product.imageUrl;

              return (

                <article
                  className="product-card"
                  key={product.id || index}
                >

                  <img
                    src={getImageUrl(image)}
                    alt={name}
                    onError={handleImageError}
                  />

                  <div className="product-info">

                    <h3>{name}</h3>

                    <strong>
                      {Number(price).toLocaleString("fr-FR")} FCFA
                    </strong>

                    <div className="product-bottom">

                      <span>Produit disponible</span>

                      <Link
                        to="/produits"
                        aria-label={`Voir ${name}`}
                      >
                        <ShoppingCart size={18} />
                      </Link>

                    </div>

                  </div>

                </article>

              );

            })}

          </div>

        )}

      </section>

      {/* ======================================
          FORMATIONS
      ====================================== */}

      <section className="products-section formations-section">

        <div className="products-heading">

          <h2>Nos formations récentes</h2>

          <Link to="/formations">
            Voir toutes <ArrowRight size={16} />
          </Link>

        </div>

        {loadingFormations ? (

          <div className="home-loading">
            <LoaderCircle className="loading-icon" />
            Chargement des formations...
          </div>

        ) : errorFormations ? (

          <p className="home-error">
            {errorFormations}
          </p>

        ) : formations.length === 0 ? (

          <p className="home-empty">
            Aucune formation disponible pour le moment.
          </p>

        ) : (

          <div className="products-grid">

            {formations.map((formation, index) => {

              const name =
                formation.nom ||
                formation.titre ||
                formation.name ||
                "Formation";

              const description =
                formation.description ||
                "Découvrez cette formation et développez vos compétences.";

              const image =
                formation.image ||
                formation.image_url ||
                formation.photo ||
                formation.imageUrl;

              return (

                <article
                  className="product-card formation-card"
                  key={formation.id || index}
                >

                  <div className="formation-image-container">

                    {image ? (

                      <img
                        src={getImageUrl(image)}
                        alt={name}
                        className="formation-image"
                        onError={handleImageError}
                      />

                    ) : (

                      <div className="formation-image-placeholder">
                        <GraduationCap size={45} />
                      </div>

                    )}

                    <span className="formation-free-badge">
                      GRATUIT
                    </span>

                  </div>

                  <div className="product-info">

                    <h3>{name}</h3>

                    <p>{description}</p>

                    <strong className="formation-price">
                      GRATUIT
                    </strong>

                    <div className="product-bottom">

                      <span>Formation en ligne</span>

                      <Link to="/formations">
                        Découvrir →
                      </Link>

                    </div>

                  </div>

                </article>

              );

            })}

          </div>

        )}

      </section>

      {/* ======================================
          NEWSLETTER
      ====================================== */}

      <section className="newsletter">

        <div>

          <h2>✈ Rejoignez notre communauté</h2>

          <p>
            Recevez nos nouveautés et offres spéciales.
          </p>

        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();

            alert(
              "La fonctionnalité d'inscription sera bientôt disponible."
            );
          }}
        >

          <input
            type="email"
            placeholder="Votre email..."
            required
          />

          <button type="submit">
            S'abonner
          </button>

        </form>

      </section>

      {/* ======================================
          FOOTER
      ====================================== */}

      <footer className="home-footer">

        <div className="footer-brand">

          <strong>BT | Broslain Tech</strong>

          <small>
            Innover · Développer · Connecter
          </small>

        </div>

        <nav>

          <Link to="/">Accueil</Link>
          <Link to="/services">Services</Link>
          <Link to="/produits">Produits</Link>
          <Link to="/formations">Formations</Link>
          <Link to="/apropos">À propos</Link>
          <Link to="/contact">Contact</Link>

        </nav>

        <p>
          © 2026 Broslain Tech. Tous droits réservés.
        </p>

      </footer>

    </main>
  );
}

export default Home;