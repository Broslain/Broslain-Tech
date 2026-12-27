import { useCallback, useEffect, useState } from "react";

import {
    Users,
    ShieldCheck,
    Clock,
    Ban,
    Search,
    RefreshCw,
    Plus,
    Eye,
    Pencil,
    Trash2,
    X,
    Mail,
    Phone,
    CalendarDays,
    Lock,
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";
import StatCard from "../../components/admin/StatCard";

import "./Administrateurs.css";

// ======================================================
// CONFIGURATION API
// ======================================================

const API_URL = "http://localhost:5000/api/admin/administrateurs";

const initialForm = {
    nom: "",
    prenom: "",
    email: "",
    telephone: "",
    mot_de_passe: "",
    statut: "actif",
};

// ======================================================
// RÉCUPÉRER LE TOKEN
// ======================================================

const getToken = () => {
    const token = localStorage.getItem("token");

    if (!token || token === "undefined" || token === "null") {
        return null;
    }

    return token;
};

// ======================================================
// REQUÊTES API
// ======================================================

const apiRequest = async (url, options = {}) => {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Session expirée. Veuillez vous reconnecter."
        );
    }

    const response = await fetch(url, {
        ...options,

        headers: {
            Accept: "application/json",

            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),

            ...options.headers,

            Authorization: `Bearer ${token}`,
        },
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        throw new Error(
            data.message || "Session expirée. Veuillez vous reconnecter."
        );
    }

    if (response.status === 403) {
        throw new Error(
            data.message || "Accès réservé aux administrateurs."
        );
    }

    if (!response.ok) {
        throw new Error(
            data.message || "Une erreur est survenue sur le serveur."
        );
    }

    return data;
};

// ======================================================
// EXTRAIRE LA LISTE DES ADMINISTRATEURS
// ======================================================

const extractAdministrateurs = (data) => {
    const candidates = [
        data?.administrateurs,
        data?.users,
        data?.data?.administrateurs,
        data?.data?.users,
        data?.data,
    ];

    // Chercher d'abord une liste non vide.
    const listeNonVide = candidates.find(
        (item) => Array.isArray(item) && item.length > 0
    );

    if (listeNonVide) {
        return listeNonVide;
    }

    // Sinon retourner une liste vide.
    return [];
};

// ======================================================
// COMPOSANT PRINCIPAL
// ======================================================

