import React, { useEffect, useMemo, useState } from "react";

import {
  Search,
  Package,
  MessageCircle,
  X,
  ShoppingBag,
  ArrowRight,
  Monitor,
  ShieldCheck,
  Zap,
} from "lucide-react";

import { API_ORIGIN as API_URL } from "../config/api";

import "./Produits.css";

// API centralisée
const API_BASE = `${API_URL}/api`;

// Numéro WhatsApp de Broslain Tech
const WHATSAPP_NUMBER = "23563122343";

// Adresse email
const EMAIL = "contact@broslaintech.com";

// =============================================
// RÉCUPÉRATION DES PRODUITS
// =============================================

function getProductsFromResponse(data) {
  if (Array.isArray(data)) return data;

  return (
    data?.products ||
    data?.produits ||
    data?.data ||
    data?.rows ||
    []
  );
}

// =============================================
// URL DES IMAGES
// =============================================

function getImageUrl(image) {
  if (!image) return "";

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  return `${API_URL}/${image.replace(/^\/+/, "")}`;
}

// =============================================
// FORMATAGE DES PRIX
// =============================================

function formatPrice(price) {
  if (price === null || price === undefined || price === "") {
    return "Prix sur demande";
  }

  const value = Number(price);

  if (Number.isNaN(value)) {
    return "Prix sur demande";
  }

  return `${value.toLocaleString("fr-FR")} FCFA`;
}

// =============================================
// COMPOSANT PRINCIPAL
// =============================================

