const db = require("../config/database");

// =============================================
// COLONNES DE LA TABLE FORMATIONS
// =============================================

let cachedColumns = null;

const getFormationColumns = async () => {
  if (cachedColumns) {
    return cachedColumns;
  }

  const result = await db.query(`
    SELECT
      column_name,
      data_type,
      is_nullable,
      column_default
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'formations'
  `);

  cachedColumns = {};

  result.rows.forEach((column) => {
    cachedColumns[column.column_name] = column;
  });

  return cachedColumns;
};

exports.refreshFormationColumns = () => {
  cachedColumns = null;
};

const hasColumn = (columns, name) => {
  return Boolean(columns[name]);
};

// =============================================
// GESTION DES ERREURS
// =============================================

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
// VALIDATION ID
// =============================================

const validateId = (id) => {
  return /^\d+$/.test(String(id));
};

// =============================================
// LISTE DES FORMATIONS
// =============================================

exports.getFormations = async (req, res) => {
    try {
        const columns = await getFormationColumns();

        const page = Math.max(
            1,
            Number.parseInt(req.query.page, 10) || 1
        );

        const limit = Math.min(
            100,
            Math.max(
                1,
                Number.parseInt(req.query.limit, 10) || 100
            )
        );

        const offset = (page - 1) * limit;

        const recherche = (req.query.recherche || "").trim();
        const categorie = req.query.categorie || "";
        const niveau = req.query.niveau || "";
        const statut = req.query.statut || "";

        const conditions = [];
        const values = [];

        // RECHERCHE

        if (recherche) {

            const searchColumns = [
                "nom",
                "titre",
                "categorie",
                "description",
            ].filter((column) => hasColumn(columns, column));

            if (searchColumns.length > 0) {

                values.push(`%${recherche}%`);

                const index = values.length;

                conditions.push(
                    `(${searchColumns
                        .map((column) => `"${column}" ILIKE $${index}`)
                        .join(" OR ")})`
                );
            }
        }

        // CATÉGORIE

        if (categorie && hasColumn(columns, "categorie")) {

            values.push(categorie);

            conditions.push(
                `"categorie" = $${values.length}`
            );
        }

        // NIVEAU

        if (niveau && hasColumn(columns, "niveau")) {

            values.push(niveau);

            conditions.push(
                `"niveau" = $${values.length}`
            );
        }

        // STATUT

        if (req.publicAccess) {

            if (!hasColumn(columns, "statut")) {
                return res.status(500).json({
                    success: false,
                    message: "La colonne statut est nécessaire.",
                });
            }

            values.push("publie");

            conditions.push(
                `"statut" = $${values.length}`
            );

        } else if (statut && hasColumn(columns, "statut")) {

            values.push(statut);

            conditions.push(
                `"statut" = $${values.length}`
            );
        }

        const where = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        // TOTAL

        const countResult = await db.query(
            `
                SELECT COUNT(*) AS total
                FROM formations
                ${where}
            `,
            values
        );

        // TRI

        let orderBy = "";

        if (hasColumn(columns, "created_at")) {
            orderBy = "ORDER BY created_at DESC";
        } else if (hasColumn(columns, "id")) {
            orderBy = "ORDER BY id DESC";
        }

        // FORMATIONS

        const result = await db.query(
            `
                SELECT *
                FROM formations
                ${where}
                ${orderBy}
                LIMIT $${values.length + 1}
                OFFSET $${values.length + 2}
            `,
            [...values, limit, offset]
        );

        // STATISTIQUES

        const publiees = hasColumn(columns, "statut")
            ? "COUNT(*) FILTER (WHERE statut = 'publie')"
            : "0";

        const inscriptions = hasColumn(columns, "inscriptions")
            ? "COALESCE(SUM(inscriptions), 0)"
            : "0";

        const statsResult = await db.query(`
            SELECT
                COUNT(*) AS total,
                ${publiees} AS publiees,
                ${inscriptions} AS inscriptions
            FROM formations
        `);

        const total = Number(countResult.rows[0].total);

        const stats = statsResult.rows[0];

        return res.json({
            success: true,

            formations: result.rows,

            stats: {
                total: Number(stats.total),
                publiees: Number(stats.publiees),
                inscriptions: Number(stats.inscriptions),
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
            "Erreur lors du chargement des formations.",
            error
        );
    }
};

// =============================================
// CONSULTER UNE FORMATION
// =============================================

exports.getFormationById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validateId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide.",
            });
        }

        const columns = await getFormationColumns();

        let sql = `
            SELECT *
            FROM formations
            WHERE id = $1
        `;

        const values = [id];

        if (req.publicAccess) {

            if (!hasColumn(columns, "statut")) {
                return res.status(404).json({
                    success: false,
                    message: "Formation introuvable.",
                });
            }

            sql += " AND statut = $2";

            values.push("publie");
        }

        const result = await db.query(sql, values);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Formation introuvable ou non publiée.",
            });
        }

        return res.json({
            success: true,
            formation: result.rows[0],
        });

    } catch (error) {

        return sendError(
            res,
            "Erreur lors de la consultation de la formation.",
            error
        );
    }
};

