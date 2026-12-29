import React, { useEffect, useMemo, useState } from "react";

import {
  Search,
  Code,
  Smartphone,
  Cloud,
  GraduationCap,
  ShieldCheck,
  Headset,
  ArrowRight,
  CheckCircle,
  X,
  MessageCircle,
  Laptop,
  Lightbulb,
  Settings,
  Globe,
  Database,
  Network,
} from "lucide-react";

import { API_URL } from "../config/api";

import "./Services.css";

// =============================================
// CONFIGURATION API
// =============================================

const API_BASE = API_URL;

// =============================================
// CORRESPONDANCE DES ICÔNES
// =============================================

const iconMap = {
  code: Code,
  smartphone: Smartphone,
  cloud: Cloud,
  graduationcap: GraduationCap,
  shieldcheck: ShieldCheck,
  headset: Headset,
  laptop: Laptop,
  lightbulb: Lightbulb,
  settings: Settings,
  globe: Globe,
  database: Database,
  network: Network,
};

// =============================================
// SERVICES PAR DÉFAUT
// =============================================

const defaultServices = [
  {
    id: 1,
    title: "Développement Web",
    description:
      "Création de sites web modernes, professionnels, rapides et adaptés à tous les appareils.",
    icon: "Code",
  },
  {
    id: 2,
    title: "Applications Mobiles",
    description:
      "Développement d'applications mobiles Android et iOS adaptées aux besoins de votre entreprise.",
    icon: "Smartphone",
  },
  {
    id: 3,
    title: "Solutions Cloud",
    description:
      "Hébergement, stockage, sauvegarde et gestion de vos infrastructures dans le cloud.",
    icon: "Cloud",
  },
  {
    id: 4,
    title: "Formation IT",
    description:
      "Formations pratiques en informatique, programmation, réseaux et nouvelles technologies.",
    icon: "GraduationCap",
  },
  {
    id: 5,
    title: "Cybersécurité",
    description:
      "Protection de vos systèmes, sécurisation de vos réseaux et accompagnement en cybersécurité.",
    icon: "ShieldCheck",
  },
  {
    id: 6,
    title: "Assistance Technique",
    description:
      "Maintenance informatique, dépannage, installation et assistance technique professionnelle.",
    icon: "Headset",
  },
];

// =============================================
// EXTRACTION DES SERVICES
// =============================================

function extractServices(data) {
  if (Array.isArray(data)) return data;

  return (
    data?.services ||
    data?.data ||
    data?.rows ||
    []
  );
}

// =============================================
// RÉCUPÉRATION DES ICÔNES
// =============================================

function getServiceIcon(iconName) {
  if (!iconName) return Settings;

  const normalized = String(iconName)
    .replace(/[-_\s]/g, "")
    .toLowerCase();

  return (
    iconMap[normalized] ||
    iconMap[String(iconName).toLowerCase()] ||
    Settings
  );
}

// =============================================
// COMPOSANT PRINCIPAL
// =============================================

