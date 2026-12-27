const db = require("../config/database");

// ============================================
// IDENTIFIANT UTILISATEUR
// ============================================

const getUserId = (req) => {
    const id = Number(req.user?.id);

    return Number.isSafeInteger(id) && id > 0
        ? id
        : null;
};

// ============================================
// DÉMARRER UN EXERCICE
// ============================================

exports.demarrerExercice = async (req, res) => {
    const client = await db.connect();

    try {
        const utilisateurId = getUserId(req);
        const exerciceId = Number(req.params.id);

        if (!utilisateurId) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non identifié."
            });
        }

        if (!Number.isSafeInteger(exerciceId) || exerciceId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        const exercice = await client.query(
            `
            SELECT e.id

            FROM exercices e

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE e.id = $1
              AND e.statut = 'publie'
              AND c.statut = 'publie'
              AND f.statut = 'publie'
            `,
            [exerciceId]
        );

        if (exercice.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Exercice introuvable."
            });
        }

        await client.query("BEGIN");

        const result = await client.query(
            `
            INSERT INTO tentatives_exercices (
                utilisateur_id,
                exercice_id,
                statut
            )

            VALUES ($1, $2, 'en_cours')

            RETURNING *
            `,
            [utilisateurId, exerciceId]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "Exercice démarré.",
            tentative: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("ERREUR DÉMARRAGE :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de démarrer l'exercice."
        });

    } finally {
        client.release();
    }
};

// ============================================
// SOUMETTRE LES RÉPONSES ET CORRIGER
// ============================================

