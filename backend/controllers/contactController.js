
const db = require("../config/database");

// ======================================================
// NORMALISATION DES STATUTS
// ======================================================

const normaliserStatut = (statut) => {
  const valeur = String(statut || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

  const correspondances = {
    "non_lu": "non_lu",
    "lu": "lu",
    "traite": "traite",
    "traité": "traite"
  };

  return correspondances[valeur] || "non_lu";
};

// ======================================================
// ENVOYER UN MESSAGE (PUBLIC)
// ======================================================

exports.createContact = async (req, res) => {
  try {
    const {
      nom,
      email,
      telephone,
      sujet,
      message
    } = req.body;

    if (
      !nom?.trim() ||
      !email?.trim() ||
      !sujet?.trim() ||
      !message?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Veuillez remplir tous les champs obligatoires."
      });
    }

    const emailNormalise = email.trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(emailNormalise)) {
      return res.status(400).json({
        success: false,
        message: "Veuillez saisir une adresse e-mail valide."
      });
    }

    if (
      nom.trim().length > 100 ||
      emailNormalise.length > 150 ||
      sujet.trim().length > 150 ||
      message.trim().length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: "Un ou plusieurs champs dépassent la longueur autorisée."
      });
    }

    const telephoneNormalise = telephone?.trim() || null;

    const result = await db.query(
      `INSERT INTO contacts
       (nom, email, telephone, sujet, message, statut)
       VALUES ($1, $2, $3, $4, $5, 'non_lu')
       RETURNING *`,
      [
        nom.trim(),
        emailNormalise,
        telephoneNormalise,
        sujet.trim(),
        message.trim()
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Votre message a été envoyé avec succès.",
      contact: result.rows[0]
    });

  } catch (error) {
    console.error("Erreur createContact :", error);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de l'envoi du message."
    });
  }
};


// ======================================================
// AFFICHER TOUS LES MESSAGES (ADMIN)
// AVEC STATISTIQUES, RECHERCHE ET PAGINATION
// ======================================================

exports.getContacts = async (req, res) => {
  try {
    const {
      recherche = "",
      statut = "",
      sujet = "",
      debut = "",
      fin = ""
    } = req.query;

    const page = Math.max(parseInt(req.query.page) || 1, 1);

    const limit = Math.min(
      Math.max(parseInt(req.query.limit) || 8, 1),
      100
    );

    const offset = (page - 1) * limit;

    // --------------------------------------------------
    // CONSTRUCTION DES FILTRES
    // --------------------------------------------------

    const conditions = [];
    const valeurs = [];

    const ajouterCondition = (condition, valeur) => {
      valeurs.push(valeur);
      conditions.push(condition.replace("?", `$${valeurs.length}`));
    };

    if (recherche.trim()) {
      ajouterCondition(
        `(
          nom ILIKE ?
          OR email ILIKE ?
          OR telephone ILIKE ?
          OR sujet ILIKE ?
          OR message ILIKE ?
        )`,
        `%${recherche.trim()}%`
      );

      // Les cinq champs utilisent le même paramètre.
      const index = valeurs.length;

      conditions[conditions.length - 1] = `(
        nom ILIKE $${index}
        OR email ILIKE $${index}
        OR telephone ILIKE $${index}
        OR sujet ILIKE $${index}
        OR message ILIKE $${index}
      )`;
    }

    if (statut) {
      const statutNormalise = normaliserStatut(statut);

      ajouterCondition(
        `LOWER(REPLACE(TRIM(statut), ' ', '_')) = ?`,
        statutNormalise
      );
    }

    if (sujet.trim()) {
      ajouterCondition(
        `sujet = ?`,
        sujet.trim()
      );
    }

    if (debut) {
      ajouterCondition(
        `created_at >= ?::date`,
        debut
      );
    }

    if (fin) {
      ajouterCondition(
        `created_at < (?::date + INTERVAL '1 day')`,
        fin
      );
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    // --------------------------------------------------
    // RÉCUPÉRER LES MESSAGES FILTRÉS
    // --------------------------------------------------

    const messagesResult = await db.query(
      `SELECT
        id,
        nom,
        email,
        telephone,
        sujet,
        message,
        CASE
          WHEN LOWER(REPLACE(TRIM(statut), ' ', '_')) = 'non_lu'
            THEN 'non_lu'
          WHEN LOWER(REPLACE(TRIM(statut), ' ', '_')) = 'lu'
            THEN 'lu'
          WHEN LOWER(REPLACE(TRIM(statut), ' ', '_')) IN ('traite', 'traité')
            THEN 'traite'
          ELSE 'non_lu'
        END AS statut,
        created_at
       FROM contacts
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${valeurs.length + 1}
       OFFSET $${valeurs.length + 2}`,
      [...valeurs, limit, offset]
    );

    // --------------------------------------------------
    // TOTAL DES MESSAGES FILTRÉS
    // --------------------------------------------------

    const totalResult = await db.query(
      `SELECT COUNT(*) AS total
       FROM contacts
       ${whereClause}`,
      valeurs
    );

    const totalFiltre = Number(totalResult.rows[0].total);

    // --------------------------------------------------
    // STATISTIQUES GLOBALES
    // Indépendantes des filtres de recherche
    // --------------------------------------------------

    const statsResult = await db.query(
      `SELECT
        COUNT(*) AS total,

        COUNT(*) FILTER (
          WHERE LOWER(REPLACE(TRIM(statut), ' ', '_')) = 'lu'
        ) AS lus,

        COUNT(*) FILTER (
          WHERE LOWER(REPLACE(TRIM(statut), ' ', '_')) = 'non_lu'
        ) AS non_lus,

        COUNT(*) FILTER (
          WHERE LOWER(REPLACE(TRIM(statut), ' ', '_')) IN ('traite', 'traité')
        ) AS traites

       FROM contacts`
    );

    const stats = {
      total: Number(statsResult.rows[0].total),
      lus: Number(statsResult.rows[0].lus),
      non_lus: Number(statsResult.rows[0].non_lus),
      traites: Number(statsResult.rows[0].traites)
    };

    return res.status(200).json({
      success: true,
      contacts: messagesResult.rows,
      stats,
      pagination: {
        page,
        limit,
        total: totalFiltre,
        pages: Math.max(1, Math.ceil(totalFiltre / limit))
      }
    });

  } catch (error) {
    console.error("Erreur getContacts :", error);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des messages."
    });
  }
};


