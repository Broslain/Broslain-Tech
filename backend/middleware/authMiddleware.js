const jwt = require("jsonwebtoken");
const crypto = require("crypto");
require("dotenv").config();

const {
    isSessionValid
} = require("../services/sessionService");

// ======================================================
// AUTHENTIFICATION JWT + SESSION POSTGRESQL
// ======================================================

const authenticateToken = async (req, res, next) => {
    try {
        console.log("\n========== AUTHENTIFICATION ==========");

        // 1. Vérifier la présence du token
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            console.log("ERREUR : Token absent.");

            return res.status(401).json({
                success: false,
                message: "Authentification requise."
            });
        }

        const token = authHeader.substring(7).trim();

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token manquant."
            });
        }

        // 2. Vérifier la configuration JWT
        if (!process.env.JWT_SECRET) {
            console.error("ERREUR : JWT_SECRET absent du fichier .env");

            return res.status(500).json({
                success: false,
                message: "Configuration de sécurité incorrecte."
            });
        }

        // 3. Comparer l'empreinte de la clé JWT
        const fingerprint = crypto
            .createHash("sha256")
            .update(process.env.JWT_SECRET)
            .digest("hex")
            .substring(0, 12);

        console.log("VERIFY SECRET FINGERPRINT :", fingerprint);

        // 4. Vérifier le JWT
        let decoded;

        try {
            decoded = jwt.verify(
                token,
                process.env.JWT_SECRET,
                {
                    algorithms: ["HS256"]
                }
            );

            console.log("JWT VALIDE");
            console.log("Utilisateur :", decoded.id);
            console.log("Rôle :", decoded.role);
            console.log("Session :", decoded.jti);

        } catch (jwtError) {
            console.error("ÉCHEC JWT");
            console.error("Type :", jwtError.name);
            console.error("Message :", jwtError.message);

            return res.status(401).json({
                success: false,
                message: "Échec de vérification du token JWT."
            });
        }

        // 5. Vérifier les informations du token
        if (!decoded.id || !decoded.jti || !decoded.role) {
            console.log("ERREUR : Informations JWT manquantes.");

            return res.status(401).json({
                success: false,
                message: "Token utilisateur invalide."
            });
        }

        // 6. Vérifier la session dans PostgreSQL
        console.log("Vérification de la session PostgreSQL...");

        const validSession = await isSessionValid(
            decoded.id,
            decoded.jti
        );

        if (!validSession) {
            console.log("SESSION INVALIDE OU EXPIRÉE");

            return res.status(401).json({
                success: false,
                message: "Cette session a expiré ou a été révoquée."
            });
        }

        // 7. Enregistrer l'utilisateur dans req.user
        req.user = {
            id: decoded.id,
            role: decoded.role,
            sessionId: decoded.jti
        };

        console.log("AUTHENTIFICATION RÉUSSIE");
        console.log("=====================================\n");

        return next();

    } catch (error) {
        console.error("ERREUR AUTHENTIFICATION :", error);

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
            message: "Accès réservé aux administrateurs."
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