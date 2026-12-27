const db = require("../config/database");
const fs = require("fs");
const path = require("path");

// =============================================
// STRUCTURE DE LA TABLE PRODUCTS
// =============================================

let cachedColumns = null;

const getProductColumns = async () => {
  if (cachedColumns) return cachedColumns;

  const result = await db.query(`
    SELECT
      column_name,
      is_nullable,
      column_default,
      data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'products'
  `);

  cachedColumns = {};

  result.rows.forEach((column) => {
    cachedColumns[column.column_name] = column;
  });

  return cachedColumns;
};

exports.refreshProductColumns = () => {
  cachedColumns = null;
};

// =============================================
// OUTILS
// =============================================

const hasColumn = (columns, name) => {
  return Boolean(columns[name]);
};

const sendError = (res, message, error) => {
  console.error(message, error);

  return res.status(500).json({
    success: false,
    message,
    error:
      process.env.NODE_ENV === "development"
        ? error.message
        : undefined,
  });
};

// =============================================
// GESTION DES FICHIERS
// =============================================

const getUploadedImagePath = (req) => {
  if (!req.file) return null;

  return `/uploads/${req.file.filename}`;
};

const deleteUploadedFile = (req) => {
  if (!req.file) return;

  fs.unlink(req.file.path, (error) => {
    if (error) {
      console.error(
        "Erreur suppression fichier temporaire :",
        error.message
      );
    }
  });
};

// Supprimer une ancienne image uniquement si elle appartient
// au dossier uploads de cette application.
const deleteOldImage = (imagePath) => {
  if (!imagePath || typeof imagePath !== "string") return;

  if (/^https?:\/\//i.test(imagePath)) return;

  const filename = path.basename(imagePath);

  // Empêcher la suppression d'un fichier qui ne serait
  // pas une image générée pour les produits.
  if (!/^product-[\w-]+\.(jpg|jpeg|png|webp)$/i.test(filename)) {
    return;
  }

  const uploadDir = path.resolve(__dirname, "../uploads");
  const filePath = path.resolve(uploadDir, filename);

  if (!filePath.startsWith(uploadDir + path.sep)) {
    return;
  }

  fs.unlink(filePath, (error) => {
    if (error && error.code !== "ENOENT") {
      console.error(
        "Erreur suppression ancienne image :",
        error.message
      );
    }
  });
};

// =============================================
// RÉCUPÉRER LES PRODUITS
// =============================================

exports.getProducts = async (req, res) => {
  try {
    const columns = await getProductColumns();

    const page = Math.max(1, Number(req.query.page) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 8)
    );

    const offset = (page - 1) * limit;

    const recherche = (req.query.recherche || "").trim();
    const categorie = req.query.categorie || "";
    const statut = req.query.statut || "";
    const stock = req.query.stock || "";

    const conditions = [];
    const values = [];

    // Recherche
    if (recherche) {
      const searchColumns = [
        "nom",
        "description",
        "titre",
        "name",
      ].filter((column) => hasColumn(columns, column));

      if (searchColumns.length > 0) {
        values.push(`%${recherche}%`);

        const index = values.length;

        conditions.push(
          `(${searchColumns
            .map(
              (column) =>
                `"${column}" ILIKE $${index}`
            )
            .join(" OR ")})`
        );
      }
    }

    // Catégorie
    if (categorie && hasColumn(columns, "categorie")) {
      values.push(categorie);

      conditions.push(
        `categorie = $${values.length}`
      );
    }

    // Statut
    if (statut && hasColumn(columns, "statut")) {
      values.push(statut);

      conditions.push(
        `statut = $${values.length}`
      );
    }

    // Stock
    if (stock && hasColumn(columns, "stock")) {
      if (stock === "faible") {
        conditions.push("stock <= 5");
      }

      if (stock === "disponible") {
        conditions.push("stock > 5");
      }
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    // Total filtré
    const countResult = await db.query(
      `
      SELECT COUNT(*) AS total
      FROM products
      ${where}
      `,
      values
    );

    // Ordre
    let orderBy = "";

    if (hasColumn(columns, "created_at")) {
      orderBy = "ORDER BY created_at DESC";
    } else if (hasColumn(columns, "id")) {
      orderBy = "ORDER BY id DESC";
    }

    // Produits
    const result = await db.query(
      `
      SELECT *
      FROM products
      ${where}
      ${orderBy}
      LIMIT $${values.length + 1}
      OFFSET $${values.length + 2}
      `,
      [...values, limit, offset]
    );

    // Statistiques
    const actifs = hasColumn(columns, "statut")
      ? "COUNT(*) FILTER (WHERE statut = 'actif')"
      : "0";

    const stockFaible = hasColumn(columns, "stock")
      ? "COUNT(*) FILTER (WHERE stock <= 5)"
      : "0";

    const vues = hasColumn(columns, "vues")
      ? "COALESCE(SUM(vues), 0)"
      : "0";

    const statsResult = await db.query(`
      SELECT
        COUNT(*) AS total,
        ${actifs} AS actifs,
        ${stockFaible} AS stock_faible,
        ${vues} AS vues
      FROM products
    `);

    const total = Number(countResult.rows[0].total);
    const stats = statsResult.rows[0];

    return res.json({
      success: true,

      products: result.rows,

      stats: {
        total: Number(stats.total),
        actifs: Number(stats.actifs),
        stock_faible: Number(stats.stock_faible),
        vues: Number(stats.vues),
      },

      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });

  } catch (error) {
    return sendError(
      res,
      "Erreur lors du chargement des produits.",
      error
    );
  }
};

// =============================================
// CONSULTER UN PRODUIT
// =============================================

exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      "SELECT * FROM products WHERE id = $1",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Produit introuvable.",
      });
    }

    return res.json({
      success: true,
      product: result.rows[0],
    });

  } catch (error) {
    return sendError(
      res,
      "Erreur lors de la consultation du produit.",
      error
    );
  }
};