exports.soumettreExercice = async (req, res) => {
    const client = await db.connect();

    try {
        const utilisateurId = getUserId(req);
        const tentativeId = Number(req.params.id);
        const reponses = req.body.reponses;

        if (!utilisateurId) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non identifié."
            });
        }

        if (
            !Number.isSafeInteger(tentativeId) ||
            tentativeId <= 0 ||
            !Array.isArray(reponses) ||
            reponses.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Les réponses sont invalides."
            });
        }

        await client.query("BEGIN");

        const tentativeResult = await client.query(
            `
            SELECT
                t.*,
                e.note_maximale,
                e.note_minimale

            FROM tentatives_exercices t

            INNER JOIN exercices e
                ON e.id = t.exercice_id

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE t.id = $1
              AND t.utilisateur_id = $2
              AND t.statut = 'en_cours'
              AND e.statut = 'publie'
              AND c.statut = 'publie'
              AND f.statut = 'publie'

            FOR UPDATE OF t
            `,
            [tentativeId, utilisateurId]
        );

        if (tentativeResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Tentative introuvable ou déjà terminée."
            });
        }

        const tentative = tentativeResult.rows[0];

        // Récupérer toutes les questions
        const questionsResult = await client.query(
            `
            SELECT
                q.id,
                q.points,
                q.type_question

            FROM questions q

            WHERE q.exercice_id = $1
            ORDER BY q.ordre
            `,
            [tentative.exercice_id]
        );

        const questions = questionsResult.rows;

        if (questions.length === 0) {
            throw new Error("Cet exercice ne contient aucune question.");
        }

        // Vérifier que toutes les questions ont une réponse
        if (
            reponses.length !== questions.length ||
            new Set(reponses.map(r => Number(r.question_id))).size !== questions.length
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Vous devez répondre à toutes les questions, une seule fois chacune."
            });
        }

        let score = 0;
        let totalPoints = 0;

        const corrections = [];

        for (const question of questions) {
            const reponseApprenant = reponses.find(
                r => Number(r.question_id) === Number(question.id)
            );

            if (!reponseApprenant) {
                throw new Error("Réponse manquante.");
            }

            const pointsQuestion = Number(question.points);
            totalPoints += pointsQuestion;

            let correcte = false;
            let reponseId = null;
            let reponseTexte = null;

            if (question.type_question === "reponse_courte") {
                if (typeof reponseApprenant.reponse_texte !== "string") {
                    throw new Error("Réponse textuelle invalide.");
                }

                reponseTexte = reponseApprenant.reponse_texte.trim();

                // Correction automatique exacte, sans tenir compte de la casse.
                const bonnesReponses = await client.query(
                    `
                    SELECT texte
                    FROM reponses
                    WHERE question_id = $1
                      AND est_correcte = TRUE
                    `,
                    [question.id]
                );

                correcte = bonnesReponses.rows.some(
                    r => r.texte.trim().toLowerCase() === reponseTexte.toLowerCase()
                );

            } else {
                reponseId = Number(reponseApprenant.reponse_id);

                if (!Number.isSafeInteger(reponseId) || reponseId <= 0) {
                    throw new Error("Choix de réponse invalide.");
                }

                const choix = await client.query(
                    `
                    SELECT est_correcte
                    FROM reponses
                    WHERE id = $1
                      AND question_id = $2
                    `,
                    [reponseId, question.id]
                );

                if (choix.rows.length === 0) {
                    throw new Error("Réponse inconnue pour cette question.");
                }

                correcte = choix.rows[0].est_correcte;
            }

            const pointsObtenus = correcte ? pointsQuestion : 0;

            score += pointsObtenus;

            await client.query(
                `
                INSERT INTO reponses_apprenants (
                    tentative_id,
                    question_id,
                    reponse_id,
                    reponse_texte,
                    est_correcte,
                    points_obtenus
                )

                VALUES ($1, $2, $3, $4, $5, $6)
                `,
                [
                    tentativeId,
                    question.id,
                    reponseId,
                    reponseTexte,
                    correcte,
                    pointsObtenus
                ]
            );

            corrections.push({
                question_id: question.id,
                est_correcte: correcte,
                points_obtenus: pointsObtenus
            });
        }

        const noteMaximale = Number(tentative.note_maximale);

        const pourcentage = totalPoints > 0
            ? Number(((score / totalPoints) * 100).toFixed(2))
            : 0;

        const noteFinale = totalPoints > 0
            ? Number(((score / totalPoints) * noteMaximale).toFixed(2))
            : 0;

        const reussi = noteFinale >= Number(tentative.note_minimale);

        const resultat = await client.query(
            `
            UPDATE tentatives_exercices

            SET
                score = $1,
                total_points = $2,
                pourcentage = $3,
                reussi = $4,
                statut = 'terminee',
                date_fin = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $5

            RETURNING *
            `,
            [
                noteFinale,
                noteMaximale,
                pourcentage,
                reussi,
                tentativeId
            ]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Exercice corrigé avec succès.",
            resultat: resultat.rows[0],
            corrections
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("ERREUR SOUMISSION :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la correction de l'exercice."
        });

    } finally {
        client.release();
    }
};

// ============================================
// HISTORIQUE DES EXERCICES
// ============================================

exports.getHistorique = async (req, res) => {
    try {
        const utilisateurId = getUserId(req);

        if (!utilisateurId) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non identifié."
            });
        }

        const result = await db.query(
            `
            SELECT
                t.id AS tentative_id,
                t.exercice_id,
                e.titre AS exercice_titre,
                e.note_maximale,
                t.score,
                t.pourcentage,
                t.reussi,
                t.statut,
                t.date_debut,
                t.date_fin,

                c.titre AS chapitre_titre,
                f.id AS formation_id,
                COALESCE(f.titre, f.nom) AS formation_titre

            FROM tentatives_exercices t

            INNER JOIN exercices e
                ON e.id = t.exercice_id

            INNER JOIN chapitres c
                ON c.id = e.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE t.utilisateur_id = $1

            ORDER BY t.created_at DESC
            `,
            [utilisateurId]
        );

        return res.status(200).json({
            success: true,
            total: result.rows.length,
            historique: result.rows
        });

    } catch (error) {
        console.error("ERREUR HISTORIQUE :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer l'historique."
        });
    }
};