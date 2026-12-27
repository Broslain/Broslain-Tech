
import { Link } from "react-router-dom";
import "./DeveloppementWeb.css";

const prestations = [
  "Sites vitrines et professionnels",
  "Boutiques en ligne (E-commerce)",
  "Applications Web sur mesure",
  "Interfaces modernes (UI/UX)",
  "Optimisation SEO",
  "Maintenance et support technique"
];

const avantages = [
  { icon: "🚀", title: "Performance", text: "Des sites ultra rapides" },
  { icon: "🔒", title: "Sécurité", text: "Vos données protégées" },
  { icon: "📱", title: "Responsive", text: "Compatible tous écrans" },
  { icon: "🎧", title: "Support 24/7", text: "Une assistance dédiée" },
  { icon: "⚙️", title: "Sur mesure", text: "Selon vos besoins" },
  { icon: "💰", title: "Prix compétitifs", text: "Un excellent rapport qualité-prix" }
];

const processus = [
  ["Analyse de vos besoins", "Nous comprenons votre projet."],
  ["Conception et design", "Maquettes modernes et attractives."],
  ["Développement", "Un code propre et optimisé."],
  ["Test et validation", "Une qualité garantie."],
  ["Mise en ligne et suivi", "Un accompagnement continu."]
];

const technologies = [
  { name: "React.js", icon: "⚛️" },
  { name: "Node.js", icon: "🟢" },
  { name: "PostgreSQL", icon: "🐘" },
  { name: "HTML5", icon: "🌐" },
  { name: "CSS3", icon: "🎨" },
  { name: "Bootstrap", icon: "🅱️" }
];

const realisations = [
  {
    title: "Boutique en ligne",
    image: "/images/boutique.jpg",
    description: "Une solution e-commerce moderne."
  },
  {
    title: "Site d'entreprise",
    image: "/images/entreprise.jpg",
    description: "Une présence professionnelle."
  },
  {
    title: "Plateforme de formation",
    image: "/images/formation.jpg",
    description: "Une plateforme éducative."
  },
  {
    title: "Blog technologique",
    image: "/images/blog.jpg",
    description: "Un espace dédié à la technologie."
  }
];

function DeveloppementWeb() {
  return (
    <main className="webdev-page">

      {/* HERO */}
      <section className="webdev-hero">

        <div className="webdev-hero-content">
          <span className="webdev-badge">
            &lt;/&gt; Développement Web
          </span>

          <h1>
            Créez votre présence
            <br />
            <span>en ligne avec Broslain Tech.</span>
          </h1>

          <p>
            Des sites web modernes, rapides et sécurisés
            pour booster votre activité.
          </p>

          <div className="webdev-hero-buttons">
            <Link to="/demander-devis" className="webdev-btn-primary">
  🚀 Demander un devis →
</Link>

            <Link to="/demo" className="webdev-btn-outline">
              ▶ Voir la démo
            </Link>
          </div>
        </div>

        <div className="webdev-hero-visual">
          <img
            src="/images/developpement-web.jpg"
            alt="Développeur web Broslain Tech"
          />
        </div>

      </section>

      {/* PRESTATIONS ET AVANTAGES */}
      <section className="webdev-information">

        <div className="webdev-services">
          <h2>⭐ Nos Prestations</h2>

          <ul>
            {prestations.map((item, index) => (
              <li key={index}>
                <span>✓</span>
                {item}
              </li>
            ))}
          </ul>

          <Link to="/services" className="webdev-small-btn">
            En savoir plus →
          </Link>
        </div>

        <div className="webdev-benefits">
          <h2>💡 Pourquoi choisir Broslain Tech ?</h2>

          <div className="webdev-benefit-grid">
            {avantages.map((item, index) => (
              <article key={index}>
                <span>{item.icon}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="webdev-process">
          <h2>⚙️ Notre Processus</h2>

          {processus.map((item, index) => (
            <div className="webdev-step" key={index}>
              <span className="step-number">{index + 1}</span>

              <div>
                <h3>{item[0]}</h3>
                <p>{item[1]}</p>
              </div>
            </div>
          ))}
        </div>

      </section>

      {/* REALISATIONS */}
      <section className="webdev-projects">
        <h2>🏆 Nos Réalisations</h2>

        <div className="webdev-project-grid">
          {realisations.map((item, index) => (
            <article key={index} className="webdev-project-card">
              <img src={item.image} alt={item.title} />
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* TECHNOLOGIES */}
      <section className="webdev-technologies">
        <h2>&lt;/&gt; Technologies Utilisées</h2>

        <div className="webdev-tech-grid">
          {technologies.map((tech, index) => (
            <div key={index} className="webdev-tech-card">
              <span>{tech.icon}</span>
              <strong>{tech.name}</strong>
            </div>
          ))}
        </div>
      </section>

      {/* APPEL A L'ACTION */}
      <section className="webdev-cta">
        <span>📈</span>
        <h2>Boostez votre activité</h2>
        <p>
          Avec un site web performant,
          développez votre présence numérique.
        </p>
        <Link to="/contact">
          Contactez-nous →
        </Link>
      </section>

      {/* FOOTER */}
      <footer className="webdev-footer">

        <div className="webdev-footer-brand">
          <strong>🚀 Broslain Tech</strong>
          <p>Innover · Développer · Accompagner</p>
        </div>

        <div>
          <p>☎ +235 66 99 88 77</p>
          <p>✉ contact@broslaintech.com</p>
          <p>📍 N'Djamena, Tchad</p>
        </div>

        <div>
          <strong>Suivez-nous :</strong>
          <p>Facebook · YouTube · LinkedIn · WhatsApp</p>
        </div>

      </footer>

    </main>
  );
}

export default DeveloppementWeb;
