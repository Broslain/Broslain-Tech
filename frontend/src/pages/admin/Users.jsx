import { useState, useEffect, useCallback } from "react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";
import StatCard from "../../components/admin/StatCard";

import {
  Users,
  User,
  UserPlus,
  Search,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  CheckCircle,
  Clock,
  Ban,
  Shield,
  GraduationCap,
  ShoppingCart,
  X,
  Phone,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Save,
  AlertCircle,
} from "lucide-react";

import { API_URL, API_ORIGIN } from "../../config/api";

import "./Users.css";

// =====================================
// CONFIGURATION API
// =====================================

const USERS_API = `${API_URL}/admin/users`;

const SERVER_URL = API_ORIGIN;

const initialForm = {
  nom: "",
  email: "",
  telephone: "",
  role: "utilisateur",
  statut: "actif",
  mot_de_passe: "",
};

const UsersPage = () => {
  // =====================================
  // ÉTATS
  // =====================================

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [users, setUsers] = useState([]);

  const [stats, setStats] = useState({
    total: 0,
    actifs: 0,
    attente: 0,
    bloques: 0,
  });

  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  const [page, setPage] = useState(1);
  const [limit] = useState(8);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState("create");

  const [selectedUser, setSelectedUser] = useState(null);

  const [form, setForm] = useState(initialForm);

  // =====================================
  // AUTHENTIFICATION
  // =====================================

  const getHeaders = () => {
    const token = localStorage.getItem("adminToken");

    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  };

  // =====================================
  // URL DES PHOTOS
  // =====================================

  const getPhotoUrl = (photo) => {
    if (!photo) return "";

    if (/^https?:\/\//i.test(photo)) {
      return photo;
    }

    if (photo.startsWith("/")) {
      return `${SERVER_URL}${photo}`;
    }

    return `${SERVER_URL}/uploads/${photo}`;
  };

  // =====================================
  // CHARGER LES UTILISATEURS
  // =====================================

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        recherche: search,
        role: roleFilter,
        statut: statusFilter,
      });

      const response = await fetch(
        `${USERS_API}?${params.toString()}`,
        {
          method: "GET",
          headers: getHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Erreur de chargement des utilisateurs."
        );
      }

      setUsers(data.users || []);

      setStats({
        total: Number(data.stats?.total || 0),
        actifs: Number(data.stats?.actifs || 0),
        attente: Number(data.stats?.attente || 0),
        bloques: Number(data.stats?.bloques || 0),
      });

      setPagination({
        page: Number(data.pagination?.page || 1),
        pages: Math.max(1, Number(data.pagination?.pages || 1)),
        total: Number(data.pagination?.total || 0),
      });

    } catch (err) {
      console.error("Erreur utilisateurs :", err);
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }, [page, limit, search, roleFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchUsers, 300);

    return () => clearTimeout(timer);
  }, [fetchUsers]);

  // =====================================
  // CHANGEMENT DES CHAMPS
  // =====================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // =====================================
  // OUVRIR MODAL AJOUT
  // =====================================

  const openCreateModal = () => {
    setModalMode("create");
    setSelectedUser(null);
    setForm(initialForm);
    setShowModal(true);
  };

  // =====================================
  // OUVRIR MODAL MODIFICATION
  // =====================================

  const openEditModal = (user) => {
    setModalMode("edit");
    setSelectedUser(user);

    setForm({
      nom: user.nom || "",
      email: user.email || "",
      telephone: user.telephone || "",
      role: user.role || "utilisateur",
      statut: user.statut || "actif",
      mot_de_passe: "",
    });

    setShowModal(true);
  };

  // =====================================
  // OUVRIR MODAL DÉTAILS
  // =====================================

  const openDetails = (user) => {
    setModalMode("details");
    setSelectedUser(user);
    setShowModal(true);
  };

  // =====================================
  // AJOUTER / MODIFIER UTILISATEUR
  // =====================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.nom.trim() || !form.email.trim()) {
      alert("Veuillez remplir le nom et l'adresse email.");
      return;
    }

    if (modalMode === "create" && !form.mot_de_passe) {
      alert("Veuillez saisir un mot de passe.");
      return;
    }

    setSaving(true);

    try {
      const isEdit = modalMode === "edit";

      const url = isEdit
        ? `${USERS_API}/${selectedUser.id}`
        : USERS_API;

      const response = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: getHeaders(),
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Impossible d'enregistrer l'utilisateur."
        );
      }

      alert(data.message || "Opération effectuée avec succès.");

      setShowModal(false);
      setForm(initialForm);

      await fetchUsers();

    } catch (err) {
      console.error(err);
      alert(err.message);

    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // CHANGER LE STATUT
  // =====================================

  const updateStatus = async (user) => {
    const nouveauStatut =
      user.statut === "bloque" ? "actif" : "bloque";

    const confirmation = window.confirm(
      `Voulez-vous ${
        nouveauStatut === "bloque" ? "bloquer" : "activer"
      } cet utilisateur ?`
    );

    if (!confirmation) return;

    try {
      const response = await fetch(
        `${USERS_API}/${user.id}/statut`,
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
        throw new Error(data.message || "Erreur de modification.");
      }

      await fetchUsers();

    } catch (err) {
      alert(err.message);
    }
  };

  // =====================================
  // SUPPRIMER UTILISATEUR
  // =====================================

  const deleteUser = async (user) => {
    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer ${user.nom} ?`
    );

    if (!confirmation) return;

    try {
      const response = await fetch(
        `${USERS_API}/${user.id}`,
        {
          method: "DELETE",
          headers: getHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Erreur de suppression.");
      }

      alert("Utilisateur supprimé avec succès.");

      await fetchUsers();

    } catch (err) {
      alert(err.message);
    }
  };

  // =====================================
  // FORMATAGE DATE
  // =====================================

  const formatDate = (date) => {
    if (!date) return "-";

    const value = new Date(date);

    if (Number.isNaN(value.getTime())) return "-";

    return value.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // =====================================
  // LABEL RÔLE
  // =====================================

  const roleLabel = (role) => {
    const roles = {
      admin: "Administrateur",
      utilisateur: "Utilisateur",
      formateur: "Formateur",
      vendeur: "Vendeur",
    };

    return roles[role] || role;
  };

  // =====================================
  // ICÔNE RÔLE
  // =====================================

  const RoleIcon = ({ role }) => {
    if (role === "admin") return <Shield size={16} />;
    if (role === "formateur") return <GraduationCap size={16} />;
    if (role === "vendeur") return <ShoppingCart size={16} />;

    return <User size={16} />;
  };

  // =====================================
  // PAGINATION
  // =====================================

  const changePage = (newPage) => {
    if (newPage < 1 || newPage > pagination.pages) return;

    setPage(newPage);
  };

  // =====================================
  // AFFICHAGE
  // =====================================

  return (
    <div className="admin-layout">

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="admin-main">

        <AdminHeader
          title="Gestion des utilisateurs"
          onToggleSidebar={() =>
            setSidebarOpen((previous) => !previous)
          }
          notificationCount={stats.attente}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />

        <div className="users-page">

          {/* BANNIÈRE */}

          <section className="users-banner">

            <div className="users-banner-icon">
              <Users size={58} />
            </div>

            <div>
              <h1>Gestion des utilisateurs</h1>

              <p>
                Consultez, gérez et administrez les utilisateurs
                de votre plateforme.
              </p>
            </div>

            <Users className="users-banner-decoration" size={130} />

          </section>

          {/* ERREUR */}

          {error && (
            <div className="users-error">
              <AlertCircle size={20} />
              <span>{error}</span>
              <button onClick={fetchUsers}>Réessayer</button>
            </div>
          )}

          {/* STATISTIQUES */}

          <section className="users-stats">

            <StatCard
              title="Total utilisateurs"
              value={stats.total}
              icon={Users}
              color="blue"
              description="Tous les utilisateurs"
              loading={loading}
            />

            <StatCard
              title="Utilisateurs actifs"
              value={stats.actifs}
              icon={CheckCircle}
              color="green"
              description="Comptes actifs"
              loading={loading}
            />

            <StatCard
              title="Utilisateurs en attente"
              value={stats.attente}
              icon={Clock}
              color="orange"
              description="À vérifier"
              loading={loading}
            />

            <StatCard
              title="Utilisateurs bloqués"
              value={stats.bloques}
              icon={Ban}
              color="purple"
              description="Comptes bloqués"
              loading={loading}
            />

          </section>

          {/* OUTILS */}

          <section className="users-toolbar">

            <button
              className="users-add-button"
              onClick={openCreateModal}
            >
              <UserPlus size={20} />
              Ajouter un utilisateur
            </button>

            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tous les rôles</option>
              <option value="admin">Administrateur</option>
              <option value="utilisateur">Utilisateur</option>
              <option value="formateur">Formateur</option>
              <option value="vendeur">Vendeur</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tous les statuts</option>
              <option value="actif">Actif</option>
              <option value="attente">En attente</option>
              <option value="bloque">Bloqué</option>
            </select>

            <div className="users-search">
              <Search size={20} />

              <input
                type="search"
                placeholder="Rechercher par nom, email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <button
              className="users-refresh"
              onClick={fetchUsers}
              disabled={loading}
            >
              <RefreshCw size={18} />
              Actualiser
            </button>

          </section>

          {/* TABLEAU */}

          <section className="users-table-card">

            <div className="users-table-scroll">

              <table className="users-table">

                <thead>
                  <tr>
                    <th>#</th>
                    <th>Photo</th>
                    <th>Nom complet</th>
                    <th>Email</th>
                    <th>Téléphone</th>
                    <th>Rôle</th>
                    <th>Statut</th>
                    <th>Inscription</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>

                  {loading && (
                    <tr>
                      <td colSpan="9" className="users-empty">
                        Chargement des utilisateurs...
                      </td>
                    </tr>
                  )}

                  {!loading && users.length === 0 && (
                    <tr>
                      <td colSpan="9" className="users-empty">
                        Aucun utilisateur trouvé.
                      </td>
                    </tr>
                  )}

                  {!loading && users.map((user, index) => (

                    <tr key={user.id}>

                      <td>
                        {(page - 1) * limit + index + 1}
                      </td>

                      <td>
                        <div className="users-avatar">
                          {user.photo ? (
                            <img
                              src={getPhotoUrl(user.photo)}
                              alt={user.nom}
                            />
                          ) : (
                            <User size={23} />
                          )}
                        </div>
                      </td>

                      <td className="users-name">
                        {user.nom}
                      </td>

                      <td>{user.email}</td>

                      <td>{user.telephone || "-"}</td>

                      <td>
                        <span className={`users-role role-${user.role}`}>
                          <RoleIcon role={user.role} />
                          {roleLabel(user.role)}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`users-status status-${user.statut}`}
                        >
                          <span />
                          {user.statut === "bloque"
                            ? "Bloqué"
                            : user.statut === "attente"
                              ? "En attente"
                              : "Actif"}
                        </span>
                      </td>

                      <td>{formatDate(user.created_at)}</td>

                      <td>

                        <div className="users-actions">

                          <button
                            className="users-action-view"
                            title="Voir"
                            onClick={() => openDetails(user)}
                          >
                            <Eye size={17} />
                          </button>

                          <button
                            className="users-action-edit"
                            title="Modifier"
                            onClick={() => openEditModal(user)}
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            className="users-action-delete"
                            title="Supprimer"
                            onClick={() => deleteUser(user)}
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

            <div className="users-pagination">

              <span>
                Affichage de {users.length ? (page - 1) * limit + 1 : 0}
                {" "}à {(page - 1) * limit + users.length}
                {" "}sur {pagination.total} utilisateurs
              </span>

              <div>

                <button
                  disabled={page <= 1 || loading}
                  onClick={() => changePage(page - 1)}
                >
                  <ChevronLeft size={19} />
                </button>

                <span className="users-current-page">
                  {page}
                </span>

                <button
                  disabled={page >= pagination.pages || loading}
                  onClick={() => changePage(page + 1)}
                >
                  <ChevronRight size={19} />
                </button>

              </div>

            </div>

          </section>

        </div>

      </main>

      {/* MODAL */}

      {showModal && (

        <div
          className="users-modal-overlay"
          onClick={() => setShowModal(false)}
        >

          <div
            className="users-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="users-modal-header">

              <h2>
                {modalMode === "create"
                  ? "Ajouter un utilisateur"
                  : modalMode === "edit"
                    ? "Modifier un utilisateur"
                    : "Détails de l'utilisateur"}
              </h2>

              <button onClick={() => setShowModal(false)}>
                <X size={22} />
              </button>

            </div>

            {modalMode === "details" && selectedUser ? (

              <div className="users-details">

                <div className="users-details-avatar">
                  {selectedUser.photo ? (
                    <img
                      src={getPhotoUrl(selectedUser.photo)}
                      alt={selectedUser.nom}
                    />
                  ) : (
                    <User size={35} />
                  )}
                </div>

                <h3>{selectedUser.nom}</h3>

                <p>{selectedUser.email}</p>

                <div>
                  <Phone size={17} />
                  {selectedUser.telephone || "Non renseigné"}
                </div>

                <div>
                  <Shield size={17} />
                  {roleLabel(selectedUser.role)}
                </div>

                <div>
                  <Calendar size={17} />
                  {formatDate(selectedUser.created_at)}
                </div>

              </div>

            ) : (

              <form
                className="users-form"
                onSubmit={handleSubmit}
              >

                <label>Nom complet *</label>

                <input
                  type="text"
                  name="nom"
                  value={form.nom}
                  onChange={handleChange}
                  placeholder="Nom complet"
                  required
                />

                <label>Adresse email *</label>

                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="exemple@email.com"
                  required
                />

                <label>Téléphone</label>

                <input
                  type="tel"
                  name="telephone"
                  value={form.telephone}
                  onChange={handleChange}
                  placeholder="+235..."
                />

                <label>Rôle</label>

                <select
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                >
                  <option value="utilisateur">Utilisateur</option>
                  <option value="admin">Administrateur</option>
                  <option value="formateur">Formateur</option>
                  <option value="vendeur">Vendeur</option>
                </select>

                <label>Statut</label>

                <select
                  name="statut"
                  value={form.statut}
                  onChange={handleChange}
                >
                  <option value="actif">Actif</option>
                  <option value="attente">En attente</option>
                  <option value="bloque">Bloqué</option>
                </select>

                {modalMode === "create" && (
                  <>
                    <label>Mot de passe *</label>

                    <input
                      type="password"
                      name="mot_de_passe"
                      value={form.mot_de_passe}
                      onChange={handleChange}
                      placeholder="Mot de passe"
                      required
                    />
                  </>
                )}

                <button
                  type="submit"
                  className="users-save-button"
                  disabled={saving}
                >
                  <Save size={18} />
                  {saving ? "Enregistrement..." : "Enregistrer"}
                </button>

              </form>

            )}

            {modalMode === "details" && (
              <div className="users-modal-footer">
                <button onClick={() => setShowModal(false)}>
                  Fermer
                </button>

                <button
                  onClick={() => openEditModal(selectedUser)}
                >
                  <Pencil size={17} />
                  Modifier
                </button>
              </div>
            )}

          </div>

        </div>

      )}

    </div>
  );
};

export default UsersPage;

