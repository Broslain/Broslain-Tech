const db = require("../config/database");

// ======================================================
// CONFIGURATION ET FONCTIONS UTILITAIRES
// ======================================================

const TYPES_EXERCICE = ["qcm", "vrai_faux", "mixte"];

const TYPES_QUESTION = [
    "qcm",
    "vrai_faux",
    "reponse_courte"
];

const STATUTS_EXERCICE = ["publie", "brouillon"];

const getUserId = (req) => {
    const id = Number(req.user?.id);

    return Number.isSafeInteger(id) && id > 0
        ? id
        : null;
};

const getId = (value) => {
    const id = Number(value);

    return Number.isSafeInteger(id) && id > 0
        ? id
        : null;
};

const sendError = (res, status, message) => {
    return res.status(status).json({
        success: false,
        message
    });
};

const isValidNumber = (value) => {
    return value !== null &&
        value !== undefined &&
        value !== "" &&
        Number.isFinite(Number(value));
};

const normalizeBoolean = (value) => {
    if (value === true || value === "true" || value === 1) {
        return true;
    }

    if (value === false || value === "false" || value === 0) {
        return false;
    }

    return null;
};

// Vérifie que le chapitre existe.
// Si une leçon est fournie, elle doit appartenir au chapitre.
const verifierChapitreLecon = async (
    client,
    chapitreId,
    leconId
) => {
    const chapitre = await client.query(
        `
        SELECT id
        FROM chapitres
        WHERE id = $1
        LIMIT 1
        `,
        [chapitreId]
    );

    if (chapitre.rows.length === 0) {
        throw new Error("CHAPITRE_INTROUVABLE");
    }

    if (leconId !== null && leconId !== undefined) {
        const lecon = await client.query(
            `
            SELECT id, chapitre_id
            FROM lecons
            WHERE id = $1
            LIMIT 1
            `,
            [leconId]
        );

        if (lecon.rows.length === 0) {
            throw new Error("LECON_INTROUVABLE");
        }

        if (String(lecon.rows[0].chapitre_id) !== String(chapitreId)) {
            throw new Error("LECON_CHAPITRE_INCORRECT");
        }
    }
};

// ======================================================
// VÉRIFIER SI L'APPRENANT A TERMINÉ UNE FORMATION
// ======================================================

const verifierAccesExamen = async (formationId, utilisateurId) => {
    const result = await db.query(
        `
        SELECT
            COUNT(l.id)::INTEGER AS total_lecons,

            COUNT(l.id) FILTER (
                WHERE
                    pl.statut = 'terminee'

                    AND (
                        LOWER(l.type_contenu) <> 'video'

                        OR (
                            LOWER(l.type_contenu) = 'video'

                            AND COALESCE(l.duree_minutes, 0) > 0

                            AND COALESCE(
                                v.secondes_visionnees,
                                0
                            ) >= LEAST(
                                CEIL(l.duree_minutes * 60)::INTEGER,
                                600
                            )
                        )
                    )
            )::INTEGER AS lecons_terminees

        FROM chapitres c

        INNER JOIN lecons l
            ON l.chapitre_id = c.id

        LEFT JOIN progression_lecons pl
            ON pl.lecon_id = l.id
            AND pl.utilisateur_id = $2

        LEFT JOIN visionnage_lecons v
            ON v.lecon_id = l.id
            AND v.utilisateur_id = $2

        WHERE
            c.formation_id = $1
            AND c.statut = 'publie'
            AND l.statut = 'publie'
        `,
        [formationId, utilisateurId]
    );

    const total = Number(result.rows[0].total_lecons || 0);

    const terminees = Number(
        result.rows[0].lecons_terminees || 0
    );

    return {
        autorise: total > 0 && total === terminees,
        total_lecons: total,
        lecons_terminees: terminees,
        pourcentage: total > 0
            ? Math.round((terminees / total) * 100)
            : 0
    };
};

// Vérification de compatibilité entre les types.
// Vérification de compatibilité entre les types d'exercices et de questions.
// ======================================================
// NORMALISATION DES TYPES
// ======================================================

// ======================================================
// NORMALISATION DES TYPES
// ======================================================

const normaliserType = (value) => {
    const type = String(value ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[\s/-]+/g, "_");

    const alias = {
        "vrai_ou_faux": "vrai_faux",
        "vrai_faux": "vrai_faux",
        "qcm": "qcm",
        "mixte": "mixte",
        "reponse_courte": "reponse_courte"
    };

    return alias[type] || type;
};

// ======================================================
// VÉRIFICATION DE COMPATIBILITÉ
// ======================================================

const verifierTypeQuestion = (typeExercice, typeQuestion) => {
    const exercice = normaliserType(typeExercice);
    const question = normaliserType(typeQuestion);

    const compatibilites = {
        qcm: ["qcm"],
        vrai_faux: ["vrai_faux"],
        mixte: TYPES_QUESTION
    };

    return compatibilites[exercice]?.includes(question) === true;
};
// ======================================================
// ESPACE APPRENANT
// ======================================================

// GET /api/exercices?chapitre_id=...
// ======================================================
// ESPACE APPRENANT : LISTE DES EXERCICES
// ======================================================

// GET /api/exercices?chapitre_id=...
exports.getExercices = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);
        const chapitreId = getId(req.query.chapitre_id);

        if (!utilisateurId) {
            return sendError(
                res,
                401,
                "Utilisateur non authentifié."
            );
        }

        if (!chapitreId) {
            return sendError(
                res,
                400,
                "Identifiant du chapitre invalide."
            );
        }

        // Vérifier le chapitre et récupérer sa formation.
        const chapitreResult = await db.query(
            `
            SELECT
                c.id,
                c.formation_id

            FROM chapitres c

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE
                c.id = $1
                AND c.statut = 'publie'
                AND f.statut = 'publie'

            LIMIT 1
            `,
            [chapitreId]
        );

        if (chapitreResult.rows.length === 0) {
            return sendError(
                res,
                404,
                "Chapitre introuvable ou indisponible."
            );
        }

        const formationId = chapitreResult.rows[0].formation_id;

        // Vérifier la progression personnelle de l'apprenant.
        const acces = await verifierAccesExamen(
            formationId,
            utilisateurId
        );

        if (!acces.autorise) {
            return res.status(403).json({
                success: false,
                acces_autorise: false,
                message: "Votre examen est verrouillé. Vous devez terminer toutes les leçons de cette formation avant de passer l'examen.",
                progression: acces
            });
        }

        // Toutes les conditions sont respectées.
        const result = await db.query(
            `
            SELECT
                e.id,
                e.chapitre_id,
                e.lecon_id,
                e.titre,
                e.description,
                e.instructions,
                e.type_exercice,
                e.duree_minutes,
                e.note_maximale,
                e.note_minimale,
                e.nombre_tentatives,
                e.created_at,

                COUNT(DISTINCT q.id)::INTEGER AS nombre_questions

            FROM exercices e

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            LEFT JOIN questions q
                ON q.exercice_id = e.id

            WHERE
                e.chapitre_id = $1
                AND e.statut = 'publie'
                AND c.statut = 'publie'
                AND f.statut = 'publie'

            GROUP BY e.id

            ORDER BY e.created_at DESC, e.id DESC
            `,
            [chapitreId]
        );

        return res.status(200).json({
            success: true,
            acces_autorise: true,
            progression: acces,
            total: result.rows.length,
            exercices: result.rows
        });

    } catch (error) {
        console.error("ERREUR GET EXERCICES :", error);

        return sendError(
            res,
            500,
            "Erreur lors du chargement des exercices."
        );
    }
};

// GET /api/exercices/:id
// Informations accessibles à l'apprenant.
// Les bonnes réponses ne sont jamais envoyées.
// ======================================================
// ESPACE APPRENANT : DÉTAIL D'UN EXERCICE
// ======================================================

