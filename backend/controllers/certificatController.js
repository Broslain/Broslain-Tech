
const db = require("../config/database");

const {
    createNotification
} = require("../services/notificationService");

// ======================================================
// FONCTIONS UTILITAIRES
// ======================================================

const getUserId = (req) => {
    return req.user?.id;
};

const sendError = (res, status, message) => {
    return res.status(status).json({
        success: false,
        message
    });
};

// ======================================================
// 1. RÉCUPÉRER LES CERTIFICATS DE L'UTILISATEUR
// GET /api/certificats/mes-certificats
// ======================================================

exports.getMesCertificats = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);

        if (!utilisateurId) {
            return sendError(
                res,
                401,
                "Utilisateur non authentifié."
            );
        }

        const result = await db.query(
            `
            SELECT
                c.id,
                c.utilisateur_id,
                c.formation_id,
                c.numero_certificat,
                c.prix,
                c.montant,
                c.statut,
                c.date_paiement,
                c.date_emission,
                c.fichier_pdf,
                c.created_at AS date_demande,

                COALESCE(f.titre, f.nom) AS formation_titre,
                f.description AS formation_description,
                f.image AS formation_image,
                f.duree AS formation_duree,
                f.formateur

            FROM certificats c

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE c.utilisateur_id = $1

            ORDER BY c.created_at DESC, c.id DESC
            `,
            [utilisateurId]
        );

        return res.status(200).json({
            success: true,
            total: result.rows.length,
            certificats: result.rows
        });

    } catch (error) {
        console.error(
            "ERREUR RÉCUPÉRATION CERTIFICATS :",
            error
        );

        return sendError(
            res,
            500,
            "Impossible de récupérer vos certificats."
        );
    }
};

// ======================================================
// 2. DEMANDER UN CERTIFICAT
// POST /api/certificats/demander/:formationId
// ======================================================

exports.demanderCertificat = async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const utilisateurId = getUserId(req);
        const formationId = Number(req.params.formationId);

        // --------------------------------------------------
        // Vérification utilisateur
        // --------------------------------------------------

        if (!utilisateurId) {
            return sendError(
                res,
                401,
                "Utilisateur non authentifié."
            );
        }

        if (
            !Number.isInteger(formationId) ||
            formationId <= 0
        ) {
            return sendError(
                res,
                400,
                "Identifiant de formation invalide."
            );
        }

        // --------------------------------------------------
        // Vérification du tarif
        // --------------------------------------------------

        const prixCertificat = Number(
            process.env.TARIF_CERTIFICAT_XAF
        );

        if (
            !Number.isFinite(prixCertificat) ||
            prixCertificat <= 0
        ) {
            return sendError(
                res,
                503,
                "Le tarif du certificat n'est pas configuré. Contactez l'administration."
            );
        }

        // --------------------------------------------------
        // Connexion et début de transaction
        // --------------------------------------------------

        client = await db.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // --------------------------------------------------
        // Vérifier que la formation existe
        // --------------------------------------------------

        const formationResult = await client.query(
            `
            SELECT id, titre, nom
            FROM formations
            WHERE id = $1
            `,
            [formationId]
        );

        if (formationResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                404,
                "Formation introuvable."
            );
        }

        // --------------------------------------------------
        // Vérifier les leçons publiées et la progression
        // --------------------------------------------------

        const progressionResult = await client.query(
            `
            SELECT
                COUNT(l.id)::INTEGER AS total_lecons,

                COUNT(
                    CASE
                        WHEN pl.statut = 'terminee'
                         AND pl.progression = 100
                        THEN 1
                    END
                )::INTEGER AS lecons_terminees

            FROM chapitres c

            INNER JOIN lecons l
                ON l.chapitre_id = c.id

            LEFT JOIN progression_lecons pl
                ON pl.lecon_id = l.id
                AND pl.utilisateur_id = $2

            WHERE c.formation_id = $1
              AND c.statut = 'publie'
              AND l.statut = 'publie'
            `,
            [formationId, utilisateurId]
        );

        const totalLecons =
            progressionResult.rows[0].total_lecons;

        const leconsTerminees =
            progressionResult.rows[0].lecons_terminees;

        if (totalLecons === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                400,
                "Cette formation ne contient aucune leçon publiée."
            );
        }

        if (leconsTerminees < totalLecons) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return sendError(
                res,
                400,
                `Vous devez terminer toutes les leçons avant de demander votre certificat. Progression : ${leconsTerminees}/${totalLecons}.`
            );
        }

        // --------------------------------------------------
        // Vérifier une demande existante
        // --------------------------------------------------

        const existingResult = await client.query(
            `
            SELECT
                id,
                statut,
                prix,
                montant,
                created_at

            FROM certificats

            WHERE utilisateur_id = $1
              AND formation_id = $2
              AND statut <> 'annule'

            ORDER BY created_at DESC, id DESC
            LIMIT 1
            `,
            [utilisateurId, formationId]
        );

        if (existingResult.rows.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                success: false,
                message: "Vous avez déjà une demande de certificat pour cette formation.",
                certificat: existingResult.rows[0]
            });
        }

        // --------------------------------------------------
        // Créer la demande de certificat
        // --------------------------------------------------

        const insertResult = await client.query(
            `
            INSERT INTO certificats (
                utilisateur_id,
                formation_id,
                prix,
                montant,
                statut
            )
            VALUES ($1, $2, $3, $3, 'en_attente')
            RETURNING *
            `,
            [
                utilisateurId,
                formationId,
                prixCertificat
            ]
        );

        const certificat = insertResult.rows[0];

        // --------------------------------------------------
        // Valider la transaction
        // --------------------------------------------------

        await client.query("COMMIT");
        transactionStarted = false;

        // --------------------------------------------------
        // NOTIFICATION ADMINISTRATEUR
        // --------------------------------------------------

        try {
            await createNotification({
                type: "certificat",
                titre: "Nouvelle demande de certificat",
                message:
                    `Un utilisateur a demandé un certificat pour la formation ${formationResult.rows[0].titre || formationResult.rows[0].nom}.`,
                lien: "/admin/certificats",
                reference_id: certificat.id,
                reference_table: "certificats"
            });

        } catch (notificationError) {
            console.error(
                "ERREUR NOTIFICATION CERTIFICAT :",
                notificationError.message
            );
        }

        // --------------------------------------------------
        // RÉPONSE
        // --------------------------------------------------

        return res.status(201).json({
            success: true,
            message: "Votre demande de certificat a été enregistrée. Vous pouvez maintenant procéder au paiement.",
            certificat
        });

    } catch (error) {

        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "ERREUR ROLLBACK CERTIFICAT :",
                    rollbackError
                );
            }
        }

        console.error(
            "ERREUR DEMANDE CERTIFICAT :",
            error
        );

        return sendError(
            res,
            500,
            "Une erreur est survenue lors de la demande du certificat."
        );

    } finally {

        if (client) {
            client.release();
        }
    }
};