// =============================================
// AJOUTER UN PRODUIT
// =============================================

exports.createProduct = async (req, res) => {
  try {
    const columns = await getProductColumns();

    const {
      nom,
      description,
      categorie,
      prix,
      stock,
      statut,
    } = req.body;

    if (!nom || !nom.trim()) {
      deleteUploadedFile(req);

      return res.status(400).json({
        success: false,
        message: "Le nom du produit est obligatoire.",
      });
    }

    if (
      prix === undefined ||
      !Number.isFinite(Number(prix)) ||
      Number(prix) < 0
    ) {
      deleteUploadedFile(req);

      return res.status(400).json({
        success: false,
        message: "Le prix est invalide.",
      });
    }

    const quantite = stock === undefined
      ? 0
      : Number(stock);

    if (
      !Number.isInteger(quantite) ||
      quantite < 0
    ) {
      deleteUploadedFile(req);

      return res.status(400).json({
        success: false,
        message: "Le stock est invalide.",
      });
    }

    const image = getUploadedImagePath(req);

    const data = {
      nom: nom.trim(),
      name: nom.trim(),
      titre: nom.trim(),

      description: description || null,
      categorie: categorie || null,

      prix: Number(prix),
      price: Number(prix),

      stock: quantite,

      image,

      statut: ["actif", "inactif"].includes(statut)
        ? statut
        : "actif",
    };

    const insertColumns = [];
    const values = [];

    Object.entries(data).forEach(([column, value]) => {
      if (
        hasColumn(columns, column) &&
        !insertColumns.includes(column)
      ) {
        insertColumns.push(column);
        values.push(value);
      }
    });

    if (insertColumns.length === 0) {
      deleteUploadedFile(req);

      return res.status(400).json({
        success: false,
        message:
          "Aucune colonne compatible dans la table products.",
      });
    }

    const placeholders = values
      .map((_, index) => `$${index + 1}`)
      .join(", ");

    const sql = `
      INSERT INTO products (
        ${insertColumns.map((column) => `"${column}"`).join(", ")}
      )
      VALUES (${placeholders})
      RETURNING *
    `;

    const result = await db.query(sql, values);

    return res.status(201).json({
      success: true,
      message: "Produit ajouté avec succès.",
      product: result.rows[0],
    });

  } catch (error) {
    deleteUploadedFile(req);

    return sendError(
      res,
      "Erreur lors de l'ajout du produit.",
      error
    );
  }
};

