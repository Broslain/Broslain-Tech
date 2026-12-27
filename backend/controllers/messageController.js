const db = require("../config/database");

// Vérifier que l'utilisateur est administrateur
async function verifierAdmin(userId) {
  const result = await db.query(
    `SELECT id
     FROM admins
     WHERE user_id = $1
     AND statut = 'actif'`,
    [userId]
  );

  return result.rows.length > 0;
}

// Récupérer les messages et statistiques
exports.getMessages = async (req, res) => {
  try {
    const userId = req.user.id || req.user.userId;

    if (!(await verifierAdmin(userId))) {
      return res.status(403).json({
        message: "Accès réservé aux administrateurs.",
      });
    }

    const {
      recherche = "",
      statut = "",
      sujet = "",
      debut = "",
      fin = "",
      page = 1,
      limit = 8,
    } = req.query;

    const conditions = [];
    const values = [];

    const addCondition = (condition, value) => {
      values.push(value);
      conditions.push(condition.replace("?", `$${values.length}`));
    };

    if (statut) {
      addCondition("statut = ?", statut);
    }

    if (sujet) {
      addCondition("sujet = ?", sujet);
    }

    if (debut) {
      addCondition("created_at >= ?::date", debut);
    }

    if (fin) {
      addCondition("created_at < (?::date + INTERVAL '1 day')", fin);
    }

    if (recherche.trim()) {
      values.push(`%${recherche.trim()}%`);
      const index = values.length;

      conditions.push(`
        (
          nom ILIKE $${index}
          OR email ILIKE $${index}
          OR telephone ILIKE $${index}
          OR sujet ILIKE $${index}
          OR message ILIKE $${index}
        )
      `);
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const pageNumber = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(limit, 10) || 8));
    const offset = (pageNumber - 1) * pageSize;

    const countResult = await db.query(
      `SELECT COUNT(*)::int AS total
       FROM contacts ${where}`,
      values
    );

    const total = countResult.rows[0].total;

    const messagesResult = await db.query(
      `SELECT *
       FROM contacts
       ${where}
       ORDER BY created_at DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      [...values, pageSize, offset]
    );

    const statsResult = await db.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (
          WHERE LOWER(COALESCE(statut, 'non_lu')) = 'lu'
        )::int AS lus,
        COUNT(*) FILTER (
          WHERE LOWER(COALESCE(statut, 'non_lu')) = 'non_lu'
        )::int AS non_lus,
        COUNT(*) FILTER (
          WHERE LOWER(COALESCE(statut, 'non_lu')) = 'traite'
        )::int AS traites
      FROM contacts
    `);

    res.json({
      messages: messagesResult.rows,
      stats: statsResult.rows[0],
      pagination: {
        page: pageNumber,
        limit: pageSize,
        total,
        pages: Math.ceil(total / pageSize),
      },
    });

  } catch (error) {
    console.error("Erreur getMessages :", error);

    res.status(500).json({
      message: "Erreur lors de la récupération des messages.",
    });
  }
};

// Consulter un message
exports.getMessageById = async (req, res) => {
  try {
    const userId = req.user.id || req.user.userId;

    if (!(await verifierAdmin(userId))) {
      return res.status(403).json({
        message: "Accès refusé.",
      });
    }

    const result = await db.query(
      "SELECT * FROM contacts WHERE id = $1",
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Message introuvable.",
      });
    }

    res.json(result.rows[0]);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la consultation.",
    });
  }
};

// Modifier le statut
exports.updateMessageStatus = async (req, res) => {
  try {
    const userId = req.user.id || req.user.userId;

    if (!(await verifierAdmin(userId))) {
      return res.status(403).json({
        message: "Accès refusé.",
      });
    }

    const { statut } = req.body;

    const statutsAutorises = ["non_lu", "lu", "traite"];

    if (!statutsAutorises.includes(statut)) {
      return res.status(400).json({
        message: "Statut invalide.",
      });
    }

    const result = await db.query(
      `UPDATE contacts
       SET statut = $1
       WHERE id = $2
       RETURNING *`,
      [statut, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Message introuvable.",
      });
    }

    res.json({
      message: "Statut modifié avec succès.",
      contact: result.rows[0],
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la modification.",
    });
  }
};

// Supprimer un message
exports.deleteMessage = async (req, res) => {
  try {
    const userId = req.user.id || req.user.userId;

    if (!(await verifierAdmin(userId))) {
      return res.status(403).json({
        message: "Accès refusé.",
      });
    }

    const result = await db.query(
      "DELETE FROM contacts WHERE id = $1 RETURNING id",
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Message introuvable.",
      });
    }

    res.json({
      message: "Message supprimé avec succès.",
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la suppression.",
    });
  }
};