// GET /api/exercices/:id
exports.getExerciceById = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);
        const exerciceId = getId(req.params.id);

        if (!utilisateurId) {
            return sendError(
                res,
                401,
                "Utilisateur non authentifié."
            );
        }

        if (!exerciceId) {
            return sendError(
                res,
                400,
                "Identifiant de l'exercice invalide."
            );
        }

        // Récupérer l'exercice et sa formation.
        const exerciceResult = await db.query(
            `
            SELECT
                e.id,
                e.chapitre_id,
                e.lecon_id,
                e.titre,
                e.description,
                e.instructions,
                e.type_exercice,
                e.duree_minutes,
                e.note_maximale,
                e.note_minimale,
                e.nombre_tentatives,

                c.formation_id

            FROM exercices e

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE
                e.id = $1
                AND e.statut = 'publie'
                AND c.statut = 'publie'
                AND f.statut = 'publie'

            LIMIT 1
            `,
            [exerciceId]
        );

        if (exerciceResult.rows.length === 0) {
            return sendError(
                res,
                404,
                "Exercice introuvable ou indisponible."
            );
        }

        const exercice = exerciceResult.rows[0];

        // Vérification obligatoire avant d'envoyer les questions.
        const acces = await verifierAccesExamen(
            exercice.formation_id,
            utilisateurId
        );

        if (!acces.autorise) {
            return res.status(403).json({
                success: false,
                acces_autorise: false,
                message: "Accès refusé. Vous devez terminer toutes les leçons de cette formation avant de consulter cet examen.",
                progression: acces
            });
        }

        // Récupérer les questions sans exposer les bonnes réponses.
        const questionsResult = await db.query(
            `
            SELECT
                q.id,
                q.enonce,
                q.type_question,
                q.points,
                q.ordre,

                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', r.id,
                            'texte', r.texte,
                            'ordre', r.ordre
                        )
                        ORDER BY r.ordre, r.id
                    ) FILTER (WHERE r.id IS NOT NULL),
                    '[]'::json
                ) AS reponses

            FROM questions q

            LEFT JOIN reponses r
                ON r.question_id = q.id

            WHERE q.exercice_id = $1

            GROUP BY q.id

            ORDER BY q.ordre, q.id
            `,
            [exerciceId]
        );

        delete exercice.formation_id;

        return res.status(200).json({
            success: true,
            acces_autorise: true,
            progression: acces,
            exercice: {
                ...exercice,
                questions: questionsResult.rows
            }
        });

    } catch (error) {
        console.error("ERREUR GET EXERCICE :", error);

        return sendError(
            res,
            500,
            "Erreur lors du chargement de l'exercice."
        );
    }
};

// ======================================================
// ADMINISTRATION : LISTE DES EXERCICES
// ======================================================

// GET /api/exercices/admin
exports.getAllExercicesAdmin = async (req, res) => {
    try {
        const { chapitre_id, formation_id, statut } = req.query;

        const conditions = [];
        const values = [];

        if (chapitre_id) {
            const id = getId(chapitre_id);

            if (!id) {
                return sendError(res, 400, "Chapitre invalide.");
            }

            values.push(id);
            conditions.push(`e.chapitre_id = $${values.length}`);
        }

        if (formation_id) {
            const id = getId(formation_id);

            if (!id) {
                return sendError(res, 400, "Formation invalide.");
            }

            values.push(id);
            conditions.push(`c.formation_id = $${values.length}`);
        }

        if (statut) {
            if (!STATUTS_EXERCICE.includes(statut)) {
                return sendError(res, 400, "Statut invalide.");
            }

            values.push(statut);
            conditions.push(`e.statut = $${values.length}`);
        }

        const where = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const result = await db.query(
            `
            SELECT
                e.id,
                e.chapitre_id,
                e.lecon_id,
                e.titre,
                e.description,
                e.instructions,
                e.type_exercice,
                e.duree_minutes,
                e.note_maximale,
                e.note_minimale,
                e.nombre_tentatives,
                e.statut,
                e.created_at,
                e.updated_at,

                c.titre AS chapitre_titre,

                COALESCE(f.titre, f.nom) AS formation_titre,

                l.titre AS lecon_titre,

                COUNT(DISTINCT q.id)::INTEGER AS nombre_questions,

                COUNT(DISTINCT t.id)::INTEGER AS nombre_tentatives_effectuees

            FROM exercices e

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            LEFT JOIN lecons l
                ON l.id = e.lecon_id

            LEFT JOIN questions q
                ON q.exercice_id = e.id

            LEFT JOIN tentatives t
                ON t.exercice_id = e.id

            ${where}

            GROUP BY
                e.id,
                c.titre,
                f.titre,
                f.nom,
                l.titre

            ORDER BY e.created_at DESC NULLS LAST, e.id DESC
            `,
            values
        );

        return res.status(200).json({
            success: true,
            total: result.rows.length,
            exercices: result.rows
        });

    } catch (error) {
        console.error("ERREUR ADMIN EXERCICES :", error);

        return sendError(
            res,
            500,
            "Erreur lors du chargement des exercices."
        );
    }
};

// ======================================================
// ADMINISTRATION : DÉTAIL D'UN EXERCICE
// ======================================================