// =============================================
// MODIFIER UN PRODUIT
// =============================================

exports.updateProduct = async (req, res) => {
  try {
    const columns = await getProductColumns();

    const { id } = req.params;

    const {
      nom,
      description,
      categorie,
      prix,
      stock,
      statut,
    } = req.body;

    if (!nom || !nom.trim()) {
      deleteUploadedFile(req);

      return res.status(400).json({
        success: false,
        message: "Le nom du produit est obligatoire.",
      });
    }

    if (
      prix === undefined ||
      !Number.isFinite(Number(prix)) ||
      Number(prix) < 0
    ) {
      deleteUploadedFile(req);

      return res.status(400).json({
        success: false,
        message: "Le prix est invalide.",
      });
    }

    const quantite = stock === undefined
      ? 0
      : Number(stock);

    if (
      !Number.isInteger(quantite) ||
      quantite < 0
    ) {
      deleteUploadedFile(req);

      return res.status(400).json({
        success: false,
        message: "Le stock est invalide.",
      });
    }

    // Vérifier le produit existant
    const existingResult = await db.query(
      "SELECT * FROM products WHERE id = $1",
      [id]
    );

    if (existingResult.rows.length === 0) {
      deleteUploadedFile(req);

      return res.status(404).json({
        success: false,
        message: "Produit introuvable.",
      });
    }

    const existingProduct = existingResult.rows[0];

    // Si aucun nouveau fichier n'est importé,
    // conserver l'ancienne image.
    const image = req.file
      ? getUploadedImagePath(req)
      : existingProduct.image || null;

    const data = {
      nom: nom.trim(),
      name: nom.trim(),
      titre: nom.trim(),

      description: description || null,
      categorie: categorie || null,

      prix: Number(prix),
      price: Number(prix),

      stock: quantite,

      image,

      statut: ["actif", "inactif"].includes(statut)
        ? statut
        : "actif",
    };

    const updates = [];
    const values = [];

    Object.entries(data).forEach(([column, value]) => {
      if (hasColumn(columns, column)) {
        values.push(value);

        updates.push(
          `"${column}" = $${values.length}`
        );
      }
    });

    if (hasColumn(columns, "updated_at")) {
      updates.push(
        "updated_at = CURRENT_TIMESTAMP"
      );
    }

    if (updates.length === 0) {
      deleteUploadedFile(req);

      return res.status(400).json({
        success: false,
        message:
          "Aucune colonne compatible pour la modification.",
      });
    }

    values.push(id);

    const result = await db.query(
      `
      UPDATE products
      SET ${updates.join(", ")}
      WHERE id = $${values.length}
      RETURNING *
      `,
      values
    );

    // Supprimer l'ancienne image uniquement après
    // confirmation de la mise à jour PostgreSQL.
    if (req.file && existingProduct.image) {
      deleteOldImage(existingProduct.image);
    }

    return res.json({
      success: true,
      message: "Produit modifié avec succès.",
      product: result.rows[0],
    });

  } catch (error) {
    deleteUploadedFile(req);

    return sendError(
      res,
      "Erreur lors de la modification du produit.",
      error
    );
  }
};

// =============================================
// SUPPRIMER UN PRODUIT
// =============================================

exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `
      DELETE FROM products
      WHERE id = $1
      RETURNING *
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Produit introuvable.",
      });
    }

    // Supprimer également l'image du produit.
    deleteOldImage(result.rows[0].image);

    return res.json({
      success: true,
      message: "Produit supprimé avec succès.",
    });

  } catch (error) {
    return sendError(
      res,
      "Erreur lors de la suppression du produit.",
      error
    );
  }
};