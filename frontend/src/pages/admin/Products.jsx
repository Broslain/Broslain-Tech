import { useState, useEffect, useCallback } from "react";

import {
  Package,
  ShoppingCart,
  Clock,
  Eye,
  Search,
  RefreshCw,
  Plus,
  Edit,
  Trash2,
  X,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Save,
  Upload,
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";
import StatCard from "../../components/admin/StatCard";

import "./Products.css";

const API_URL = "http://localhost:5000/api/products";
const SERVER_URL = "http://localhost:5000";

const CATEGORIES = [
  "Ordinateurs",
  "Smartphones",
  "Audio",
  "Réseau",
  "Accessoires",
  "Logiciels",
  "Autres",
];

const EMPTY_FORM = {
  nom: "",
  description: "",
  categorie: "Ordinateurs",
  prix: "",
  stock: "",
  statut: "actif",
};

// =====================================
// URL DES IMAGES
// =====================================

const getImageUrl = (image) => {
  if (!image) return "";

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  return `${SERVER_URL}/${image.replace(/^\/+/, "")}`;
};

function Products() {
  const [products, setProducts] = useState([]);

  const [stats, setStats] = useState({
    total: 0,
    actifs: 0,
    stock_faible: 0,
    vues: 0,
  });

  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  const [search, setSearch] = useState("");
  const [categorie, setCategorie] = useState("");
  const [statut, setStatut] = useState("");
  const [stock, setStock] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  const [saving, setSaving] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const token = localStorage.getItem("token");

  // =====================================
  // CHARGEMENT DES PRODUITS
  // =====================================

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: pagination.page,
        limit: 8,
        recherche: search,
        categorie,
        statut,
        stock,
      });

      const response = await fetch(`${API_URL}?${params}`);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Erreur de chargement.");
      }

      setProducts(data.products || []);

      setStats({
        total: data.stats?.total || 0,
        actifs: data.stats?.actifs || 0,
        stock_faible: data.stats?.stock_faible || 0,
        vues: data.stats?.vues || 0,
      });

      setPagination(
        data.pagination || {
          page: 1,
          pages: 1,
          total: 0,
        }
      );

    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    search,
    categorie,
    statut,
    stock,
  ]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // =====================================
  // OUVRIR LE FORMULAIRE D'AJOUT
  // =====================================

  const openAddModal = () => {
    setSelectedProduct(null);
    setForm({ ...EMPTY_FORM });
    setImageFile(null);
    setImagePreview("");
    setModalOpen(true);
  };

  // =====================================
  // OUVRIR LE FORMULAIRE DE MODIFICATION
  // =====================================

  const openEditModal = (product) => {
    setSelectedProduct(product);

    setForm({
      nom: product.nom || "",
      description: product.description || "",
      categorie: product.categorie || "Autres",
      prix: product.prix ?? "",
      stock: product.stock ?? "",
      statut: product.statut || "actif",
    });

    setImageFile(null);
    setImagePreview(getImageUrl(product.image));

    setModalOpen(true);
  };

  // =====================================
  // FERMER LE MODAL
  // =====================================

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setSelectedProduct(null);
    setForm({ ...EMPTY_FORM });
    setImageFile(null);
    setImagePreview("");
  };

  // =====================================
  // MODIFICATION DU FORMULAIRE
  // =====================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // =====================================
  // IMPORTATION DE L'IMAGE
  // =====================================

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      alert("Veuillez sélectionner une image JPG, PNG ou WEBP.");

      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("L'image ne doit pas dépasser 5 Mo.");

      e.target.value = "";
      return;
    }

    setImageFile(file);

    // Création de l'aperçu local
    setImagePreview(URL.createObjectURL(file));
  };

  // =====================================
  // ANNULER LA NOUVELLE IMAGE
  // =====================================

  const cancelNewImage = () => {
    setImageFile(null);

    // Restaurer l'image existante en modification
    if (selectedProduct?.image) {
      setImagePreview(
        getImageUrl(selectedProduct.image)
      );
    } else {
      setImagePreview("");
    }

    const input = document.getElementById("productImage");

    if (input) {
      input.value = "";
    }
  };

  // =====================================
  // AJOUTER / MODIFIER UN PRODUIT
  // =====================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);

      if (!token) {
        throw new Error(
          "Votre session a expiré. Reconnectez-vous."
        );
      }

      if (!form.nom.trim()) {
        throw new Error("Le nom du produit est obligatoire.");
      }

      if (form.prix === "" || Number(form.prix) < 0) {
        throw new Error("Veuillez saisir un prix valide.");
      }

      if (form.stock === "" || Number(form.stock) < 0) {
        throw new Error("Veuillez saisir une quantité valide.");
      }

      const url = selectedProduct
        ? `${API_URL}/${selectedProduct.id}`
        : API_URL;

      const method = selectedProduct ? "PUT" : "POST";

      // FormData permet d'envoyer les fichiers
      const formData = new FormData();

      formData.append("nom", form.nom.trim());
      formData.append("description", form.description);
      formData.append("categorie", form.categorie);
      formData.append("prix", Number(form.prix));
      formData.append("stock", Number(form.stock));
      formData.append("statut", form.statut);

      // Ajouter l'image seulement si un nouveau fichier est sélectionné
      if (imageFile) {
        formData.append("image", imageFile);
      }

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Opération impossible."
        );
      }

      alert(
        data.message || "Produit enregistré avec succès."
      );

      setModalOpen(false);
      setSelectedProduct(null);
      setForm({ ...EMPTY_FORM });
      setImageFile(null);
      setImagePreview("");

      fetchProducts();

    } catch (err) {
      console.error(err);
      alert(err.message);

    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // SUPPRIMER UN PRODUIT
  // =====================================

  const handleDelete = async (id) => {
    const confirmation = window.confirm(
      "Voulez-vous vraiment supprimer ce produit ?"
    );

    if (!confirmation) return;

    try {
      if (!token) {
        throw new Error("Vous devez vous reconnecter.");
      }

      const response = await fetch(`${API_URL}/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Suppression impossible."
        );
      }

      alert(data.message || "Produit supprimé.");

      fetchProducts();

    } catch (err) {
      alert(err.message);
    }
  };

  // =====================================
  // CONSULTER UN PRODUIT
  // =====================================

  const handleView = (product) => {
    alert(
      `Produit : ${product.nom}\n` +
      `Catégorie : ${product.categorie}\n` +
      `Prix : ${Number(product.prix).toLocaleString("fr-FR")} FCFA\n` +
      `Stock : ${product.stock}\n` +
      `Description : ${product.description || "Aucune description"}`
    );
  };

  // =====================================
  // PAGINATION
  // =====================================

  const changePage = (page) => {
    if (page < 1 || page > pagination.pages) return;

    setPagination((previous) => ({
      ...previous,
      page,
    }));
  };

  // =====================================
  // FORMATAGE
  // =====================================

  const formatPrice = (price) => {
    return `${Number(price || 0).toLocaleString("fr-FR")} FCFA`;
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("fr-FR");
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
          title="Gestion des produits"
          onToggleSidebar={() =>
            setSidebarOpen(!sidebarOpen)
          }
        />

        <div className="products-page">

          {/* BANNIÈRE */}

          <section className="products-banner">

            <div className="banner-icon">
              <Package size={52} />
            </div>

            <div>
              <h1>Gestion des produits</h1>

              <p>
                Gérez votre catalogue de produits informatiques
                et technologiques.
              </p>
            </div>

            <div className="banner-decoration">
              <ShoppingCart size={85} />
            </div>

          </section>

          {/* ERREUR */}

          {error && (
            <div className="products-error">
              {error}

              <button onClick={fetchProducts}>
                Réessayer
              </button>
            </div>
          )}

          {/* STATISTIQUES */}

          <section className="products-stats">

            <StatCard
              title="Produits au total"
              value={stats.total}
              icon={Package}
              color="blue"
              description="Tous les produits"
            />

            <StatCard
              title="Produits actifs"
              value={stats.actifs}
              icon={ShoppingCart}
              color="green"
              description="Produits disponibles"
            />

            <StatCard
              title="Stock faible"
              value={stats.stock_faible}
              icon={Clock}
              color="orange"
              description="Stock inférieur ou égal à 5"
            />

            <StatCard
              title="Vues enregistrées"
              value={stats.vues}
              icon={Eye}
              color="purple"
              description="Consultations enregistrées"
            />

          </section>

          {/* BARRE DE FILTRES */}

          <section className="products-toolbar">

            <button
              className="products-add-button"
              onClick={openAddModal}
            >
              <Plus size={20} />
              Ajouter un produit
            </button>

            <select
              value={categorie}
              onChange={(e) => {
                setCategorie(e.target.value);

                setPagination((p) => ({
                  ...p,
                  page: 1,
                }));
              }}
            >
              <option value="">Toutes catégories</option>

              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statut}
              onChange={(e) => {
                setStatut(e.target.value);

                setPagination((p) => ({
                  ...p,
                  page: 1,
                }));
              }}
            >
              <option value="">Tous statuts</option>
              <option value="actif">Actifs</option>
              <option value="inactif">Inactifs</option>
            </select>

            <select
              value={stock}
              onChange={(e) => {
                setStock(e.target.value);

                setPagination((p) => ({
                  ...p,
                  page: 1,
                }));
              }}
            >
              <option value="">Tous stocks</option>
              <option value="disponible">Stock disponible</option>
              <option value="faible">Stock faible</option>
            </select>

            <div className="products-search">
              <Search size={19} />

              <input
                type="search"
                placeholder="Rechercher un produit..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);

                  setPagination((p) => ({
                    ...p,
                    page: 1,
                  }));
                }}
              />
            </div>

            <button
              className="products-refresh"
              onClick={fetchProducts}
              disabled={loading}
            >
              <RefreshCw size={18} />
              Actualiser
            </button>

          </section>

          {/* CARTES VISUELLES */}

          <section className="products-grid">

            {loading ? (
              <p className="products-loading">
                Chargement des produits...
              </p>
            ) : products.length === 0 ? (
              <p className="products-empty">
                Aucun produit trouvé.
              </p>
            ) : (
              products.slice(0, 6).map((product) => (
                <article
                  className="product-preview-card"
                  key={product.id}
                >

                  <div className="product-preview-image">

                    {product.image ? (
                      <img
                        src={getImageUrl(product.image)}
                        alt={product.nom}
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <ImageIcon size={55} />
                    )}

                  </div>

                  <h3>{product.nom}</h3>

                  <p className="product-preview-price">
                    {formatPrice(product.prix)}
                  </p>

                  <span
                    className={
                      Number(product.stock) <= 5
                        ? "stock-badge low"
                        : "stock-badge"
                    }
                  >
                    {Number(product.stock) <= 5
                      ? "Stock faible"
                      : "En stock"}
                  </span>

                </article>
              ))
            )}

          </section>

          {/* TABLEAU */}

          <section className="products-table-container">

            <div className="products-table-title">

              <h2>
                <Package size={21} />
                Liste des produits
              </h2>

              <span>
                {pagination.total} produit(s)
              </span>

            </div>

            <div className="products-table-scroll">

              <table className="products-table">

                <thead>
                  <tr>
                    <th>#</th>
                    <th>Image</th>
                    <th>Nom du produit</th>
                    <th>Catégorie</th>
                    <th>Prix (FCFA)</th>
                    <th>Stock</th>
                    <th>Statut</th>
                    <th>Date ajout</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>

                  {loading ? (
                    <tr>
                      <td colSpan="9" className="table-message">
                        Chargement...
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="table-message">
                        Aucun produit disponible.
                      </td>
                    </tr>
                  ) : (
                    products.map((product, index) => (
                      <tr key={product.id}>

                        <td>
                          {(pagination.page - 1) * 8 + index + 1}
                        </td>

                        <td>
                          <div className="table-product-image">

                            {product.image ? (
                              <img
                                src={getImageUrl(product.image)}
                                alt={product.nom}
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <Package size={24} />
                            )}

                          </div>
                        </td>

                        <td className="product-name">
                          {product.nom}
                        </td>

                        <td>
                          <span className="category-badge">
                            {product.categorie}
                          </span>
                        </td>

                        <td>
                          {formatPrice(product.prix)}
                        </td>

                        <td>
                          {product.stock}
                        </td>

                        <td>
                          <span
                            className={`product-status ${
                              product.statut === "actif"
                                ? "active"
                                : "inactive"
                            }`}
                          >
                            {product.statut === "actif"
                              ? "Actif"
                              : "Inactif"}
                          </span>
                        </td>

                        <td>
                          {formatDate(product.created_at)}
                        </td>

                        <td>
                          <div className="product-actions">

                            <button
                              className="action-view"
                              title="Consulter"
                              onClick={() => handleView(product)}
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              className="action-edit"
                              title="Modifier"
                              onClick={() => openEditModal(product)}
                            >
                              <Edit size={17} />
                            </button>

                            <button
                              className="action-delete"
                              title="Supprimer"
                              onClick={() =>
                                handleDelete(product.id)
                              }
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

            <div className="products-pagination">

              <span>
                Affichage de{" "}
                {products.length
                  ? (pagination.page - 1) * 8 + 1
                  : 0}
                {" "}à{" "}
                {(pagination.page - 1) * 8 + products.length}
                {" "}sur {pagination.total} produits
              </span>

              <div>

                <button
                  disabled={pagination.page <= 1}
                  onClick={() =>
                    changePage(pagination.page - 1)
                  }
                >
                  <ChevronLeft size={18} />
                </button>

                <strong>
                  {pagination.page} / {pagination.pages || 1}
                </strong>

                <button
                  disabled={
                    pagination.page >= pagination.pages
                  }
                  onClick={() =>
                    changePage(pagination.page + 1)
                  }
                >
                  <ChevronRight size={18} />
                </button>

              </div>

            </div>

          </section>

        </div>

      </main>

      {/* =====================================
          MODAL AJOUT / MODIFICATION
      ===================================== */}

      {modalOpen && (

        <div
          className="product-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeModal();
            }
          }}
        >

          <div className="product-modal">

            <div className="product-modal-header">

              <div>
                <h2>
                  {selectedProduct
                    ? "Modifier le produit"
                    : "Ajouter un produit"}
                </h2>

                <p>
                  Renseignez les informations du produit.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
              >
                <X size={21} />
              </button>

            </div>

            <form onSubmit={handleSubmit}>

              {/* NOM */}

              <label>Nom du produit *</label>

              <input
                type="text"
                name="nom"
                value={form.nom}
                onChange={handleChange}
                placeholder="Nom du produit"
                required
              />

              {/* DESCRIPTION */}

              <label>Description</label>

              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Description du produit"
              />

              {/* CATÉGORIE */}

              <label>Catégorie *</label>

              <select
                name="categorie"
                value={form.categorie}
                onChange={handleChange}
                required
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              {/* PRIX ET STOCK */}

              <div className="product-form-row">

                <div>
                  <label>Prix FCFA *</label>

                  <input
                    type="number"
                    name="prix"
                    min="0"
                    step="1"
                    value={form.prix}
                    onChange={handleChange}
                    placeholder="Ex : 150000"
                    required
                  />
                </div>

                <div>
                  <label>Quantité en stock *</label>

                  <input
                    type="number"
                    name="stock"
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={handleChange}
                    placeholder="Ex : 10"
                    required
                  />
                </div>

              </div>

              {/* IMPORTATION DE L'IMAGE */}

              <label>Image du produit</label>

              <div className="product-image-upload">

                <label
                  htmlFor="productImage"
                  className="product-upload-zone"
                >

                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Aperçu du produit"
                      className="product-upload-preview"
                    />
                  ) : (
                    <div className="product-upload-placeholder">

                      <div className="upload-icon">
                        <Upload size={32} />
                      </div>

                      <strong>
                        Cliquez pour importer une image
                      </strong>

                      <span>
                        JPG, PNG ou WEBP
                      </span>

                      <small>
                        Taille maximale : 5 Mo
                      </small>

                    </div>
                  )}

                  <input
                    type="file"
                    id="productImage"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    hidden
                  />

                </label>

                {imagePreview && (
                  <div className="product-image-actions">

                    <div className="image-file-info">
                      <ImageIcon size={17} />

                      <span>
                        {imageFile
                          ? imageFile.name
                          : "Image actuelle du produit"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={cancelNewImage}
                      disabled={saving}
                    >
                      <X size={16} />
                      Annuler la nouvelle image
                    </button>

                  </div>
                )}

              </div>

              {/* STATUT */}

              <label>Statut</label>

              <select
                name="statut"
                value={form.statut}
                onChange={handleChange}
              >
                <option value="actif">Actif</option>
                <option value="inactif">Inactif</option>
              </select>

              {/* ENREGISTREMENT */}

              <button
                type="submit"
                className="product-submit-button"
                disabled={saving}
              >
                <Save size={19} />

                {saving
                  ? "Enregistrement..."
                  : selectedProduct
                    ? "Enregistrer les modifications"
                    : "Ajouter le produit"}
              </button>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}

export default Products;