function Administrateurs() {

    // --------------------------------------------------
    // ÉTATS
    // --------------------------------------------------

    const [administrateurs, setAdministrateurs] = useState([]);

    const [stats, setStats] = useState({
        total: 0,
        actifs: 0,
        inactifs: 0,
        suspendus: 0,
    });

    const [pagination, setPagination] = useState({
        page: 1,
        pages: 1,
        total: 0,
    });

    const [form, setForm] = useState(initialForm);

    const [recherche, setRecherche] = useState("");

    const [statutFiltre, setStatutFiltre] = useState("");

    const [selectedAdmin, setSelectedAdmin] = useState(null);

    const [editingAdmin, setEditingAdmin] = useState(null);

    const [showForm, setShowForm] = useState(false);

    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState("");

    // ==================================================
    // CHARGEMENT DES ADMINISTRATEURS
    // ==================================================

    const fetchAdministrateurs = useCallback(async () => {

        try {
            setLoading(true);
            setError("");

            const token = getToken();

            if (!token) {
                throw new Error(
                    "Session expirée. Veuillez vous reconnecter."
                );
            }

            // Préparer les paramètres de recherche.
            const params = new URLSearchParams();

            params.append("page", String(pagination.page));
            params.append("limit", "10");
            params.append("search", recherche);
            params.append("statut", statutFiltre);

            const response = await fetch(
                `${API_URL}?${params.toString()}`,
                {
                    method: "GET",

                    headers: {
                        Accept: "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Erreur lors du chargement des administrateurs."
                );
            }

            console.log(
                "Réponse API administrateurs :",
                data
            );

            // ------------------------------------------
            // RÉCUPÉRER LA LISTE
            // ------------------------------------------

            const liste = extractAdministrateurs(data);

            console.log(
                "Liste des administrateurs :",
                liste
            );

            setAdministrateurs(liste);

            // ------------------------------------------
            // RÉCUPÉRER LES STATISTIQUES
            // ------------------------------------------

            if (data.stats) {
                setStats({
                    total: Number(
                        data.stats.total ??
                        data.pagination?.total ??
                        0
                    ),

                    actifs: Number(data.stats.actifs ?? 0),

                    inactifs: Number(data.stats.inactifs ?? 0),

                    suspendus: Number(data.stats.suspendus ?? 0),
                });
            } else {
                setStats((previous) => ({
                    ...previous,
                    total: Number(data.pagination?.total ?? 0),
                }));
            }

            // ------------------------------------------
            // RÉCUPÉRER LA PAGINATION
            // ------------------------------------------

            if (data.pagination) {
                setPagination((previous) => ({
                    ...previous,

                    page: Number(data.pagination.page || 1),

                    pages: Number(data.pagination.totalPages || 1),

                    total: Number(data.pagination.total || 0),
                }));
            }

        } catch (err) {

            console.error(
                "Erreur chargement administrateurs :",
                err
            );

            setError(
                err.message ||
                "Impossible de charger les administrateurs."
            );

            setAdministrateurs([]);

        } finally {
            setLoading(false);
        }

    }, [
        pagination.page,
        recherche,
        statutFiltre,
    ]);

    // ==================================================
    // CHARGEMENT INITIAL ET ACTUALISATION
    // ==================================================

    useEffect(() => {
        fetchAdministrateurs();
    }, [fetchAdministrateurs]);

    // ==================================================
    // FORMULAIRE
    // ==================================================

    const handleChange = (e) => {

        const { name, value } = e.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    // ==================================================
    // OUVRIR FORMULAIRE DE CRÉATION
    // ==================================================

    const openCreate = () => {

        setEditingAdmin(null);

        setForm(initialForm);

        setShowForm(true);
    };

    // ==================================================
    // OUVRIR FORMULAIRE DE MODIFICATION
    // ==================================================

    const openEdit = (admin) => {

        setEditingAdmin(admin);

        setForm({
            nom: admin.nom || "",

            prenom: admin.prenom || "",

            email: admin.email || "",

            telephone: admin.telephone || "",

            mot_de_passe: "",

            statut: admin.statut || "actif",
        });

        setShowForm(true);
    };

    // ==================================================
    // AJOUTER / MODIFIER UN ADMINISTRATEUR
    // ==================================================

    const handleSubmit = async (e) => {

        e.preventDefault();

        try {

            const isEditing = Boolean(editingAdmin);

            const payload = {
                nom: form.nom.trim(),

                prenom: form.prenom.trim(),

                email: form.email.trim(),

                telephone: form.telephone.trim(),

                role: "admin",

                statut: form.statut,
            };

            // ------------------------------------------
            // VALIDATION DU MOT DE PASSE
            // ------------------------------------------

            if (!isEditing) {

                if (form.mot_de_passe.length < 8) {
                    throw new Error(
                        "Le mot de passe doit contenir au moins 8 caractères."
                    );
                }

                payload.password = form.mot_de_passe;
            }

            // ------------------------------------------
            // ENVOI API
            // ------------------------------------------

            const data = await apiRequest(
                isEditing
                    ? `${API_URL}/${editingAdmin.id}`
                    : API_URL,

                {
                    method: isEditing ? "PUT" : "POST",

                    body: JSON.stringify(payload),
                }
            );

            alert(
                data.message ||
                "Opération effectuée avec succès."
            );

            // ------------------------------------------
            // FERMER LE FORMULAIRE
            // ------------------------------------------

            setShowForm(false);

            setEditingAdmin(null);

            setForm(initialForm);

            // ------------------------------------------
            // ACTUALISER LA LISTE
            // ------------------------------------------

            await fetchAdministrateurs();

        } catch (err) {

            console.error(
                "Erreur formulaire :",
                err
            );

            alert(err.message);
        }
    };

    // ==================================================
    // CHANGER LE STATUT
    // ==================================================

    const changeStatus = async (admin) => {

        const nouveauStatut =
            admin.statut === "actif"
                ? "suspendu"
                : "actif";

        const confirmation = window.confirm(
            `Voulez-vous vraiment ${
                nouveauStatut === "actif"
                    ? "activer"
                    : "suspendre"
            } ${admin.nom} ${admin.prenom || ""} ?`
        );

        if (!confirmation) return;

        try {

            const data = await apiRequest(
                `${API_URL}/${admin.id}/statut`,

                {
                    method: "PATCH",

                    body: JSON.stringify({
                        statut: nouveauStatut,
                    }),
                }
            );

            alert(
                data.message ||
                "Statut modifié avec succès."
            );

            await fetchAdministrateurs();

        } catch (err) {

            console.error(
                "Erreur modification statut :",
                err
            );

            alert(err.message);
        }
    };

    // ==================================================
    // SUPPRIMER UN ADMINISTRATEUR
    // ==================================================

    const deleteAdmin = async (admin) => {

        const confirmation = window.confirm(
            `Voulez-vous supprimer définitivement ${admin.nom} ${admin.prenom || ""} ?`
        );

        if (!confirmation) return;

        try {

            const data = await apiRequest(
                `${API_URL}/${admin.id}`,

                {
                    method: "DELETE",
                }
            );

            alert(
                data.message ||
                "Administrateur supprimé."
            );

            setSelectedAdmin(null);

            await fetchAdministrateurs();

        } catch (err) {

            console.error(
                "Erreur suppression :",
                err
            );

            alert(err.message);
        }
    };

    // ==================================================
    // FORMATER LES DATES
    // ==================================================

    const formatDate = (date) => {

        if (!date) {
            return "Non disponible";
        }

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Non disponible";
        }

        return parsedDate.toLocaleString("fr-FR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    // ==================================================
    // CLASSE CSS DU STATUT
    // ==================================================

    const getStatusClass = (status) => {

        if (status === "actif") {
            return "actif";
        }

        if (status === "inactif") {
            return "attente";
        }

        return "bloque";
    };

    // ==================================================
    // LIBELLÉ DU STATUT
    // ==================================================

    const getStatusLabel = (status) => {

        if (status === "actif") {
            return "Actif";
        }

        if (status === "inactif") {
            return "Inactif";
        }

        if (status === "suspendu") {
            return "Suspendu";
        }

        return "Inconnu";
    };

    // ==================================================
    // RÉINITIALISER LE FORMULAIRE
    // ==================================================

    const closeForm = () => {

        setShowForm(false);

        setEditingAdmin(null);

        setForm(initialForm);
    };

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (

        <div className="admin-layout">

            {/* SIDEBAR */}

            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <main className="admin-main">

                {/* HEADER */}

                <AdminHeader
                    title="Gestion des administrateurs"
                    onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
                    notificationCount={0}
                />

                <div className="administrateurs-page">

                    {/* ==================================
                        BANNIÈRE
                    ================================== */}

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

                        <div className="admins-banner-decoration">
                            Sécurité et confiance !
                        </div>

                    </section>

                    {/* ==================================
                        ERREUR
                    ================================== */}

                    {error && (

                        <div className="admins-error">

                            {error}

                            <button onClick={fetchAdministrateurs}>
                                Réessayer
                            </button>

                        </div>

                    )}

                    {/* ==================================
                        STATISTIQUES
                    ================================== */}

                    <section className="admins-stats">

                        <StatCard
                            title="Administrateurs"
                            value={stats.total}
                            icon={Users}
                            color="blue"
                            description="Total enregistré"
                        />

                        <StatCard
                            title="Actifs"
                            value={stats.actifs}
                            icon={ShieldCheck}
                            color="green"
                            description="Comptes actifs"
                        />

                        <StatCard
                            title="Inactifs"
                            value={stats.inactifs}
                            icon={Clock}
                            color="orange"
                            description="Comptes désactivés"
                        />

                        <StatCard
                            title="Suspendus"
                            value={stats.suspendus}
                            icon={Ban}
                            color="purple"
                            description="Comptes suspendus"
                        />

                    </section>

                    {/* ==================================
                        FILTRES ET RECHERCHE
                    ================================== */}

                    <section className="admins-toolbar">

                        <button
                            className="admins-add-button"
                            onClick={openCreate}
                        >
                            <Plus size={19} />

                            Ajouter un administrateur
                        </button>

                        <select
                            value={statutFiltre}
                            onChange={(e) => {

                                setPagination((previous) => ({
                                    ...previous,
                                    page: 1,
                                }));

                                setStatutFiltre(e.target.value);
                            }}
                        >

                            <option value="">
                                Tous les statuts
                            </option>

                            <option value="actif">
                                Actifs
                            </option>

                            <option value="inactif">
                                Inactifs
                            </option>

                            <option value="suspendu">
                                Suspendus
                            </option>

                        </select>

                        <div className="admins-search">

                            <Search size={20} />

                            <input
                                type="text"
                                placeholder="Rechercher un nom ou un email..."
                                value={recherche}
                                onChange={(e) => {

                                    setPagination((previous) => ({
                                        ...previous,
                                        page: 1,
                                    }));

                                    setRecherche(e.target.value);
                                }}
                            />

                        </div>

                        <button
                            className="admins-refresh-button"
                            onClick={fetchAdministrateurs}
                            disabled={loading}
                        >

                            <RefreshCw
                                size={18}
                                className={
                                    loading ? "admins-spin" : ""
                                }
                            />

                            Actualiser

                        </button>

                    </section>

                    {/* ==================================
                        TABLEAU DES ADMINISTRATEURS
                    ================================== */}

                    <section className="admins-table-container">

                        <div className="admins-table-title">

                            <h2>
                                Liste des administrateurs
                            </h2>

                            <span>
                                {pagination.total} administrateur(s)
                            </span>

                        </div>

                        <div className="admins-table-scroll">

                            <table className="admins-table">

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

                                    {/* CHARGEMENT */}

                                    {loading ? (

                                        <tr>
                                            <td colSpan="9" className="admins-empty">
                                                Chargement des administrateurs...
                                            </td>
                                        </tr>

                                    ) : administrateurs.length === 0 ? (

                                        /* AUCUN ADMINISTRATEUR */

                                        <tr>
                                            <td colSpan="9" className="admins-empty">
                                                Aucun administrateur trouvé.
                                            </td>
                                        </tr>

                                    ) : (

                                        /* LISTE DES ADMINISTRATEURS */

                                        administrateurs.map((admin, index) => (

                                            <tr key={admin.id}>

                                                <td>
                                                    {(pagination.page - 1) * 10 + index + 1}
                                                </td>

                                                {/* PHOTO */}

                                                <td>

                                                    <div className="admin-avatar">

                                                        {admin.photo ? (

                                                            <img
                                                                src={admin.photo}
                                                                alt={admin.nom}
                                                            />

                                                        ) : (

                                                            (admin.nom || "A")
                                                                .charAt(0)
                                                                .toUpperCase()

                                                        )}

                                                    </div>

                                                </td>

                                                {/* NOM */}

                                                <td className="admin-name">

                                                    {admin.nom} {admin.prenom}

                                                </td>

                                                {/* EMAIL */}

                                                <td>
                                                    {admin.email}
                                                </td>

                                                {/* TÉLÉPHONE */}

                                                <td>
                                                    {admin.telephone || "Non renseigné"}
                                                </td>

                                                {/* RÔLE */}

                                                <td>

                                                    <span className="admin-role">

                                                        <ShieldCheck size={15} />

                                                        Administrateur

                                                    </span>

                                                </td>

                                                {/* STATUT */}

                                                <td>

                                                    <span
                                                        className={`admin-status ${getStatusClass(
                                                            admin.statut
                                                        )}`}
                                                    >
                                                        {getStatusLabel(admin.statut)}
                                                    </span>

                                                </td>

                                                {/* DATE */}

                                                <td>
                                                    {formatDate(admin.created_at)}
                                                </td>

                                                {/* ACTIONS */}

                                                <td>

                                                    <div className="admin-actions">

                                                        {/* VOIR */}

                                                        <button
                                                            className="action-view"
                                                            title="Voir"
                                                            onClick={() => setSelectedAdmin(admin)}
                                                        >
                                                            <Eye size={17} />
                                                        </button>

                                                        {/* MODIFIER */}

                                                        <button
                                                            className="action-edit"
                                                            title="Modifier"
                                                            onClick={() => openEdit(admin)}
                                                        >
                                                            <Pencil size={17} />
                                                        </button>

                                                        {/* ACTIVER / SUSPENDRE */}

                                                        <button
                                                            className={
                                                                admin.statut === "actif"
                                                                    ? "action-delete"
                                                                    : "action-activate"
                                                            }
                                                            title={
                                                                admin.statut === "actif"
                                                                    ? "Suspendre"
                                                                    : "Activer"
                                                            }
                                                            onClick={() => changeStatus(admin)}
                                                        >

                                                            {admin.statut === "actif" ? (
                                                                <Ban size={17} />
                                                            ) : (
                                                                <ShieldCheck size={17} />
                                                            )}

                                                        </button>

                                                        {/* SUPPRIMER */}

                                                        <button
                                                            className="action-delete"
                                                            title="Supprimer"
                                                            onClick={() => deleteAdmin(admin)}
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

                        {/* ==================================
                            PAGINATION
                        ================================== */}

                        <div className="admins-pagination">

                            <span>
                                Affichage de {administrateurs.length} sur{" "}
                                {pagination.total} administrateurs
                            </span>

                            <div>

                                <button
                                    disabled={
                                        pagination.page <= 1 || loading
                                    }
                                    onClick={() =>
                                        setPagination((previous) => ({
                                            ...previous,
                                            page: previous.page - 1,
                                        }))
                                    }
                                >
                                    «
                                </button>

                                <strong>
                                    {pagination.page} / {pagination.pages}
                                </strong>

                                <button
                                    disabled={
                                        pagination.page >= pagination.pages ||
                                        loading
                                    }
                                    onClick={() =>
                                        setPagination((previous) => ({
                                            ...previous,
                                            page: previous.page + 1,
                                        }))
                                    }
                                >
                                    »
                                </button>

                            </div>

                        </div>

                    </section>

                    {/* ==================================
                        MODAL AJOUT / MODIFICATION
                    ================================== */}

                    {showForm && (

                        <div className="admins-modal-overlay">

                            <div className="admins-modal">

                                <div className="admins-modal-header">

                                    <h2>
                                        {editingAdmin
                                            ? "Modifier l'administrateur"
                                            : "Ajouter un administrateur"}
                                    </h2>

                                    <button
                                        type="button"
                                        onClick={closeForm}
                                    >
                                        <X />
                                    </button>

                                </div>

                                <form onSubmit={handleSubmit}>

                                    <label>
                                        Nom *
                                    </label>

                                    <input
                                        name="nom"
                                        value={form.nom}
                                        onChange={handleChange}
                                        placeholder="Nom"
                                        required
                                    />

                                    <label>
                                        Prénom
                                    </label>

                                    <input
                                        name="prenom"
                                        value={form.prenom}
                                        onChange={handleChange}
                                        placeholder="Prénom"
                                    />

                                    <label>
                                        Adresse email *
                                    </label>

                                    <input
                                        type="email"
                                        name="email"
                                        value={form.email}
                                        onChange={handleChange}
                                        placeholder="exemple@broslain.tech"
                                        required
                                    />

                                    <label>
                                        Téléphone
                                    </label>

                                    <input
                                        name="telephone"
                                        value={form.telephone}
                                        onChange={handleChange}
                                        placeholder="+235..."
                                    />

                                    {/* MOT DE PASSE À LA CRÉATION */}

                                    {!editingAdmin && (

                                        <>
                                            <label>
                                                Mot de passe *
                                            </label>

                                            <input
                                                type="password"
                                                name="mot_de_passe"
                                                value={form.mot_de_passe}
                                                onChange={handleChange}
                                                placeholder="Minimum 8 caractères"
                                                minLength="8"
                                                required
                                            />
                                        </>

                                    )}

                                    {/* STATUT À LA MODIFICATION */}

                                    {editingAdmin && (

                                        <>
                                            <label>
                                                Statut
                                            </label>

                                            <select
                                                name="statut"
                                                value={form.statut}
                                                onChange={handleChange}
                                            >

                                                <option value="actif">
                                                    Actif
                                                </option>

                                                <option value="inactif">
                                                    Inactif
                                                </option>

                                                <option value="suspendu">
                                                    Suspendu
                                                </option>

                                            </select>
                                        </>

                                    )}

                                    {/* BOUTONS */}

                                    <div className="admins-form-actions">

                                        <button
                                            type="button"
                                            onClick={closeForm}
                                        >
                                            Annuler
                                        </button>

                                        <button type="submit">

                                            {editingAdmin
                                                ? "Enregistrer les modifications"
                                                : "Créer l'administrateur"}

                                        </button>

                                    </div>

                                </form>

                            </div>

                        </div>

                    )}

                    {/* ==================================
                        MODAL DÉTAILS
                    ================================== */}

                    {selectedAdmin && (

                        <div className="admins-modal-overlay">

                            <div className="admins-detail-modal">

                                <div className="admins-modal-header">

                                    <h2>
                                        Détails de l'administrateur
                                    </h2>

                                    <button
                                        type="button"
                                        onClick={() => setSelectedAdmin(null)}
                                    >
                                        <X />
                                    </button>

                                </div>

                                <div className="admins-detail-content">

                                    <div className="admins-detail-avatar">

                                        {(selectedAdmin.nom || "A")
                                            .charAt(0)
                                            .toUpperCase()}

                                    </div>

                                    <h3>
                                        {selectedAdmin.nom} {selectedAdmin.prenom}
                                    </h3>

                                    <span className="admin-role">

                                        <ShieldCheck size={16} />

                                        Administrateur

                                    </span>

                                    <div className="admins-detail-line">

                                        <Mail size={18} />

                                        {selectedAdmin.email}

                                    </div>

                                    <div className="admins-detail-line">

                                        <Phone size={18} />

                                        {selectedAdmin.telephone || "Non renseigné"}

                                    </div>

                                    <div className="admins-detail-line">

                                        <CalendarDays size={18} />

                                        Inscrit le {formatDate(selectedAdmin.created_at)}

                                    </div>

                                    <div className="admins-detail-line">

                                        <Lock size={18} />

                                        Statut : {getStatusLabel(selectedAdmin.statut)}

                                    </div>

                                    <button
                                        className="admins-detail-edit"
                                        onClick={() => {

                                            const admin = selectedAdmin;

                                            setSelectedAdmin(null);

                                            openEdit(admin);

                                        }}
                                    >

                                        <Pencil size={17} />

                                        Modifier le profil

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

export default Administrateurs;