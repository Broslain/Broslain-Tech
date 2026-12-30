
const jwt = require("jsonwebtoken");
require("dotenv").config();

const db = require("../config/database");

const {
    isSessionValid
} = require("../services/sessionService");

// ======================================================
// AUTHENTIFICATION JWT + SESSION POSTGRESQL
// ======================================================

const authenticateToken = async (req, res, next) => {
    try {

        // 1. VÃ©rifier la prÃ©sence du token

        const authHeader = req.headers.authorization;

        if (
            !authHeader ||
            typeof authHeader !== "string" ||
            !/^Bearer\s+/i.test(authHeader)
        ) {
            return res.status(401).json({
                success: false,
                message: "Authentification requise."
            });
        }

        const token = authHeader.replace(/^Bearer\s+/i, "").trim();

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token manquant."
            });
        }


        // 2. VÃ©rifier la configuration JWT

        const jwtSecret = process.env.JWT_SECRET;

        if (
            !jwtSecret ||
            typeof jwtSecret !== "string" ||
            jwtSecret.length < 32
        ) {
            console.error(
                "JWT_SECRET absent ou trop court."
            );

            return res.status(500).json({
                success: false,
                message: "Configuration de sÃ©curitÃ© incorrecte."
            });
        }


        // 3. VÃ©rifier la signature et l'expiration JWT

        let decoded;

        try {

            decoded = jwt.verify(
                token,
                jwtSecret,
                {
                    algorithms: ["HS256"],
                    clockTolerance: 0
                }
            );

        } catch (jwtError) {

            return res.status(401).json({
                success: false,
                message: "Token invalide ou expirÃ©."
            });
        }


        // 4. VÃ©rifier la structure du JWT

        if (
            !decoded ||
            typeof decoded !== "object" ||
            Array.isArray(decoded)
        ) {
            return res.status(401).json({
                success: false,
                message: "Token utilisateur invalide."
            });
        }

        const userId = Number(decoded.id);

        if (
            !Number.isSafeInteger(userId) ||
            userId <= 0
        ) {
            return res.status(401).json({
                success: false,
                message: "Identifiant utilisateur invalide."
            });
        }

        if (
            typeof decoded.jti !== "string" ||
            decoded.jti.trim().length === 0 ||
            decoded.jti.length > 100
        ) {
            return res.status(401).json({
                success: false,
                message: "Identifiant de session invalide."
            });
        }

        if (
            !Number.isInteger(decoded.iat) ||
            !Number.isInteger(decoded.exp) ||
            decoded.exp <= decoded.iat
        ) {
            return res.status(401).json({
                success: false,
                message: "Dates du token invalides."
            });
        }


        // 5. VÃ©rifier la session PostgreSQL

        const validSession = await isSessionValid(
            userId,
            decoded.jti
        );

        if (!validSession) {

            return res.status(401).json({
                success: false,
                message: "Cette session a expirÃ© ou a Ã©tÃ© rÃ©voquÃ©e."
            });
        }


        // 6. VÃ©rifier que le compte existe toujours

        const userResult = await db.query(
            `
            SELECT
                id,
                role,
                statut
            FROM users
            WHERE id = $1
            LIMIT 1
            `,
            [userId]
        );

        if (userResult.rows.length === 0) {

            return res.status(401).json({
                success: false,
                message: "Ce compte n'existe plus."
            });
        }

        const user = userResult.rows[0];


        // 7. VÃ©rifier le statut du compte

        const statut = String(user.statut || "")
            .toLowerCase()
            .trim();

        if (statut !== "actif") {

            return res.status(403).json({
                success: false,
                message: "Votre compte est inactif ou bloquÃ©."
            });
        }


        // 8. RÃ©cupÃ©rer le rÃ´le actuel depuis PostgreSQL

        const role = String(user.role || "")
            .toLowerCase()
            .trim();

        if (
            !["admin", "administrateur", "user"].includes(role)
        ) {

            return res.status(403).json({
                success: false,
                message: "RÃ´le utilisateur invalide."
            });
        }


        // 9. Enregistrer les informations actualisÃ©es

        req.user = {
            id: user.id,
            role,
            statut,
            sessionId: decoded.jti
        };


        // 10. Continuer vers la route protÃ©gÃ©e

        return next();

    } catch (error) {

        console.error(
            "Erreur authentification :",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Erreur interne pendant l'authentification."
        });
    }
};


// ======================================================
// PROTECTION DES ROUTES ADMINISTRATEUR
// ======================================================

const requireAdmin = (req, res, next) => {

    if (!req.user) {

        return res.status(401).json({
            success: false,
            message: "Authentification requise."
        });
    }

    const role = String(req.user.role || "")
        .toLowerCase()
        .trim();

    if (!["admin", "administrateur"].includes(role)) {

        return res.status(403).json({
            success: false,
            message: "AccÃ¨s rÃ©servÃ© aux administrateurs."
        });
    }

    return next();
};


// ======================================================
// EXPORTATIONS
// ======================================================

module.exports = {
    authenticateToken,
    requireAdmin
};
