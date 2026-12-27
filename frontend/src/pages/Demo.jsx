import { Link } from "react-router-dom";
import "./Demo.css";

function Demo() {
  const features = [
    { icon: "🚀", title: "Plateforme complète", text: "Web + Mobile + Admin" },
    { icon: "🛡️", title: "Sécurité renforcée", text: "Vos données sont protégées" },
    { icon: "⚡", title: "Performance élevée", text: "Une expérience rapide" },
    { icon: "🎧", title: "Support 24/7", text: "Une assistance dédiée" },
    { icon: "🏆", title: "Solution professionnelle", text: "Pour tous vos projets" }
  ];

  const summaries = [
    "Site web moderne et responsive",
    "Application mobile Android",
    "Tableau de bord administrateur",
    "Gestion des produits et services",
    "Paiement en ligne sécurisé",
    "Messagerie intégrée"
  ];

  return (
    <div className="demo-page">
      {/* HERO */}
      <section className="demo-hero">

        <div className="demo-hero-text">
          <h1>
            Voir la <span>Démo</span><br />
            de Broslain Tech
          </h1>

          <p>
            Découvrez en vidéo et en action notre plateforme complète :
            site web, application mobile et espace administrateur.
          </p>

          <div className="demo-buttons">
            <a href="#video" className="demo-primary">
              ▶ Lancer la vidéo démo
            </a>

            <a href="/guide-broslain-tech.pdf" download className="demo-secondary">
              ⇩ Télécharger le guide
            </a>
          </div>
        </div>

        <div className="demo-video" id="video">
          <div className="video-title">
            <span className="video-logo">B</span>
            Broslain Tech – Démonstration complète
          </div>

          <iframe
            src="https://www.youtube.com/embed/REMPLACE_PAR_ID_VIDEO"
            title="Démonstration Broslain Tech"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>

      </section>

      {/* AVANTAGES */}
      <section className="demo-features">
        {features.map((item, index) => (
          <div className="feature-card" key={index}>
            <span>{item.icon}</span>
            <div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
          </div>
        ))}
      </section>

      {/* PRESENTATION */}
      <section className="demo-presentation">

        <div className="dashboard-preview">
          <div className="dashboard-top">
            <strong>🔵 Broslain Tech</strong>
            <span>🔔　Admin</span>
          </div>

          <div className="dashboard-content">
            <aside>
              <h3>Administration</h3>
              {[
                "Tableau de bord",
                "Utilisateurs",
                "Produits",
                "Commandes",
                "Messages",
                "Formations",
                "Statistiques",
                "Paramètres"
              ].map((item, i) => (
                <div key={i}>▣　{item}</div>
              ))}
            </aside>

            <div className="dashboard-main">
              <h2>Tableau de bord</h2>

              <div className="dashboard-stats">
                {[
                  ["👥", "2 580", "Utilisateurs"],
                  ["🛒", "1 240", "Commandes"],
                  ["💰", "7 850 000", "FCFA"],
                  ["📊", "98%", "Satisfaction"]
                ].map((item, i) => (
                  <div key={i}>
                    <span>{item[0]}</span>
                    <h2>{item[1]}</h2>
                    <small>{item[2]}</small>
                  </div>
                ))}
              </div>

              <div className="dashboard-chart">
                <h3>Activité de la plateforme</h3>
                <div className="chart-bars">
                  {[35, 55, 45, 75, 72, 100].map((height, i) => (
                    <div key={i} style={{ height: `${height}%` }} />
                  ))}
                </div>
                <p>Jan　Fév　Mar　Avr　Mai　Juin</p>
              </div>
            </div>
          </div>
        </div>

        {/* RESUME */}
        <div className="demo-summary">
          <h2>En résumé</h2>

          {summaries.map((item, index) => (
            <p key={index}>
              <span>✓</span> {item}
            </p>
          ))}

          <a href="#video" className="summary-button">
            ▶ Voir la démo maintenant →
          </a>

          <h3>Découvrez, testez, adoptez !</h3>
        </div>

      </section>

      {/* FOOTER */}
      <footer className="demo-footer">
        <strong>Broslain Tech</strong>
        <p>Innover · Développer · Accompagner</p>
        <p>© {new Date().getFullYear()} Broslain Tech. Tous droits réservés.</p>
      </footer>

    </div>
  );
}

export default Demo;