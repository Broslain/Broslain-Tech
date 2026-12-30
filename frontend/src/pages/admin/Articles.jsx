import { useEffect, useState, useCallback } from "react";

import {
    FileText,
    CheckCircle,
    Clock,
    FileEdit,
    Plus,
    Search,
    RefreshCw,
    Eye,
    Pencil,
    Trash2,
    X,
    Save,
    Image as ImageIcon,
    Upload,
    Trash,
} from "lucide-react";

import { API_ORIGIN } from "../../config/api";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";
import StatCard from "../../components/admin/StatCard";

import "./Articles.css";

const API_URL = `${API_ORIGIN}/api/admin/articles`;
const SERVER_URL = API_ORIGIN;

const initialForm = {
    titre: "",
    description: "",
    contenu: "",
    categorie: "",
    image: "",
    statut: "brouillon",
};

function Articles() {
    const [articles, setArticles] = useState([]);

    const [stats, setStats] = useState({
        total: 0,
        publies: 0,
        planifies: 0,
        brouillons: 0,
    });

    const [pagination, setPagination] = useState({
        page: 1,
        pages: 1,
        total: 0,
    });

    const [search, setSearch] = useState("");
    const [categorie, setCategorie] = useState("");
    const [statut, setStatut] = useState("");

    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [selectedArticle, setSelectedArticle] = useState(null);

    const [form, setForm] = useState(initialForm);

    // Fichier image sélectionné
    const [imageFile, setImageFile] = useState(null);

    // Aperçu de l'image
    const [imagePreview, setImagePreview] = useState("");

    const [sidebarOpen, setSidebarOpen] = useState(false);

    // ====================================
    // AUTHENTIFICATION
    // ====================================

    const getHeaders = () => {
        const token = localStorage.getItem("adminToken");

        if (!token) {
            throw new Error("Session expirée. Veuillez vous reconnecter.");
        }

        // Ne pas ajouter Content-Type ici :
        // FormData doit définir automatiquement son boundary.
        return {
            Authorization: `Bearer ${token}`,
        };
    };

    // ====================================
    // URL IMAGE
    // ====================================

    const getImageUrl = (image) => {
        if (!image) return "";

        if (
            image.startsWith("http://") ||
            image.startsWith("https://") ||
            image.startsWith("blob:")
        ) {
            return image;
        }

        return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
    };

    // ====================================
    // CHARGEMENT DES ARTICLES
    // ====================================

    const fetchArticles = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const params = new URLSearchParams({
                page: String(page),
                limit: "8",
                recherche: search,
                categorie,
                statut,
            });

            const response = await fetch(
                `${API_URL}?${params.toString()}`,
                {
                    headers: getHeaders(),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Erreur de chargement.");
            }

            setArticles(data.articles || []);

            setStats(data.stats || {
                total: 0,
                publies: 0,
                planifies: 0,
                brouillons: 0,
            });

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
    }, [page, search, categorie, statut]);

    useEffect(() => {
        fetchArticles();
    }, [fetchArticles]);

    // ====================================
    // FORMULAIRE
    // ====================================

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    // ====================================
    // SÉLECTION IMAGE
    // ====================================

    const handleImageChange = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/jpg",
        ];

        if (!allowedTypes.includes(file.type)) {
            alert("Format invalide. Choisissez JPG, PNG ou WEBP.");
            e.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert("L'image ne doit pas dépasser 5 Mo.");
            e.target.value = "";
            return;
        }

        setImageFile(file);

        const preview = URL.createObjectURL(file);

        setImagePreview(preview);
    };

    // ====================================
    // SUPPRIMER L'IMAGE DE L'APERÇU
    // ====================================

    const removeImage = () => {
        setImageFile(null);
        setImagePreview("");

        setForm((prev) => ({
            ...prev,
            image: "",
        }));

        const input = document.getElementById("article-image-input");

        if (input) {
            input.value = "";
        }
    };

    // ====================================
    // OUVRIR CRÉATION
    // ====================================

    const openCreateModal = () => {
        setEditingId(null);
        setForm({ ...initialForm });
        setImageFile(null);
        setImagePreview("");
        setShowModal(true);
    };

    // ====================================
    // OUVRIR MODIFICATION
    // ====================================

    const openEditModal = (article) => {
        setEditingId(article.id);

        setForm({
            titre: article.titre || "",
            description: article.description || "",
            contenu: article.contenu || "",
            categorie: article.categorie || "",
            image: article.image || "",
            statut: article.statut || "brouillon",
        });

        setImageFile(null);

        setImagePreview(
            article.image ? getImageUrl(article.image) : ""
        );

        setShowModal(true);
    };

    // ====================================
    // FERMER MODALE
    // ====================================

    const closeModal = () => {
        setShowModal(false);
        setEditingId(null);
        setImageFile(null);
        setImagePreview("");
        setForm({ ...initialForm });
    };

    // ====================================
    // ENREGISTRER UN ARTICLE
    // ====================================

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            if (
                !form.titre.trim() ||
                !form.contenu.trim() ||
                !form.categorie
            ) {
                alert("Veuillez remplir les champs obligatoires.");
                return;
            }

            setSaving(true);

            const url = editingId
                ? `${API_URL}/${editingId}`
                : API_URL;

            // FormData pour envoyer le fichier image
            const formData = new FormData();

            formData.append("titre", form.titre);
            formData.append("description", form.description);
            formData.append("contenu", form.contenu);
            formData.append("categorie", form.categorie);
            formData.append("statut", form.statut);

            // Envoyer le fichier uniquement si une nouvelle image
            // a été sélectionnée.
            if (imageFile) {
                formData.append("image", imageFile);
            }

            const response = await fetch(url, {
                method: editingId ? "PUT" : "POST",
                headers: getHeaders(),
                body: formData,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Erreur d'enregistrement."
                );
            }

            alert(data.message || "Article enregistré avec succès.");

            closeModal();

            await fetchArticles();

        } catch (err) {
            alert(err.message);
        } finally {
            setSaving(false);
        }
    };

    // ====================================
    // CHANGER LE STATUT
    // ====================================

    const changeStatus = async (article, newStatus) => {
        try {
            const response = await fetch(
                `${API_URL}/${article.id}/statut`,
                {
                    method: "PATCH",
                    headers: {
                        ...getHeaders(),
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        statut: newStatus,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Erreur de modification.");
            }

            await fetchArticles();

        } catch (err) {
            alert(err.message);
        }
    };

    // ====================================
    // SUPPRIMER UN ARTICLE
    // ====================================

    const deleteArticle = async (id) => {
        if (!window.confirm("Voulez-vous vraiment supprimer cet article ?")) {
            return;
        }

        try {
            const response = await fetch(`${API_URL}/${id}`, {
                method: "DELETE",
                headers: getHeaders(),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Erreur de suppression.");
            }

            alert(data.message);

            await fetchArticles();

        } catch (err) {
            alert(err.message);
        }
    };

    // ====================================
    // STATUT
    // ====================================

    const getStatusLabel = (status) => {
        const labels = {
            publie: "Publié",
            planifie: "Planifié",
            brouillon: "Brouillon",
        };

        return labels[status] || status;
    };

    // ====================================
    // DATE
    // ====================================

    const formatDate = (date) => {
        if (!date) return "-";

        return new Date(date).toLocaleDateString("fr-FR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
        });
    };

    // ====================================
    // AFFICHAGE
    // ====================================

    return (
        <div className="admin-layout">

            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <main className="admin-main">

                <AdminHeader
                    title="Articles & Blog"
                    onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
                />

                <div className="articles-page">

                    {/* BANNIÈRE */}

                    <section className="articles-banner">
                        <div>
                            <FileText size={55} />

                            <div>
                                <h1>Articles & Blog</h1>

                                <p>
                                    Gérez vos articles, actualités et contenus du blog.
                                </p>
                            </div>
                        </div>

                        <span>Partager, informer et innover !</span>
                    </section>

                    {/* ERREUR */}

                    {error && (
                        <div className="articles-error">
                            {error}
                        </div>
                    )}

                    {/* STATISTIQUES */}

                    <section className="articles-stats">

                        <StatCard
                            title="Total des articles"
                            value={stats.total}
                            icon={FileText}
                            color="blue"
                            description="Tous les articles"
                        />

                        <StatCard
                            title="Articles publiés"
                            value={stats.publies}
                            icon={CheckCircle}
                            color="green"
                            description="Articles en ligne"
                        />

                        <StatCard
                            title="Articles planifiés"
                            value={stats.planifies}
                            icon={Clock}
                            color="orange"
                            description="Publications programmées"
                        />

                        <StatCard
                            title="Brouillons"
                            value={stats.brouillons}
                            icon={FileEdit}
                            color="purple"
                            description="Articles non publiés"
                        />

                    </section>

                    {/* BARRE D'OUTILS */}

                    <section className="articles-toolbar">

                        <button
                            className="articles-add-btn"
                            onClick={openCreateModal}
                        >
                            <Plus size={19} />
                            Créer un article
                        </button>

                        <select
                            value={categorie}
                            onChange={(e) => {
                                setCategorie(e.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">Toutes catégories</option>
                            <option value="Fintech">Fintech</option>
                            <option value="Sécurité">Sécurité</option>
                            <option value="Développement">Développement</option>
                            <option value="Formation">Formation</option>
                            <option value="Actualité">Actualité</option>
                            <option value="Conseils">Conseils</option>
                        </select>

                        <select
                            value={statut}
                            onChange={(e) => {
                                setStatut(e.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">Tous statuts</option>
                            <option value="publie">Publié</option>
                            <option value="planifie">Planifié</option>
                            <option value="brouillon">Brouillon</option>
                        </select>

                        <div className="articles-search">
                            <Search size={19} />

                            <input
                                type="text"
                                placeholder="Rechercher un article..."
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </div>

                        <button
                            className="articles-refresh"
                            onClick={fetchArticles}
                            disabled={loading}
                        >
                            <RefreshCw size={18} />
                            Actualiser
                        </button>

                    </section>

                    {/* TABLEAU */}

                    <section className="articles-table-container">

                        <div className="articles-table-scroll">

                            <table className="articles-table">

                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Image</th>
                                        <th>Titre de l'article</th>
                                        <th>Catégorie</th>
                                        <th>Statut</th>
                                        <th>Auteur</th>
                                        <th>Date de publication</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {loading ? (
                                        <tr>
                                            <td colSpan="8" className="articles-empty">
                                                Chargement des articles...
                                            </td>
                                        </tr>
                                    ) : articles.length === 0 ? (
                                        <tr>
                                            <td colSpan="8" className="articles-empty">
                                                Aucun article trouvé.
                                            </td>
                                        </tr>
                                    ) : (
                                        articles.map((article, index) => (
                                            <tr key={article.id}>

                                                <td>
                                                    {(page - 1) * 8 + index + 1}
                                                </td>

                                                <td>
                                                    {article.image ? (
                                                        <img
                                                            src={getImageUrl(article.image)}
                                                            alt={article.titre}
                                                            className="article-thumbnail"
                                                        />
                                                    ) : (
                                                        <div className="article-no-image">
                                                            <ImageIcon size={23} />
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="article-title">
                                                    {article.titre}
                                                </td>

                                                <td>
                                                    <span className="article-category">
                                                        {article.categorie}
                                                    </span>
                                                </td>

                                                <td>
                                                    <span className={`article-status ${article.statut}`}>
                                                        {getStatusLabel(article.statut)}
                                                    </span>
                                                </td>

                                                <td>
                                                    {article.auteur || "Administrateur"}
                                                </td>

                                                <td>
                                                    {formatDate(
                                                        article.date_publication ||
                                                        article.created_at
                                                    )}
                                                </td>

                                                <td>
                                                    <div className="article-actions">

                                                        <button
                                                            className="view"
                                                            title="Consulter"
                                                            onClick={() => setSelectedArticle(article)}
                                                        >
                                                            <Eye size={17} />
                                                        </button>

                                                        <button
                                                            className="edit"
                                                            title="Modifier"
                                                            onClick={() => openEditModal(article)}
                                                        >
                                                            <Pencil size={17} />
                                                        </button>

                                                        {article.statut !== "publie" && (
                                                            <button
                                                                className="publish"
                                                                title="Publier"
                                                                onClick={() => changeStatus(article, "publie")}
                                                            >
                                                                <CheckCircle size={17} />
                                                            </button>
                                                        )}

                                                        <button
                                                            className="delete"
                                                            title="Supprimer"
                                                            onClick={() => deleteArticle(article.id)}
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

                        <div className="articles-pagination">

                            <span>
                                Affichage de {articles.length} article(s)
                                sur {pagination.total}
                            </span>

                            <div>

                                <button
                                    disabled={page <= 1}
                                    onClick={() => setPage(page - 1)}
                                >
                                    «
                                </button>

                                <span>{page}</span>

                                <button
                                    disabled={page >= pagination.pages}
                                    onClick={() => setPage(page + 1)}
                                >
                                    »
                                </button>

                            </div>

                        </div>

                    </section>

                    {/* MODALE AJOUT / MODIFICATION */}

                    {showModal && (
                        <div className="article-modal-overlay">

                            <div className="article-modal">

                                <div className="article-modal-header">

                                    <h2>
                                        {editingId
                                            ? "Modifier l'article"
                                            : "Créer un article"}
                                    </h2>

                                    <button
                                        type="button"
                                        onClick={closeModal}
                                    >
                                        <X />
                                    </button>

                                </div>

                                <form onSubmit={handleSubmit}>

                                    <label>
                                        Titre de l'article *
                                    </label>

                                    <input
                                        type="text"
                                        name="titre"
                                        value={form.titre}
                                        onChange={handleChange}
                                        required
                                        placeholder="Titre de votre article"
                                    />

                                    <label>
                                        Description
                                    </label>

                                    <textarea
                                        name="description"
                                        value={form.description}
                                        onChange={handleChange}
                                        placeholder="Résumé de l'article"
                                        rows="2"
                                    />

                                    <label>
                                        Catégorie *
                                    </label>

                                    <select
                                        name="categorie"
                                        value={form.categorie}
                                        onChange={handleChange}
                                        required
                                    >
                                        <option value="">Choisir une catégorie</option>
                                        <option value="Fintech">Fintech</option>
                                        <option value="Sécurité">Sécurité</option>
                                        <option value="Développement">Développement</option>
                                        <option value="Formation">Formation</option>
                                        <option value="Actualité">Actualité</option>
                                        <option value="Conseils">Conseils</option>
                                    </select>

                                    {/* IMPORTATION IMAGE */}

                                    <label>
                                        Image de l'article
                                    </label>

                                    <div className="article-image-upload">

                                        <input
                                            id="article-image-input"
                                            type="file"
                                            accept="image/png,image/jpeg,image/jpg,image/webp"
                                            onChange={handleImageChange}
                                            hidden
                                        />

                                        <label
                                            htmlFor="article-image-input"
                                            className="article-upload-button"
                                        >
                                            <Upload size={22} />

                                            <span>
                                                Importer une image
                                            </span>

                                            <small>
                                                PNG, JPG ou WEBP — 5 Mo maximum
                                            </small>
                                        </label>

                                        {imagePreview && (
                                            <div className="article-image-preview">

                                                <img
                                                    src={imagePreview}
                                                    alt="Aperçu de l'article"
                                                />

                                                <button
                                                    type="button"
                                                    onClick={removeImage}
                                                    title="Supprimer l'image"
                                                >
                                                    <Trash size={17} />
                                                </button>

                                            </div>
                                        )}

                                        {imageFile && (
                                            <p className="article-image-filename">
                                                {imageFile.name}
                                            </p>
                                        )}

                                    </div>

                                    <label>
                                        Contenu de l'article *
                                    </label>

                                    <textarea
                                        name="contenu"
                                        value={form.contenu}
                                        onChange={handleChange}
                                        required
                                        rows="7"
                                        placeholder="Écrivez le contenu complet de votre article..."
                                    />

                                    <label>
                                        Statut
                                    </label>

                                    <select
                                        name="statut"
                                        value={form.statut}
                                        onChange={handleChange}
                                    >
                                        <option value="brouillon">Brouillon</option>
                                        <option value="publie">Publié</option>
                                        <option value="planifie">Planifié</option>
                                    </select>

                                    <div className="article-modal-actions">

                                        <button
                                            type="button"
                                            className="article-cancel"
                                            onClick={closeModal}
                                        >
                                            Annuler
                                        </button>

                                        <button
                                            type="submit"
                                            className="article-save"
                                            disabled={saving}
                                        >
                                            <Save size={18} />

                                            {saving
                                                ? "Enregistrement..."
                                                : editingId
                                                    ? "Enregistrer les modifications"
                                                    : "Enregistrer l'article"}
                                        </button>

                                    </div>

                                </form>

                            </div>

                        </div>
                    )}

                    {/* MODALE CONSULTATION */}

                    {selectedArticle && (
                        <div className="article-modal-overlay">

                            <div className="article-modal article-view-modal">

                                <div className="article-modal-header">

                                    <h2>Consulter l'article</h2>

                                    <button
                                        onClick={() => setSelectedArticle(null)}
                                    >
                                        <X />
                                    </button>

                                </div>

                                {selectedArticle.image && (
                                    <img
                                        src={getImageUrl(selectedArticle.image)}
                                        alt={selectedArticle.titre}
                                        className="article-view-image"
                                    />
                                )}

                                <h2>{selectedArticle.titre}</h2>

                                <p>
                                    <strong>Catégorie :</strong>{" "}
                                    {selectedArticle.categorie}
                                </p>

                                <p>
                                    <strong>Statut :</strong>{" "}
                                    {getStatusLabel(selectedArticle.statut)}
                                </p>

                                <p>
                                    {selectedArticle.description}
                                </p>

                                <div className="article-view-content">
                                    {selectedArticle.contenu}
                                </div>

                            </div>

                        </div>
                    )}

                </div>

            </main>

        </div>
    );
}

export default Articles;

