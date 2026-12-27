const db = require("../config/database");

const {
    createNotification
} = require("../services/notificationService");

// ======================================================
// NOTIFICATION ADMIN
// ======================================================

const notifierAdmin = async (notification) => {
    try {
        await createNotification(notification);
    } catch (error) {
        console.error(
            "ERREUR NOTIFICATION DEVIS :",
            error.message
        );
    }
};

// ======================================================
// 1. CRÉER UNE DEMANDE DE DEVIS
// POST /api/devis
// ======================================================

exports.createDevis = async (req, res) => {
    try {
        const {
            nom,
            email,
            telephone,
            entreprise,
            service,
            description
        } = req.body;

        if (
            !nom?.trim() ||
            !email?.trim() ||
            !telephone?.trim() ||
            !service?.trim() ||
            !description?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Veuillez remplir les champs obligatoires."
            });
        }

        const result = await db.query(
            `
            INSERT INTO devis (
                nom,
                email,
                telephone,
                entreprise,
                service,
                description,
                statut
            )

            VALUES ($1, $2, $3, $4, $5, $6, 'en_attente')

            RETURNING *
            `,
            [
                nom.trim(),
                email.trim().toLowerCase(),
                telephone.trim(),
                entreprise?.trim() || null,
                service.trim(),
                description.trim()
            ]
        );

        const devis = result.rows[0];

        // NOTIFICATION AUTOMATIQUE ADMIN

        await notifierAdmin({
            type: "devis",
            titre: "Nouvelle demande de devis",
            message:
                `${devis.nom} a envoyé une demande de devis ` +
                `pour le service : ${devis.service}.`,
            lien: "/admin/devis",
            reference_id: devis.id,
            reference_table: "devis"
        });

        return res.status(201).json({
            success: true,
            message: "Demande de devis envoyée.",
            devis
        });

    } catch (error) {
        console.error("ERREUR CRÉATION DEVIS :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur création devis."
        });
    }
};

// ======================================================
// 2. LISTE DES DEVIS
// GET /api/devis
// ======================================================

exports.getDevis = async (req, res) => {
    try {
        const result = await db.query(
            `
            SELECT *
            FROM devis
            ORDER BY created_at DESC
            `
        );

        return res.status(200).json({
            success: true,
            devis: result.rows
        });

    } catch (error) {
        console.error("ERREUR RÉCUPÉRATION DEVIS :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur récupération devis."
        });
    }
};

// ======================================================
// 3. DÉTAIL D'UN DEVIS
// GET /api/devis/:id
// ======================================================

exports.getDevisById = async (req, res) => {
    try {
        const result = await db.query(
            `
            SELECT *
            FROM devis
            WHERE id = $1
            `,
            [req.params.id]
        );

        if (!result.rowCount) {
            return res.status(404).json({
                success: false,
                message: "Devis introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            devis: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR DÉTAIL DEVIS :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur récupération devis."
        });
    }
};

// ======================================================
// 4. MODIFIER LE STATUT D'UN DEVIS
// PATCH /api/devis/:id
// ======================================================

exports.updateDevis = async (req, res) => {
    try {
        const { statut } = req.body;

        const statutsAutorises = [
            "en_attente",
            "accepte",
            "refuse",
            "termine"
        ];

        if (!statutsAutorises.includes(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        const result = await db.query(
            `
            UPDATE devis
            SET statut = $1
            WHERE id = $2
            RETURNING *
            `,
            [statut, req.params.id]
        );

        if (!result.rowCount) {
            return res.status(404).json({
                success: false,
                message: "Devis introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Devis mis à jour.",
            devis: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR MODIFICATION DEVIS :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur modification devis."
        });
    }
};

// ======================================================
// 5. SUPPRIMER UN DEVIS
// DELETE /api/devis/:id
// ======================================================

exports.deleteDevis = async (req, res) => {
    try {
        const result = await db.query(
            `
            DELETE FROM devis
            WHERE id = $1
            RETURNING id
            `,
            [req.params.id]
        );

        if (!result.rowCount) {
            return res.status(404).json({
                success: false,
                message: "Devis introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Devis supprimé."
        });

    } catch (error) {
        console.error("ERREUR SUPPRESSION DEVIS :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur suppression devis."
        });
    }
};