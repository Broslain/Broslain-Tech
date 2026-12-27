const db = require("../config/database");

// ======================================================
// UTILITAIRES
// ======================================================

const getUserId = (req) => {
    const id = Number(req.user?.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return null;
    }

    return id;
};

const getLeconId = (req) => {
    const id = Number(req.params.leconId || req.body.lecon_id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return null;
    }

    return id;
};

const getFormationId = (req) => {
    if (!req.query.formation_id) return null;

    const id = Number(req.query.formation_id);

    return Number.isSafeInteger(id) && id > 0
        ? id
        : false;
};

// ======================================================
// CALCUL DU TEMPS OBLIGATOIRE
// ======================================================

const calculerSeuilVisionnage = (dureeMinutes) => {
    const duree = Number(dureeMinutes);

    if (!Number.isFinite(duree) || duree <= 0) {
        return 0;
    }

    const secondesTotales = Math.ceil(duree * 60);

    return duree < 10
        ? secondesTotales
        : 600;
};

// ======================================================
// VÉRIFIER UNE LEÇON PUBLIÉE
// ======================================================

const verifierLecon = async (executor, utilisateurId, leconId) => {
    const result = await executor.query(
        `
        SELECT
            l.id,
            l.titre,
            l.type_contenu,
            l.duree_minutes,
            l.chapitre_id,
            c.formation_id

        FROM lecons l

        INNER JOIN chapitres c
            ON c.id = l.chapitre_id

        INNER JOIN formations f
            ON f.id = c.formation_id

        WHERE
            l.id = $1
            AND l.statut = 'publie'
            AND c.statut = 'publie'
            AND f.statut = 'publie'
        `,
        [leconId]
    );

    return result.rows[0] || null;
};

// ======================================================
// RÉCUPÉRER LA PROGRESSION
// ======================================================

exports.getProgression = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);

        if (!utilisateurId) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non authentifié."
            });
        }

        const formationId = getFormationId(req);

        if (formationId === false) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de formation invalide."
            });
        }

        const result = await db.query(
            `
            SELECT
                l.id AS lecon_id,
                l.titre AS lecon_titre,
                l.type_contenu,
                l.duree_minutes,
                l.chapitre_id,

                c.titre AS chapitre_titre,

                f.id AS formation_id,
                f.titre AS formation_titre,

                COALESCE(p.progression, 0) AS progression,

                COALESCE(
                    p.statut,
                    'non_commencee'
                ) AS statut,

                p.date_debut,
                p.date_terminee,

                COALESCE(
                    v.secondes_visionnees,
                    0
                ) AS secondes_visionnees,

                COALESCE(
                    v.valide,
                    FALSE
                ) AS visionnage_valide

            FROM lecons l

            INNER JOIN chapitres c
                ON c.id = l.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            LEFT JOIN progression_lecons p
                ON p.lecon_id = l.id
                AND p.utilisateur_id = $1

            LEFT JOIN visionnage_lecons v
                ON v.lecon_id = l.id
                AND v.utilisateur_id = $1

            WHERE
                l.statut = 'publie'
                AND c.statut = 'publie'
                AND f.statut = 'publie'

                AND (
                    $2::BIGINT IS NULL
                    OR f.id = $2
                )

            ORDER BY
                c.ordre ASC,
                l.ordre ASC
            `,
            [utilisateurId, formationId]
        );

        return res.json({
            success: true,
            progression: result.rows
        });

    } catch (error) {
        console.error("ERREUR GET PROGRESSION :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer la progression."
        });
    }
};

// ======================================================
// DÉMARRER LE VISIONNAGE
// ======================================================

