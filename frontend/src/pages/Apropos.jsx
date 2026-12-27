import React from "react";
import {
  Target,
  Eye,
  ShieldCheck,
  Lightbulb,
  Users,
  Code,
  Network,
  GraduationCap,
  ArrowRight,
  CheckCircle,
  Award,
  Zap,
} from "lucide-react";

import "./Apropos.css";

const Apropos = () => {
  const valeurs = [
    {
      icon: <Lightbulb />,
      titre: "Innovation",
      description:
        "Nous développons des solutions modernes et créatives adaptées aux besoins de nos clients.",
    },
    {
      icon: <ShieldCheck />,
      titre: "Sécurité",
      description:
        "Nous accordons une importance particulière à la protection des données et des systèmes.",
    },
    {
      icon: <Award />,
      titre: "Qualité",
      description:
        "Nous privilégions la qualité, la fiabilité et le professionnalisme dans chaque projet.",
    },
    {
      icon: <Users />,
      titre: "Engagement",
      description:
        "Nous construisons des relations durables basées sur l'écoute et la confiance.",
    },
  ];

  const expertises = [
    {
      icon: <Code />,
      titre: "Développement informatique",
      description:
        "Création de sites web, applications web et solutions logicielles.",
    },
    {
      icon: <ShieldCheck />,
      titre: "Cybersécurité",
      description:
        "Protection des systèmes informatiques, des réseaux et des données.",
    },
    {
      icon: <Network />,
      titre: "Réseaux et télécommunications",
      description:
        "Installation, configuration et sécurisation des infrastructures réseau.",
    },
    {
      icon: <GraduationCap />,
      titre: "Formation informatique",
      description:
        "Accompagnement et formation aux technologies numériques.",
    },
  ];

  return (
    <main className="apropos-page">
      {/* BANNIÈRE */}
      <section className="apropos-hero">
        <div className="apropos-hero-overlay"></div>

        <div className="apropos-container apropos-hero-content">
          <span className="apropos-label">QUI SOMMES-NOUS ?</span>

          <h1>
            À propos de <span>Broslain Tech</span>
          </h1>

          <p>
            Votre partenaire technologique pour construire, innover et
            accompagner la transformation numérique.
          </p>

          <a href="/contact" className="apropos-primary-btn">
            Parlons de votre projet <ArrowRight size={19} />
          </a>
        </div>
      </section>

      {/* PRESENTATION */}
      <section className="apropos-section">
        <div className="apropos-container apropos-presentation">
          <div className="apropos-presentation-image">
            <img
              src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1000&q=85"
              alt="Équipe travaillant sur des projets technologiques"
            />
            <div className="apropos-image-badge">
              <Zap size={24} />
              <div>
                <strong>Innovation</strong>
                <span>Au cœur de nos solutions</span>
              </div>
            </div>
          </div>

          <div className="apropos-presentation-text">
            <span className="apropos-subtitle">NOTRE IDENTITÉ</span>
            <h2>
              La technologie au service de <span>vos ambitions</span>
            </h2>

            <p>
              Broslain Tech est une entreprise orientée vers les technologies
              de l'information et de la communication. Nous proposons des
              solutions numériques pour répondre aux besoins des entreprises,
              des organisations et des particuliers.
            </p>

            <p>
              Notre approche repose sur l'innovation, la qualité du travail,
              la sécurité et l'accompagnement de nos clients à chaque étape
              de leurs projets.
            </p>

            <div className="apropos-check-list">
              <div><CheckCircle /> Solutions adaptées aux besoins</div>
              <div><CheckCircle /> Accompagnement professionnel</div>
              <div><CheckCircle /> Technologies modernes</div>
            </div>
          </div>
        </div>
      </section>

      {/* MISSION ET VISION */}
      <section className="apropos-mission-section">
        <div className="apropos-container">
          <div className="apropos-heading">
            <span className="apropos-subtitle">NOTRE RAISON D'ÊTRE</span>
            <h2>Notre mission et notre vision</h2>
            <p>Deux engagements qui orientent chacune de nos actions.</p>
          </div>

          <div className="apropos-mission-grid">
            <article className="apropos-mission-card">
              <div className="apropos-icon"><Target /></div>
              <h3>Notre mission</h3>
              <p>
                Concevoir et fournir des solutions informatiques fiables,
                accessibles et performantes afin d'aider nos clients à
                atteindre leurs objectifs.
              </p>
            </article>

            <article className="apropos-mission-card">
              <div className="apropos-icon"><Eye /></div>
              <h3>Notre vision</h3>
              <p>
                Participer au développement du numérique en proposant des
                technologies innovantes qui contribuent à un avenir connecté,
                sécurisé et durable.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* VALEURS */}
      <section className="apropos-section">
        <div className="apropos-container">
          <div className="apropos-heading">
            <span className="apropos-subtitle">CE QUI NOUS GUIDE</span>
            <h2>Nos valeurs fondamentales</h2>
            <p>Les principes qui définissent notre manière de travailler.</p>
          </div>

          <div className="apropos-values-grid">
            {valeurs.map((valeur, index) => (
              <article className="apropos-value-card" key={index}>
                <div className="apropos-icon">{valeur.icon}</div>
                <h3>{valeur.titre}</h3>
                <p>{valeur.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* EXPERTISES */}
      <section className="apropos-expertise-section">
        <div className="apropos-container">
          <div className="apropos-heading">
            <span className="apropos-subtitle">NOS COMPÉTENCES</span>
            <h2>Nos domaines d'expertise</h2>
            <p>Des compétences technologiques pour accompagner vos projets.</p>
          </div>

          <div className="apropos-expertise-grid">
            {expertises.map((expertise, index) => (
              <article className="apropos-expertise-card" key={index}>
                <div className="apropos-icon">{expertise.icon}</div>
                <h3>{expertise.titre}</h3>
                <p>{expertise.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* POURQUOI NOUS */}
      <section className="apropos-section">
        <div className="apropos-container apropos-why">
          <div>
            <span className="apropos-subtitle">NOTRE ENGAGEMENT</span>
            <h2>Pourquoi choisir Broslain Tech ?</h2>
            <p>
              Nous mettons nos compétences et notre savoir-faire au service
              de vos besoins pour vous proposer des solutions adaptées.
            </p>

            <ul>
              <li><CheckCircle /> Une approche centrée sur le client</li>
              <li><CheckCircle /> Des solutions adaptées à chaque projet</li>
              <li><CheckCircle /> Une attention particulière à la sécurité</li>
              <li><CheckCircle /> Un accompagnement tout au long du projet</li>
            </ul>

            <a href="/contact" className="apropos-primary-btn">
              Contactez-nous <ArrowRight size={19} />
            </a>
          </div>

          <div className="apropos-why-image">
            <img
              src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1000&q=85"
              alt="Environnement de travail professionnel"
            />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="apropos-cta">
        <div className="apropos-container">
          <h2>Construisons ensemble votre avenir numérique.</h2>
          <p>
            Vous avez un projet ou une idée ? Notre équipe est prête à vous
            accompagner.
          </p>
          <a href="/contact" className="apropos-cta-btn">
            Démarrer un projet <ArrowRight size={19} />
          </a>
        </div>
      </section>
    </main>
  );
};

export default Apropos;