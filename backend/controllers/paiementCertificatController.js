
const db = require("../config/database");

const {
    createNotification
} = require("../services/notificationService");

// ======================================================
// CONSTANTES
// ======================================================

const MOYENS_PAIEMENT = [
    "airtel_money",
    "moov_money",
    "crypto",
    "carte_bancaire"
];

const STATUTS_PAIEMENT = [
    "en_attente",
    "en_verification",
    "confirme",
    "echoue",
    "annule",
    "rembourse"
];

const getUserId = (req) => req.user?.id;

// ======================================================
// UTILITAIRES
// ======================================================

const envoyerErreur = (res, message, status = 500) => {
    return res.status(status).json({
        success: false,
        message
    });
};

// ======================================================
// CRÉER UNE NOTIFICATION SANS BLOQUER LE PAIEMENT
// ======================================================

const notifierAdmin = async (notification) => {
    try {
        await createNotification(notification);
    } catch (error) {
        console.error(
            "ERREUR NOTIFICATION PAIEMENT :",
            error.message
        );
    }
};

// ======================================================
// FILTRES ADMIN
// ======================================================

const getFiltres = (query) => {
    const conditions = [];
    const valeurs = [];

    if (
        query.statut &&
        STATUTS_PAIEMENT.includes(query.statut)
    ) {
        valeurs.push(query.statut);
        conditions.push(`p.statut = $${valeurs.length}`);
    }

    if (
        query.moyen &&
        MOYENS_PAIEMENT.includes(query.moyen)
    ) {
        valeurs.push(query.moyen);
        conditions.push(`p.moyen_paiement = $${valeurs.length}`);
    }

    if (query.recherche && query.recherche.trim()) {
        valeurs.push(`%${query.recherche.trim()}%`);

        conditions.push(`(
            u.nom ILIKE $${valeurs.length}
            OR u.prenom ILIKE $${valeurs.length}
            OR u.email ILIKE $${valeurs.length}
            OR u.telephone ILIKE $${valeurs.length}
            OR p.reference_transaction ILIKE $${valeurs.length}
            OR c.numero_certificat ILIKE $${valeurs.length}
            OR f.titre ILIKE $${valeurs.length}
            OR f.nom ILIKE $${valeurs.length}
        )`);
    }

    return {
        conditions,
        valeurs,
        where: conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : ""
    };
};

// ======================================================
// 1. RÉCUPÉRER MES PAIEMENTS
// GET /mes-paiements
// ======================================================

exports.getMesPaiements = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);

        if (!utilisateurId) {
            return envoyerErreur(
                res,
                "Utilisateur non authentifié.",
                401
            );
        }

        const result = await db.query(
            `
            SELECT
                p.id,
                p.certificat_id,
                p.utilisateur_id,
                p.moyen_paiement,
                p.montant,
                p.devise,
                p.reference_transaction,
                p.statut,
                p.date_paiement,
                p.created_at,

                c.numero_certificat,
                c.statut AS statut_certificat,

                COALESCE(f.titre, f.nom) AS formation_titre

            FROM paiements_certificats p

            INNER JOIN certificats c
                ON c.id = p.certificat_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE p.utilisateur_id = $1

            ORDER BY p.created_at DESC, p.id DESC
            `,
            [utilisateurId]
        );

        return res.status(200).json({
            success: true,
            total: result.rows.length,
            paiements: result.rows
        });

    } catch (error) {
        console.error("ERREUR MES PAIEMENTS :", error);

        return envoyerErreur(
            res,
            "Impossible de récupérer vos paiements."
        );
    }
};

// ======================================================
// 2. CRÉER UN PAIEMENT
// POST /:certificatId
// ======================================================