// GET /api/exercices/admin/:id
exports.getExerciceAdminById = async (req, res) => {
    try {
        const exerciceId = getId(req.params.id);

        if (!exerciceId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        const exerciceResult = await db.query(
            `
            SELECT
                e.*,
                c.titre AS chapitre_titre,
                COALESCE(f.titre, f.nom) AS formation_titre,
                l.titre AS lecon_titre

            FROM exercices e

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            LEFT JOIN lecons l
                ON l.id = e.lecon_id

            WHERE e.id = $1

            LIMIT 1
            `,
            [exerciceId]
        );

        if (exerciceResult.rows.length === 0) {
            return sendError(res, 404, "Exercice introuvable.");
        }

        const questionsResult = await db.query(
            `
            SELECT
                q.id,
                q.exercice_id,
                q.enonce,
                q.type_question,
                q.points,
                q.explication,
                q.ordre,
                q.created_at,
                q.updated_at,

                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', r.id,
                            'texte', r.texte,
                            'est_correcte', r.est_correcte,
                            'ordre', r.ordre
                        )
                        ORDER BY r.ordre, r.id
                    ) FILTER (WHERE r.id IS NOT NULL),
                    '[]'::json
                ) AS reponses

            FROM questions q

            LEFT JOIN reponses r
                ON r.question_id = q.id

            WHERE q.exercice_id = $1

            GROUP BY q.id

            ORDER BY q.ordre, q.id
            `,
            [exerciceId]
        );

        return res.status(200).json({
            success: true,
            exercice: {
                ...exerciceResult.rows[0],
                questions: questionsResult.rows
            }
        });

    } catch (error) {
        console.error("ERREUR DETAIL ADMIN :", error);

        return sendError(
            res,
            500,
            "Erreur lors du chargement de l'exercice."
        );
    }
};

// ======================================================
// ADMINISTRATION : CRÉER UN EXERCICE
// ======================================================

// POST /api/exercices
exports.createExercice = async (req, res) => {
    const client = await db.connect();

    try {
        const {
            chapitre_id,
            lecon_id = null,
            titre,
            description = null,
            instructions = null,
            type_exercice,
            duree_minutes = null,
            note_maximale = null,
            note_minimale = null,
            nombre_tentatives = null,
            statut = "brouillon"
        } = req.body;

        const chapitreId = getId(chapitre_id);
        const leconId = lecon_id === null || lecon_id === ""
            ? null
            : getId(lecon_id);

        if (!chapitreId) {
            return sendError(res, 400, "Chapitre obligatoire.");
        }

        if (lecon_id && !leconId) {
            return sendError(res, 400, "Leçon invalide.");
        }

        if (!titre || !String(titre).trim()) {
            return sendError(res, 400, "Titre obligatoire.");
        }

        const typeExerciceNormalise = normaliserType(type_exercice);

if (!TYPES_EXERCICE.includes(typeExerciceNormalise)) {
    return sendError(res, 400, "Type d'exercice invalide.");
}

        if (!STATUTS_EXERCICE.includes(statut)) {
            return sendError(res, 400, "Statut invalide.");
        }

        if (
            duree_minutes !== null &&
            (!isValidNumber(duree_minutes) || Number(duree_minutes) <= 0)
        ) {
            return sendError(res, 400, "Durée invalide.");
        }

        if (
            note_maximale !== null &&
            (!isValidNumber(note_maximale) || Number(note_maximale) <= 0)
        ) {
            return sendError(res, 400, "Note maximale invalide.");
        }

        if (
            note_minimale !== null &&
            (!isValidNumber(note_minimale) || Number(note_minimale) < 0)
        ) {
            return sendError(res, 400, "Note minimale invalide.");
        }

        if (
            note_maximale !== null &&
            note_minimale !== null &&
            Number(note_minimale) > Number(note_maximale)
        ) {
            return sendError(
                res,
                400,
                "La note minimale ne peut pas dépasser la note maximale."
            );
        }

        if (
            nombre_tentatives !== null &&
            (
                !Number.isInteger(Number(nombre_tentatives)) ||
                Number(nombre_tentatives) < 0
            )
        ) {
            return sendError(res, 400, "Nombre de tentatives invalide.");
        }

        await client.query("BEGIN");

        await verifierChapitreLecon(
            client,
            chapitreId,
            leconId
        );

        const result = await client.query(
            `
            INSERT INTO exercices (
                chapitre_id,
                lecon_id,
                titre,
                description,
                instructions,
                type_exercice,
                duree_minutes,
                note_maximale,
                note_minimale,
                nombre_tentatives,
                statut
            )
            VALUES (
                $1, $2, $3, $4, $5,
                $6, $7, $8, $9, $10, $11
            )
            RETURNING *
            `,
            [
                chapitreId,
                leconId,
                String(titre).trim(),
                description,
                instructions,
                type_exercice,
                duree_minutes,
                note_maximale,
                note_minimale,
                nombre_tentatives,
                statut
            ]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "Exercice créé avec succès.",
            exercice: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("ERREUR CREATION EXERCICE :", error);

        if (error.message === "CHAPITRE_INTROUVABLE") {
            return sendError(res, 404, "Chapitre introuvable.");
        }

        if (error.message === "LECON_INTROUVABLE") {
            return sendError(res, 404, "Leçon introuvable.");
        }

        if (error.message === "LECON_CHAPITRE_INCORRECT") {
            return sendError(
                res,
                400,
                "Cette leçon n'appartient pas au chapitre sélectionné."
            );
        }

        return sendError(
            res,
            500,
            "Erreur lors de la création de l'exercice."
        );

    } finally {
        client.release();
    }
};

// ======================================================
// ADMINISTRATION : MODIFIER UN EXERCICE
// ======================================================

// PUT /api/exercices/:id
exports.updateExercice = async (req, res) => {
    const client = await db.connect();

    try {
        const exerciceId = getId(req.params.id);

        if (!exerciceId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        await client.query("BEGIN");

        const existing = await client.query(
            `
            SELECT *
            FROM exercices
            WHERE id = $1
            FOR UPDATE
            `,
            [exerciceId]
        );

        if (existing.rows.length === 0) {
            await client.query("ROLLBACK");

            return sendError(res, 404, "Exercice introuvable.");
        }

        const old = existing.rows[0];

        const chapitreId = req.body.chapitre_id !== undefined
            ? getId(req.body.chapitre_id)
            : Number(old.chapitre_id);

        const leconId = req.body.lecon_id !== undefined
            ? (
                req.body.lecon_id === null || req.body.lecon_id === ""
                    ? null
                    : getId(req.body.lecon_id)
            )
            : old.lecon_id;

        const titre = req.body.titre !== undefined
            ? String(req.body.titre).trim()
            : old.titre;

        const description = req.body.description !== undefined
            ? req.body.description
            : old.description;

        const instructions = req.body.instructions !== undefined
            ? req.body.instructions
            : old.instructions;

        const typeExercice = req.body.type_exercice !== undefined
    ? normaliserType(req.body.type_exercice)
    : normaliserType(old.type_exercice);

        const duree = req.body.duree_minutes !== undefined
            ? req.body.duree_minutes
            : old.duree_minutes;

        const noteMax = req.body.note_maximale !== undefined
            ? req.body.note_maximale
            : old.note_maximale;

        const noteMin = req.body.note_minimale !== undefined
            ? req.body.note_minimale
            : old.note_minimale;

        const tentatives = req.body.nombre_tentatives !== undefined
            ? req.body.nombre_tentatives
            : old.nombre_tentatives;

        const statut = req.body.statut !== undefined
            ? req.body.statut
            : old.statut;

        if (!chapitreId || (req.body.lecon_id && !leconId)) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Chapitre ou leçon invalide.");
        }

        if (!titre) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Titre obligatoire.");
        }

        if (!TYPES_EXERCICE.includes(typeExercice)) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Type d'exercice invalide.");
        }

        if (!STATUTS_EXERCICE.includes(statut)) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Statut invalide.");
        }

        if (
            duree !== null &&
            (!isValidNumber(duree) || Number(duree) <= 0)
        ) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Durée invalide.");
        }

        if (
            noteMax !== null &&
            (!isValidNumber(noteMax) || Number(noteMax) <= 0)
        ) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Note maximale invalide.");
        }

        if (
            noteMin !== null &&
            (!isValidNumber(noteMin) || Number(noteMin) < 0)
        ) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Note minimale invalide.");
        }

        if (
            noteMax !== null &&
            noteMin !== null &&
            Number(noteMin) > Number(noteMax)
        ) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Les notes sont incohérentes.");
        }

        if (
            tentatives !== null &&
            (
                !Number.isInteger(Number(tentatives)) ||
                Number(tentatives) < 0
            )
        ) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Nombre de tentatives invalide.");
        }

        await verifierChapitreLecon(
            client,
            chapitreId,
            leconId
        );

        // Si le type change, on vérifie la compatibilité
        // avec les questions déjà présentes.
        const questions = await client.query(
            `
            SELECT type_question
            FROM questions
            WHERE exercice_id = $1
            `,
            [exerciceId]
        );

        for (const question of questions.rows) {
            if (!verifierTypeQuestion(typeExercice, question.type_question)) {
                throw new Error("TYPE_QUESTION_INCOMPATIBLE");
            }
        }

        const result = await client.query(
            `
            UPDATE exercices
            SET
                chapitre_id = $1,
                lecon_id = $2,
                titre = $3,
                description = $4,
                instructions = $5,
                type_exercice = $6,
                duree_minutes = $7,
                note_maximale = $8,
                note_minimale = $9,
                nombre_tentatives = $10,
                statut = $11,
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $12

            RETURNING *
            `,
            [
                chapitreId,
                leconId,
                titre,
                description,
                instructions,
                typeExercice,
                duree,
                noteMax,
                noteMin,
                tentatives,
                statut,
                exerciceId
            ]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Exercice modifié avec succès.",
            exercice: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("ERREUR MODIFICATION EXERCICE :", error);

        if (error.message === "CHAPITRE_INTROUVABLE") {
            return sendError(res, 404, "Chapitre introuvable.");
        }

        if (error.message === "LECON_INTROUVABLE") {
            return sendError(res, 404, "Leçon introuvable.");
        }

        if (error.message === "LECON_CHAPITRE_INCORRECT") {
            return sendError(
                res,
                400,
                "La leçon ne correspond pas au chapitre."
            );
        }

        if (error.message === "TYPE_QUESTION_INCOMPATIBLE") {
            return sendError(
                res,
                400,
                "Le nouveau type d'exercice est incompatible avec les questions existantes."
            );
        }

        return sendError(
            res,
            500,
            "Erreur lors de la modification de l'exercice."
        );

    } finally {
        client.release();
    }
};