export default function Services() {
  const [services, setServices] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedService, setSelectedService] = useState(null);

  // =============================================
  // CHARGEMENT DES SERVICES
  // =============================================

  useEffect(() => {
    const loadServices = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_BASE}/services`);

        if (!response.ok) {
          throw new Error(
            "Erreur lors du chargement des services."
          );
        }

        const data = await response.json();
        const result = extractServices(data);

        setServices(
          Array.isArray(result) && result.length > 0
            ? result
            : defaultServices
        );

      } catch (err) {
        console.error("Erreur services :", err);

        setServices(defaultServices);

        setError("Les services affichés sont des exemples.");

      } finally {
        setLoading(false);
      }
    };

    loadServices();
  }, []);

  // =============================================
  // RECHERCHE ET FILTRAGE
  // =============================================

  const filteredServices = useMemo(() => {
    const value = search.toLowerCase().trim();

    if (!value) return services;

    return services.filter((service) => {
      const title =
        service.title ||
        service.nom ||
        service.name ||
        "";

      const description = service.description || "";

      return (
        String(title).toLowerCase().includes(value) ||
        String(description).toLowerCase().includes(value)
      );
    });
  }, [services, search]);

  // =============================================
  // TITRE DU SERVICE
  // =============================================

  const getTitle = (service) =>
    service.title ||
    service.nom ||
    service.name ||
    "Service";

  // =============================================
  // CONTACT
  // =============================================

  const handleContact = (service) => {
    const title = getTitle(service);

    window.location.href =
      `/contact?subject=${encodeURIComponent(
        `Demande d'informations : ${title}`
      )}`;
  };

  // =============================================
  // AFFICHAGE
  // =============================================

  return (
    <main className="services-page">

      {/* =================================
          BANNIÈRE PRINCIPALE
      ================================= */}

      <section className="services-hero">

        <div className="services-hero-background"></div>

        <div className="services-hero-content">

          <span className="services-hero-label">
            BROSLain TECH
          </span>

          <h1>
            Des solutions technologiques
            <br />
            pour <span>transformer vos idées</span>
          </h1>

          <p>
            Nous accompagnons les entreprises, les organisations
            et les particuliers dans leur transformation numérique
            grâce à des solutions technologiques innovantes.
          </p>

          <div className="services-hero-buttons">

            <a
              href="#services-catalogue"
              className="services-primary-button"
            >
              Découvrir nos services
              <ArrowRight size={19} />
            </a>

            <a
              href="/contact"
              className="services-secondary-button"
            >
              Nous contacter
            </a>

          </div>

          <div className="services-hero-benefits">

            <span>
              <CheckCircle size={17} />
              Solutions professionnelles
            </span>

            <span>
              <CheckCircle size={17} />
              Accompagnement technique
            </span>

          </div>

        </div>

        <div className="services-hero-visual">

          <div className="services-visual-ring ring-one"></div>

          <div className="services-visual-ring ring-two"></div>

          <div className="services-visual-card">

            <div className="services-visual-icon">
              <Laptop size={65} />
            </div>

            <h3>TECHNOLOGIE</h3>

            <p>Innovation • Expertise • Solutions</p>

          </div>

          <div className="services-floating-icon floating-one">
            <Code size={25} />
          </div>

          <div className="services-floating-icon floating-two">
            <ShieldCheck size={25} />
          </div>

        </div>

      </section>

      {/* =================================
          INTRODUCTION
      ================================= */}

      <section className="services-introduction">

        <div className="services-intro-heading">

          <span>CE QUE NOUS FAISONS</span>

          <h2>
            Des services adaptés à vos besoins
          </h2>

          <p>
            Nous mettons notre expertise informatique au service
            de vos projets pour vous aider à atteindre vos objectifs.
          </p>

        </div>

        <div className="services-intro-stats">

          <div className="services-stat">
            <Code size={27} />
            <h3>Développement</h3>
            <p>Des solutions numériques modernes.</p>
          </div>

          <div className="services-stat">
            <ShieldCheck size={27} />
            <h3>Sécurité</h3>
            <p>Des systèmes mieux protégés.</p>
          </div>

          <div className="services-stat">
            <Headset size={27} />
            <h3>Accompagnement</h3>
            <p>Un soutien technique adapté.</p>
          </div>

        </div>

      </section>

      {/* =================================
          CATALOGUE DES SERVICES
      ================================= */}

      <section
        className="services-catalogue"
        id="services-catalogue"
      >

        <div className="services-heading">

          <span className="services-heading-label">
            NOTRE EXPERTISE
          </span>

          <h2>Nos services</h2>

          <p>
            Découvrez nos différentes prestations et trouvez
            les solutions adaptées à votre projet.
          </p>

        </div>

        {/* RECHERCHE */}

        <div className="services-toolbar">

          <div className="services-search">

            <Search size={20} />

            <input
              type="text"
              placeholder="Rechercher un service..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

          </div>

        </div>

        <div className="services-count">
          {filteredServices.length} service(s) disponible(s)
        </div>

        {/* CHARGEMENT */}

        {loading && (
          <div className="services-message">

            <div className="services-loader"></div>

            <p>Chargement des services...</p>

          </div>
        )}

        {/* MESSAGE D'INFORMATION */}

        {!loading && error && (
          <p className="services-notice">
            {error}
          </p>
        )}

        {/* AUCUN SERVICE */}

        {!loading && filteredServices.length === 0 && (
          <div className="services-message">

            <Search size={40} />

            <h3>Aucun service trouvé</h3>

            <p>Essayez un autre mot-clé.</p>

          </div>
        )}

        {/* LISTE DES SERVICES */}

        {!loading && filteredServices.length > 0 && (

          <div className="services-grid">

            {filteredServices.map((service, index) => {

              const Icon = getServiceIcon(
                service.icon ||
                service.icone
              );

              return (

                <article
                  className="service-card"
                  key={service.id || index}
                >

                  <div className="service-card-top">

                    <div className="service-icon">
                      <Icon size={31} />
                    </div>

                    <span className="service-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                  </div>

                  <h3>{getTitle(service)}</h3>

                  <p>
                    {service.description ||
                      "Contactez notre équipe pour découvrir ce service."}
                  </p>

                  <button
                    type="button"
                    className="service-more-button"
                    onClick={() => setSelectedService(service)}
                  >
                    En savoir plus
                    <ArrowRight size={17} />
                  </button>

                  <div className="service-card-decoration"></div>

                </article>

              );
            })}

          </div>

        )}

      </section>

      {/* =================================
          BANNIÈRE DU MILIEU
      ================================= */}

      <section className="services-middle-banner">

        <div className="services-middle-content">

          <span>VOTRE PARTENAIRE TECHNOLOGIQUE</span>

          <h2>
            Votre projet mérite
            <strong> les meilleures solutions.</strong>
          </h2>

          <p>
            Faites confiance à Broslain Tech pour concevoir,
            développer et sécuriser vos projets informatiques.
          </p>

          <a href="/contact">
            Discuter de votre projet
            <ArrowRight size={19} />
          </a>

        </div>

        <div className="services-middle-visual">

          <div className="services-middle-circle">
            <Lightbulb size={85} />
          </div>

          <div className="services-middle-small-icon">
            <Code size={25} />
          </div>

        </div>

      </section>

      {/* =================================
          NOTRE MÉTHODE
      ================================= */}

      <section className="services-process">

        <div className="services-process-heading">

          <span>NOTRE APPROCHE</span>

          <h2>Comment travaillons-nous ?</h2>

          <p>
            Un accompagnement organisé pour faire avancer votre projet.
          </p>

        </div>

        <div className="services-process-grid">

          <div className="services-process-card">
            <span>01</span>
            <h3>Écoute et analyse</h3>
            <p>
              Nous étudions vos besoins et les objectifs de votre projet.
            </p>
          </div>

          <div className="services-process-card">
            <span>02</span>
            <h3>Conception</h3>
            <p>
              Nous définissons une solution adaptée à vos attentes.
            </p>
          </div>

          <div className="services-process-card">
            <span>03</span>
            <h3>Réalisation</h3>
            <p>
              Nous développons et mettons en place votre solution.
            </p>
          </div>

          <div className="services-process-card">
            <span>04</span>
            <h3>Accompagnement</h3>
            <p>
              Nous vous accompagnons après la livraison du projet.
            </p>
          </div>

        </div>

      </section>

      {/* =================================
          CONTACT FINAL
      ================================= */}

      <section className="services-contact">

        <span>PASSER À L'ACTION</span>

        <h2>
          Parlons ensemble de votre projet
        </h2>

        <p>
          Vous avez un besoin informatique ou une idée à concrétiser ?
          Notre équipe est disponible pour vous accompagner.
        </p>

        <a href="/contact">

          <MessageCircle size={19} />

          Demander un devis

          <ArrowRight size={18} />

        </a>

      </section>

      {/* =================================
          MODALE DÉTAILS
      ================================= */}

      {selectedService && (

        <div
          className="service-modal-overlay"
          onClick={() => setSelectedService(null)}
        >

          <div
            className="service-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <button
              type="button"
              className="service-modal-close"
              onClick={() => setSelectedService(null)}
              aria-label="Fermer"
            >
              <X size={22} />
            </button>

            <div className="service-modal-icon">

              {React.createElement(
                getServiceIcon(
                  selectedService.icon ||
                  selectedService.icone
                ),
                { size: 45 }
              )}

            </div>

            <span>NOTRE EXPERTISE</span>

            <h2>{getTitle(selectedService)}</h2>

            <p>
              {selectedService.description ||
                "Contactez notre équipe pour obtenir plus d'informations sur ce service."}
            </p>

            <button
              type="button"
              className="service-modal-contact"
              onClick={() => handleContact(selectedService)}
            >

              <MessageCircle size={18} />

              Demander des informations

            </button>

          </div>

        </div>

      )}

    </main>
  );
}