exports.creerPaiement = async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const utilisateurId = getUserId(req);
        const certificatId = Number(req.params.certificatId);

        const {
            moyen_paiement,
            reference_transaction
        } = req.body;

        if (!utilisateurId) {
            return envoyerErreur(
                res,
                "Utilisateur non authentifié.",
                401
            );
        }

        if (
            !Number.isInteger(certificatId) ||
            certificatId <= 0
        ) {
            return envoyerErreur(
                res,
                "Identifiant du certificat invalide.",
                400
            );
        }

        if (!MOYENS_PAIEMENT.includes(moyen_paiement)) {
            return envoyerErreur(
                res,
                "Moyen de paiement invalide.",
                400
            );
        }

        if (moyen_paiement === "carte_bancaire") {
            return envoyerErreur(
                res,
                "Le paiement par carte bancaire n'est pas encore disponible.",
                400
            );
        }

        if (
            typeof reference_transaction !== "string" ||
            reference_transaction.trim().length < 3
        ) {
            return envoyerErreur(
                res,
                "Veuillez fournir une référence de transaction valide.",
                400
            );
        }

        client = await db.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // Vérifier le certificat

        const certificatResult = await client.query(
            `
            SELECT
                id,
                utilisateur_id,
                COALESCE(montant, prix) AS montant,
                statut

            FROM certificats

            WHERE id = $1
              AND utilisateur_id = $2

            FOR UPDATE
            `,
            [certificatId, utilisateurId]
        );

        if (certificatResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return envoyerErreur(
                res,
                "Certificat introuvable.",
                404
            );
        }

        const certificat = certificatResult.rows[0];

        if (certificat.statut !== "en_attente") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return envoyerErreur(
                res,
                "Ce certificat n'est pas en attente de paiement.",
                400
            );
        }

        const montant = Number(certificat.montant);

        if (!Number.isFinite(montant) || montant <= 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return envoyerErreur(
                res,
                "Le montant du certificat est invalide.",
                400
            );
        }

        // Vérifier un paiement existant

        const paiementExistant = await client.query(
            `
            SELECT id, statut

            FROM paiements_certificats

            WHERE certificat_id = $1

            AND statut IN (
                'en_attente',
                'en_verification',
                'confirme'
            )

            LIMIT 1
            `,
            [certificatId]
        );

        if (paiementExistant.rows.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return envoyerErreur(
                res,
                "Un paiement existe déjà pour ce certificat.",
                409
            );
        }

        // Enregistrer le paiement

        const paiementResult = await client.query(
            `
            INSERT INTO paiements_certificats (
                certificat_id,
                utilisateur_id,
                moyen_paiement,
                montant,
                devise,
                reference_transaction,
                statut,
                created_at,
                updated_at
            )

            VALUES (
                $1,
                $2,
                $3,
                $4,
                'XAF',
                $5,
                'en_verification',
                CURRENT_TIMESTAMP,
                CURRENT_TIMESTAMP
            )

            RETURNING *
            `,
            [
                certificatId,
                utilisateurId,
                moyen_paiement,
                montant,
                reference_transaction.trim()
            ]
        );

        const paiement = paiementResult.rows[0];

        await client.query("COMMIT");
        transactionStarted = false;

        // NOTIFICATION ADMIN

        const nomMoyen = {
            airtel_money: "Airtel Money",
            moov_money: "Moov Money",
            crypto: "Cryptomonnaie",
            carte_bancaire: "Carte bancaire"
        };

        await notifierAdmin({
            type: "paiement",
            titre: "Nouveau paiement à vérifier",
            message:
                `Un utilisateur a soumis un paiement de ${montant} XAF ` +
                `via ${nomMoyen[moyen_paiement]}. ` +
                `Référence : ${reference_transaction.trim()}.`,
            lien: "/admin/paiements",
            reference_id: paiement.id,
            reference_table: "paiements_certificats"
        });

        return res.status(201).json({
            success: true,
            message: "Votre paiement a été enregistré et envoyé pour vérification.",
            paiement
        });

    } catch (error) {
        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "ERREUR ROLLBACK PAIEMENT :",
                    rollbackError.message
                );
            }
        }

        console.error("ERREUR CRÉATION PAIEMENT :", error);

        return envoyerErreur(
            res,
            "Impossible d'enregistrer votre paiement."
        );

    } finally {
        if (client) {
            client.release();
        }
    }
};

// ======================================================
// 3. RÉCUPÉRER TOUS LES PAIEMENTS ADMIN
// GET /admin
// ======================================================

exports.getTousLesPaiements = async (req, res) => {
    try {
        const page = Math.max(
            1,
            parseInt(req.query.page, 10) || 1
        );

        const limite = Math.min(
            100,
            Math.max(1, parseInt(req.query.limite, 10) || 10)
        );

        const offset = (page - 1) * limite;

        const {
            valeurs,
            where
        } = getFiltres(req.query);

        const listeValeurs = [
            ...valeurs,
            limite,
            offset
        ];

        const paiementsResult = await db.query(
            `
            SELECT
                p.id,
                p.certificat_id,
                p.utilisateur_id,
                p.moyen_paiement,
                p.montant,
                p.devise,
                p.reference_transaction,
                p.statut,
                p.date_paiement,
                p.created_at,
                p.updated_at,

                u.nom,
                u.prenom,
                u.email,
                u.telephone,

                c.numero_certificat,
                c.statut AS statut_certificat,

                COALESCE(f.titre, f.nom) AS formation_titre,
                f.titre,
                f.nom AS formation_nom

            FROM paiements_certificats p

            INNER JOIN users u
                ON u.id = p.utilisateur_id

            INNER JOIN certificats c
                ON c.id = p.certificat_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            ${where}

            ORDER BY p.created_at DESC, p.id DESC

            LIMIT $${valeurs.length + 1}
            OFFSET $${valeurs.length + 2}
            `,
            listeValeurs
        );

        const totalResult = await db.query(
            `
            SELECT COUNT(*) AS total

            FROM paiements_certificats p

            INNER JOIN users u
                ON u.id = p.utilisateur_id

            INNER JOIN certificats c
                ON c.id = p.certificat_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            ${where}
            `,
            valeurs
        );

        const statistiquesResult = await db.query(
            `
            SELECT
                COUNT(*) AS total,

                COUNT(*) FILTER (
                    WHERE statut IN (
                        'en_attente',
                        'en_verification'
                    )
                ) AS en_attente,

                COUNT(*) FILTER (
                    WHERE statut = 'confirme'
                ) AS confirmes,

                COUNT(*) FILTER (
                    WHERE statut = 'echoue'
                ) AS rejetes,

                COALESCE(
                    SUM(montant) FILTER (
                        WHERE statut = 'confirme'
                    ),
                    0
                ) AS montant_encaisse

            FROM paiements_certificats
            `
        );

        const total = Number(totalResult.rows[0].total);

        return res.status(200).json({
            success: true,
            total,
            page,
            limite,
            totalPages: Math.ceil(total / limite),
            paiements: paiementsResult.rows,
            statistiques: statistiquesResult.rows[0]
        });

    } catch (error) {
        console.error("ERREUR LISTE PAIEMENTS ADMIN :", error);

        return envoyerErreur(
            res,
            "Impossible de récupérer les paiements."
        );
    }
};