exports.demarrerVisionnage = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);
        const leconId = getLeconId(req);

        if (!utilisateurId || !leconId) {
            return res.status(400).json({
                success: false,
                message: "Informations invalides."
            });
        }

        const lecon = await verifierLecon(
            db,
            utilisateurId,
            leconId
        );

        if (!lecon) {
            return res.status(404).json({
                success: false,
                message: "Leçon introuvable."
            });
        }

        if (lecon.type_contenu !== "video") {
            return res.status(400).json({
                success: false,
                message: "Cette leçon n'est pas une vidéo."
            });
        }

        const seuil = calculerSeuilVisionnage(
            lecon.duree_minutes
        );

        if (seuil <= 0) {
            return res.status(400).json({
                success: false,
                message: "Durée vidéo non configurée."
            });
        }

        // Ne pas réinitialiser une progression existante.
        // Le chronomètre démarre au premier heartbeat actif.

        const result = await db.query(
            `
            INSERT INTO visionnage_lecons (
                utilisateur_id,
                lecon_id,
                secondes_visionnees,
                derniere_activite,
                valide
            )

            VALUES ($1, $2, 0, NULL, FALSE)

            ON CONFLICT (utilisateur_id, lecon_id)
            DO NOTHING

            RETURNING *
            `,
            [utilisateurId, leconId]
        );

        return res.json({
            success: true,
            message: "Session de visionnage initialisée.",
            seuil_secondes: seuil,
            nouvelle_session: result.rowCount > 0
        });

    } catch (error) {
        console.error("ERREUR DÉMARRAGE :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de démarrer le visionnage."
        });
    }
};

// ======================================================
// HEARTBEAT : SUIVI DU TEMPS DE VISIONNAGE
// ======================================================

