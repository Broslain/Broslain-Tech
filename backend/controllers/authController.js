
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const db = require("../config/database");

// ======================================================
// SÉCURITÉ DES CONNEXIONS
// ======================================================

const {
    checkLoginAttempts,
    recordFailedLogin,
    resetLoginAttempts,
    getSessionDuration
} = require("../middleware/securityMiddleware");

const {
    analyzeLoginEvent
} = require("../services/securityAlertService");

// ======================================================
// GESTION DES SESSIONS
// ======================================================

const {
    createSession,
    revokeSession,
    revokeAllUserSessions,
    getUserSessions,
    revokeUserSession
} = require("../services/sessionService");

// ======================================================
// HISTORIQUE DES CONNEXIONS
// ======================================================

const {
    recordLoginHistory
} = require("../services/loginHistoryService");

// ======================================================
// ENREGISTRER UNE CONNEXION
// ======================================================

const saveLoginHistory = async (
    req,
    {
        userId = null,
        email,
        statut,
        motif = null
    }
) => {
    try {
        const ipAddress =
            req.ip ||
            req.socket?.remoteAddress ||
            "unknown";

        const userAgent =
            req.get("user-agent") ||
            "Inconnu";

        await recordLoginHistory({
            userId,
            email,
            ipAddress,
            userAgent,
            statut,
            motif
        });

        await analyzeLoginEvent({
            userId,
            email,
            ipAddress,
            statut
        });

    } catch (error) {
        console.error(
            "Erreur historique et sécurité :",
            error.message
        );
    }
};

// ======================================================
// INSCRIPTION PUBLIQUE
// ======================================================