// =============================================
// AJOUTER UNE FORMATION
// =============================================

exports.createFormation = async (req, res) => {
  try {
    const columns = await getFormationColumns();

    const {
      nom,
      titre,
      categorie,
      niveau,
      prix,
      duree,
      description,
      statut,
    } = req.body;

    const formationName = String(nom || titre || "").trim();

    if (!formationName) {
      return res.status(400).json({
        success: false,
        message: "Le titre de la formation est obligatoire.",
      });
    }

    if (
      prix === undefined ||
      prix === "" ||
      !Number.isFinite(Number(prix)) ||
      Number(prix) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Le prix est invalide.",
      });
    }

    if (!categorie || !niveau || !duree) {
      return res.status(400).json({
        success: false,
        message: "Veuillez remplir les champs obligatoires.",
      });
    }

    const niveaux = [
      "Débutant",
      "Intermédiaire",
      "Avancé",
    ];

    if (!niveaux.includes(niveau)) {
      return res.status(400).json({
        success: false,
        message: "Niveau invalide.",
      });
    }

    const statuts = ["publie", "brouillon"];

    const selectedStatus = statuts.includes(statut)
      ? statut
      : "brouillon";

    const image = req.file
      ? `/uploads/${req.file.filename}`
      : null;

    const data = {
      nom: formationName,
      titre: formationName,
      categorie,
      niveau,
      prix: Number(prix),
      duree,
      description: description || "",
      image,
      statut: selectedStatus,
    };

    const insertColumns = [];
    const values = [];

    Object.entries(data).forEach(([column, value]) => {
      if (hasColumn(columns, column)) {
        insertColumns.push(column);
        values.push(value);
      }
    });

    if (insertColumns.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Aucune colonne compatible dans la table formations.",
      });
    }

    const placeholders = values
      .map((_, index) => `$${index + 1}`)
      .join(", ");

    const sql = `
      INSERT INTO formations (
        ${insertColumns.map((column) => `"${column}"`).join(", ")}
      )
      VALUES (${placeholders})
      RETURNING *
    `;

    const result = await db.query(sql, values);

    return res.status(201).json({
      success: true,
      message: "Formation ajoutée avec succès.",
      formation: result.rows[0],
    });
  } catch (error) {
    return sendError(
      res,
      "Erreur lors de l'ajout de la formation.",
      error
    );
  }
};

// =============================================
// MODIFIER UNE FORMATION
// =============================================

exports.updateFormation = async (req, res) => {
  try {
    const columns = await getFormationColumns();

    const { id } = req.params;

    if (!validateId(id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide.",
      });
    }

    const {
      nom,
      titre,
      categorie,
      niveau,
      prix,
      duree,
      description,
      statut,
    } = req.body;

    const formationName = String(nom || titre || "").trim();

    if (!formationName || !categorie || !niveau || !duree) {
      return res.status(400).json({
        success: false,
        message: "Veuillez remplir les champs obligatoires.",
      });
    }

    if (
      prix === undefined ||
      prix === "" ||
      !Number.isFinite(Number(prix)) ||
      Number(prix) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Prix invalide.",
      });
    }

    const niveaux = [
      "Débutant",
      "Intermédiaire",
      "Avancé",
    ];

    const statuts = ["publie", "brouillon"];

    if (
      !niveaux.includes(niveau) ||
      !statuts.includes(statut)
    ) {
      return res.status(400).json({
        success: false,
        message: "Niveau ou statut invalide.",
      });
    }

    const ancienne = await db.query(
      "SELECT * FROM formations WHERE id = $1",
      [id]
    );

    if (ancienne.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Formation introuvable.",
      });
    }

    const ancienneFormation = ancienne.rows[0];

    const image = req.file
      ? `/uploads/${req.file.filename}`
      : ancienneFormation.image || null;

    const data = {
      nom: formationName,
      titre: formationName,
      categorie,
      niveau,
      prix: Number(prix),
      duree,
      description: description || "",
      image,
      statut,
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
      updates.push("updated_at = CURRENT_TIMESTAMP");
    }

    values.push(id);

    const result = await db.query(
      `
        UPDATE formations
        SET ${updates.join(", ")}
        WHERE id = $${values.length}
        RETURNING *
      `,
      values
    );

    return res.json({
      success: true,
      message: "Formation modifiée avec succès.",
      formation: result.rows[0],
    });
  } catch (error) {
    return sendError(
      res,
      "Erreur lors de la modification de la formation.",
      error
    );
  }
};

// =============================================
// SUPPRIMER UNE FORMATION
// =============================================

exports.deleteFormation = async (req, res) => {
  try {
    const { id } = req.params;

    if (!validateId(id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide.",
      });
    }

    const result = await db.query(
      `
        DELETE FROM formations
        WHERE id = $1
        RETURNING id
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Formation introuvable.",
      });
    }

    return res.json({
      success: true,
      message: "Formation supprimée avec succès.",
    });
  } catch (error) {
    return sendError(
      res,
      "Erreur lors de la suppression de la formation.",
      error
    );
  }
};