exports.heartbeatVisionnage = async (req, res) => {
    const utilisateurId = getUserId(req);
    const leconId = getLeconId(req);

    if (!utilisateurId || !leconId) {
        return res.status(400).json({
            success: false,
            message: "Informations invalides."
        });
    }

    const lectureActive = req.body.lecture_active === true;

    let client;

    try {
        client = await db.connect();

        await client.query("BEGIN");

        // ==========================================
        // VÉRIFIER LA LEÇON
        // ==========================================

        const lecon = await verifierLecon(
            client,
            utilisateurId,
            leconId
        );

        if (!lecon) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Leçon introuvable."
            });
        }

        if (lecon.type_contenu !== "video") {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Cette leçon n'est pas une vidéo."
            });
        }

        const seuil = calculerSeuilVisionnage(
            lecon.duree_minutes
        );

        if (seuil <= 0) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Durée vidéo non configurée."
            });
        }

        // ==========================================
        // INITIALISER LA SESSION SI NÉCESSAIRE
        // ==========================================

        await client.query(
            `
            INSERT INTO visionnage_lecons (
                utilisateur_id,
                lecon_id,
                secondes_visionnees,
                derniere_activite,
                valide
            )

            VALUES (
                $1,
                $2,
                0,
                CASE
                    WHEN $3 = TRUE
                    THEN CURRENT_TIMESTAMP
                    ELSE NULL
                END,
                FALSE
            )

            ON CONFLICT (utilisateur_id, lecon_id)
            DO NOTHING
            `,
            [
                utilisateurId,
                leconId,
                lectureActive
            ]
        );

        // ==========================================
        // VERROUILLER LA SESSION
        // ==========================================

        const visionnage = await client.query(
            `
            SELECT
                secondes_visionnees,
                derniere_activite,
                valide

            FROM visionnage_lecons

            WHERE
                utilisateur_id = $1
                AND lecon_id = $2

            FOR UPDATE
            `,
            [utilisateurId, leconId]
        );

        const ancienneLigne = visionnage.rows[0];

        let secondes = Number(
            ancienneLigne.secondes_visionnees
        ) || 0;

        // ==========================================
        // SI DÉJÀ VALIDÉ
        // ==========================================

        if (ancienneLigne.valide) {
            await client.query("COMMIT");

            return res.json({
                success: true,
                secondes_visionnees: secondes,
                secondes_requises: seuil,
                valide: true
            });
        }

        // ==========================================
        // CALCULER LE TEMPS ÉCOULÉ
        // ==========================================

        if (ancienneLigne.derniere_activite) {
            const tempsResult = await client.query(
                `
                SELECT
                    FLOOR(
                        EXTRACT(
                            EPOCH FROM (
                                CURRENT_TIMESTAMP - $1::TIMESTAMP
                            )
                        )
                    ) AS secondes
                `,
                [ancienneLigne.derniere_activite]
            );

            const ecoule = Number(
                tempsResult.rows[0].secondes
            ) || 0;

            // Ne compter que les intervalles
            // compris entre 1 et 20 secondes.
            //
            // Important :
            // on compte aussi le dernier intervalle
            // lorsque l'étudiant met la vidéo en pause.

            if (ecoule > 0 && ecoule <= 20) {
                secondes += ecoule;
            }
        }

        // ==========================================
        // LIMITER LE TEMPS AU SEUIL OBLIGATOIRE
        // ==========================================

        secondes = Math.min(secondes, seuil);

        const valide = secondes >= seuil;

        // ==========================================
        // ENREGISTRER LA SESSION
        // ==========================================

        await client.query(
            `
            UPDATE visionnage_lecons

            SET
                secondes_visionnees = $3,

                derniere_activite = CASE
                    WHEN $4 = TRUE
                    THEN CURRENT_TIMESTAMP
                    ELSE NULL
                END,

                valide = $5,

                updated_at = CURRENT_TIMESTAMP

            WHERE
                utilisateur_id = $1
                AND lecon_id = $2
            `,
            [
                utilisateurId,
                leconId,
                secondes,
                lectureActive && !valide,
                valide
            ]
        );

        await client.query("COMMIT");

        return res.json({
            success: true,
            message: valide
                ? "Visionnage validé."
                : "Temps de visionnage enregistré.",

            secondes_visionnees: secondes,
            secondes_requises: seuil,
            valide
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error(
            "ERREUR HEARTBEAT :",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Erreur pendant le suivi vidéo."
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};

// ======================================================
// CONSULTER LE VISIONNAGE
// ======================================================

exports.getVisionnage = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);
        const leconId = getLeconId(req);

        if (!utilisateurId || !leconId) {
            return res.status(400).json({
                success: false,
                message: "Informations invalides."
            });
        }

        const result = await db.query(
            `
            SELECT
                l.id,
                l.duree_minutes,

                COALESCE(
                    v.secondes_visionnees,
                    0
                ) AS secondes_visionnees,

                COALESCE(
                    v.valide,
                    FALSE
                ) AS valide

            FROM lecons l

            INNER JOIN chapitres c
                ON c.id = l.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            LEFT JOIN visionnage_lecons v
                ON v.lecon_id = l.id
                AND v.utilisateur_id = $1

            WHERE
                l.id = $2
                AND l.statut = 'publie'
                AND c.statut = 'publie'
                AND f.statut = 'publie'
            `,
            [utilisateurId, leconId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Leçon introuvable."
            });
        }

        const ligne = result.rows[0];

        const seuil = calculerSeuilVisionnage(
            ligne.duree_minutes
        );

        const secondes = Number(
            ligne.secondes_visionnees
        ) || 0;

        return res.json({
            success: true,
            secondes_visionnees: secondes,
            secondes_requises: seuil,
            valide: Boolean(ligne.valide)
        });

    } catch (error) {
        console.error("ERREUR GET VISIONNAGE :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de consulter le visionnage."
        });
    }
};

// ======================================================
// ENREGISTRER LA PROGRESSION
// ======================================================