exports.register = async (req, res) => {
    try {
        const {
            nom,
            prenom,
            telephone,
            email,
            password
        } = req.body;

        if (
            typeof nom !== "string" ||
            !nom.trim() ||
            typeof prenom !== "string" ||
            !prenom.trim() ||
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Tous les champs obligatoires sont requis."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Le mot de passe doit contenir au moins 8 caractères."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existing = await db.query(
            `
            SELECT id
            FROM users
            WHERE LOWER(email) = $1
            LIMIT 1
            `,
            [normalizedEmail]
        );

        if (existing.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Cette adresse e-mail est déjà utilisée."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const result = await db.query(
            `
            INSERT INTO users (
                nom,
                prenom,
                telephone,
                email,
                password,
                role,
                statut
            )
            VALUES ($1, $2, $3, $4, $5, 'user', 'actif')
            RETURNING
                id,
                nom,
                prenom,
                telephone,
                email,
                role,
                statut,
                created_at
            `,
            [
                nom.trim(),
                prenom.trim(),
                typeof telephone === "string"
                    ? telephone.trim() || null
                    : null,
                normalizedEmail,
                hashedPassword
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Inscription réussie.",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR INSCRIPTION :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de l'inscription."
        });
    }
};

// ======================================================
// FONCTION COMMUNE DE CONNEXION
// ======================================================

const authenticateUser = async (req, res, adminOnly = false) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "E-mail et mot de passe obligatoires."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET absent du fichier .env");

            return res.status(500).json({
                success: false,
                message: "Configuration JWT incorrecte."
            });
        }

        const ip =
            req.ip ||
            req.socket?.remoteAddress ||
            "unknown";

        const attemptCheck = await checkLoginAttempts(
            normalizedEmail,
            ip
        );

        if (attemptCheck.blocked) {
            await saveLoginHistory(req, {
                email: normalizedEmail,
                statut: "echouee",
                motif: "Connexion bloquée : trop de tentatives échouées."
            });

            const remainingTime = attemptCheck.lockedUntil
                ? Math.max(
                    0,
                    Math.ceil(
                        (
                            new Date(attemptCheck.lockedUntil).getTime() -
                            Date.now()
                        ) / 60000
                    )
                )
                : 15;

            return res.status(429).json({
                success: false,
                message: `Trop de tentatives échouées. Réessayez dans ${remainingTime} minute(s).`,
                lockedUntil: attemptCheck.lockedUntil
            });
        }

        const result = await db.query(
            `
            SELECT
                id,
                nom,
                prenom,
                telephone,
                email,
                password,
                role,
                statut
            FROM users
            WHERE LOWER(email) = $1
            LIMIT 1
            `,
            [normalizedEmail]
        );

        if (result.rows.length === 0) {
            await recordFailedLogin(normalizedEmail, ip);

            await saveLoginHistory(req, {
                email: normalizedEmail,
                statut: "echouee",
                motif: "Adresse e-mail inexistante."
            });

            return res.status(401).json({
                success: false,
                message: "Identifiants incorrects."
            });
        }

        const user = result.rows[0];

        const validPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!validPassword) {
            await recordFailedLogin(normalizedEmail, ip);

            await saveLoginHistory(req, {
                userId: user.id,
                email: normalizedEmail,
                statut: "echouee",
                motif: "Mot de passe incorrect."
            });

            return res.status(401).json({
                success: false,
                message: "Identifiants incorrects."
            });
        }

        const role = String(user.role || "")
            .trim()
            .toLowerCase();

        if (!["admin", "user"].includes(role)) {
            await saveLoginHistory(req, {
                userId: user.id,
                email: normalizedEmail,
                statut: "echouee",
                motif: "Rôle utilisateur non autorisé."
            });

            return res.status(403).json({
                success: false,
                message: "Rôle utilisateur non autorisé."
            });
        }

        if (adminOnly && role !== "admin") {
            await saveLoginHistory(req, {
                userId: user.id,
                email: normalizedEmail,
                statut: "echouee",
                motif: "Tentative d'accès à la connexion administrateur avec un compte utilisateur."
            });

            return res.status(403).json({
                success: false,
                message: "Accès réservé aux administrateurs."
            });
        }

        if (
            String(user.statut || "").toLowerCase().trim() !== "actif"
        ) {
            await saveLoginHistory(req, {
                userId: user.id,
                email: normalizedEmail,
                statut: "echouee",
                motif: "Compte désactivé."
            });

            return res.status(403).json({
                success: false,
                message: "Votre compte est désactivé. Contactez l'administration."
            });
        }

        const sessionDuration = await getSessionDuration();

        const tokenId = crypto.randomUUID();

        const token = jwt.sign(
            {
                id: user.id,
                role,
                jti: tokenId
            },
            process.env.JWT_SECRET,
            {
                expiresIn: `${sessionDuration}m`,
                algorithm: "HS256"
            }
        );

        const expiresAt = new Date(
            Date.now() + sessionDuration * 60 * 1000
        );

        // Créer la session en base de données.
        await createSession(
            user.id,
            tokenId,
            expiresAt
        );

        // Réinitialiser les tentatives sans compromettre
        // une connexion dont la session est déjà créée.
        try {
            await resetLoginAttempts(normalizedEmail, ip);
        } catch (resetError) {
            console.error(
                "Session créée, mais impossible de réinitialiser les tentatives :",
                resetError.message
            );
        }

        await saveLoginHistory(req, {
            userId: user.id,
            email: normalizedEmail,
            statut: "reussie",
            motif: adminOnly
                ? "Connexion administrateur réussie."
                : "Connexion réussie."
        });

        return res.status(200).json({
            success: true,
            message: "Connexion réussie.",
            token,
            expiresAt,
            user: {
                id: user.id,
                nom: user.nom,
                prenom: user.prenom,
                telephone: user.telephone,
                email: user.email,
                role,
                statut: user.statut
            }
        });

    } catch (error) {
        console.error("ERREUR CONNEXION :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la connexion."
        });
    }
};

// ======================================================
// CONNEXION PUBLIQUE
// ======================================================

exports.login = async (req, res) => {
    return authenticateUser(req, res, false);
};

// ======================================================
// CONNEXION ADMINISTRATEUR
// ======================================================

exports.loginAdmin = async (req, res) => {
    return authenticateUser(req, res, true);
};

// ======================================================
// DÉCONNEXION SESSION ACTUELLE
// ======================================================

exports.logout = async (req, res) => {
    try {
        if (!req.user?.sessionId) {
            return res.status(401).json({
                success: false,
                message: "Session introuvable."
            });
        }

        await revokeSession(req.user.sessionId);

        return res.status(200).json({
            success: true,
            message: "Déconnexion réussie."
        });

    } catch (error) {
        console.error("ERREUR DÉCONNEXION :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la déconnexion."
        });
    }
};

// ======================================================
// DÉCONNEXION DE TOUS LES APPAREILS
// ======================================================

exports.logoutAll = async (req, res) => {
    try {
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Authentification requise."
            });
        }

        await revokeAllUserSessions(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Toutes vos sessions ont été révoquées."
        });

    } catch (error) {
        console.error("ERREUR RÉVOCATION SESSIONS :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de révoquer les sessions."
        });
    }
};

