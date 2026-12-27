const db = require("../config/database");
const bcrypt = require("bcryptjs");

// =====================================
// LISTE DES UTILISATEURS
// =====================================

exports.getUsers = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 8));
    const offset = (page - 1) * limit;

    const recherche = (req.query.recherche || "").trim();
    const role = req.query.role || "";
    const statut = req.query.statut || "";

    const values = [];
    const conditions = [];

    if (recherche) {
      values.push(`%${recherche}%`);
      conditions.push(
        `(nom ILIKE $${values.length} OR email ILIKE $${values.length})`
      );
    }

    if (role) {
      values.push(role);
      conditions.push(`role = $${values.length}`);
    }

    if (statut) {
      values.push(statut);
      conditions.push(`statut = $${values.length}`);
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const count = await db.query(
      `SELECT COUNT(*) AS total FROM users ${where}`,
      values
    );

    const result = await db.query(
      `SELECT
        id,
        nom,
        email,
        telephone,
        role,
        statut,
        photo,
        created_at
       FROM users
       ${where}
       ORDER BY created_at DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      [...values, limit, offset]
    );

    const statsResult = await db.query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE statut = 'actif') AS actifs,
        COUNT(*) FILTER (WHERE statut = 'attente') AS attente,
        COUNT(*) FILTER (WHERE statut = 'bloque') AS bloques
      FROM users
      WHERE role = 'admin'
    `);

    const stats = statsResult.rows[0];
    const total = Number(count.rows[0].total);

    return res.json({
      success: true,
      users: result.rows,

      stats: {
        total: Number(stats.total),
        actifs: Number(stats.actifs),
        attente: Number(stats.attente),
        bloques: Number(stats.bloques),
      },

      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });

  } catch (error) {
    console.error("Erreur getUsers :", error);

    return res.status(500).json({
      success: false,
      message: "Erreur lors du chargement des administrateurs.",
    });
  }
};

// =====================================
// AJOUTER UN ADMINISTRATEUR
// =====================================

exports.createUser = async (req, res) => {
  try {
    const {
      nom,
      email,
      telephone,
      mot_de_passe,
      statut,
    } = req.body;

    if (!nom || !email || !mot_de_passe) {
      return res.status(400).json({
        success: false,
        message: "Nom, email et mot de passe obligatoires.",
      });
    }

    if (mot_de_passe.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Le mot de passe doit contenir au moins 8 caractères.",
      });
    }

    const emailNormalise = email.trim().toLowerCase();

    const existing = await db.query(
      "SELECT id FROM users WHERE LOWER(email) = $1",
      [emailNormalise]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Cette adresse email existe déjà.",
      });
    }

    const statuts = ["actif", "attente", "bloque"];

    const selectedStatus = statuts.includes(statut)
      ? statut
      : "actif";

    const passwordHash = await bcrypt.hash(mot_de_passe, 12);

    const result = await db.query(
      `INSERT INTO users
       (nom, email, telephone, role, statut, password)
       VALUES ($1, $2, $3, 'admin', $4, $5)
       RETURNING id, nom, email, telephone, role, statut, created_at`,
      [
        nom.trim(),
        emailNormalise,
        telephone || null,
        selectedStatus,
        passwordHash,
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Administrateur créé avec succès.",
      user: result.rows[0],
    });

  } catch (error) {
    console.error("Erreur createUser :", error);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la création de l'administrateur.",
    });
  }
};

// =====================================
// MODIFIER UN ADMINISTRATEUR
// =====================================

exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { nom, email, telephone, statut } = req.body;

    if (!nom || !email) {
      return res.status(400).json({
        success: false,
        message: "Le nom et l'email sont obligatoires.",
      });
    }

    const statuts = ["actif", "attente", "bloque"];

    if (!statuts.includes(statut)) {
      return res.status(400).json({
        success: false,
        message: "Statut invalide.",
      });
    }

    const result = await db.query(
      `UPDATE users
       SET nom = $1,
           email = $2,
           telephone = $3,
           statut = $4
       WHERE id = $5 AND role = 'admin'
       RETURNING id, nom, email, telephone, role, statut, created_at`,
      [
        nom.trim(),
        email.trim().toLowerCase(),
        telephone || null,
        statut,
        id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Administrateur introuvable.",
      });
    }

    return res.json({
      success: true,
      message: "Administrateur modifié avec succès.",
      user: result.rows[0],
    });

  } catch (error) {
    console.error("Erreur updateUser :", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Cette adresse email est déjà utilisée.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la modification.",
    });
  }
};

// =====================================
// MODIFIER LE STATUT
// =====================================

exports.updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { statut } = req.body;

    const statuts = ["actif", "attente", "bloque"];

    if (!statuts.includes(statut)) {
      return res.status(400).json({
        success: false,
        message: "Statut invalide.",
      });
    }

    const result = await db.query(
      `UPDATE users
       SET statut = $1
       WHERE id = $2 AND role = 'admin'
       RETURNING id, nom, email, statut`,
      [statut, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Administrateur introuvable.",
      });
    }

    return res.json({
      success: true,
      message: "Statut modifié avec succès.",
      user: result.rows[0],
    });

  } catch (error) {
    console.error("Erreur updateUserStatus :", error);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la modification du statut.",
    });
  }
};

// =====================================
// SUPPRIMER UN ADMINISTRATEUR
// =====================================

exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (Number(req.user?.id) === Number(id)) {
      return res.status(403).json({
        success: false,
        message: "Vous ne pouvez pas supprimer votre propre compte.",
      });
    }

    const result = await db.query(
      "DELETE FROM users WHERE id = $1 AND role = 'admin' RETURNING id",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Administrateur introuvable.",
      });
    }

    return res.json({
      success: true,
      message: "Administrateur supprimé avec succès.",
    });

  } catch (error) {
    console.error("Erreur deleteUser :", error);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la suppression.",
    });
  }
};