export default function Produits() {
  const [products, setProducts] = useState([]);

  const [search, setSearch] = useState("");

  const [category, setCategory] = useState("Toutes");

  const [selectedProduct, setSelectedProduct] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  // =============================================
  // CHARGEMENT DES PRODUITS DEPUIS LE BACKEND
  // =============================================

  useEffect(() => {
    const loadProducts = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_BASE}/products`);

        if (!response.ok) {
          throw new Error(
            "Erreur lors du chargement des produits."
          );
        }

        const data = await response.json();

        setProducts(getProductsFromResponse(data));
      } catch (err) {
        console.error("Erreur produits :", err);

        setError(
          "Impossible de charger les produits. Vérifiez votre connexion au serveur."
        );
      } finally {
        setLoading(false);
      }
    };

    loadProducts();
  }, []);

  // =============================================
  // LISTE DES CATÉGORIES
  // =============================================

  const categories = useMemo(() => {
    const values = products
      .map((product) => product.categorie || product.category)
      .filter(Boolean);

    return ["Toutes", ...new Set(values)];
  }, [products]);

  // =============================================
  // RECHERCHE ET FILTRAGE
  // =============================================

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const name = String(
        product.nom ||
          product.titre ||
          product.name ||
          ""
      );

      const description = String(
        product.description || ""
      );

      const productCategory =
        product.categorie ||
        product.category ||
        "";

      const searchText = search.toLowerCase();

      const searchMatch =
        name.toLowerCase().includes(searchText) ||
        description.toLowerCase().includes(searchText);

      const categoryMatch =
        category === "Toutes" ||
        productCategory === category;

      return searchMatch && categoryMatch;
    });
  }, [products, search, category]);

  // =============================================
  // COMMANDE WHATSAPP
  // =============================================

  const handleWhatsApp = (product) => {
    const name =
      product.nom ||
      product.titre ||
      product.name ||
      "Produit";

    const message =
      `Bonjour Broslain Tech, je souhaite commander le produit : ${name}. ` +
      "Pouvez-vous me donner plus d'informations ?";

    const url =
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

    window.open(url, "_blank", "noopener,noreferrer");
  };

  // =============================================
  // IMAGE DU PRODUIT SÉLECTIONNÉ
  // =============================================

  const selectedImage = selectedProduct
    ? getImageUrl(
        selectedProduct.image ||
          selectedProduct.image_url ||
          selectedProduct.photo ||
          selectedProduct.imageUrl
      )
    : "";

  // =============================================
  // AFFICHAGE
  // =============================================

  return (
    <main className="products-page">

      {/* =================================
          BANNIÈRE PRINCIPALE EN HAUT
      ================================= */}

      <section className="products-top-banner">

        <div className="top-banner-overlay"></div>

        <div className="top-banner-content">

          <span className="top-banner-badge">
            BROSLain TECH
          </span>

          <h1>
            La technologie au service
            <br />
            de votre <span>avenir</span>
          </h1>

          <p>
            Découvrez notre sélection d'équipements informatiques,
            électroniques et de solutions technologiques.
            Des produits adaptés à vos besoins.
          </p>

          <a href="#catalogue" className="top-banner-button">
            <ShoppingBag size={19} />
            Découvrir nos produits
            <ArrowRight size={18} />
          </a>

          <div className="top-banner-features">

            <span>
              <ShieldCheck size={16} />
              Qualité
            </span>

            <span>
              <Zap size={16} />
              Innovation
            </span>

            <span>
              <Package size={16} />
              Fiabilité
            </span>

          </div>

        </div>

        <div className="top-banner-decoration">

          <div className="banner-circle banner-circle-one"></div>

          <div className="banner-circle banner-circle-two"></div>

          <div className="banner-tech-card">
            <Monitor size={65} />

            <h3>Technology</h3>

            <p>Innovation & Solutions</p>
          </div>

        </div>

      </section>

      {/* =================================
          CATALOGUE DES PRODUITS
      ================================= */}

      <section className="products-catalogue" id="catalogue">

        <div className="products-heading">

          <div className="products-heading-label">
            NOTRE CATALOGUE
          </div>

          <h2>Nos produits</h2>

          <p>
            Découvrez notre sélection de produits.
            Contactez-nous pour passer votre commande.
          </p>

        </div>

        {/* Recherche et filtre */}

        <div className="products-toolbar">

          <div className="products-search">

            <Search size={19} />

            <input
              type="text"
              placeholder="Rechercher un produit..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

          </div>

          <div className="products-filter">

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >

              {categories.map((item, index) => (
                <option key={index} value={item}>
                  {item}
                </option>
              ))}

            </select>

          </div>

        </div>

        <div className="products-count">
          {filteredProducts.length} produit(s) disponible(s)
        </div>

        {/* Chargement */}

        {loading && (
          <div className="products-message">

            <div className="products-loader"></div>

            <p>Chargement des produits...</p>

          </div>
        )}

        {/* Erreur */}

        {!loading && error && (
          <div className="products-message products-error">

            <Package size={35} />

            <p>{error}</p>

          </div>
        )}

        {/* Aucun produit */}

        {!loading && !error && filteredProducts.length === 0 && (
          <div className="products-message">

            <Package size={40} />

            <h3>Aucun produit trouvé</h3>

            <p>Essayez une autre recherche.</p>

          </div>
        )}

        {/* Liste des produits */}

        {!loading && !error && filteredProducts.length > 0 && (

          <div className="products-grid">

            {filteredProducts.map((product, index) => {

              const name =
                product.nom ||
                product.titre ||
                product.name ||
                "Produit sans nom";

              const image = getImageUrl(
                product.image ||
                  product.image_url ||
                  product.photo ||
                  product.imageUrl
              );

              const productCategory =
                product.categorie ||
                product.category ||
                "Général";

              return (

                <article
                  className="product-card"
                  key={product.id || index}
                >

                  {/* Image */}

                  <div className="product-image">

                    <span className="product-category">
                      {productCategory}
                    </span>

                    {image && (
                      <img
                        src={image}
                        alt={name}
                        onError={(e) => {
                          e.currentTarget.style.display = "none";

                          const placeholder =
                            e.currentTarget.parentElement.querySelector(
                              ".product-image-placeholder"
                            );

                          if (placeholder) {
                            placeholder.style.display = "flex";
                          }
                        }}
                      />
                    )}

                    <div
                      className="product-image-placeholder"
                      style={{
                        display: image ? "none" : "flex",
                      }}
                    >

                      <Package size={42} />

                      <span>Image indisponible</span>

                    </div>

                  </div>

                  {/* Informations */}

                  <div className="product-info">

                    <h3>{name}</h3>

                    <p>
                      {product.description ||
                        "Découvrez ce produit disponible chez Broslain Tech."}
                    </p>

                    <div className="product-price">
                      {formatPrice(
                        product.prix ?? product.price
                      )}
                    </div>

                    {/* Boutons */}

                    <div className="product-actions">

                      <button
                        type="button"
                        className="btn-details"
                        onClick={() => setSelectedProduct(product)}
                      >
                        Détail
                      </button>

                      <button
                        type="button"
                        className="btn-whatsapp"
                        onClick={() => handleWhatsApp(product)}
                      >

                        <MessageCircle size={16} />

                        Commander

                      </button>

                    </div>

                  </div>

                </article>

              );
            })}

          </div>

        )}

      </section>

      {/* =================================
          BANNIÈRE PROMOTIONNELLE AU MILIEU
      ================================= */}

      <section className="products-middle-banner">

        <div className="middle-banner-content">

          <span className="middle-banner-label">
            BROSLain TECH — VOTRE PARTENAIRE TECHNOLOGIQUE
          </span>

          <h2>
            Équipez-vous avec les meilleures
            <span> solutions technologiques</span>
          </h2>

          <p>
            Ordinateurs, smartphones, accessoires informatiques,
            équipements réseau et bien plus encore.
            Trouvez tout ce dont vous avez besoin chez Broslain Tech.
          </p>

          <div className="middle-banner-buttons">

            <a
              href="#catalogue"
              className="middle-banner-primary"
            >
              Voir le catalogue

              <ArrowRight size={18} />
            </a>

            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noreferrer"
              className="middle-banner-secondary"
            >

              <MessageCircle size={18} />

              Nous contacter

            </a>

          </div>

        </div>

        <div className="middle-banner-visual">

          <div className="middle-banner-icon">
            <Package size={75} />
          </div>

          <span className="middle-banner-circle"></span>

        </div>

      </section>

      {/* =================================
          SECTION CONTACT
      ================================= */}

      <section className="products-contact">

        <div className="products-contact-content">

          <span>UNE QUESTION ?</span>

          <h2>
            Besoin d'un équipement technologique ?
          </h2>

          <p>
            Notre équipe est disponible pour vous accompagner
            dans le choix de vos équipements.
          </p>

          <div className="products-contact-buttons">

            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noreferrer"
              className="contact-whatsapp"
            >

              <MessageCircle size={18} />

              Nous contacter sur WhatsApp

            </a>

            <a
              href={`mailto:${EMAIL}`}
              className="contact-email"
            >
              Nous envoyer un email
            </a>

          </div>

        </div>

      </section>

      {/* =================================
          MODALE DÉTAILS DU PRODUIT
      ================================= */}

      {selectedProduct && (

        <div
          className="product-modal-overlay"
          onClick={() => setSelectedProduct(null)}
        >

          <div
            className="product-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <button
              type="button"
              className="product-modal-close"
              onClick={() => setSelectedProduct(null)}
              aria-label="Fermer"
            >

              <X size={22} />

            </button>

            {selectedImage ? (

              <img
                src={selectedImage}
                alt={
                  selectedProduct.nom ||
                  selectedProduct.titre ||
                  selectedProduct.name
                }
                className="product-modal-image"
              />

            ) : (

              <div className="product-modal-placeholder">

                <Package size={55} />

                <span>Image indisponible</span>

              </div>

            )}

            <div className="product-modal-content">

              <span className="modal-category">
                {selectedProduct.categorie ||
                  selectedProduct.category ||
                  "Général"}
              </span>

              <h2>
                {selectedProduct.nom ||
                  selectedProduct.titre ||
                  selectedProduct.name}
              </h2>

              <p>
                {selectedProduct.description ||
                  "Aucune description disponible."}
              </p>

              <strong>
                {formatPrice(
                  selectedProduct.prix ?? selectedProduct.price
                )}
              </strong>

              <button
                type="button"
                className="btn-whatsapp modal-order-button"
                onClick={() => handleWhatsApp(selectedProduct)}
              >

                <MessageCircle size={18} />

                Commander ce produit

              </button>

            </div>

          </div>

        </div>

      )}

    </main>
  );
}