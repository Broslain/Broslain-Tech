import { useEffect, useState, useCallback } from "react";

import {
  Users,
  UserPlus,
  ShieldCheck,
  Clock,
  Ban,
  Search,
  RefreshCw,
  Eye,
  Edit,
  Trash2,
  X,
  Mail,
  Phone,
  Calendar,
  MapPin,
  CheckCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Save,
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import { API_URL, API_ORIGIN } from "../../config/api";

import "./Admins.css";

// API des administrateurs
const ADMIN_API = `${API_URL}/admin/administrateurs`;

const initialForm = {
  nom: "",
  email: "",
  telephone: "",
  mot_de_passe: "",
  role: "admin",
  statut: "actif",
};

function Admins() {
  const [admins, setAdmins] = useState([]);

  const [stats, setStats] = useState({
    total: 0,
    actifs: 0,
    attente: 0,
    suspendus: 0,
  });

  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [filterStatut, setFilterStatut] = useState("");

  const [selectedAdmin, setSelectedAdmin] = useState(null);

  const [showModal, setShowModal] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ==========================================
  // TOKEN AUTHENTIFICATION
  // ==========================================

  const getHeaders = () => {
    const token = localStorage.getItem("adminToken");

    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  };

  // ==========================================
  // CHARGER LES ADMINISTRATEURS
  // ==========================================

  const fetchAdmins = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: pagination.page,
        limit: 8,
        recherche: search,
        role: filterRole,
        statut: filterStatut,
      });

      const response = await fetch(`${ADMIN_API}?${params}`, {
        method: "GET",
        headers: getHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Impossible de charger les administrateurs."
        );
      }

      setAdmins(data.admins || []);

      setStats(
        data.stats || {
          total: 0,
          actifs: 0,
          attente: 0,
          suspendus: 0,
        }
      );

      setPagination(
        data.pagination || {
          page: 1,
          pages: 1,
          total: 0,
        }
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, search, filterRole, filterStatut]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAdmins();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchAdmins]);

  // ==========================================
  // CHANGER LES CHAMPS DU FORMULAIRE
  // ==========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // ==========================================
  // OUVRIR FORMULAIRE AJOUT
  // ==========================================

  const openCreateModal = () => {
    setEditingId(null);
    setForm(initialForm);
    setError("");
    setShowModal(true);
  };

  // ==========================================
  // OUVRIR FORMULAIRE MODIFICATION
  // ==========================================

  const openEditModal = (admin) => {
    setEditingId(admin.id);

    setForm({
      nom: admin.nom || "",
      email: admin.email || "",
      telephone: admin.telephone || "",
      mot_de_passe: "",
      role: admin.role || "admin",
      statut: admin.statut || "actif",
    });

    setError("");
    setShowModal(true);
  };

  // ==========================================
  // ENREGISTRER UN ADMINISTRATEUR
  // ==========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (!form.nom.trim() || !form.email.trim()) {
        throw new Error("Veuillez remplir le nom et l'email.");
      }

      if (!editingId && !form.mot_de_passe) {
        throw new Error("Le mot de passe est obligatoire.");
      }

      const url = editingId
        ? `${ADMIN_API}/${editingId}`
        : ADMIN_API;

      const method = editingId ? "PUT" : "POST";

      const payload = { ...form };

      if (editingId) {
        delete payload.mot_de_passe;
      }

      const response = await fetch(url, {
        method,
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Erreur lors de l'enregistrement."
        );
      }

      setShowModal(false);
      setForm(initialForm);

      setSuccess(
        editingId
          ? "Administrateur modifié avec succès."
          : "Administrateur ajouté avec succès."
      );

      await fetchAdmins();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // VOIR LES DETAILS
  // ==========================================

  const handleView = async (admin) => {
    try {
      setError("");

      const response = await fetch(`${ADMIN_API}/${admin.id}`, {
        headers: getHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Erreur de chargement.");
      }

      setSelectedAdmin(data.admin);
      setShowDetails(true);
    } catch (err) {
      setError(err.message);
    }
  };

  // ==========================================
  // MODIFIER LE STATUT
  // ==========================================

  const handleStatus = async (admin) => {
    const nouveauStatut =
      admin.statut === "actif" ? "suspendu" : "actif";

    const confirmation = window.confirm(
      `Voulez-vous vraiment ${
        nouveauStatut === "actif" ? "activer" : "suspendre"
      } cet administrateur ?`
    );

    if (!confirmation) return;

    try {
      setError("");

      const response = await fetch(
        `${ADMIN_API}/${admin.id}/statut`,
        {
          method: "PATCH",
          headers: getHeaders(),
          body: JSON.stringify({
            statut: nouveauStatut,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Modification impossible.");
      }

      setSuccess("Statut modifié avec succès.");

      await fetchAdmins();
    } catch (err) {
      setError(err.message);
    }
  };

  // ==========================================
  // SUPPRIMER UN ADMINISTRATEUR
  // ==========================================

  const handleDelete = async (admin) => {
    const confirmation = window.confirm(
      `Voulez-vous supprimer définitivement ${admin.nom} ?`
    );

    if (!confirmation) return;

    try {
      setError("");

      const response = await fetch(`${ADMIN_API}/${admin.id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Suppression impossible.");
      }

      setSuccess("Administrateur supprimé avec succès.");

      if (selectedAdmin?.id === admin.id) {
        setShowDetails(false);
        setSelectedAdmin(null);
      }

      await fetchAdmins();
    } catch (err) {
      setError(err.message);
    }
  };

  // ==========================================
  // PAGINATION
  // ==========================================

  const changePage = (newPage) => {
    if (newPage < 1 || newPage > pagination.pages) return;

    setPagination((previous) => ({
      ...previous,
      page: newPage,
    }));
  };

  // ==========================================
  // FORMAT DATE
  // ==========================================

  const formatDate = (date) => {
    if (!date) return "Non disponible";

    return new Date(date).toLocaleString("fr-FR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  };

  // ==========================================
  // BADGE ROLE
  // ==========================================

  const getRoleLabel = (role) => {
    const roles = {
      super_admin: "Super Admin",
      admin: "Administrateur",
      moderateur: "Modérateur",
    };

    return roles[role] || role;
  };

  // ==========================================
  // BADGE STATUT
  // ==========================================

  const getStatusClass = (statut) => {
    if (statut === "actif") return "actif";
    if (statut === "attente") return "attente";

    return "suspendu";
  };

  // ==========================================
  // RENDU
  // ==========================================

  return (
    <div className="admin-layout">

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="admin-main">

        <AdminHeader
          title="Gestion des administrateurs"
          onToggleSidebar={() =>
            setSidebarOpen((previous) => !previous)
          }
          notificationCount={stats.attente}
        />

        <div className="admins-page">

          {/* NOTIFICATIONS */}

          {error && (
            <div className="admins-alert error">
              <AlertCircle size={18} />
              <span>{error}</span>
              <button onClick={() => setError("")}>
                <X size={18} />
              </button>
            </div>
          )}

          {success && (
            <div className="admins-alert success">
              <CheckCircle size={18} />
              <span>{success}</span>
              <button onClick={() => setSuccess("")}>
                <X size={18} />
              </button>
            </div>
          )}

          {/* BANNIERE */}

          <section className="admins-banner">

            <div className="admins-banner-icon">
              <ShieldCheck size={55} />
            </div>

            <div>
              <h1>Administrateurs</h1>

              <p>
                Gérez les administrateurs et leurs accès à la plateforme.
              </p>
            </div>

            <div className="admins-banner-text">
              Sécurité et confiance !
            </div>

          </section>

          {/* STATISTIQUES */}

          <section className="admins-stats">

            <div className="admins-stat-card blue">
              <div className="admins-stat-icon">
                <Users size={32} />
              </div>

              <div>
                <h2>{stats.total}</h2>
                <p>Administrateurs</p>
              </div>
            </div>

            <div className="admins-stat-card green">
              <div className="admins-stat-icon">
                <ShieldCheck size={32} />
              </div>

              <div>
                <h2>{stats.actifs}</h2>
                <p>Actifs</p>
              </div>
            </div>

            <div className="admins-stat-card orange">
              <div className="admins-stat-icon">
                <Clock size={32} />
              </div>

              <div>
                <h2>{stats.attente}</h2>
                <p>En attente</p>
              </div>
            </div>

            <div className="admins-stat-card purple">
              <div className="admins-stat-icon">
                <Ban size={32} />
              </div>

              <div>
                <h2>{stats.suspendus}</h2>
                <p>Suspendus</p>
              </div>
            </div>

          </section>

          {/* FILTRES */}

          <section className="admins-toolbar">

            <button
              className="admins-add-button"
              onClick={openCreateModal}
            >
              <UserPlus size={19} />
              Ajouter un administrateur
            </button>

            <select
              value={filterStatut}
              onChange={(e) => {
                setFilterStatut(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
            >
              <option value="">Tous les statuts</option>
              <option value="actif">Actifs</option>
              <option value="attente">En attente</option>
              <option value="suspendu">Suspendus</option>
            </select>

            <select
              value={filterRole}
              onChange={(e) => {
                setFilterRole(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
            >
              <option value="">Tous les rôles</option>
              <option value="super_admin">Super Admin</option>
              <option value="admin">Administrateur</option>
              <option value="moderateur">Modérateur</option>
            </select>

            <div className="admins-search">
              <Search size={19} />

              <input
                type="text"
                placeholder="Rechercher un administrateur..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
              />
            </div>

            <button
              className="admins-refresh"
              onClick={fetchAdmins}
              disabled={loading}
            >
              <RefreshCw
                size={18}
                className={loading ? "admins-spin" : ""}
              />
              Actualiser
            </button>

          </section>

          {/* TABLEAU ET DETAILS */}

          <section className="admins-content">

            <div className="admins-table-container">

              <table className="admins-table">

                <thead>
                  <tr>
                    <th>#</th>
                    <th>Photo</th>
                    <th>Nom complet</th>
                    <th>Email</th>
                    <th>Rôle</th>
                    <th>Statut</th>
                    <th>Dernière connexion</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>

                  {loading ? (
                    <tr>
                      <td colSpan="8" className="admins-empty">
                        Chargement des administrateurs...
                      </td>
                    </tr>
                  ) : admins.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="admins-empty">
                        Aucun administrateur trouvé.
                      </td>
                    </tr>
                  ) : (
                    admins.map((admin, index) => (
                      <tr key={admin.id}>

                        <td>
                          {(pagination.page - 1) * 8 + index + 1}
                        </td>

                        <td>
                          <div className="admins-avatar">
                            {admin.photo ? (
                              <img
                                src={
                                  admin.photo.startsWith("http")
                                    ? admin.photo
                                    : `${API_ORIGIN}/${admin.photo.replace(
                                        /^\/+/,
                                        ""
                                      )}`
                                }
                                alt={admin.nom}
                              />
                            ) : (
                              <Users size={22} />
                            )}
                          </div>
                        </td>

                        <td className="admins-name">
                          {admin.nom}
                        </td>

                        <td>{admin.email}</td>

                        <td>
                          <span className={`admins-role ${admin.role}`}>
                            <ShieldCheck size={14} />
                            {getRoleLabel(admin.role)}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`admins-status ${getStatusClass(
                              admin.statut
                            )}`}
                          >
                            <span className="status-dot"></span>
                            {admin.statut}
                          </span>
                        </td>

                        <td>
                          {formatDate(admin.derniere_connexion)}
                        </td>

                        <td>
                          <div className="admins-actions">

                            <button
                              className="view"
                              title="Voir les détails"
                              onClick={() => handleView(admin)}
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              className="edit"
                              title="Modifier"
                              onClick={() => openEditModal(admin)}
                            >
                              <Edit size={17} />
                            </button>

                            <button
                              className="status"
                              title={
                                admin.statut === "actif"
                                  ? "Suspendre"
                                  : "Activer"
                              }
                              onClick={() => handleStatus(admin)}
                            >
                              {admin.statut === "actif" ? (
                                <Ban size={17} />
                              ) : (
                                <CheckCircle size={17} />
                              )}
                            </button>

                            <button
                              className="delete"
                              title="Supprimer"
                              onClick={() => handleDelete(admin)}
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

              {/* PAGINATION */}

              <div className="admins-pagination">

                <span>
                  Affichage de {admins.length} sur {pagination.total} administrateurs
                </span>

                <div>

                  <button
                    onClick={() => changePage(pagination.page - 1)}
                    disabled={pagination.page <= 1}
                  >
                    <ChevronLeft size={19} />
                  </button>

                  <span className="current-page">
                    {pagination.page}
                  </span>

                  <button
                    onClick={() => changePage(pagination.page + 1)}
                    disabled={pagination.page >= pagination.pages}
                  >
                    <ChevronRight size={19} />
                  </button>

                </div>

              </div>

            </div>

            {/* DETAILS */}

            {showDetails && selectedAdmin && (

              <aside className="admins-details">

                <div className="admins-details-header">
                  <h3>Détails de l'administrateur</h3>

                  <button
                    onClick={() => setShowDetails(false)}
                  >
                    <X size={19} />
                  </button>
                </div>

                <div className="admins-details-body">

                  <div className="admins-details-avatar">
                    <Users size={50} />
                  </div>

                  <h2>{selectedAdmin.nom}</h2>

                  <p>{getRoleLabel(selectedAdmin.role)}</p>

                  <span
                    className={`admins-status ${getStatusClass(
                      selectedAdmin.statut
                    )}`}
                  >
                    {selectedAdmin.statut}
                  </span>

                  <div className="admins-detail-info">

                    <p>
                      <Mail size={17} />
                      {selectedAdmin.email}
                    </p>

                    <p>
                      <Phone size={17} />
                      {selectedAdmin.telephone || "Non renseigné"}
                    </p>

                    <p>
                      <Calendar size={17} />
                      Créé le : {formatDate(selectedAdmin.created_at)}
                    </p>

                    <p>
                      <MapPin size={17} />
                      Tchad
                    </p>

                  </div>

                  <button
                    className="admins-detail-edit"
                    onClick={() => {
                      setShowDetails(false);
                      openEditModal(selectedAdmin);
                    }}
                  >
                    <Edit size={18} />
                    Modifier le profil
                  </button>

                </div>

              </aside>

            )}

          </section>

        </div>

      </main>

      {/* MODAL AJOUT / MODIFICATION */}

      {showModal && (

        <div
          className="admins-modal-overlay"
          onClick={() => setShowModal(false)}
        >

          <div
            className="admins-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="admins-modal-header">

              <h2>
                {editingId
                  ? "Modifier un administrateur"
                  : "Ajouter un administrateur"}
              </h2>

              <button onClick={() => setShowModal(false)}>
                <X size={22} />
              </button>

            </div>

            <form onSubmit={handleSubmit}>

              <div className="admins-form-grid">

                <div className="admins-form-group">
                  <label>Nom complet *</label>

                  <input
                    type="text"
                    name="nom"
                    value={form.nom}
                    onChange={handleChange}
                    placeholder="Nom complet"
                    required
                  />
                </div>

                <div className="admins-form-group">
                  <label>Adresse email *</label>

                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="exemple@email.com"
                    required
                  />
                </div>

                <div className="admins-form-group">
                  <label>Téléphone</label>

                  <input
                    type="text"
                    name="telephone"
                    value={form.telephone}
                    onChange={handleChange}
                    placeholder="+235..."
                  />
                </div>

                {!editingId && (
                  <div className="admins-form-group">
                    <label>Mot de passe *</label>

                    <input
                      type="password"
                      name="mot_de_passe"
                      value={form.mot_de_passe}
                      onChange={handleChange}
                      placeholder="Mot de passe"
                      minLength="8"
                      required
                    />
                  </div>
                )}

                <div className="admins-form-group">
                  <label>Rôle *</label>

                  <select
                    name="role"
                    value={form.role}
                    onChange={handleChange}
                  >
                    <option value="super_admin">Super Admin</option>
                    <option value="admin">Administrateur</option>
                    <option value="moderateur">Modérateur</option>
                  </select>
                </div>

                <div className="admins-form-group">
                  <label>Statut *</label>

                  <select
                    name="statut"
                    value={form.statut}
                    onChange={handleChange}
                  >
                    <option value="actif">Actif</option>
                    <option value="attente">En attente</option>
                    <option value="suspendu">Suspendu</option>
                  </select>
                </div>

              </div>

              <div className="admins-modal-footer">

                <button
                  type="button"
                  className="admins-cancel"
                  onClick={() => setShowModal(false)}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="admins-save"
                  disabled={saving}
                >
                  <Save size={18} />

                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "Enregistrer les modifications"
                    : "Créer l'administrateur"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}

export default Admins;