// ======================================================
// AFFICHER UN MESSAGE (ADMIN)
// ======================================================

exports.getContactById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide."
      });
    }

    const result = await db.query(
      `SELECT
        id,
        nom,
        email,
        telephone,
        sujet,
        message,
        CASE
          WHEN LOWER(REPLACE(TRIM(statut), ' ', '_')) = 'non_lu'
            THEN 'non_lu'
          WHEN LOWER(REPLACE(TRIM(statut), ' ', '_')) = 'lu'
            THEN 'lu'
          WHEN LOWER(REPLACE(TRIM(statut), ' ', '_')) IN ('traite', 'traité')
            THEN 'traite'
          ELSE 'non_lu'
        END AS statut,
        created_at
       FROM contacts
       WHERE id = $1`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Message introuvable."
      });
    }

    return res.status(200).json({
      success: true,
      contact: result.rows[0]
    });

  } catch (error) {
    console.error("Erreur getContactById :", error);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération du message."
    });
  }
};


// ======================================================
// MODIFIER LE STATUT D'UN MESSAGE (ADMIN)
// ======================================================

exports.updateContact = async (req, res) => {
  try {
    const { id } = req.params;
    const { statut } = req.body;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide."
      });
    }

    const statutsAutorises = [
      "non_lu",
      "lu",
      "traite",
      "traité"
    ];

    if (!statutsAutorises.includes(String(statut).toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: "Statut invalide."
      });
    }

    const statutFinal = normaliserStatut(statut);

    const result = await db.query(
      `UPDATE contacts
       SET statut = $1
       WHERE id = $2
       RETURNING *`,
      [statutFinal, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Message introuvable."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Statut modifié avec succès.",
      contact: result.rows[0]
    });

  } catch (error) {
    console.error("Erreur updateContact :", error);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la modification du statut."
    });
  }
};


// Alias
exports.updateContactStatus = exports.updateContact;


// ======================================================
// SUPPRIMER UN MESSAGE (ADMIN)
// ======================================================

exports.deleteContact = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide."
      });
    }

    const result = await db.query(
      `DELETE FROM contacts
       WHERE id = $1
       RETURNING id`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Message introuvable."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message supprimé avec succès."
    });

  } catch (error) {
    console.error("Erreur deleteContact :", error);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la suppression du message."
    });
  }
};
