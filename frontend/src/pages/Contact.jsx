import React, { useState } from "react";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Send,
  MessageCircle,
  CheckCircle,
  AlertCircle,
  Globe,
  ArrowRight,
  Headphones,
} from "lucide-react";

import "./Contact.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const Contact = () => {
  const [formData, setFormData] = useState({
    nom: "",
    email: "",
    telephone: "",
    sujet: "",
    message: "",
  });

  const [loading, setLoading] = useState(false);

  const [feedback, setFeedback] = useState({
    type: "",
    message: "",
  });

  // Informations de contact à personnaliser
  const CONTACT = {
    telephone: "+235 XX XX XX XX",
    email: "contact@broslaintech.com",
    adresse: "N'Djamena, Tchad",
    whatsapp: "235XXXXXXXX",
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (!formData.nom.trim() || !formData.email.trim() ||
        !formData.sujet.trim() || !formData.message.trim()) {
      setFeedback({
        type: "error",
        message: "Veuillez remplir tous les champs obligatoires.",
      });
      return;
    }

    setLoading(true);
    setFeedback({ type: "", message: "" });

    try {
      const response = await fetch(`${API_URL}/api/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nom: formData.nom.trim(),
          email: formData.email.trim(),
          telephone: formData.telephone.trim(),
          sujet: formData.sujet,
          message: formData.message.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Impossible d'envoyer votre message."
        );
      }

      setFeedback({
        type: "success",
        message:
          data.message ||
          "Votre message a été envoyé avec succès. Merci de nous avoir contactés !",
      });

      setFormData({
        nom: "",
        email: "",
        telephone: "",
        sujet: "",
        message: "",
      });

    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error.message ||
          "Une erreur est survenue. Veuillez réessayer.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="contact-page">

      {/* ================= HERO ================= */}

      <section className="contact-hero">
        <div className="contact-hero-overlay"></div>

        <div className="contact-container contact-hero-content">

          <span className="contact-label">
            <Headphones size={16} />
            RESTONS EN CONTACT
          </span>

          <h1>
            Parlons de <span>votre projet</span>
          </h1>

          <p>
            Une question, un besoin ou une idée ?
            Broslain Tech vous accompagne dans la réalisation
            de vos projets technologiques.
          </p>

          <a href="#contact-form" className="contact-hero-btn">
            Envoyer un message
            <ArrowRight size={19} />
          </a>

        </div>
      </section>

      {/* ================= CONTACT ================= */}

      <section className="contact-section">

        <div className="contact-container">

          <div className="contact-heading">

            <span className="contact-subtitle">
              CONTACTEZ-NOUS
            </span>

            <h2>
              Comment pouvons-nous vous aider ?
            </h2>

            <p>
              Notre équipe est disponible pour répondre
              à vos questions et vous accompagner.
            </p>

          </div>

          <div className="contact-layout">

            {/* INFORMATIONS */}

            <aside className="contact-information">

              <h3>Nos coordonnées</h3>

              <p className="contact-info-intro">
                N'hésitez pas à nous contacter pour toute
                demande d'information, de devis ou de collaboration.
              </p>

              <div className="contact-info-item">

                <div className="contact-info-icon">
                  <Phone />
                </div>

                <div>
                  <h4>Téléphone</h4>
                  <a href={`tel:${CONTACT.telephone.replace(/\s/g, "")}`}>
                    {CONTACT.telephone}
                  </a>
                </div>

              </div>

              <div className="contact-info-item">

                <div className="contact-info-icon">
                  <Mail />
                </div>

                <div>
                  <h4>E-mail</h4>
                  <a href={`mailto:${CONTACT.email}`}>
                    {CONTACT.email}
                  </a>
                </div>

              </div>

              <div className="contact-info-item">

                <div className="contact-info-icon">
                  <MapPin />
                </div>

                <div>
                  <h4>Adresse</h4>
                  <p>{CONTACT.adresse}</p>
                </div>

              </div>

              <div className="contact-info-item">

                <div className="contact-info-icon">
                  <Clock />
                </div>

                <div>
                  <h4>Disponibilité</h4>
                  <p>Lundi - Samedi</p>
                  <p>08h00 - 18h00</p>
                </div>

              </div>

              <div className="contact-social-area">

                <h4>Besoin d'une réponse rapide ?</h4>

                <a
                  href={`https://wa.me/${CONTACT.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="contact-whatsapp"
                >
                  <MessageCircle size={21} />
                  Discuter sur WhatsApp
                </a>

              </div>

            </aside>

            {/* FORMULAIRE */}

            <div className="contact-form-card" id="contact-form">

              <div className="contact-form-heading">

                <span className="contact-subtitle">
                  ÉCRIVEZ-NOUS
                </span>

                <h3>Envoyer un message</h3>

                <p>
                  Remplissez le formulaire et nous vous répondrons
                  dans les meilleurs délais.
                </p>

              </div>

              {/* NOTIFICATIONS */}

              {feedback.message && (

                <div
                  className={`contact-feedback ${feedback.type}`}
                  role="alert"
                >

                  {feedback.type === "success" ? (
                    <CheckCircle size={21} />
                  ) : (
                    <AlertCircle size={21} />
                  )}

                  <span>{feedback.message}</span>

                </div>

              )}

              <form onSubmit={handleSubmit}>

                <div className="contact-form-row">

                  <div className="contact-field">

                    <label htmlFor="nom">
                      Nom complet *
                    </label>

                    <input
                      id="nom"
                      type="text"
                      name="nom"
                      placeholder="Votre nom complet"
                      value={formData.nom}
                      onChange={handleChange}
                      required
                      maxLength={100}
                    />

                  </div>

                  <div className="contact-field">

                    <label htmlFor="email">
                      Adresse e-mail *
                    </label>

                    <input
                      id="email"
                      type="email"
                      name="email"
                      placeholder="exemple@email.com"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      maxLength={150}
                    />

                  </div>

                </div>

                <div className="contact-form-row">

                  <div className="contact-field">

                    <label htmlFor="telephone">
                      Téléphone
                    </label>

                    <input
                      id="telephone"
                      type="tel"
                      name="telephone"
                      placeholder="+235 ..."
                      value={formData.telephone}
                      onChange={handleChange}
                      maxLength={30}
                    />

                  </div>

                  <div className="contact-field">

                    <label htmlFor="sujet">
                      Sujet *
                    </label>

                    <select
                      id="sujet"
                      name="sujet"
                      value={formData.sujet}
                      onChange={handleChange}
                      required
                    >

                      <option value="">
                        Choisir un sujet
                      </option>

                      <option value="Développement web">
                        Développement web
                      </option>

                      <option value="Développement logiciel">
                        Développement logiciel
                      </option>

                      <option value="Cybersécurité">
                        Cybersécurité
                      </option>

                      <option value="Réseaux informatiques">
                        Réseaux informatiques
                      </option>

                      <option value="Formation">
                        Formation informatique
                      </option>

                      <option value="Demande de devis">
                        Demande de devis
                      </option>

                      <option value="Partenariat">
                        Partenariat
                      </option>

                      <option value="Autre">
                        Autre
                      </option>

                    </select>

                  </div>

                </div>

                <div className="contact-field">

                  <label htmlFor="message">
                    Votre message *
                  </label>

                  <textarea
                    id="message"
                    name="message"
                    rows="6"
                    placeholder="Décrivez votre besoin ou votre projet..."
                    value={formData.message}
                    onChange={handleChange}
                    required
                    minLength={5}
                    maxLength={5000}
                  ></textarea>

                </div>

                <button
                  type="submit"
                  className="contact-submit-btn"
                  disabled={loading}
                >

                  {loading ? (
                    <>
                      <span className="contact-spinner"></span>
                      Envoi en cours...
                    </>
                  ) : (
                    <>
                      Envoyer le message
                      <Send size={19} />
                    </>
                  )}

                </button>

                <p className="contact-form-note">
                  Vos informations sont utilisées uniquement
                  pour traiter votre demande.
                </p>

              </form>

            </div>

          </div>

        </div>

      </section>

      {/* ================= BANDEAU FINAL ================= */}

      <section className="contact-bottom">

        <div className="contact-container contact-bottom-content">

          <div className="contact-bottom-icon">
            <Globe size={30} />
          </div>

          <div className="contact-bottom-text">

            <h2>
              Votre prochain projet commence ici.
            </h2>

            <p>
              Transformons ensemble vos idées en solutions
              technologiques concrètes.
            </p>

          </div>

          <a href="#contact-form">
            Nous contacter
            <Send size={18} />
          </a>

        </div>

      </section>

    </main>
  );
};

export default Contact;