// ======================================================
// ADMINISTRATION : SUPPRIMER UN EXERCICE
// ======================================================

// DELETE /api/exercices/:id
exports.deleteExercice = async (req, res) => {
    const client = await db.connect();

    try {
        const exerciceId = getId(req.params.id);

        if (!exerciceId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        await client.query("BEGIN");

        const existing = await client.query(
            `
            SELECT id
            FROM exercices
            WHERE id = $1
            FOR UPDATE
            `,
            [exerciceId]
        );

        if (existing.rows.length === 0) {
            await client.query("ROLLBACK");

            return sendError(res, 404, "Exercice introuvable.");
        }

        const tentatives = await client.query(
            `
            SELECT COUNT(*)::INTEGER AS total
            FROM tentatives
            WHERE exercice_id = $1
            `,
            [exerciceId]
        );

        if (tentatives.rows[0].total > 0) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                409,
                "Impossible de supprimer cet exercice : des apprenants ont déjà effectué des tentatives."
            );
        }

        await client.query(
            `
            DELETE FROM exercices
            WHERE id = $1
            `,
            [exerciceId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Exercice supprimé avec succès."
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("ERREUR SUPPRESSION EXERCICE :", error);

        return sendError(
            res,
            500,
            "Erreur lors de la suppression de l'exercice."
        );

    } finally {
        client.release();
    }
};

// ======================================================
// ADMINISTRATION : VÉRIFIER UN EXERCICE AVANT PUBLICATION
// ======================================================

const verifierExerciceAvantPublication = async (
    client,
    exerciceId
) => {
    const exerciceResult = await client.query(
        `
        SELECT type_exercice
        FROM exercices
        WHERE id = $1
        `,
        [exerciceId]
    );

    if (exerciceResult.rows.length === 0) {
        throw new Error("EXERCICE_INTROUVABLE");
    }

    const typeExercice = exerciceResult.rows[0].type_exercice;

    const questions = await client.query(
        `
        SELECT
            q.id,
            q.type_question,

            COUNT(r.id)::INTEGER AS nombre_reponses,

            COUNT(r.id) FILTER (
                WHERE r.est_correcte = TRUE
            )::INTEGER AS nombre_correctes

        FROM questions q

        LEFT JOIN reponses r
            ON r.question_id = q.id

        WHERE q.exercice_id = $1

        GROUP BY q.id

        ORDER BY q.ordre, q.id
        `,
        [exerciceId]
    );

    if (questions.rows.length === 0) {
        throw new Error("AUCUNE_QUESTION");
    }

    for (const question of questions.rows) {
        if (
            !verifierTypeQuestion(
                typeExercice,
                question.type_question
            )
        ) {
            throw new Error("TYPE_QUESTION_INCOMPATIBLE");
        }

        if (question.type_question === "qcm") {
            if (
                question.nombre_reponses < 2 ||
                question.nombre_correctes < 1
            ) {
                throw new Error("QCM_INCOMPLET");
            }
        }

        if (question.type_question === "vrai_faux") {
            if (
                question.nombre_reponses !== 2 ||
                question.nombre_correctes !== 1
            ) {
                throw new Error("VRAI_FAUX_INCOMPLET");
            }
        }

        if (question.type_question === "reponse_courte") {
            if (question.nombre_correctes < 1) {
                throw new Error("REPONSE_COURTE_INCOMPLETE");
            }
        }
    }
};

// ======================================================
// ADMINISTRATION : PUBLIER UN EXERCICE
// ======================================================

// PATCH /api/exercices/:id/publier
exports.publierExercice = async (req, res) => {
    const client = await db.connect();

    try {
        const exerciceId = getId(req.params.id);

        if (!exerciceId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        await client.query("BEGIN");

        await verifierExerciceAvantPublication(
            client,
            exerciceId
        );

        const result = await client.query(
            `
            UPDATE exercices
            SET
                statut = 'publie',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
            RETURNING *
            `,
            [exerciceId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Exercice publié avec succès.",
            exercice: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("ERREUR PUBLICATION :", error);

        const messages = {
            EXERCICE_INTROUVABLE: [404, "Exercice introuvable."],
            AUCUNE_QUESTION: [400, "Ajoutez au moins une question avant de publier."],
            QCM_INCOMPLET: [400, "Un QCM doit avoir au moins deux réponses et une bonne réponse."],
            VRAI_FAUX_INCOMPLET: [400, "Une question vrai/faux doit avoir exactement deux réponses et une seule bonne réponse."],
            REPONSE_COURTE_INCOMPLETE: [400, "Ajoutez au moins une réponse correcte à chaque question à réponse courte."],
            TYPE_QUESTION_INCOMPATIBLE: [400, "Une question ne correspond pas au type de l'exercice."]
        };

        if (messages[error.message]) {
            return sendError(
                res,
                messages[error.message][0],
                messages[error.message][1]
            );
        }

        return sendError(
            res,
            500,
            "Erreur lors de la publication."
        );

    } finally {
        client.release();
    }
};

// ======================================================
// ADMINISTRATION : METTRE EN BROUILLON
// ======================================================

// PATCH /api/exercices/:id/brouillon
exports.mettreEnBrouillon = async (req, res) => {
    try {
        const exerciceId = getId(req.params.id);

        if (!exerciceId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        const result = await db.query(
            `
            UPDATE exercices
            SET
                statut = 'brouillon',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
            RETURNING *
            `,
            [exerciceId]
        );

        if (result.rows.length === 0) {
            return sendError(res, 404, "Exercice introuvable.");
        }

        return res.status(200).json({
            success: true,
            message: "Exercice remis en brouillon.",
            exercice: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR BROUILLON :", error);

        return sendError(
            res,
            500,
            "Erreur lors du changement de statut."
        );
    }
};

// ======================================================
// ADMINISTRATION : AJOUTER UNE QUESTION
// ======================================================

// POST /api/exercices/:id/questions
// ======================================================
// ADMINISTRATION : AJOUTER UNE QUESTION
// ======================================================

// POST /api/exercices/:id/questions

exports.createQuestion = async (req, res) => {
    const client = await db.connect();

    try {
        const exerciceId = getId(req.params.id);

        const {
            enonce,
            type_question,
            points = 1,
            explication = null,
            ordre,
            reponses = []
        } = req.body;

        if (!exerciceId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        if (!enonce || !String(enonce).trim()) {
            return sendError(res, 400, "Énoncé obligatoire.");
        }

        // Normaliser avant toute validation.
        const typeQuestionNormalise = normaliserType(type_question);

        if (!TYPES_QUESTION.includes(typeQuestionNormalise)) {
            return sendError(res, 400, "Type de question invalide.");
        }

        if (!isValidNumber(points) || Number(points) <= 0) {
            return sendError(res, 400, "Nombre de points invalide.");
        }

        if (!Array.isArray(reponses)) {
            return sendError(res, 400, "Format des réponses invalide.");
        }

        await client.query("BEGIN");

        const exercice = await client.query(
            `
            SELECT type_exercice
            FROM exercices
            WHERE id = $1
            FOR UPDATE
            `,
            [exerciceId]
        );

        if (exercice.rows.length === 0) {
            await client.query("ROLLBACK");
            return sendError(res, 404, "Exercice introuvable.");
        }

        const typeExerciceNormalise = normaliserType(
            exercice.rows[0].type_exercice
        );

        if (
            !verifierTypeQuestion(
                typeExerciceNormalise,
                typeQuestionNormalise
            )
        ) {
            await client.query("ROLLBACK");

            console.error("INCOMPATIBILITÉ DES TYPES :", {
                exerciceId,
                typeExercice: exercice.rows[0].type_exercice,
                typeExerciceNormalise,
                typeQuestion: type_question,
                typeQuestionNormalise
            });

            return sendError(
                res,
                400,
                "Ce type de question est incompatible avec cet exercice."
            );
        }

        const ordreResult = await client.query(
            `
            SELECT COALESCE(MAX(ordre), 0) + 1 AS prochain_ordre
            FROM questions
            WHERE exercice_id = $1
            `,
            [exerciceId]
        );

        const ordreFinal = ordre === undefined
            ? Number(ordreResult.rows[0].prochain_ordre)
            : Number(ordre);

        if (!Number.isInteger(ordreFinal) || ordreFinal <= 0) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Ordre invalide.");
        }

        const questionResult = await client.query(
            `
            INSERT INTO questions (
                exercice_id,
                enonce,
                type_question,
                points,
                explication,
                ordre
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
            `,
            [
                exerciceId,
                String(enonce).trim(),
                typeQuestionNormalise,
                Number(points),
                explication,
                ordreFinal
            ]
        );

        const question = questionResult.rows[0];
        const reponsesCreees = [];

        for (let index = 0; index < reponses.length; index++) {
            const reponse = reponses[index];

            if (!reponse.texte || !String(reponse.texte).trim()) {
                throw new Error("REPONSE_TEXTE_OBLIGATOIRE");
            }

            const estCorrecte = normalizeBoolean(
                reponse.est_correcte
            );

            if (estCorrecte === null) {
                throw new Error("REPONSE_CORRECTION_INVALIDE");
            }

            const reponseResult = await client.query(
                `
                INSERT INTO reponses (
                    question_id,
                    texte,
                    est_correcte,
                    ordre
                )
                VALUES ($1, $2, $3, $4)
                RETURNING *
                `,
                [
                    question.id,
                    String(reponse.texte).trim(),
                    estCorrecte,
                    index + 1
                ]
            );

            reponsesCreees.push(reponseResult.rows[0]);
        }

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "Question créée avec succès.",
            question: {
                ...question,
                reponses: reponsesCreees
            }
        });

    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});

        console.error("ERREUR CREATION QUESTION :", error);

        if (error.message === "REPONSE_TEXTE_OBLIGATOIRE") {
            return sendError(
                res,
                400,
                "Le texte de chaque réponse est obligatoire."
            );
        }

        if (error.message === "REPONSE_CORRECTION_INVALIDE") {
            return sendError(
                res,
                400,
                "Valeur de correction invalide."
            );
        }

        return sendError(
            res,
            500,
            "Erreur lors de la création de la question."
        );

    } finally {
        client.release();
    }
};

// ======================================================
// ADMINISTRATION : MODIFIER UNE QUESTION
// ======================================================

// PUT /api/exercices/questions/:questionId
// ======================================================
// ADMINISTRATION : MODIFIER UNE QUESTION
// ======================================================

// PUT /api/exercices/questions/:questionId

exports.updateQuestion = async (req, res) => {
    const client = await db.connect();

    try {
        const questionId = getId(req.params.questionId);

        if (!questionId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        await client.query("BEGIN");

        const existing = await client.query(
            `
            SELECT
                q.*,
                e.type_exercice

            FROM questions q

            INNER JOIN exercices e
                ON e.id = q.exercice_id

            WHERE q.id = $1

            FOR UPDATE OF q
            `,
            [questionId]
        );

        if (existing.rows.length === 0) {
            await client.query("ROLLBACK");
            return sendError(res, 404, "Question introuvable.");
        }

        const old = existing.rows[0];

        const enonce = req.body.enonce !== undefined
            ? String(req.body.enonce).trim()
            : old.enonce;

        const typeQuestion = normaliserType(
            req.body.type_question !== undefined
                ? req.body.type_question
                : old.type_question
        );

        const points = req.body.points !== undefined
            ? req.body.points
            : old.points;

        const explication = req.body.explication !== undefined
            ? req.body.explication
            : old.explication;

        const ordre = req.body.ordre !== undefined
            ? Number(req.body.ordre)
            : old.ordre;

        if (!enonce) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Énoncé obligatoire.");
        }

        if (!TYPES_QUESTION.includes(typeQuestion)) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Type de question invalide.");
        }

        if (!verifierTypeQuestion(old.type_exercice, typeQuestion)) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                400,
                "Type de question incompatible avec l'exercice."
            );
        }

        if (!isValidNumber(points) || Number(points) <= 0) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Points invalides.");
        }

        if (!Number.isInteger(Number(ordre)) || Number(ordre) <= 0) {
            await client.query("ROLLBACK");
            return sendError(res, 400, "Ordre invalide.");
        }

        const result = await client.query(
            `
            UPDATE questions
            SET
                enonce = $1,
                type_question = $2,
                points = $3,
                explication = $4,
                ordre = $5,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $6
            RETURNING *
            `,
            [
                enonce,
                typeQuestion,
                Number(points),
                explication,
                ordre,
                questionId
            ]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Question modifiée avec succès.",
            question: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});

        console.error("ERREUR MODIFICATION QUESTION :", error);

        return sendError(
            res,
            500,
            "Erreur lors de la modification de la question."
        );

    } finally {
        client.release();
    }
};

