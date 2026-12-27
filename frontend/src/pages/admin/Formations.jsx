
import { useCallback, useEffect, useState } from "react";

import {
  GraduationCap,
  Users,
  Star,
  CalendarDays,
  Plus,
  Search,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  X,
  Upload,
  BookOpen,
  CheckCircle,
  Clock,
  Filter,
  Image as ImageIcon,
  Layers,
  Wallet,
  AlertCircle,
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import "../admin/Formations.css";

// =============================================
// CONFIGURATION API
// =============================================

const SERVER_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const API_URL = `${SERVER_URL}/api/formations`;

const initialForm = {
  titre: "",
  categorie: "",
  niveau: "Débutant",
  prix: "",
  duree: "",
  description: "",
  statut: "brouillon",
};

const categories = [
  "Développement Mobile",
  "Sécurité",
  "Réseaux",
  "Systèmes",
  "Base de données",
  "Développement Web",
  "Intelligence Artificielle",
  "Informatique Générale",
];

// =============================================
// UTILITAIRES
// =============================================

const formatPrice = (price) => {
  return Number(price || 0).toLocaleString("fr-FR");
};

const getImageUrl = (image) => {
  if (!image) return "";

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
};

const getToken = () => localStorage.getItem("token");

// =============================================
// COMPOSANT PRINCIPAL
// =============================================

function Formations() {
  // DONNÉES

  const [formations, setFormations] = useState([]);

  const [stats, setStats] = useState({
    total: 0,
    publiees: 0,
    inscriptions: 0,
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 5,
    pages: 1,
    total: 0,
  });

  // FORMULAIRE

  const [form, setForm] = useState(initialForm);

  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  const [editingId, setEditingId] = useState(null);

  // MODALES

  const [showForm, setShowForm] = useState(false);
  const [selectedFormation, setSelectedFormation] = useState(null);

  // FILTRES

  const [search, setSearch] = useState("");
  const [categorieFilter, setCategorieFilter] = useState("");
  const [niveauFilter, setNiveauFilter] = useState("");
  const [statutFilter, setStatutFilter] = useState("");

  const [page, setPage] = useState(1);

  // ÉTATS

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // =============================================
  // REQUÊTE API
  // =============================================

  const apiRequest = async (url, options = {}) => {
    const token = getToken();

    const response = await fetch(url, {
      ...options,

      headers: {
        ...(options.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),

        ...(token
          ? { Authorization: `Bearer ${token}` }
          : {}),

        ...options.headers,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || "Une erreur est survenue."
      );
    }

    return data;
  };

  // =============================================
  // CHARGER LES FORMATIONS
  // =============================================

  const fetchFormations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        limit: "5",
        recherche: search,
        categorie: categorieFilter,
        niveau: niveauFilter,
        statut: statutFilter,
      });

      const data = await apiRequest(
        `${API_URL}?${params}`
      );

      setFormations(data.formations || []);

      setStats(
        data.stats || {
          total: 0,
          publiees: 0,
          inscriptions: 0,
        }
      );

      setPagination(
        data.pagination || {
          page: 1,
          limit: 5,
          pages: 1,
          total: 0,
        }
      );
    } catch (error) {
      console.error(error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    search,
    categorieFilter,
    niveauFilter,
    statutFilter,
  ]);

  useEffect(() => {
    fetchFormations();
  }, [fetchFormations]);

  // =============================================
  // LIBÉRER LES URL DES IMAGES TEMPORAIRES
  // =============================================

  useEffect(() => {
    return () => {
      if (imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // =============================================
  // CHANGEMENT DES CHAMPS
  // =============================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // =============================================
  // GESTION IMAGE
  // =============================================

  const handleImage = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      alert("Choisissez une image JPG, PNG ou WEBP.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("L'image ne doit pas dépasser 5 Mo.");
      e.target.value = "";
      return;
    }

    setImage(file);

    setImagePreview(URL.createObjectURL(file));
  };

  // =============================================
  // RÉINITIALISER LE FORMULAIRE
  // =============================================

  const resetForm = () => {
    setForm(initialForm);
    setImage(null);
    setImagePreview("");
    setEditingId(null);
  };

  // =============================================
  // OUVRIR AJOUT
  // =============================================

  const openCreate = () => {
    resetForm();
    setShowForm(true);
  };

  // =============================================
  // OUVRIR MODIFICATION
  // =============================================

  const openEdit = (formation) => {
    setEditingId(formation.id);

    setForm({
      titre: formation.titre || formation.nom || "",
      categorie: formation.categorie || "",
      niveau: formation.niveau || "Débutant",
      prix: formation.prix ?? "",
      duree: formation.duree || "",
      description: formation.description || "",
      statut: formation.statut || "brouillon",
    });

    setImage(null);

    setImagePreview(
      getImageUrl(formation.image)
    );

    setShowForm(true);
  };

  // =============================================
  // FERMER FORMULAIRE
  // =============================================

  const closeForm = () => {
    setShowForm(false);
    resetForm();
  };

  // =============================================
  // ENREGISTRER FORMATION
  // =============================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      !form.titre.trim() ||
      !form.categorie ||
      !form.niveau ||
      form.prix === "" ||
      !form.duree.trim()
    ) {
      alert("Veuillez remplir tous les champs obligatoires.");
      return;
    }

    try {
      setSaving(true);

      const formData = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        formData.append(key, value);
      });

      if (image) {
        formData.append("image", image);
      }

      const url = editingId
        ? `${API_URL}/${editingId}`
        : API_URL;

      const data = await apiRequest(url, {
        method: editingId ? "PUT" : "POST",
        body: formData,
      });

      alert(
        data.message || "Formation enregistrée avec succès."
      );

      closeForm();

      await fetchFormations();
    } catch (error) {
      console.error(error);
      alert(error.message);
    } finally {
      setSaving(false);
    }
  };

  // =============================================
  // SUPPRIMER FORMATION
  // =============================================

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer cette formation ?"
    );

    if (!confirmed) return;

    try {
      setLoading(true);

      const data = await apiRequest(
        `${API_URL}/${id}`,
        {
          method: "DELETE",
        }
      );

      alert(
        data.message || "Formation supprimée avec succès."
      );

      await fetchFormations();
    } catch (error) {
      console.error(error);
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  // =============================================
  // RÉINITIALISER LES FILTRES
  // =============================================

  const resetFilters = () => {
    setSearch("");
    setCategorieFilter("");
    setNiveauFilter("");
    setStatutFilter("");
    setPage(1);
  };

  // =============================================
  // FORMATIONS AJOUTÉES CE MOIS
  // =============================================

  const formationsThisMonth = formations.filter((formation) => {
    if (!formation.created_at) return false;

    const date = new Date(formation.created_at);
    const now = new Date();

    return (
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear()
    );
  }).length;

  // =============================================
  // AFFICHAGE
  // =============================================

  return (
    <div className="admin-layout">

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="admin-main">

        <AdminHeader
          title="Gestion des formations"
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        />

        <div className="formations-page">

          {/* ================================= */}
          {/* BANNIÈRE */}
          {/* ================================= */}

          <section className="formations-banner">

            <div className="formations-banner-content">

              <div className="formations-banner-icon">
                <GraduationCap size={48} />
              </div>

              <div>
                <h1>Gestion des formations</h1>

                <p>
                  Créez, gérez et suivez toutes les formations
                  proposées par Broslain Tech.
                </p>
              </div>

            </div>

            <span>
              Apprendre • Créer • Réussir
            </span>

          </section>

          {/* ================================= */}
          {/* MESSAGE ERREUR */}
          {/* ================================= */}

          {error && (
            <div className="formation-error">
              <AlertCircle size={20} />

              <span>{error}</span>

              <button onClick={fetchFormations}>
                Réessayer
              </button>
            </div>
          )}

          {/* ================================= */}
          {/* STATISTIQUES */}
          {/* ================================= */}

          <section className="formations-stats">

            <div className="formation-stat blue">

              <div className="stat-icon">
                <BookOpen size={30} />
              </div>

              <div>
                <h2>{stats.total}</h2>
                <p>Formations au total</p>
              </div>

            </div>

            <div className="formation-stat green">

              <div className="stat-icon">
                <Users size={30} />
              </div>

              <div>
                <h2>
                  {Number(stats.inscriptions || 0).toLocaleString("fr-FR")}
                </h2>

                <p>Inscriptions totales</p>
              </div>

            </div>

            <div className="formation-stat orange">

              <div className="stat-icon">
                <Star size={30} />
              </div>

              <div>
                <h2>{stats.publiees}</h2>
                <p>Formations publiées</p>
              </div>

            </div>

            <div className="formation-stat purple">

              <div className="stat-icon">
                <CalendarDays size={30} />
              </div>

              <div>
                <h2>{formationsThisMonth}</h2>
                <p>Ajoutées ce mois</p>
              </div>

            </div>

          </section>

          {/* ================================= */}
          {/* OUTILS */}
          {/* ================================= */}

          <section className="formations-toolbar">

            <button
              className="formation-add-btn"
              onClick={openCreate}
            >
              <Plus size={20} />
              Ajouter une formation
            </button>

            <div className="formation-filter-group">

              <Filter size={19} />

              <select
                value={categorieFilter}
                onChange={(e) => {
                  setCategorieFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Toutes catégories</option>

                {categories.map((categorie) => (
                  <option key={categorie} value={categorie}>
                    {categorie}
                  </option>
                ))}

              </select>

            </div>

            <select
              value={niveauFilter}
              onChange={(e) => {
                setNiveauFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tous niveaux</option>
              <option value="Débutant">Débutant</option>
              <option value="Intermédiaire">Intermédiaire</option>
              <option value="Avancé">Avancé</option>
            </select>

            <select
              value={statutFilter}
              onChange={(e) => {
                setStatutFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tous statuts</option>
              <option value="publie">Publié</option>
              <option value="brouillon">Brouillon</option>
            </select>

            <div className="formation-search">

              <Search size={19} />

              <input
                type="text"
                placeholder="Rechercher une formation..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                >
                  <X size={16} />
                </button>
              )}

            </div>

            <button
              className="formation-refresh"
              onClick={fetchFormations}
              disabled={loading}
            >
              <RefreshCw
                size={18}
                className={loading ? "refresh-spinning" : ""}
              />

              Actualiser
            </button>

          </section>

          {/* ================================= */}
          {/* TABLEAU */}
          {/* ================================= */}

          <section className="formations-table-container">

            <div className="formations-table-heading">

              <div>
                <h2>Liste des formations</h2>

                <p>
                  Gérez les formations de votre plateforme.
                </p>
              </div>

              <span>
                {pagination.total} formation(s)
              </span>

            </div>

            <div className="formations-table-scroll">

              <table className="formations-table">

                <thead>
                  <tr>
                    <th>#</th>
                    <th>Image</th>
                    <th>Titre de la formation</th>
                    <th>Catégorie</th>
                    <th>Niveau</th>
                    <th>Prix (FCFA)</th>
                    <th>Durée</th>
                    <th>Statut</th>
                    <th>Inscriptions</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>

                  {loading ? (

                    <tr>
                      <td colSpan="10" className="formation-empty">
                        <RefreshCw className="refresh-spinning" />
                        <p>Chargement des formations...</p>
                      </td>
                    </tr>

                  ) : formations.length === 0 ? (

                    <tr>
                      <td colSpan="10" className="formation-empty">

                        <GraduationCap size={45} />

                        <h3>Aucune formation trouvée</h3>

                        <p>
                          Ajoutez une nouvelle formation ou modifiez vos filtres.
                        </p>

                        <button
                          className="formation-add-btn"
                          onClick={resetFilters}
                        >
                          Réinitialiser les filtres
                        </button>

                      </td>
                    </tr>

                  ) : (

                    formations.map((formation, index) => (

                      <tr key={formation.id}>

                        <td>
                          {(page - 1) * (pagination.limit || 5) + index + 1}
                        </td>

                        <td>

                          {formation.image ? (

                            <img
                              className="formation-image"
                              src={getImageUrl(formation.image)}
                              alt={formation.titre || formation.nom}
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />

                          ) : (

                            <div className="formation-image-placeholder">
                              <ImageIcon size={25} />
                            </div>

                          )}

                        </td>

                        <td className="formation-title">
                          {formation.titre || formation.nom}
                        </td>

                        <td>
                          <span className="formation-category">
                            {formation.categorie}
                          </span>
                        </td>

                        <td>
                          {formation.niveau}
                        </td>

                        <td>
                          {formatPrice(formation.prix)}
                        </td>

                        <td>
                          <span className="formation-duration">
                            <Clock size={14} />
                            {formation.duree}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`formation-status ${formation.statut}`}
                          >
                            {formation.statut === "publie"
                              ? "Publiée"
                              : "Brouillon"}
                          </span>
                        </td>

                        <td>
                          {formation.inscriptions || 0}
                        </td>

                        <td>

                          <div className="formation-actions">

                            <button
                              type="button"
                              className="view"
                              title="Voir les détails"
                              onClick={() => setSelectedFormation(formation)}
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              type="button"
                              className="edit"
                              title="Modifier"
                              onClick={() => openEdit(formation)}
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              type="button"
                              className="delete"
                              title="Supprimer"
                              onClick={() => handleDelete(formation.id)}
                            >
                              <Trash2 size={17} />
                            </button>

                          </div>

                        </td>

                      </tr>

                    ))

                  )}

                </tbody>

              </table>

            </div>

            {/* PAGINATION */}

            <div className="formations-pagination">

              <span>
                Affichage de {formations.length} sur {pagination.total} formations
              </span>

              <div>

                <button
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((previous) => previous - 1)}
                >
                  «
                </button>

                <strong>
                  Page {page} / {Math.max(1, pagination.pages)}
                </strong>

                <button
                  disabled={page >= pagination.pages || loading}
                  onClick={() => setPage((previous) => previous + 1)}
                >
                  »
                </button>

              </div>

            </div>

          </section>

          {/* ================================= */}
          {/* MODALE AJOUT / MODIFICATION */}
          {/* ================================= */}

          {showForm && (

            <div
              className="formation-modal-overlay"
              onClick={closeForm}
            >

              <form
                className="formation-modal"
                onSubmit={handleSubmit}
                onClick={(e) => e.stopPropagation()}
              >

                <div className="formation-modal-header">

                  <div>

                    <span>
                      BROSLAIN TECH
                    </span>

                    <h2>
                      {editingId
                        ? "Modifier la formation"
                        : "Ajouter une formation"}
                    </h2>

                  </div>

                  <button
                    type="button"
                    onClick={closeForm}
                  >
                    <X size={23} />
                  </button>

                </div>

                <div className="formation-form-grid">

                  {/* IMAGE */}

                  <label className="formation-image-field">

                    Image de la formation

                    <div className="formation-upload">

                      {imagePreview ? (

                        <img
                          src={imagePreview}
                          alt="Aperçu de la formation"
                        />

                      ) : (

                        <div>
                          <Upload size={35} />
                          <span>Importer une image</span>
                          <small>JPG, PNG ou WEBP · 5 Mo max.</small>
                        </div>

                      )}

                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImage}
                      />

                    </div>

                  </label>

                  {/* TITRE */}

                  <label>

                    Titre de la formation *

                    <input
                      type="text"
                      name="titre"
                      value={form.titre}
                      onChange={handleChange}
                      placeholder="Exemple : Flutter & Dart"
                      maxLength={200}
                      required
                    />

                  </label>

                  {/* CATÉGORIE */}

                  <label>

                    Catégorie *

                    <select
                      name="categorie"
                      value={form.categorie}
                      onChange={handleChange}
                      required
                    >

                      <option value="">
                        Choisir une catégorie
                      </option>

                      {categories.map((categorie) => (
                        <option key={categorie} value={categorie}>
                          {categorie}
                        </option>
                      ))}

                    </select>

                  </label>

                  {/* NIVEAU */}

                  <label>

                    Niveau *

                    <select
                      name="niveau"
                      value={form.niveau}
                      onChange={handleChange}
                      required
                    >
                      <option value="Débutant">Débutant</option>
                      <option value="Intermédiaire">Intermédiaire</option>
                      <option value="Avancé">Avancé</option>
                    </select>

                  </label>

                  {/* PRIX */}

                  <label>

                    Prix (FCFA) *

                    <div className="formation-input-icon">
                      <Wallet size={18} />

                      <input
                        type="number"
                        name="prix"
                        min="0"
                        step="1"
                        value={form.prix}
                        onChange={handleChange}
                        placeholder="Exemple : 25000"
                        required
                      />

                    </div>

                  </label>

                  {/* DURÉE */}

                  <label>

                    Durée *

                    <div className="formation-input-icon">
                      <Clock size={18} />

                      <input
                        type="text"
                        name="duree"
                        value={form.duree}
                        onChange={handleChange}
                        placeholder="Exemple : 40 heures"
                        required
                      />

                    </div>

                  </label>

                  {/* STATUT */}

                  <label>

                    Statut de publication

                    <select
                      name="statut"
                      value={form.statut}
                      onChange={handleChange}
                    >
                      <option value="brouillon">Brouillon</option>
                      <option value="publie">Publié</option>
                    </select>

                  </label>

                  {/* DESCRIPTION */}

                  <label className="formation-description">

                    Description de la formation

                    <textarea
                      name="description"
                      value={form.description}
                      onChange={handleChange}
                      placeholder="Présentez le contenu, les objectifs et les compétences acquises..."
                      rows="5"
                    />

                  </label>

                </div>

                {/* ACTIONS */}

                <div className="formation-modal-actions">

                  <button
                    type="button"
                    className="formation-cancel"
                    onClick={closeForm}
                    disabled={saving}
                  >
                    Annuler
                  </button>

                  <button
                    type="submit"
                    className="formation-save"
                    disabled={saving}
                  >

                    <CheckCircle size={19} />

                    {saving
                      ? "Enregistrement..."
                      : editingId
                        ? "Enregistrer les modifications"
                        : "Créer la formation"}

                  </button>

                </div>

              </form>

            </div>

          )}

          {/* ================================= */}
          {/* MODALE DÉTAILS */}
          {/* ================================= */}

          {selectedFormation && (

            <div
              className="formation-modal-overlay"
              onClick={() => setSelectedFormation(null)}
            >

              <div
                className="formation-modal formation-detail-modal"
                onClick={(e) => e.stopPropagation()}
              >

                <div className="formation-modal-header">

                  <div>
                    <span>BROSLAIN TECH</span>
                    <h2>Détails de la formation</h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedFormation(null)}
                  >
                    <X size={23} />
                  </button>

                </div>

                {selectedFormation.image && (

                  <img
                    className="formation-detail-image"
                    src={getImageUrl(selectedFormation.image)}
                    alt={selectedFormation.titre || selectedFormation.nom}
                  />

                )}

                <h3>
                  {selectedFormation.titre || selectedFormation.nom}
                </h3>

                <p className="formation-detail-description">
                  {selectedFormation.description ||
                    "Aucune description disponible."}
                </p>

                <div className="formation-detail-grid">

                  <div>
                    <Layers size={19} />
                    <span>Catégorie</span>
                    <strong>{selectedFormation.categorie}</strong>
                  </div>

                  <div>
                    <GraduationCap size={19} />
                    <span>Niveau</span>
                    <strong>{selectedFormation.niveau}</strong>
                  </div>

                  <div>
                    <Wallet size={19} />
                    <span>Prix</span>
                    <strong>{formatPrice(selectedFormation.prix)} FCFA</strong>
                  </div>

                  <div>
                    <Clock size={19} />
                    <span>Durée</span>
                    <strong>{selectedFormation.duree}</strong>
                  </div>

                  <div>
                    <Users size={19} />
                    <span>Inscriptions</span>
                    <strong>{selectedFormation.inscriptions || 0}</strong>
                  </div>

                  <div>
                    <Star size={19} />
                    <span>Statut</span>
                    <strong>
                      {selectedFormation.statut === "publie"
                        ? "Publiée"
                        : "Brouillon"}
                    </strong>
                  </div>

                </div>

                <div className="formation-modal-actions">

                  <button
                    className="formation-cancel"
                    onClick={() => setSelectedFormation(null)}
                  >
                    Fermer
                  </button>

                  <button
                    className="formation-save"
                    onClick={() => {
                      const formation = selectedFormation;

                      setSelectedFormation(null);

                      openEdit(formation);
                    }}
                  >
                    <Pencil size={18} />
                    Modifier cette formation
                  </button>

                </div>

              </div>

            </div>

          )}

        </div>

      </main>

    </div>
  );
}

export default Formations;
