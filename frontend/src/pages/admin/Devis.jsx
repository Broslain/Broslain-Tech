import { useEffect, useCallback, useState, useMemo } from "react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";
import StatCard from "../../components/admin/StatCard";

import {
  FileText,
  CheckCircle,
  Clock,
  XCircle,
  Send,
  Search,
  RefreshCw,
  Eye,
  Trash2,
  User,
  Mail,
  Phone,
  GraduationCap,
  X,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Building2,
} from "lucide-react";

import "./Devis.css";

// IMPORTANT : correspond au routeur devis fourni
const API_URL = "http://localhost:5000/api/devis";

const ITEMS_PER_PAGE = 8;

const Devis = () => {
  // =========================================
  // ÉTATS
  // =========================================

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [devis, setDevis] = useState([]);

  const [page, setPage] = useState(1);

  const [recherche, setRecherche] = useState("");

  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const [error, setError] = useState("");

  const [selectedDevis, setSelectedDevis] = useState(null);

  const [form, setForm] = useState({
    nom: "",
    email: "",
    telephone: "",
    entreprise: "",
    service: "",
    description: "",
  });

  // =========================================
  // AUTHENTIFICATION ADMIN
  // =========================================

  const getHeaders = () => {
    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error(
        "Session expirée. Veuillez vous reconnecter."
      );
    }

    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  };

  // =========================================
  // GESTION DES RÉPONSES
  // =========================================

  const handleResponse = async (response) => {
    const data = await response.json().catch(() => ({}));

    if (response.status === 401 || response.status === 403) {
      throw new Error(
        data.message ||
          "Accès refusé. Veuillez vérifier votre compte administrateur."
      );
    }

    if (!response.ok) {
      throw new Error(
        data.message || "Une erreur est survenue."
      );
    }

    return data;
  };

  // =========================================
  // RÉCUPÉRER LES DEVIS
  // =========================================

  const fetchDevis = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(API_URL, {
        method: "GET",
        headers: getHeaders(),
      });

      const data = await handleResponse(response);

      // Le contrôleur renvoie directement result.rows
      const liste = Array.isArray(data)
        ? data
        : data.devis || [];

      setDevis(liste);

    } catch (err) {
      console.error("Erreur récupération devis :", err);

      setError(err.message);

      setDevis([]);

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDevis();
  }, [fetchDevis]);

  // =========================================
  // STATISTIQUES
  // =========================================

  const stats = useMemo(() => {
    return {
      total: devis.length,

      traitees: devis.filter((item) =>
        ["accepte", "termine"].includes(item.statut)
      ).length,

      attente: devis.filter(
        (item) => item.statut === "en_attente"
      ).length,

      refusees: devis.filter(
        (item) => item.statut === "refuse"
      ).length,
    };
  }, [devis]);

  // =========================================
  // RECHERCHE
  // =========================================

  const filteredDevis = useMemo(() => {
    const search = recherche.toLowerCase().trim();

    if (!search) return devis;

    return devis.filter((item) => {
      return (
        item.nom?.toLowerCase().includes(search) ||
        item.email?.toLowerCase().includes(search) ||
        item.telephone?.toLowerCase().includes(search) ||
        item.entreprise?.toLowerCase().includes(search) ||
        item.service?.toLowerCase().includes(search) ||
        item.description?.toLowerCase().includes(search)
      );
    });
  }, [devis, recherche]);

  // =========================================
  // PAGINATION
  // =========================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredDevis.length / ITEMS_PER_PAGE)
  );

  const paginatedDevis = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE;

    return filteredDevis.slice(
      start,
      start + ITEMS_PER_PAGE
    );
  }, [filteredDevis, page]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const getPaginationNumbers = () => {
    const start = Math.max(
      1,
      Math.min(page - 2, totalPages - 4)
    );

    const end = Math.min(totalPages, start + 4);

    return Array.from(
      { length: end - start + 1 },
      (_, index) => start + index
    );
  };

  // =========================================
  // FORMULAIRE
  // =========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const resetForm = (formElement) => {
    formElement.reset();

    setForm({
      nom: "",
      email: "",
      telephone: "",
      entreprise: "",
      service: "",
      description: "",
    });
  };

  // =========================================
  // ENVOYER UNE DEMANDE DE DEVIS
  // =========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    const formElement = e.currentTarget;

    const nom = form.nom.trim();
    const email = form.email.trim();
    const telephone = form.telephone.trim();
    const entreprise = form.entreprise.trim();
    const service = form.service.trim();
    const description = form.description.trim();

    if (!nom || !email || !service || !description) {
      alert("Veuillez remplir tous les champs obligatoires.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      alert("Veuillez saisir une adresse email valide.");
      return;
    }

    setSending(true);

    try {
      const response = await fetch(API_URL, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          nom,
          email,
          telephone,
          entreprise,
          service,
          description,
        }),
      });

      const data = await handleResponse(response);

      alert(
        data.message ||
          "Votre demande de devis a été envoyée avec succès."
      );

      resetForm(formElement);

      // Actualiser les demandes
      await fetchDevis();

    } catch (err) {
      console.error("Erreur envoi devis :", err);

      alert(
        err.message ||
          "Impossible de contacter le serveur."
      );

    } finally {
      setSending(false);
    }
  };

  // =========================================
  // MODIFIER LE STATUT
  // =========================================

  const updateStatus = async (id, statut) => {
    const labels = {
      en_attente: "En attente",
      accepte: "Accepté",
      refuse: "Refusé",
      termine: "Terminé",
    };

    try {
      const response = await fetch(
        `${API_URL}/${id}`,
        {
          method: "PUT",

          headers: getHeaders(),

          body: JSON.stringify({
            statut,
          }),
        }
      );

      const data = await handleResponse(response);

      const updatedDevis = data.devis || data;

      setDevis((previous) =>
        previous.map((item) =>
          item.id === id
            ? updatedDevis
            : item
        )
      );

      setSelectedDevis((previous) =>
        previous?.id === id
          ? updatedDevis
          : previous
      );

      alert(
        `Statut modifié : ${labels[statut] || statut}`
      );

    } catch (err) {
      console.error(err);

      alert(err.message);
    }
  };

  // =========================================
  // SUPPRIMER UN DEVIS
  // =========================================

  const deleteDevis = async (id) => {
    const confirmation = window.confirm(
      "Voulez-vous vraiment supprimer cette demande de devis ?"
    );

    if (!confirmation) return;

    try {
      const response = await fetch(
        `${API_URL}/${id}`,
        {
          method: "DELETE",
          headers: getHeaders(),
        }
      );

      const data = await handleResponse(response);

      setDevis((previous) =>
        previous.filter((item) => item.id !== id)
      );

      setSelectedDevis(null);

      alert(
        data.message || "Demande supprimée avec succès."
      );

    } catch (err) {
      console.error(err);

      alert(err.message);
    }
  };

  // =========================================
  // AFFICHER LES DÉTAILS
  // =========================================

  const openDetails = async (item) => {
    try {
      const response = await fetch(
        `${API_URL}/${item.id}`,
        {
          method: "GET",
          headers: getHeaders(),
        }
      );

      const data = await handleResponse(response);

      setSelectedDevis(data.devis || data);

    } catch (err) {
      console.error(err);

      alert(err.message);
    }
  };

  // =========================================
  // FORMATAGE DATE
  // =========================================

  const formatDate = (date) => {
    if (!date) return "-";

    const value = new Date(date);

    if (Number.isNaN(value.getTime())) {
      return "-";
    }

    return value.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // =========================================
  // STATUT
  // =========================================

  const getStatusLabel = (status) => {
    const labels = {
      en_attente: "En attente",
      accepte: "Accepté",
      refuse: "Refusé",
      termine: "Terminé",
    };

    return labels[status] || status || "En attente";
  };

  const getStatusClass = (status) => {
    const classes = {
      en_attente: "devis-status-waiting",
      accepte: "devis-status-done",
      termine: "devis-status-done",
      refuse: "devis-status-rejected",
    };

    return classes[status] || "devis-status-waiting";
  };

  // =========================================
  // AFFICHAGE
  // =========================================

  return (
    <div className="admin-layout">

      {/* SIDEBAR */}

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        devisCount={stats.attente}
      />

      {/* CONTENU PRINCIPAL */}

      <main className="admin-main">

        <AdminHeader
          title="Demandes de devis"
          onToggleSidebar={() =>
            setSidebarOpen((previous) => !previous)
          }
          notificationCount={stats.attente}
        />

        <div className="devis-page">

          {/* BANNIÈRE */}

          <section className="devis-banner">

            <div className="devis-banner-icon">
              <FileText size={55} />
            </div>

            <div className="devis-banner-text">
              <h1>Demandes de devis</h1>

              <p>
                Consultez et gérez toutes les demandes
                de devis de votre site.
              </p>
            </div>

            <div className="devis-banner-decoration">
              <FileText size={110} />
            </div>

          </section>

          {/* ERREUR */}

          {error && (
            <div className="devis-error">

              <AlertCircle size={20} />

              <span>{error}</span>

              <button onClick={fetchDevis}>
                Réessayer
              </button>

            </div>
          )}

          {/* STATISTIQUES */}

          <section className="devis-stats">

            <StatCard
              title="Total demandes"
              value={stats.total}
              icon={FileText}
              color="blue"
              description="Toutes les demandes"
              loading={loading}
            />

            <StatCard
              title="Acceptées / terminées"
              value={stats.traitees}
              icon={CheckCircle}
              color="green"
              description="Demandes validées"
              loading={loading}
            />

            <StatCard
              title="En attente"
              value={stats.attente}
              icon={Clock}
              color="orange"
              description="À traiter"
              loading={loading}
            />

            <StatCard
              title="Refusées"
              value={stats.refusees}
              icon={XCircle}
              color="purple"
              description="Demandes refusées"
              loading={loading}
            />

          </section>

          {/* FORMULAIRE ET TABLEAU */}

          <section className="devis-content">

            {/* FORMULAIRE */}

            <div className="devis-form-card">

              <div className="devis-card-header">
                <Send size={22} />
                <h2>Nouvelle demande</h2>
              </div>

              <form
                className="devis-form"
                onSubmit={handleSubmit}
              >

                <div className="devis-field">

                  <label>
                    <User size={17} />
                    Nom complet <span>*</span>
                  </label>

                  <input
                    type="text"
                    name="nom"
                    placeholder="Votre nom"
                    value={form.nom}
                    onChange={handleChange}
                    required
                  />

                </div>

                <div className="devis-field">

                  <label>
                    <Mail size={17} />
                    Adresse e-mail <span>*</span>
                  </label>

                  <input
                    type="email"
                    name="email"
                    placeholder="exemple@email.com"
                    value={form.email}
                    onChange={handleChange}
                    required
                  />

                </div>

                <div className="devis-field">

                  <label>
                    <Phone size={17} />
                    Téléphone
                  </label>

                  <input
                    type="tel"
                    name="telephone"
                    placeholder="+235..."
                    value={form.telephone}
                    onChange={handleChange}
                  />

                </div>

                <div className="devis-field">

                  <label>
                    <Building2 size={17} />
                    Entreprise
                  </label>

                  <input
                    type="text"
                    name="entreprise"
                    placeholder="Nom de votre entreprise"
                    value={form.entreprise}
                    onChange={handleChange}
                  />

                </div>

                <div className="devis-field">

                  <label>
                    <GraduationCap size={17} />
                    Service souhaité <span>*</span>
                  </label>

                  <select
                    name="service"
                    value={form.service}
                    onChange={handleChange}
                    required
                  >

                    <option value="">
                      Choisir un service
                    </option>

                    <option value="Développement Web">
                      Développement Web
                    </option>

                    <option value="Applications mobiles">
                      Applications mobiles
                    </option>

                    <option value="Formations">
                      Formations
                    </option>

                    <option value="Produits informatiques">
                      Produits informatiques
                    </option>

                    <option value="Assistance technique">
                      Assistance technique
                    </option>

                    <option value="Réseaux et sécurité">
                      Réseaux et sécurité
                    </option>

                  </select>

                </div>

                <div className="devis-field">

                  <label>
                    <FileText size={17} />
                    Description du projet <span>*</span>
                  </label>

                  <textarea
                    name="description"
                    placeholder="Décrivez votre projet en détail..."
                    value={form.description}
                    onChange={handleChange}
                    required
                    rows="4"
                  />

                </div>

                <button
                  type="submit"
                  className="devis-submit"
                  disabled={sending}
                >

                  <Send size={19} />

                  {sending
                    ? "Envoi en cours..."
                    : "Envoyer ma demande"}

                </button>

              </form>

            </div>

            {/* TABLEAU */}

            <div className="devis-table-card">

              <div className="devis-table-header">

                <div>
                  <FileText size={22} />
                  <h2>Liste des demandes de devis</h2>
                </div>

                <div className="devis-table-tools">

                  <div className="devis-search">

                    <Search size={19} />

                    <input
                      type="search"
                      placeholder="Rechercher..."
                      value={recherche}
                      onChange={(e) => {
                        setRecherche(e.target.value);
                        setPage(1);
                      }}
                    />

                  </div>

                  <button
                    className="devis-refresh"
                    onClick={fetchDevis}
                    disabled={loading}
                  >

                    <RefreshCw
                      size={18}
                      className={loading ? "refresh-spin" : ""}
                    />

                    Actualiser

                  </button>

                </div>

              </div>

              <div className="devis-table-scroll">

                <table className="devis-table">

                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Nom</th>
                      <th>Email</th>
                      <th>Service</th>
                      <th>Description</th>
                      <th>Date</th>
                      <th>Statut</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>

                    {loading && (
                      <tr>
                        <td colSpan="8" className="devis-empty">
                          Chargement des demandes...
                        </td>
                      </tr>
                    )}

                    {!loading && paginatedDevis.length === 0 && (
                      <tr>
                        <td colSpan="8" className="devis-empty">
                          Aucune demande trouvée.
                        </td>
                      </tr>
                    )}

                    {!loading && paginatedDevis.map((item, index) => (

                      <tr key={item.id}>

                        <td>
                          {(page - 1) * ITEMS_PER_PAGE + index + 1}
                        </td>

                        <td className="devis-name">
                          {item.nom}
                        </td>

                        <td>{item.email}</td>

                        <td>{item.service}</td>

                        <td className="devis-description">
                          {item.description?.length > 35
                            ? `${item.description.slice(0, 35)}...`
                            : item.description}
                        </td>

                        <td>
                          {formatDate(item.created_at)}
                        </td>

                        <td>
                          <span
                            className={`devis-status ${getStatusClass(
                              item.statut
                            )}`}
                          >
                            {getStatusLabel(item.statut)}
                          </span>
                        </td>

                        <td>

                          <div className="devis-actions">

                            <button
                              className="devis-action-view"
                              title="Voir"
                              onClick={() => openDetails(item)}
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              className="devis-action-valid"
                              title="Accepter"
                              onClick={() =>
                                updateStatus(item.id, "accepte")
                              }
                            >
                              <CheckCircle size={17} />
                            </button>

                            <button
                              className="devis-action-delete"
                              title="Supprimer"
                              onClick={() => deleteDevis(item.id)}
                            >
                              <Trash2 size={17} />
                            </button>

                          </div>

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

              {/* PAGINATION */}

              <div className="devis-pagination">

                <span>
                  {filteredDevis.length === 0
                    ? "0 demande"
                    : `${(page - 1) * ITEMS_PER_PAGE + 1} à ${
                        Math.min(
                          page * ITEMS_PER_PAGE,
                          filteredDevis.length
                        )
                      } sur ${filteredDevis.length} demandes`}
                </span>

                <div>

                  <button
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft size={18} />
                  </button>

                  {getPaginationNumbers().map((number) => (

                    <button
                      key={number}
                      className={page === number ? "active" : ""}
                      onClick={() => setPage(number)}
                      disabled={loading}
                    >
                      {number}
                    </button>

                  ))}

                  <button
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <ChevronRight size={18} />
                  </button>

                </div>

              </div>

            </div>

          </section>

        </div>

      </main>

      {/* MODAL DÉTAILS */}

      {selectedDevis && (

        <div
          className="devis-modal-overlay"
          onClick={() => setSelectedDevis(null)}
        >

          <div
            className="devis-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="devis-modal-header">

              <h2>
                <FileText size={24} />
                Détails de la demande
              </h2>

              <button onClick={() => setSelectedDevis(null)}>
                <X size={23} />
              </button>

            </div>

            <div className="devis-modal-body">

              <div>
                <label>Nom complet</label>
                <p>{selectedDevis.nom}</p>
              </div>

              <div>
                <label>Email</label>
                <p>{selectedDevis.email}</p>
              </div>

              <div>
                <label>Téléphone</label>
                <p>{selectedDevis.telephone || "-"}</p>
              </div>

              <div>
                <label>Entreprise</label>
                <p>{selectedDevis.entreprise || "-"}</p>
              </div>

              <div>
                <label>Service</label>
                <p>{selectedDevis.service}</p>
              </div>

              <div>
                <label>Date</label>
                <p>{formatDate(selectedDevis.created_at)}</p>
              </div>

              <div>
                <label>Statut</label>
                <p>
                  {getStatusLabel(selectedDevis.statut)}
                </p>
              </div>

              <div className="devis-modal-description">

                <label>Description complète</label>

                <p>{selectedDevis.description}</p>

              </div>

            </div>

            <div className="devis-modal-footer">

              <button
                className="devis-modal-close"
                onClick={() => setSelectedDevis(null)}
              >
                Fermer
              </button>

              <button
                className="devis-modal-valid"
                onClick={() =>
                  updateStatus(selectedDevis.id, "accepte")
                }
              >
                <CheckCircle size={17} />
                Accepter
              </button>

              <button
                className="devis-modal-reject"
                onClick={() =>
                  updateStatus(selectedDevis.id, "refuse")
                }
              >
                <XCircle size={17} />
                Refuser
              </button>

              <button
                className="devis-modal-valid"
                onClick={() =>
                  updateStatus(selectedDevis.id, "termine")
                }
              >
                <CheckCircle size={17} />
                Terminer
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
};

export default Devis;