// ======================================================
// ADMINISTRATION : SUPPRIMER UNE QUESTION
// ======================================================

// DELETE /api/exercices/questions/:questionId
exports.deleteQuestion = async (req, res) => {
    const client = await db.connect();

    try {
        const questionId = getId(req.params.questionId);

        if (!questionId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        await client.query("BEGIN");

        const question = await client.query(
            `
            SELECT id, exercice_id
            FROM questions
            WHERE id = $1
            FOR UPDATE
            `,
            [questionId]
        );

        if (question.rows.length === 0) {
            await client.query("ROLLBACK");
            return sendError(res, 404, "Question introuvable.");
        }

        const tentative = await client.query(
            `
            SELECT COUNT(*)::INTEGER AS total
            FROM reponses_tentatives rt
            INNER JOIN tentatives t
                ON t.id = rt.tentative_id
            WHERE
                rt.question_id = $1
                AND t.statut IN ('soumise', 'corrigee')
            `,
            [questionId]
        );

        if (tentative.rows[0].total > 0) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                409,
                "Cette question est déjà utilisée dans des tentatives soumises ou corrigées."
            );
        }

        await client.query(
            `
            DELETE FROM questions
            WHERE id = $1
            `,
            [questionId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Question supprimée avec succès."
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("ERREUR SUPPRESSION QUESTION :", error);

        return sendError(
            res,
            500,
            "Erreur lors de la suppression de la question."
        );

    } finally {
        client.release();
    }
};

// ======================================================
// ADMINISTRATION : AJOUTER UNE RÉPONSE
// ======================================================

// POST /api/exercices/questions/:questionId/reponses
exports.createReponse = async (req, res) => {
    try {
        const questionId = getId(req.params.questionId);

        const {
            texte,
            est_correcte = false,
            ordre
        } = req.body;

        if (!questionId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        if (!texte || !String(texte).trim()) {
            return sendError(res, 400, "Texte de réponse obligatoire.");
        }

        const correcte = normalizeBoolean(est_correcte);

        if (correcte === null) {
            return sendError(res, 400, "Valeur de correction invalide.");
        }

        const question = await db.query(
            `
            SELECT id
            FROM questions
            WHERE id = $1
            `,
            [questionId]
        );

        if (question.rows.length === 0) {
            return sendError(res, 404, "Question introuvable.");
        }

        const ordreResult = await db.query(
            `
            SELECT COALESCE(MAX(ordre), 0) + 1 AS prochain_ordre
            FROM reponses
            WHERE question_id = $1
            `,
            [questionId]
        );

        const ordreFinal = ordre === undefined
            ? ordreResult.rows[0].prochain_ordre
            : Number(ordre);

        if (!Number.isInteger(ordreFinal) || ordreFinal <= 0) {
            return sendError(res, 400, "Ordre invalide.");
        }

        const result = await db.query(
            `
            INSERT INTO reponses (
                question_id,
                texte,
                est_correcte,
                ordre
            )
            VALUES ($1, $2, $3, $4)
            RETURNING *
            `,
            [
                questionId,
                String(texte).trim(),
                correcte,
                ordreFinal
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Réponse ajoutée avec succès.",
            reponse: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR AJOUT REPONSE :", error);

        return sendError(
            res,
            500,
            "Erreur lors de l'ajout de la réponse."
        );
    }
};

// ======================================================
// ADMINISTRATION : MODIFIER UNE RÉPONSE
// ======================================================

// PUT /api/exercices/reponses/:reponseId
exports.updateReponse = async (req, res) => {
    try {
        const reponseId = getId(req.params.reponseId);

        if (!reponseId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        const existing = await db.query(
            `
            SELECT *
            FROM reponses
            WHERE id = $1
            `,
            [reponseId]
        );

        if (existing.rows.length === 0) {
            return sendError(res, 404, "Réponse introuvable.");
        }

        const old = existing.rows[0];

        const texte = req.body.texte !== undefined
            ? String(req.body.texte).trim()
            : old.texte;

        const correcte = req.body.est_correcte !== undefined
            ? normalizeBoolean(req.body.est_correcte)
            : old.est_correcte;

        const ordre = req.body.ordre !== undefined
            ? Number(req.body.ordre)
            : old.ordre;

        if (!texte) {
            return sendError(res, 400, "Texte obligatoire.");
        }

        if (correcte === null) {
            return sendError(res, 400, "Valeur de correction invalide.");
        }

        if (!Number.isInteger(Number(ordre)) || Number(ordre) <= 0) {
            return sendError(res, 400, "Ordre invalide.");
        }

        const result = await db.query(
            `
            UPDATE reponses
            SET
                texte = $1,
                est_correcte = $2,
                ordre = $3
            WHERE id = $4
            RETURNING *
            `,
            [
                texte,
                correcte,
                ordre,
                reponseId
            ]
        );

        return res.status(200).json({
            success: true,
            message: "Réponse modifiée avec succès.",
            reponse: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR MODIFICATION REPONSE :", error);

        return sendError(
            res,
            500,
            "Erreur lors de la modification de la réponse."
        );
    }
};

// ======================================================
// ADMINISTRATION : SUPPRIMER UNE RÉPONSE
// ======================================================

// DELETE /api/exercices/reponses/:reponseId
exports.deleteReponse = async (req, res) => {
    try {
        const reponseId = getId(req.params.reponseId);

        if (!reponseId) {
            return sendError(res, 400, "Identifiant invalide.");
        }

        const existing = await db.query(
            `
            SELECT id
            FROM reponses
            WHERE id = $1
            `,
            [reponseId]
        );

        if (existing.rows.length === 0) {
            return sendError(res, 404, "Réponse introuvable.");
        }

        const tentative = await db.query(
            `
            SELECT COUNT(*)::INTEGER AS total
            FROM reponses_tentatives rt
            INNER JOIN tentatives t
                ON t.id = rt.tentative_id
            WHERE
                rt.reponse_id = $1
                AND t.statut IN ('soumise', 'corrigee')
            `,
            [reponseId]
        );

        if (tentative.rows[0].total > 0) {
            return sendError(
                res,
                409,
                "Cette réponse est déjà utilisée dans des tentatives soumises ou corrigées."
            );
        }

        await db.query(
            `
            DELETE FROM reponses
            WHERE id = $1
            `,
            [reponseId]
        );

        return res.status(200).json({
            success: true,
            message: "Réponse supprimée avec succès."
        });

    } catch (error) {
        console.error("ERREUR SUPPRESSION REPONSE :", error);

        return sendError(
            res,
            500,
            "Erreur lors de la suppression de la réponse."
        );
    }
};

// ======================================================
// TENTATIVES D'EXAMEN
// ======================================================

// ======================================================
// UTILITAIRES DE CORRECTION
// ======================================================

const normaliserTexte = (texte) => {
    return String(texte || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ");
};

const convertirIds = (ids) => {
    if (!Array.isArray(ids)) {
        return [];
    }

    return [
        ...new Set(
            ids
                .map(id => Number(id))
                .filter(id => Number.isSafeInteger(id) && id > 0)
        )
    ];
};

// ======================================================
// DÉMARRER UNE TENTATIVE
// ======================================================

// POST /api/exercices/:id/tentatives

exports.demarrerTentative = async (req, res) => {
    let client;

    try {
        const utilisateurId = getUserId(req);
        const exerciceId = getId(req.params.id);

        if (!utilisateurId) {
            return sendError(res, 401, "Utilisateur non authentifié.");
        }

        if (!exerciceId) {
            return sendError(res, 400, "Identifiant de l'exercice invalide.");
        }

        client = await db.connect();

        await client.query("BEGIN");

        // Verrouiller l'exercice pendant la création.
        const exerciceResult = await client.query(
            `
            SELECT
                e.*,
                c.formation_id

            FROM exercices e

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE
                e.id = $1
                AND e.statut = 'publie'
                AND c.statut = 'publie'
                AND f.statut = 'publie'

            FOR UPDATE OF e
            `,
            [exerciceId]
        );

        if (exerciceResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                404,
                "Exercice introuvable ou indisponible."
            );
        }

        const exercice = exerciceResult.rows[0];

        // Vérifier la progression de l'apprenant.
        const acces = await verifierAccesExamen(
            exercice.formation_id,
            utilisateurId
        );

        if (!acces.autorise) {
            await client.query("ROLLBACK");

            return res.status(403).json({
                success: false,
                acces_autorise: false,
                message: "Vous devez terminer toutes les leçons avant de commencer cet examen.",
                progression: acces
            });
        }

        // Vérifier que l'exercice possède des questions.
        const questions = await client.query(
            `
            SELECT COUNT(*)::INTEGER AS total
            FROM questions
            WHERE exercice_id = $1
            `,
            [exerciceId]
        );

        if (questions.rows[0].total === 0) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                400,
                "Cet examen ne contient aucune question."
            );
        }

        // Compter les tentatives déjà effectuées.
        const compteur = await client.query(
            `
            SELECT
                COUNT(*)::INTEGER AS total

            FROM tentatives

            WHERE
                exercice_id = $1
                AND utilisateur_id = $2
            `,
            [exerciceId, utilisateurId]
        );

        const nombreEffectue = Number(compteur.rows[0].total);

        const nombreAutorise = Number(
            exercice.nombre_tentatives || 0
        );

        // 0 signifie illimité.
        if (
            nombreAutorise > 0 &&
            nombreEffectue >= nombreAutorise
        ) {
            await client.query("ROLLBACK");

            return res.status(403).json({
                success: false,
                message: "Vous avez atteint le nombre maximal de tentatives autorisées.",
                tentatives_effectuees: nombreEffectue,
                tentatives_autorisees: nombreAutorise
            });
        }

        // Éviter plusieurs examens simultanés.
        const tentativeActive = await client.query(
            `
            SELECT id

            FROM tentatives

            WHERE
                exercice_id = $1
                AND utilisateur_id = $2
                AND statut = 'en_cours'

            LIMIT 1
            FOR UPDATE
            `,
            [exerciceId, utilisateurId]
        );

        if (tentativeActive.rows.length > 0) {
            await client.query("ROLLBACK");

            return res.status(409).json({
                success: false,
                message: "Vous avez déjà une tentative en cours.",
                tentative_id: tentativeActive.rows[0].id
            });
        }

        const numeroTentative = nombreEffectue + 1;

        // Créer la tentative.
        const result = await client.query(
            `
            INSERT INTO tentatives (
                exercice_id,
                utilisateur_id,
                numero_tentative,
                note_obtenue,
                note_totale,
                pourcentage,
                reussi,
                statut,
                date_debut
            )

            VALUES (
                $1, $2, $3, 0, 0, 0, FALSE,
                'en_cours',
                CURRENT_TIMESTAMP
            )

            RETURNING *
            `,
            [
                exerciceId,
                utilisateurId,
                numeroTentative
            ]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "Votre examen a commencé.",
            tentative: result.rows[0],
            exercice: {
                id: exercice.id,
                titre: exercice.titre,
                duree_minutes: exercice.duree_minutes,
                note_maximale: exercice.note_maximale,
                note_minimale: exercice.note_minimale
            }
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("ERREUR DEMARRAGE TENTATIVE :", error);

        return sendError(
            res,
            500,
            "Impossible de démarrer l'examen."
        );

    } finally {
        if (client) {
            client.release();
        }
    }
};


// ======================================================
// SOUMETTRE ET CORRIGER UNE TENTATIVE
// ======================================================

// POST /api/exercices/tentatives/:tentativeId/soumettre

exports.soumettreTentative = async (req, res) => {
    let client;

    try {
        const utilisateurId = getUserId(req);
        const tentativeId = getId(req.params.tentativeId);

        if (!utilisateurId) {
            return sendError(res, 401, "Utilisateur non authentifié.");
        }

        if (!tentativeId) {
            return sendError(res, 400, "Identifiant de tentative invalide.");
        }

        const reponses = req.body.reponses;

        if (!Array.isArray(reponses)) {
            return sendError(
                res,
                400,
                "Le format des réponses est invalide."
            );
        }

        client = await db.connect();

        await client.query("BEGIN");

        // Récupérer et verrouiller la tentative.
        const tentativeResult = await client.query(
            `
            SELECT
                t.*,
                e.titre AS exercice_titre

            FROM tentatives t

            INNER JOIN exercices e
                ON e.id = t.exercice_id

            WHERE
                t.id = $1
                AND t.utilisateur_id = $2

            FOR UPDATE OF t
            `,
            [tentativeId, utilisateurId]
        );

        if (tentativeResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                404,
                "Tentative introuvable."
            );
        }

        const tentative = tentativeResult.rows[0];

        if (tentative.statut !== "en_cours") {
            await client.query("ROLLBACK");

            return sendError(
                res,
                409,
                "Cette tentative a déjà été soumise."
            );
        }

        // Vérifier la progression avant la correction.
        const formationResult = await client.query(
            `
            SELECT c.formation_id

            FROM exercices e

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            WHERE e.id = $1
            `,
            [tentative.exercice_id]
        );

        if (formationResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                404,
                "Formation associée introuvable."
            );
        }

        const acces = await verifierAccesExamen(
            formationResult.rows[0].formation_id,
            utilisateurId
        );

        if (!acces.autorise) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                403,
                "Votre progression ne permet plus de valider cet examen."
            );
        }

        // Charger les questions et les bonnes réponses.
        const questionsResult = await client.query(
            `
            SELECT
                q.id,
                q.enonce,
                q.type_question,
                q.points,
                q.explication,

                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', r.id,
                            'texte', r.texte,
                            'est_correcte', r.est_correcte
                        )
                    ) FILTER (WHERE r.id IS NOT NULL),
                    '[]'::json
                ) AS reponses

            FROM questions q

            LEFT JOIN reponses r
                ON r.question_id = q.id

            WHERE q.exercice_id = $1

            GROUP BY q.id

            ORDER BY q.ordre, q.id
            `,
            [tentative.exercice_id]
        );

        const questions = questionsResult.rows;

        if (questions.length === 0) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                400,
                "Cet examen ne contient aucune question."
            );
        }

        // Vérifier les réponses envoyées.
        const reponsesParQuestion = new Map();

        for (const reponse of reponses) {
            const questionId = getId(reponse.question_id);

            if (!questionId) {
                await client.query("ROLLBACK");

                return sendError(
                    res,
                    400,
                    "Identifiant de question invalide."
                );
            }

            if (!reponsesParQuestion.has(questionId)) {
                reponsesParQuestion.set(questionId, []);
            }

            const groupe = reponsesParQuestion.get(questionId);

            // QCM à réponses multiples.
            if (Array.isArray(reponse.reponse_ids)) {
                const ids = convertirIds(reponse.reponse_ids);

                if (ids.length === 0) {
                    await client.query("ROLLBACK");

                    return sendError(
                        res,
                        400,
                        "Liste de réponses invalide."
                    );
                }

                groupe.push({
                    type: "qcm_multiple",
                    ids
                });

            } else if (reponse.reponse_id !== undefined) {
                const id = getId(reponse.reponse_id);

                if (!id) {
                    await client.query("ROLLBACK");

                    return sendError(
                        res,
                        400,
                        "Identifiant de réponse invalide."
                    );
                }

                groupe.push({
                    type: "qcm",
                    ids: [id]
                });

            } else if (
                typeof reponse.texte_reponse === "string" &&
                reponse.texte_reponse.trim()
            ) {
                groupe.push({
                    type: "texte",
                    texte: reponse.texte_reponse.trim()
                });

            } else {
                await client.query("ROLLBACK");

                return sendError(
                    res,
                    400,
                    "Une réponse fournie est vide."
                );
            }
        }

        // Refuser les questions étrangères à cet exercice.
        const questionIds = new Set(
            questions.map(q => Number(q.id))
        );

        for (const questionId of reponsesParQuestion.keys()) {
            if (!questionIds.has(questionId)) {
                await client.query("ROLLBACK");

                return sendError(
                    res,
                    400,
                    "Une réponse concerne une question inconnue."
                );
            }
        }

        let noteObtenue = 0;
        let noteTotale = 0;

        const corrections = [];

        for (const question of questions) {
            const questionId = Number(question.id);
            const points = Number(question.points || 0);

            noteTotale += points;

            const bonnesReponses = question.reponses.filter(
                r => r.est_correcte === true
            );

            const bonnesReponsesIds = bonnesReponses
                .map(r => Number(r.id))
                .sort((a, b) => a - b);

            const bonnesReponsesTextes = bonnesReponses.map(
                r => normaliserTexte(r.texte)
            );

            const reponsesApprenant =
                reponsesParQuestion.get(questionId) || [];

            let correcte = false;
            let pointsObtenus = 0;

            // ------------------------------------------
            // QUESTION QCM OU VRAI/FAUX
            // ------------------------------------------

            if (
                question.type_question === "qcm" ||
                question.type_question === "vrai_faux"
            ) {
                if (
                    reponsesApprenant.length > 0 &&
                    reponsesApprenant.every(r => r.type !== "texte")
                ) {
                    const idsSelectionnes = convertirIds(
                        reponsesApprenant.flatMap(r => r.ids)
                    ).sort((a, b) => a - b);

                    // Vérifier que toutes les réponses existent
                    // et appartiennent à cette question.
                    const idsAutorises = new Set(
                        question.reponses.map(r => Number(r.id))
                    );

                    const selectionValide = idsSelectionnes.every(
                        id => idsAutorises.has(id)
                    );

                    correcte =
                        selectionValide &&
                        idsSelectionnes.length === bonnesReponsesIds.length &&
                        idsSelectionnes.every(
                            (id, index) => id === bonnesReponsesIds[index]
                        );
                }
            }

            // ------------------------------------------
            // QUESTION À RÉPONSE COURTE
            // ------------------------------------------

            else if (
                question.type_question === "reponse_courte"
            ) {
                if (
                    reponsesApprenant.length === 1 &&
                    reponsesApprenant[0].type === "texte"
                ) {
                    const texteDonne = normaliserTexte(
                        reponsesApprenant[0].texte
                    );

                    correcte = bonnesReponsesTextes.some(
                        texte => texte === texteDonne
                    );
                }
            }

            if (correcte) {
                pointsObtenus = points;
                noteObtenue += points;
            }

            // ------------------------------------------
            // ENREGISTRER LES RÉPONSES DE L'APPRENANT
            // ------------------------------------------

            if (reponsesApprenant.length > 0) {
                for (const reponse of reponsesApprenant) {

                    if (reponse.type === "texte") {
                        await client.query(
                            `
                            INSERT INTO reponses_tentatives (
                                tentative_id,
                                question_id,
                                reponse_id,
                                texte_reponse,
                                est_correcte,
                                points_obtenus
                            )
                            VALUES ($1, $2, NULL, $3, $4, $5)
                            `,
                            [
                                tentativeId,
                                questionId,
                                reponse.texte,
                                correcte,
                                pointsObtenus
                            ]
                        );

                    } else {
                        for (let index = 0; index < reponse.ids.length; index++) {
                            const reponseId = reponse.ids[index];

                            const pointsLigne =
                                correcte && index === 0
                                    ? pointsObtenus
                                    : 0;

                            await client.query(
                                `
                                INSERT INTO reponses_tentatives (
                                    tentative_id,
                                    question_id,
                                    reponse_id,
                                    texte_reponse,
                                    est_correcte,
                                    points_obtenus
                                )
                                VALUES ($1, $2, $3, NULL, $4, $5)
                                `,
                                [
                                    tentativeId,
                                    questionId,
                                    reponseId,
                                    correcte,
                                    pointsLigne
                                ]
                            );
                        }
                    }
                }
            }

            corrections.push({
                question_id: questionId,
                points,
                points_obtenus: pointsObtenus,
                correcte,
                explication: question.explication
            });
        }

        if (noteTotale <= 0) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                400,
                "Le total des points de cet examen est invalide."
            );
        }

        // Calcul du pourcentage.
        const pourcentage = Number(
            ((noteObtenue / noteTotale) * 100).toFixed(2)
        );

        // Seuil fixe de réussite : 80 %.
        const reussi = pourcentage >= 80;

        // Enregistrer le résultat.
        const resultat = await client.query(
            `
            UPDATE tentatives

            SET
                note_obtenue = $1,
                note_totale = $2,
                pourcentage = $3,
                reussi = $4,
                statut = 'corrigee',
                date_soumission = CURRENT_TIMESTAMP

            WHERE
                id = $5
                AND utilisateur_id = $6

            RETURNING *
            `,
            [
                noteObtenue,
                noteTotale,
                pourcentage,
                reussi,
                tentativeId,
                utilisateurId
            ]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: reussi
                ? "Félicitations ! Vous avez réussi l'examen."
                : "Examen terminé. Vous n'avez pas atteint les 80 % requis.",

            resultat: {
                ...resultat.rows[0],
                corrections
            }
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("ERREUR SOUMISSION EXAMEN :", error);

        return sendError(
            res,
            500,
            "Erreur lors de la soumission de l'examen."
        );

    } finally {
        if (client) {
            client.release();
        }
    }
};