// ======================================================
// RÉCUPÉRER LES SESSIONS DE L'UTILISATEUR
// ======================================================

exports.getMySessions = async (req, res) => {
    try {
        if (!req.user?.id || !req.user?.sessionId) {
            return res.status(401).json({
                success: false,
                message: "Authentification requise."
            });
        }

        const sessions = await getUserSessions(
            req.user.id,
            req.user.sessionId
        );

        return res.status(200).json({
            success: true,
            message: "Sessions récupérées avec succès.",
            sessions
        });

    } catch (error) {
        console.error("ERREUR RÉCUPÉRATION SESSIONS :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer vos sessions."
        });
    }
};

// ======================================================
// DÉCONNECTER UN APPAREIL PARTICULIER
// ======================================================

exports.revokeMySession = async (req, res) => {
    try {
        const userId = req.user?.id;
        const sessionId = Number(req.params.id);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentification requise."
            });
        }

        if (
            !Number.isSafeInteger(sessionId) ||
            sessionId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de session invalide."
            });
        }

        const revoked = await revokeUserSession(
            sessionId,
            userId
        );

        if (!revoked) {
            return res.status(404).json({
                success: false,
                message: "Session introuvable ou déjà révoquée."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Session déconnectée avec succès."
        });

    } catch (error) {
        console.error("ERREUR DÉCONNEXION APPAREIL :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de déconnecter cet appareil."
        });
    }
};

// ======================================================
// RÉCUPÉRER LE PROFIL DE L'UTILISATEUR CONNECTÉ
// ======================================================

exports.getMyProfile = async (req, res) => {
    try {
        const userId = req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentification requise."
            });
        }

        const result = await db.query(
            `
            SELECT
                id,
                nom,
                prenom,
                telephone,
                email,
                role,
                statut,
                created_at
            FROM users
            WHERE id = $1
            LIMIT 1
            `,
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Utilisateur introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            user: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR PROFIL :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer votre profil."
        });
    }
};

// ======================================================
// MODIFIER LES INFORMATIONS PERSONNELLES
// ======================================================

exports.updateMyProfile = async (req, res) => {
    try {
        const userId = req.user?.id;

        const {
            nom,
            prenom,
            telephone,
            email
        } = req.body;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentification requise."
            });
        }

        if (
            typeof nom !== "string" ||
            !nom.trim() ||
            typeof prenom !== "string" ||
            !prenom.trim() ||
            typeof email !== "string" ||
            !email.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Le nom, le prénom et l'e-mail sont obligatoires."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Adresse e-mail invalide."
            });
        }

        if (
            telephone !== undefined &&
            telephone !== null &&
            typeof telephone !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Numéro de téléphone invalide."
            });
        }

        const existingEmail = await db.query(
            `
            SELECT id
            FROM users
            WHERE LOWER(email) = $1
            AND id <> $2
            LIMIT 1
            `,
            [normalizedEmail, userId]
        );

        if (existingEmail.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Cette adresse e-mail est déjà utilisée."
            });
        }

        const result = await db.query(
            `
            UPDATE users
            SET
                nom = $1,
                prenom = $2,
                telephone = $3,
                email = $4
            WHERE id = $5
            RETURNING
                id,
                nom,
                prenom,
                telephone,
                email,
                role,
                statut,
                created_at
            `,
            [
                nom.trim(),
                prenom.trim(),
                telephone?.trim() || null,
                normalizedEmail,
                userId
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Utilisateur introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Vos informations ont été mises à jour.",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR MODIFICATION PROFIL :", error);

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Cette adresse e-mail est déjà utilisée."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la modification du profil."
        });
    }
};

// ======================================================
// MODIFIER LE MOT DE PASSE
// ======================================================

