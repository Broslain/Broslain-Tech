const express = require("express");
const router = express.Router();

const db = require("../config/database");

const {
  authenticateToken,
  requireAdmin,
} = require("../middleware/authMiddleware");

router.use(authenticateToken, requireAdmin);

// ======================================
// OUTIL : COMPTER LES ENREGISTREMENTS
// ======================================

async function countTable(table) {
  const tablesAutorisees = [
    "users",
    "products",
    "formations",
    "contacts",
    "devis",
  ];

  if (!tablesAutorisees.includes(table)) {
    return 0;
  }

  try {
    const result = await db.query(
      `SELECT COUNT(*) AS total FROM ${table}`
    );

    return Number(result.rows[0].total);
  } catch (error) {
    console.error(`Erreur comptage ${table}:`, error.message);
    return 0;
  }
}

// ======================================
// OUTIL : STATISTIQUES MENSUELLES
// ======================================

async function monthlyStats(table) {
  const tablesAutorisees = [
    "users",
    "products",
    "formations",
    "contacts",
    "devis",
  ];

  if (!tablesAutorisees.includes(table)) {
    return [];
  }

  try {
    const result = await db.query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') AS mois,
        COUNT(*) AS total
      FROM ${table}
      WHERE created_at >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', created_at)
      ORDER BY DATE_TRUNC('month', created_at)
    `);

    return result.rows.map((row) => ({
      mois: row.mois,
      total: Number(row.total),
    }));
  } catch (error) {
    console.error(`Erreur statistiques ${table}:`, error.message);
    return [];
  }
}

// ======================================
// GET : STATISTIQUES GÉNÉRALES
// ======================================

router.get("/stats", async (req, res) => {
  try {
    const [
      utilisateurs,
      produits,
      formations,
      messages,
      devis,
    ] = await Promise.all([
      countTable("users"),
      countTable("products"),
      countTable("formations"),
      countTable("contacts"),
      countTable("devis"),
    ]);

    const [
      usersMensuels,
      productsMensuels,
      formationsMensuelles,
      messagesMensuels,
      devisMensuels,
    ] = await Promise.all([
      monthlyStats("users"),
      monthlyStats("products"),
      monthlyStats("formations"),
      monthlyStats("contacts"),
      monthlyStats("devis"),
    ]);

    // Regroupement des données mensuelles
    const moisMap = {};

    const ajouterStats = (liste, cle) => {
      liste.forEach((item) => {
        if (!moisMap[item.mois]) {
          moisMap[item.mois] = {
            mois: item.mois,
            utilisateurs: 0,
            produits: 0,
            formations: 0,
            messages: 0,
            devis: 0,
          };
        }

        moisMap[item.mois][cle] = item.total;
      });
    };

    ajouterStats(usersMensuels, "utilisateurs");
    ajouterStats(productsMensuels, "produits");
    ajouterStats(formationsMensuelles, "formations");
    ajouterStats(messagesMensuels, "messages");
    ajouterStats(devisMensuels, "devis");

    const evolution = Object.values(moisMap).sort(
      (a, b) => a.mois.localeCompare(b.mois)
    );

    const repartition = [
      { nom: "Utilisateurs", valeur: utilisateurs },
      { nom: "Produits", valeur: produits },
      { nom: "Formations", valeur: formations },
      { nom: "Messages", valeur: messages },
      { nom: "Devis", valeur: devis },
    ];

    return res.json({
      success: true,

      statistiques: {
        utilisateurs,
        produits,
        formations,
        messages,
        devis,
        total:
          utilisateurs +
          produits +
          formations +
          messages +
          devis,
      },

      evolution,
      repartition,
    });
  } catch (error) {
    console.error("Erreur statistiques:", error);

    return res.status(500).json({
      success: false,
      message: "Impossible de charger les statistiques.",
    });
  }
});

module.exports = router;