// ======================================================
// CONSULTER LE RÉSULTAT D'UNE TENTATIVE
// ======================================================

// GET /api/exercices/tentatives/:tentativeId/resultat

exports.getResultatTentative = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);
        const tentativeId = getId(req.params.tentativeId);

        if (!utilisateurId) {
            return sendError(
                res,
                401,
                "Utilisateur non authentifié."
            );
        }

        if (!tentativeId) {
            return sendError(
                res,
                400,
                "Identifiant de tentative invalide."
            );
        }

        const resultat = await db.query(
            `
            SELECT
                t.id,
                t.exercice_id,
                t.utilisateur_id,
                t.numero_tentative,
                t.note_obtenue,
                t.note_totale,
                t.pourcentage,
                t.reussi,
                t.statut,
                t.date_debut,
                t.date_soumission,

                e.titre AS exercice_titre

            FROM tentatives t

            INNER JOIN exercices e
                ON e.id = t.exercice_id

            WHERE
                t.id = $1
                AND t.utilisateur_id = $2

            LIMIT 1
            `,
            [
                tentativeId,
                utilisateurId
            ]
        );

        if (resultat.rows.length === 0) {
            return sendError(
                res,
                404,
                "Résultat introuvable."
            );
        }

        const tentative = resultat.rows[0];

        if (tentative.statut === "en_cours") {
            return res.status(409).json({
                success: false,
                message: "Cette tentative n'a pas encore été soumise."
            });
        }

        const details = await db.query(
            `
            SELECT
                q.id AS question_id,
                q.enonce,
                q.type_question,
                q.points,

                rt.reponse_id,
                rt.texte_reponse,
                rt.est_correcte,
                rt.points_obtenus

            FROM reponses_tentatives rt

            INNER JOIN questions q
                ON q.id = rt.question_id

            WHERE rt.tentative_id = $1

            ORDER BY q.ordre, q.id, rt.id
            `,
            [tentativeId]
        );

        return res.status(200).json({
            success: true,
            resultat: tentative,
            reponses: details.rows
        });

    } catch (error) {
        console.error("ERREUR RESULTAT TENTATIVE :", error);

        return sendError(
            res,
            500,
            "Erreur lors de la récupération du résultat."
        );
    }
};