// ======================================================
// 4. CONFIRMER UN PAIEMENT
// PATCH /:id/confirmer
// ======================================================

exports.confirmerPaiement = async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const paiementId = Number(req.params.id);

        if (
            !Number.isInteger(paiementId) ||
            paiementId <= 0
        ) {
            return envoyerErreur(
                res,
                "Identifiant invalide.",
                400
            );
        }

        client = await db.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        const paiementResult = await client.query(
            `
            SELECT
                p.id,
                p.certificat_id,
                p.statut,
                c.statut AS statut_certificat

            FROM paiements_certificats p

            INNER JOIN certificats c
                ON c.id = p.certificat_id

            WHERE p.id = $1

            FOR UPDATE OF p, c
            `,
            [paiementId]
        );

        if (paiementResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return envoyerErreur(
                res,
                "Paiement introuvable.",
                404
            );
        }

        const paiement = paiementResult.rows[0];

        if (
            !["en_verification", "en_attente"].includes(
                paiement.statut
            )
        ) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return envoyerErreur(
                res,
                "Ce paiement ne peut pas être confirmé.",
                400
            );
        }

        if (paiement.statut_certificat !== "en_attente") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return envoyerErreur(
                res,
                "Le certificat n'est pas en attente de paiement.",
                400
            );
        }

        await client.query(
            `
            UPDATE paiements_certificats

            SET
                statut = 'confirme',
                date_paiement = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $1
            `,
            [paiementId]
        );

        await client.query(
            `
            UPDATE certificats

            SET
                statut = 'paye',
                date_paiement = CURRENT_TIMESTAMP

            WHERE id = $1
            `,
            [paiement.certificat_id]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        // NOTIFICATION ADMIN

        await notifierAdmin({
            type: "paiement_confirme",
            titre: "Paiement confirmé",
            message:
                `Le paiement numéro ${paiementId} a été confirmé. ` +
                `Le certificat numéro ${paiement.certificat_id} ` +
                `peut maintenant être émis.`,
            lien: "/admin/certificats",
            reference_id: paiementId,
            reference_table: "paiements_certificats"
        });

        return res.status(200).json({
            success: true,
            message: "Paiement confirmé avec succès. Le certificat peut maintenant être émis."
        });

    } catch (error) {
        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "ERREUR ROLLBACK CONFIRMATION :",
                    rollbackError.message
                );
            }
        }

        console.error("ERREUR CONFIRMATION PAIEMENT :", error);

        return envoyerErreur(
            res,
            "Impossible de confirmer le paiement."
        );

    } finally {
        if (client) {
            client.release();
        }
    }
};

// ======================================================
// 5. REJETER UN PAIEMENT
// PATCH /:id/rejeter
// ======================================================