exports.changeMyPassword = async (req, res) => {
    let client;

    try {
        const userId = req.user?.id;

        const {
            ancienMotDePasse,
            nouveauMotDePasse,
            confirmationMotDePasse
        } = req.body;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentification requise."
            });
        }

        if (
            typeof ancienMotDePasse !== "string" ||
            typeof nouveauMotDePasse !== "string" ||
            typeof confirmationMotDePasse !== "string" ||
            !ancienMotDePasse ||
            !nouveauMotDePasse ||
            !confirmationMotDePasse
        ) {
            return res.status(400).json({
                success: false,
                message: "Tous les champs du mot de passe sont obligatoires."
            });
        }

        if (nouveauMotDePasse.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Le nouveau mot de passe doit contenir au moins 8 caractères."
            });
        }

        if (nouveauMotDePasse !== confirmationMotDePasse) {
            return res.status(400).json({
                success: false,
                message: "Les mots de passe ne correspondent pas."
            });
        }

        if (ancienMotDePasse === nouveauMotDePasse) {
            return res.status(400).json({
                success: false,
                message: "Le nouveau mot de passe doit être différent de l'ancien."
            });
        }

        const hashedPassword = await bcrypt.hash(
            nouveauMotDePasse,
            12
        );

        client = await db.connect();

        try {
            await client.query("BEGIN");

            const result = await client.query(
                `
                SELECT password
                FROM users
                WHERE id = $1
                FOR UPDATE
                `,
                [userId]
            );

            if (result.rows.length === 0) {
                await client.query("ROLLBACK");

                return res.status(404).json({
                    success: false,
                    message: "Utilisateur introuvable."
                });
            }

            const validPassword = await bcrypt.compare(
                ancienMotDePasse,
                result.rows[0].password
            );

            if (!validPassword) {
                await client.query("ROLLBACK");

                return res.status(400).json({
                    success: false,
                    message: "Votre ancien mot de passe est incorrect."
                });
            }

            await client.query(
                `
                UPDATE users
                SET password = $1
                WHERE id = $2
                `,
                [hashedPassword, userId]
            );

            await client.query(
                `
                UPDATE user_sessions
                SET revoked = TRUE
                WHERE user_id = $1
                AND revoked = FALSE
                `,
                [userId]
            );

            await client.query("COMMIT");

            return res.status(200).json({
                success: true,
                message: "Votre mot de passe a été modifié. Toutes vos sessions ont été déconnectées. Veuillez vous reconnecter."
            });

        } catch (transactionError) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "Erreur annulation transaction mot de passe :",
                    rollbackError.message
                );
            }

            throw transactionError;

        } finally {
            client.release();
        }

    } catch (error) {
        console.error(
            "ERREUR MODIFICATION MOT DE PASSE :",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Impossible de modifier votre mot de passe."
        });
    }
};

// ======================================================
// RÉCUPÉRER LES PRÉFÉRENCES DE NOTIFICATIONS
// ======================================================

exports.getNotificationSettings = async (req, res) => {
    try {
        const userId = req.user.id;

        let result = await db.query(
            `
            SELECT *
            FROM user_notification_settings
            WHERE user_id = $1
            `,
            [userId]
        );

        if (result.rows.length === 0) {
            result = await db.query(
                `
                INSERT INTO user_notification_settings (user_id)
                VALUES ($1)
                RETURNING *
                `,
                [userId]
            );
        }

        return res.json({
            success: true,
            settings: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR NOTIFICATIONS :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer les préférences."
        });
    }
};

// ======================================================
// MODIFIER LES PRÉFÉRENCES DE NOTIFICATIONS
// ======================================================

exports.updateNotificationSettings = async (req, res) => {
    try {
        const userId = req.user.id;

        const allowedFields = [
            "nouvelles_formations",
            "nouveaux_cours",
            "exercices",
            "examens",
            "certificats",
            "paiements",
            "annonces"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                if (typeof req.body[field] !== "boolean") {
                    return res.status(400).json({
                        success: false,
                        message: `Valeur invalide pour ${field}.`
                    });
                }

                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Aucune préférence à modifier."
            });
        }

        const fields = Object.keys(updates);

        const columns = fields
            .map((field, index) => `${field} = $${index + 2}`)
            .join(", ");

        const values = [
            userId,
            ...fields.map(field => updates[field])
        ];

        const result = await db.query(
            `
            INSERT INTO user_notification_settings (
                user_id,
                ${fields.join(", ")}
            )
            VALUES (
                $1,
                ${fields.map((_, index) => `$${index + 2}`).join(", ")}
            )
            ON CONFLICT (user_id)
            DO UPDATE SET
                ${columns},
                updated_at = CURRENT_TIMESTAMP
            RETURNING *
            `,
            values
        );

        return res.json({
            success: true,
            message: "Préférences de notifications enregistrées.",
            settings: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR MODIFICATION NOTIFICATIONS :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible d'enregistrer les préférences."
        });
    }
};