// ======================================================
// HISTORIQUE DES EXAMENS DE L'APPRENANT
// ======================================================

// GET /api/exercices/mes-tentatives

exports.getMesTentatives = async (req, res) => {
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
                t.id AS tentative_id,
                t.exercice_id,
                t.utilisateur_id,
                t.numero_tentative,
                t.note_obtenue,
                t.note_totale,
                t.pourcentage,
                t.reussi,
                t.statut,
                t.date_debut,
                t.date_soumission,

                e.titre AS exercice_titre,
                e.type_exercice,
                e.duree_minutes,

                c.id AS chapitre_id,
                c.titre AS chapitre_titre,

                COALESCE(f.titre, f.nom) AS formation_titre

            FROM tentatives t

            INNER JOIN exercices e
                ON e.id = t.exercice_id

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE t.utilisateur_id = $1

            ORDER BY
                t.date_debut DESC,
                t.id DESC
            `,
            [utilisateurId]
        );

        return res.status(200).json({
            success: true,
            total: result.rows.length,
            tentatives: result.rows
        });

    } catch (error) {
        console.error(
            "ERREUR HISTORIQUE EXAMENS :",
            error
        );

        return sendError(
            res,
            500,
            "Erreur lors du chargement de votre historique d'examens."
        );
    }
};

// ======================================================
// ESPACE APPRENANT : HISTORIQUE DE MES NOTES
// ======================================================

// GET /api/exercices/mes-resultats

exports.getMesResultats = async (req, res) => {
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
                t.id,
                t.exercice_id,
                t.utilisateur_id,
                t.numero_tentative,
                t.note_obtenue,
                t.note_totale,
                t.pourcentage,
                t.reussi,
                t.statut,
                t.date_debut,
                t.date_soumission,

                e.titre AS exercice_titre,

                c.id AS chapitre_id,
                c.titre AS chapitre_titre,

                COALESCE(
                    NULLIF(f.titre, ''),
                    f.nom,
                    'Formation'
                ) AS formation_titre

            FROM tentatives t

            INNER JOIN exercices e
                ON e.id = t.exercice_id

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE
                t.utilisateur_id = $1
                AND t.statut = 'corrigee'

            ORDER BY
                t.date_soumission DESC NULLS LAST,
                t.id DESC
            `,
            [utilisateurId]
        );

        return res.status(200).json({
            success: true,
            total: result.rows.length,
            resultats: result.rows
        });

    } catch (error) {
        console.error(
            "ERREUR HISTORIQUE DES NOTES :",
            error
        );

        return sendError(
            res,
            500,
            "Impossible de récupérer vos résultats."
        );
    }
};