exports.saveProgression = async (req, res) => {
    const utilisateurId = getUserId(req);

    const leconId = Number(req.body.lecon_id);
    const progressionDemandee = Number(req.body.progression);

    if (
        !utilisateurId ||
        !Number.isSafeInteger(leconId) ||
        leconId <= 0 ||
        !Number.isFinite(progressionDemandee) ||
        progressionDemandee < 0 ||
        progressionDemandee > 100
    ) {
        return res.status(400).json({
            success: false,
            message: "Données invalides."
        });
    }

    try {
        const client = await db.connect();

        try {
            await client.query("BEGIN");

            const lecon = await verifierLecon(
                client,
                utilisateurId,
                leconId
            );

            if (!lecon) {
                await client.query("ROLLBACK");

                return res.status(404).json({
                    success: false,
                    message: "Leçon introuvable."
                });
            }

            // Vérification obligatoire des vidéos.

            if (
                progressionDemandee === 100 &&
                lecon.type_contenu === "video"
            ) {
                const visionnage = await client.query(
                    `
                    SELECT valide

                    FROM visionnage_lecons

                    WHERE
                        utilisateur_id = $1
                        AND lecon_id = $2
                    `,
                    [utilisateurId, leconId]
                );

                if (
                    visionnage.rowCount === 0 ||
                    !visionnage.rows[0].valide
                ) {
                    await client.query("ROLLBACK");

                    return res.status(403).json({
                        success: false,
                        message: "Tu dois terminer le visionnage obligatoire."
                    });
                }
            }

            const progression = Math.floor(
                progressionDemandee
            );

            const result = await client.query(
                `
                INSERT INTO progression_lecons (
                    utilisateur_id,
                    lecon_id,
                    progression,
                    statut,
                    date_debut,
                    date_terminee
                )

                VALUES (
                    $1,
                    $2,
                    $3,

                    CASE
                        WHEN $3 = 100 THEN 'terminee'
                        WHEN $3 > 0 THEN 'en_cours'
                        ELSE 'non_commencee'
                    END,

                    CURRENT_TIMESTAMP,

                    CASE
                        WHEN $3 = 100
                        THEN CURRENT_TIMESTAMP
                        ELSE NULL
                    END
                )

                ON CONFLICT (utilisateur_id, lecon_id)

                DO UPDATE SET

                    progression = GREATEST(
                        progression_lecons.progression,
                        EXCLUDED.progression
                    ),

                    statut = CASE
                        WHEN GREATEST(
                            progression_lecons.progression,
                            EXCLUDED.progression
                        ) = 100
                        THEN 'terminee'

                        WHEN GREATEST(
                            progression_lecons.progression,
                            EXCLUDED.progression
                        ) > 0
                        THEN 'en_cours'

                        ELSE 'non_commencee'
                    END,

                    date_debut = COALESCE(
                        progression_lecons.date_debut,
                        CURRENT_TIMESTAMP
                    ),

                    date_terminee = CASE
                        WHEN GREATEST(
                            progression_lecons.progression,
                            EXCLUDED.progression
                        ) = 100

                        THEN COALESCE(
                            progression_lecons.date_terminee,
                            CURRENT_TIMESTAMP
                        )

                        ELSE NULL
                    END,

                    updated_at = CURRENT_TIMESTAMP

                RETURNING *
                `,
                [
                    utilisateurId,
                    leconId,
                    progression
                ]
            );

            await client.query("COMMIT");

            return res.json({
                success: true,
                message: "Progression enregistrée.",
                progression: result.rows[0]
            });

        } catch (error) {
            await client.query("ROLLBACK").catch(() => {});
            throw error;

        } finally {
            client.release();
        }

    } catch (error) {
        console.error("ERREUR SAVE PROGRESSION :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible d'enregistrer la progression."
        });
    }
};

// ======================================================
// STATISTIQUES
// ======================================================

exports.getStatistiques = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);

        if (!utilisateurId) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non authentifié."
            });
        }

        const result = await db.query(
            `
            SELECT
                COUNT(*) AS total_lecons,

                COUNT(*) FILTER (
                    WHERE p.statut = 'terminee'
                ) AS lecons_terminees,

                COUNT(*) FILTER (
                    WHERE p.statut = 'en_cours'
                ) AS lecons_en_cours,

                ROUND(
                    COALESCE(
                        AVG(COALESCE(p.progression, 0)),
                        0
                    ),
                    2
                ) AS progression_moyenne

            FROM lecons l

            INNER JOIN chapitres c
                ON c.id = l.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            LEFT JOIN progression_lecons p
                ON p.lecon_id = l.id
                AND p.utilisateur_id = $1

            WHERE
                l.statut = 'publie'
                AND c.statut = 'publie'
                AND f.statut = 'publie'
            `,
            [utilisateurId]
        );

        return res.json({
            success: true,
            statistiques: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR STATISTIQUES :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer les statistiques."
        });
    }
};