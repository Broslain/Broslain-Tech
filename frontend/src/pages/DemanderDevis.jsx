import { useState } from "react";
import "./DemanderDevis.css";

import { API_URL } from "../config/api";

function DemanderDevis() {
  // État du formulaire
  const [form, setForm] = useState({
    nom: "",
    email: "",
    telephone: "",
    entreprise: "",
    service: "",
    description: ""
  });

  

  const [fichier, setFichier] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  // MODIFIER LES CHAMPS
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  // SÉLECTIONNER UN FICHIER
  const handleFile = (e) => {
    const file = e.target.files[0];

    if (!file) {
      setFichier(null);
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/zip",
      "image/png",
      "image/jpeg"
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessageType("error");
      setMessage("Format de fichier non autorisé.");
      setFichier(null);
      e.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setMessageType("error");
      setMessage("Le fichier ne doit pas dépasser 10 Mo.");
      setFichier(null);
      e.target.value = "";
      return;
    }

    setFichier(file);
    setMessage("");
    setMessageType("");
  };

  // ENVOYER LA DEMANDE
  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setMessageType("");

    // Vérification des champs obligatoires
    if (
      !form.nom.trim() ||
      !form.email.trim() ||
      !form.telephone.trim() ||
      !form.service.trim() ||
      !form.description.trim()
    ) {
      setMessageType("error");
      setMessage("Veuillez remplir les champs obligatoires.");
      return;
    }

    // Vérification de l'email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(form.email.trim())) {
      setMessageType("error");
      setMessage("Veuillez saisir une adresse email valide.");
      return;
    }

    // Vérification de la description
    if (form.description.trim().length < 20) {
      setMessageType("error");
      setMessage(
        "Décrivez votre projet en au moins 20 caractères."
      );
      return;
    }

    setLoading(true);

    try {
      // Envoi des données au Backend en JSON
      const response = await fetch(
    `${API_URL}/devis`,
    {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            nom: form.nom.trim(),
            email: form.email.trim().toLowerCase(),
            telephone: form.telephone.trim(),
            entreprise: form.entreprise.trim(),
            service: form.service,
            description: form.description.trim()
          })
        }
      );

      // Récupérer la réponse du serveur
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message ||
          "Impossible d'envoyer votre demande."
        );
      }

      // Succès
      setMessageType("success");

      setMessage(
        "Votre demande de devis a été envoyée avec succès ! Nous vous contacterons rapidement."
      );

      // Vider les champs
      setForm({
        nom: "",
        email: "",
        telephone: "",
        entreprise: "",
        service: "",
        description: ""
      });

      setFichier(null);

      e.target.reset();

    } catch (error) {
      console.error("Erreur demande de devis :", error);

      setMessageType("error");

      setMessage(
        error.message ||
        "Erreur de connexion au serveur. Veuillez réessayer."
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="devis-page">

      <section className="devis-container">

        {/* PARTIE GAUCHE */}

        <div className="devis-presentation">

          <div className="devis-intro">

            <span className="devis-badge">
              🚀 Votre projet, notre expertise
            </span>

            <h1>
              Demander
              <br />
              un <span>Devis</span>
            </h1>

            <p>
              Parlez-nous de votre projet,
              nous vous proposons une
              <strong> solution sur mesure </strong>
              au meilleur prix.
            </p>

          </div>

          <div className="devis-benefits">

            <div>
              ✓ <span>Réponse rapide</span>
            </div>

            <div>
              ✓ <span>Devis gratuit</span>
            </div>

            <div>
              ✓ <span>Solution personnalisée</span>
            </div>

            <div>
              ✓ <span>Accompagnement dédié</span>
            </div>

          </div>

          <h2 className="devis-slogan">
            Votre satisfaction,
            <br />
            notre priorité !
          </h2>

        </div>

        {/* FORMULAIRE */}

        <div className="devis-form-card">

          <div className="devis-form-header">

            <div className="devis-form-icon">
              📄
            </div>

            <div>

              <h2>
                Demander un <span>Devis</span>
              </h2>

              <p>
                Remplissez le formulaire ci-dessous et
                nous vous répondrons rapidement par
                e-mail ou téléphone.
              </p>

            </div>

          </div>

          <form onSubmit={handleSubmit}>

            {/* MESSAGE DE SUCCÈS OU ERREUR */}

            {message && (
              <div
                className={`devis-message ${
                  messageType === "success"
                    ? "success"
                    : "error"
                }`}
                role="alert"
              >
                {message}
              </div>
            )}

            {/* INFORMATIONS PERSONNELLES */}

            <div className="devis-grid">

              {/* NOM */}

              <div className="devis-field">

                <label>
                  👤 Votre nom *
                </label>

                <input
                  type="text"
                  name="nom"
                  placeholder="Votre nom complet"
                  value={form.nom}
                  onChange={handleChange}
                  required
                />

              </div>

              {/* EMAIL */}

              <div className="devis-field">

                <label>
                  ✉️ Votre email *
                </label>

                <input
                  type="email"
                  name="email"
                  placeholder="exemple@gmail.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />

              </div>

              {/* TÉLÉPHONE */}

              <div className="devis-field">

                <label>
                  📞 Votre téléphone *
                </label>

                <input
                  type="tel"
                  name="telephone"
                  placeholder="+235 XX XX XX XX"
                  value={form.telephone}
                  onChange={handleChange}
                  required
                />

              </div>

              {/* ENTREPRISE */}

              <div className="devis-field">

                <label>
                  🏢 Votre entreprise
                </label>

                <input
                  type="text"
                  name="entreprise"
                  placeholder="Nom de votre entreprise"
                  value={form.entreprise}
                  onChange={handleChange}
                />

              </div>

            </div>

            {/* CHOIX DU SERVICE */}

            <div className="devis-field devis-full">

              <label>
                ▦ Choisissez un service *
              </label>

              <select
                name="service"
                value={form.service}
                onChange={handleChange}
                required
              >

                <option value="">
                  Sélectionnez un service
                </option>

                <option value="Développement Web">
                  Développement Web
                </option>

                <option value="Application Mobile">
                  Application Mobile
                </option>

                <option value="Développement Logiciel">
                  Développement Logiciel
                </option>

                <option value="Cybersécurité">
                  Cybersécurité
                </option>

                <option value="Réseaux Informatiques">
                  Réseaux Informatiques
                </option>

                <option value="E-commerce">
                  E-commerce
                </option>

                <option value="Formation Informatique">
                  Formation Informatique
                </option>

                <option value="Maintenance Informatique">
                  Maintenance Informatique
                </option>

                <option value="Autre">
                  Autre
                </option>

              </select>

            </div>

            {/* DESCRIPTION DU PROJET */}

            <div className="devis-field devis-full">

              <label>
                💬 Décrivez votre projet *
              </label>

              <textarea
                name="description"
                placeholder="Parlez-nous de vos besoins, objectifs, fonctionnalités..."
                value={form.description}
                onChange={handleChange}
                required
                minLength={20}
                rows="4"
              />

            </div>

            {/* PIÈCE JOINTE */}

            <div className="devis-upload">

              <label htmlFor="devis-file">

                📎 Joindre un fichier (optionnel)

                <small>
                  PDF, DOC, DOCX, ZIP, PNG, JPG
                  (10 Mo maximum)
                </small>

              </label>

              <input
                id="devis-file"
                type="file"
                accept=".pdf,.doc,.docx,.zip,.png,.jpg,.jpeg"
                onChange={handleFile}
              />

              <label
                htmlFor="devis-file"
                className="devis-upload-button"
              >
                ☁ Choisir un fichier
              </label>

            </div>

            {/* NOM DU FICHIER */}

            {fichier && (
              <p className="devis-file-name">
                📎 {fichier.name}
              </p>
            )}

            {/* BOUTON ENVOYER */}

            <button
              type="submit"
              className="devis-submit"
              disabled={loading}
            >

              {loading
                ? "Envoi en cours..."
                : "➤ Envoyer ma demande"}

            </button>

            {/* CONFIDENTIALITÉ */}

            <p className="devis-confidentiality">
              🔒 Vos informations restent confidentielles.
            </p>

          </form>

        </div>

      </section>

      {/* AVANTAGES EN BAS */}

      <section className="devis-bottom">

        <div>

          <span>🎧</span>

          <div>
            <h3>Assistance 24/7</h3>
            <p>
              Nous sommes toujours là pour vous aider.
            </p>
          </div>

        </div>

        <div>

          <span>🛡️</span>

          <div>
            <h3>Paiement sécurisé</h3>
            <p>
              Vos données sont protégées.
            </p>
          </div>

        </div>

        <div>

          <span>🤝</span>

          <div>
            <h3>Partenaire de confiance</h3>
            <p>
              Un accompagnement professionnel.
            </p>
          </div>

        </div>

        <div className="devis-brand-bottom">

          <h2>Broslain Tech</h2>

          <p>
            Ensemble, construisons votre avenir numérique !
          </p>

        </div>

      </section>

    </main>
  );
}

export default DemanderDevis;