exports.rejeterPaiement = async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const paiementId = Number(req.params.id);

        if (
            !Number.isInteger(paiementId) ||
            paiementId <= 0
        ) {
            return envoyerErreur(
                res,
                "Identifiant invalide.",
                400
            );
        }

        client = await db.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        const paiementResult = await client.query(
            `
            SELECT id, statut

            FROM paiements_certificats

            WHERE id = $1

            FOR UPDATE
            `,
            [paiementId]
        );

        if (paiementResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return envoyerErreur(
                res,
                "Paiement introuvable.",
                404
            );
        }

        const paiement = paiementResult.rows[0];

        if (
            !["en_verification", "en_attente"].includes(
                paiement.statut
            )
        ) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return envoyerErreur(
                res,
                "Ce paiement ne peut pas être rejeté.",
                400
            );
        }

        await client.query(
            `
            UPDATE paiements_certificats

            SET
                statut = 'echoue',
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $1
            `,
            [paiementId]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        // NOTIFICATION ADMIN

        await notifierAdmin({
            type: "paiement_rejete",
            titre: "Paiement rejeté",
            message:
                `Le paiement numéro ${paiementId} a été rejeté par l'administrateur.`,
            lien: "/admin/paiements",
            reference_id: paiementId,
            reference_table: "paiements_certificats"
        });

        return res.status(200).json({
            success: true,
            message: "Le paiement a été rejeté."
        });

    } catch (error) {
        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "ERREUR ROLLBACK REJET :",
                    rollbackError.message
                );
            }
        }

        console.error("ERREUR REJET PAIEMENT :", error);

        return envoyerErreur(
            res,
            "Impossible de rejeter le paiement."
        );

    } finally {
        if (client) {
            client.release();
        }
    }
};

// ======================================================
// 6. RÉCUPÉRER LES PARAMÈTRES DE PAIEMENT
// GET /parametres
// ======================================================

exports.getParametresPaiement = async (req, res) => {
    try {
        const result = await db.query(
            `
            SELECT
                airtel_money,
                moov_money,
                crypto_adresse,
                updated_at

            FROM parametres_paiement

            WHERE id = 1
            `
        );

        if (result.rows.length === 0) {
            return envoyerErreur(
                res,
                "Paramètres de paiement introuvables.",
                404
            );
        }

        return res.status(200).json({
            success: true,
            parametres: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR PARAMÈTRES :", error);

        return envoyerErreur(
            res,
            "Impossible de récupérer les paramètres de paiement."
        );
    }
};

// ======================================================
// 7. MODIFIER LES PARAMÈTRES DE PAIEMENT
// PUT /admin/parametres
// ======================================================

exports.modifierParametresPaiement = async (req, res) => {
    try {
        const {
            airtel_money,
            moov_money,
            crypto_adresse
        } = req.body;

        if (
            typeof airtel_money !== "string" ||
            typeof moov_money !== "string" ||
            typeof crypto_adresse !== "string" ||
            !airtel_money.trim() ||
            !moov_money.trim() ||
            !crypto_adresse.trim()
        ) {
            return envoyerErreur(
                res,
                "Tous les champs sont obligatoires.",
                400
            );
        }

        const result = await db.query(
            `
            INSERT INTO parametres_paiement (
                id,
                airtel_money,
                moov_money,
                crypto_adresse,
                updated_at
            )

            VALUES (1, $1, $2, $3, CURRENT_TIMESTAMP)

            ON CONFLICT (id)

            DO UPDATE SET
                airtel_money = EXCLUDED.airtel_money,
                moov_money = EXCLUDED.moov_money,
                crypto_adresse = EXCLUDED.crypto_adresse,
                updated_at = CURRENT_TIMESTAMP

            RETURNING *
            `,
            [
                airtel_money.trim(),
                moov_money.trim(),
                crypto_adresse.trim()
            ]
        );

        return res.status(200).json({
            success: true,
            message: "Paramètres de paiement mis à jour avec succès.",
            parametres: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR MODIFICATION PARAMÈTRES :", error);

        return envoyerErreur(
            res,
            "Impossible de modifier les paramètres de paiement."
        );
    }
};

// ======================================================
// 8. NOTIFICATIONS DES PAIEMENTS À VÉRIFIER
// GET /admin/notifications
// ======================================================

exports.getNotificationsPaiements = async (req, res) => {
    try {
        const result = await db.query(
            `
            SELECT
                p.id,
                p.certificat_id,
                p.moyen_paiement,
                p.montant,
                p.devise,
                p.reference_transaction,
                p.statut,
                p.created_at,

                u.nom,
                u.prenom,
                u.email,

                COALESCE(f.titre, f.nom) AS formation_titre

            FROM paiements_certificats p

            INNER JOIN users u
                ON u.id = p.utilisateur_id

            INNER JOIN certificats c
                ON c.id = p.certificat_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE p.statut IN (
                'en_attente',
                'en_verification'
            )

            ORDER BY p.created_at DESC, p.id DESC

            LIMIT 10
            `
        );

        const countResult = await db.query(
            `
            SELECT COUNT(*) AS total

            FROM paiements_certificats

            WHERE statut IN (
                'en_attente',
                'en_verification'
            )
            `
        );

        return res.status(200).json({
            success: true,
            total_a_verifier: Number(
                countResult.rows[0].total
            ),
            notifications: result.rows
        });

    } catch (error) {
        console.error("ERREUR NOTIFICATIONS :", error);

        return envoyerErreur(
            res,
            "Impossible de récupérer les notifications."
        );
    }
};
