
const db = require("../config/database");

// =====================================================
// CONFIGURATION ET LIMITES
// =====================================================

const MAX_ID = 2147483647;
const MAX_PAGE = 1000000;
const MAX_LIMIT = 100;

const NIVEAUX_AUTORISES = [
  "Débutant",
  "Intermédiaire",
  "Avancé",
];

const STATUTS_AUTORISES = [
  "publie",
  "brouillon",
];

const LIMITES = {
  nom: 255,
  titre: 255,
  categorie: 150,
  niveau: 100,
  duree: 100,
  formateur: 150,
  description: 10000,
  recherche: 200,
};

// =====================================================
// COLONNES DE LA TABLE FORMATIONS
// =====================================================

let cachedColumns = null;

const getFormationColumns = async () => {
  if (cachedColumns) return cachedColumns;

  const result = await db.query(`
    SELECT column_name, data_type, is_nullable, column_default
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

const hasColumn = (columns, name) =>
  Boolean(columns[name]);

// =====================================================
// GESTION DES ERREURS
// =====================================================

const sendError = (res, message, error) => {
  console.error(message, {
    code: error.code,
    name: error.name,
  });

  return res.status(500).json({
    success: false,
    message,
    error:
      process.env.NODE_ENV === "development"
        ? error.message
        : undefined,
  });
};

// =====================================================
// VALIDATION DES IDENTIFIANTS
// =====================================================

const validateId = (id) => {
  if (typeof id !== "string") return false;

  if (!/^[1-9]\d*$/.test(id)) return false;

  const numericId = Number(id);

  return (
    Number.isSafeInteger(numericId) &&
    numericId > 0 &&
    numericId <= MAX_ID
  );
};

// =====================================================
// VALIDATION DES OBJETS
// =====================================================

const isObjectBody = (body) => {
  return (
    body !== null &&
    typeof body === "object" &&
    !Array.isArray(body)
  );
};

const validateString = (
  value,
  field,
  maxLength,
  required = false
) => {
  if (value === undefined || value === null) {
    return required
      ? `${field} est obligatoire.`
      : null;
  }

  if (typeof value !== "string") {
    return `${field} doit être une chaîne de caractères.`;
  }

  const normalized = value.trim();

  if (required && !normalized) {
    return `${field} est obligatoire.`;
  }

  if (normalized.length > maxLength) {
    return `${field} ne doit pas dépasser ${maxLength} caractères.`;
  }

  return null;
};

const validatePrice = (price) => {
  if (
    price === undefined ||
    price === null ||
    price === ""
  ) {
    return "Le prix est obligatoire.";
  }

  if (
    typeof price !== "number" &&
    typeof price !== "string"
  ) {
    return "Le prix est invalide.";
  }

  if (
    typeof price === "string" &&
    !/^\d+(\.\d{1,2})?$/.test(price.trim())
  ) {
    return "Le prix est invalide.";
  }

  const numericPrice = Number(price);

  if (
    !Number.isFinite(numericPrice) ||
    numericPrice < 0 ||
    numericPrice > 999999999
  ) {
    return "Le prix est invalide.";
  }

  return null;
};

const parseQueryInteger = (
  value,
  defaultValue,
  minimum,
  maximum,
  field
) => {
  if (value === undefined) {
    return { value: defaultValue };
  }

  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value)
  ) {
    return {
      error: `Paramètre ${field} invalide.`,
    };
  }

  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number < minimum ||
    number > maximum
  ) {
    return {
      error: `Paramètre ${field} hors limites.`,
    };
  }

  return { value: number };
};

// =====================================================
// VALIDATION DES CHAMPS FORMATION
// =====================================================

const validateFormationFields = (
  body,
  isUpdate = false
) => {
  if (!isObjectBody(body)) {
    return {
      error: "Corps de requête invalide.",
    };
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
    formateur,
  } = body;

  const formationName =
    nom !== undefined ? nom : titre;

  const checks = [
    validateString(
      formationName,
      "Le nom",
      LIMITES.nom,
      true
    ),
    validateString(
      categorie,
      "La catégorie",
      LIMITES.categorie,
      true
    ),
    validateString(
      niveau,
      "Le niveau",
      LIMITES.niveau,
      true
    ),
    validateString(
      duree,
      "La durée",
      LIMITES.duree,
      true
    ),
    validateString(
      description,
      "La description",
      LIMITES.description
    ),
    validateString(
      formateur,
      "Le formateur",
      LIMITES.formateur
    ),
  ];

  const invalidField = checks.find(Boolean);

  if (invalidField) {
    return { error: invalidField };
  }

  const priceError = validatePrice(prix);

  if (priceError) {
    return { error: priceError };
  }

  if (!NIVEAUX_AUTORISES.includes(niveau.trim())) {
    return {
      error: "Niveau invalide.",
    };
  }

  if (
    statut !== undefined &&
    !STATUTS_AUTORISES.includes(statut)
  ) {
    return {
      error: "Statut invalide.",
    };
  }

  if (
    !isUpdate &&
    statut !== undefined &&
    !STATUTS_AUTORISES.includes(statut)
  ) {
    return {
      error: "Statut invalide.",
    };
  }

  return {
    data: {
      nom: formationName.trim(),
      titre: formationName.trim(),
      categorie: categorie.trim(),
      niveau: niveau.trim(),
      prix: Number(prix),
      duree: duree.trim(),
      description:
        typeof description === "string"
          ? description.trim()
          : "",
      formateur:
        typeof formateur === "string"
          ? formateur.trim()
          : null,
      statut: statut || "brouillon",
    },
  };
};

// =====================================================
// LISTE DES FORMATIONS
// =====================================================

exports.getFormations = async (req, res) => {
  try {
    const columns = await getFormationColumns();

    const pageResult = parseQueryInteger(
      req.query.page,
      1,
      1,
      MAX_PAGE,
      "page"
    );

    const limitResult = parseQueryInteger(
      req.query.limit,
      100,
      1,
      MAX_LIMIT,
      "limit"
    );

    if (pageResult.error) {
      return res.status(400).json({
        success: false,
        message: pageResult.error,
      });
    }

    if (limitResult.error) {
      return res.status(400).json({
        success: false,
        message: limitResult.error,
      });
    }

    const page = pageResult.value;
    const limit = limitResult.value;

    const offset = (page - 1) * limit;

    if (!Number.isSafeInteger(offset)) {
      return res.status(400).json({
        success: false,
        message: "Pagination invalide.",
      });
    }

    const recherche = req.query.recherche ?? "";
    const categorie = req.query.categorie ?? "";
    const niveau = req.query.niveau ?? "";
    const statut = req.query.statut ?? "";

    const queryChecks = [
      validateString(
        recherche,
        "Recherche",
        LIMITES.recherche
      ),
      validateString(
        categorie,
        "Catégorie",
        LIMITES.categorie
      ),
      validateString(
        niveau,
        "Niveau",
        LIMITES.niveau
      ),
      validateString(
        statut,
        "Statut",
        50
      ),
    ];

    const invalidQuery = queryChecks.find(Boolean);

    if (invalidQuery) {
      return res.status(400).json({
        success: false,
        message: invalidQuery,
      });
    }

    if (
      statut &&
      !req.publicAccess &&
      !STATUTS_AUTORISES.includes(statut)
    ) {
      return res.status(400).json({
        success: false,
        message: "Statut invalide.",
      });
    }

    const conditions = [];
    const values = [];

    if (recherche.trim()) {
      const searchColumns = [
        "nom",
        "titre",
        "categorie",
        "description",
      ].filter((column) => hasColumn(columns, column));

      if (searchColumns.length) {
        values.push(`%${recherche.trim()}%`);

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

    if (categorie && hasColumn(columns, "categorie")) {
      values.push(categorie.trim());
      conditions.push(
        `"categorie" = $${values.length}`
      );
    }

    if (niveau && hasColumn(columns, "niveau")) {
      values.push(niveau.trim());
      conditions.push(
        `"niveau" = $${values.length}`
      );
    }

    if (req.publicAccess) {
      if (!hasColumn(columns, "statut")) {
        return res.status(500).json({
          success: false,
          message: "Configuration de la table invalide.",
        });
      }

      values.push("publie");
      conditions.push(
        `"statut" = $${values.length}`
      );
    } else if (
      statut &&
      hasColumn(columns, "statut")
    ) {
      values.push(statut);
      conditions.push(
        `"statut" = $${values.length}`
      );
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const countResult = await db.query(
      `
        SELECT COUNT(*) AS total
        FROM formations
        ${where}
      `,
      values
    );

    const orderBy = hasColumn(columns, "created_at")
      ? "ORDER BY created_at DESC, id DESC"
      : "ORDER BY id DESC";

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

    const publiees = hasColumn(columns, "statut")
      ? "COUNT(*) FILTER (WHERE statut = 'publie')"
      : "0";

    const inscriptions = hasColumn(
      columns,
      "inscriptions"
    )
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

// =====================================================
// CONSULTER UNE FORMATION
// =====================================================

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

    const values = [Number(id)];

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

    if (!result.rows.length) {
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

// =====================================================
// AJOUTER UNE FORMATION
// =====================================================

exports.createFormation = async (req, res) => {
  try {
    const validation = validateFormationFields(
      req.body,
      false
    );

    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const columns = await getFormationColumns();
    const data = validation.data;

    data.image = req.file
      ? `/uploads/${req.file.filename}`
      : null;

    const insertColumns = [];
    const values = [];

    Object.entries(data).forEach(([column, value]) => {
      if (hasColumn(columns, column)) {
        insertColumns.push(column);
        values.push(value);
      }
    });

    if (!insertColumns.length) {
      return res.status(500).json({
        success: false,
        message: "Aucune colonne compatible.",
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

// =====================================================
// MODIFIER UNE FORMATION
// =====================================================

exports.updateFormation = async (req, res) => {
  try {
    const { id } = req.params;

    if (!validateId(id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide.",
      });
    }

    const validation = validateFormationFields(
      req.body,
      true
    );

    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const columns = await getFormationColumns();

    const ancienne = await db.query(
      "SELECT * FROM formations WHERE id = $1",
      [Number(id)]
    );

    if (!ancienne.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Formation introuvable.",
      });
    }

    const ancienneFormation = ancienne.rows[0];
    const data = validation.data;

    data.image = req.file
      ? `/uploads/${req.file.filename}`
      : ancienneFormation.image || null;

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

    values.push(Number(id));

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

// =====================================================
// SUPPRIMER UNE FORMATION
// =====================================================

exports.deleteFormation = async (req, res) => {
  let client;

  try {
    const { id } = req.params;

    if (!validateId(id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide.",
      });
    }

    // Utilisation d'une transaction pour protéger
    // les relations avec les chapitres et certificats.

    client = await db.connect();

    await client.query("BEGIN");

    const formation = await client.query(
      `
        SELECT id
        FROM formations
        WHERE id = $1
        FOR UPDATE
      `,
      [Number(id)]
    );

    if (!formation.rows.length) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Formation introuvable.",
      });
    }

    const chapitres = await client.query(
      `
        SELECT COUNT(*) AS total
        FROM chapitres
        WHERE formation_id = $1
      `,
      [Number(id)]
    );

    const certificats = await client.query(
      `
        SELECT COUNT(*) AS total
        FROM certificats
        WHERE formation_id = $1
      `,
      [Number(id)]
    );

    const totalChapitres = Number(
      chapitres.rows[0].total
    );

    const totalCertificats = Number(
      certificats.rows[0].total
    );

    if (totalChapitres > 0 || totalCertificats > 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message:
          "Impossible de supprimer cette formation : elle possède des chapitres ou des certificats associés.",
      });
    }

    await client.query(
      "DELETE FROM formations WHERE id = $1",
      [Number(id)]
    );

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "Formation supprimée avec succès.",
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (_) {}
    }

    return sendError(
      res,
      "Erreur lors de la suppression de la formation.",
      error
    );
  } finally {
    if (client) {
      client.release();
    }
  }
};