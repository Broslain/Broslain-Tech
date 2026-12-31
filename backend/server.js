require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const path = require("path");
const fs = require("fs");

const app = express();

const db = require("./config/database");

// ======================================
// CONFIGURATION GÉNÉRALE
// ======================================

if (process.env.TRUST_PROXY === "1") {
    app.set("trust proxy", 1);
}

// ======================================
// CONFIGURATION CLOUDINARY
// ======================================

const cloudinaryConfigured = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
);

console.log(
    "Cloudinary :",
    cloudinaryConfigured ? "Configuration détectée" : "Non configuré"
);

// ======================================
// IMPORTATION DES ROUTES
// ======================================

// Routes générales
const messageRoutes = require("./routes/messages");
const userRoutes = require("./routes/userRoutes");

// Articles
const articleRoutes = require("./routes/articleRoutes");
const articlePublicRoutes = require("./routes/articlePublicRoutes");

// Routes pédagogiques
const chapitreRoutes = require("./routes/chapitreRoutes");
const leconRoutes = require("./routes/leconRoutes");
const progressionRoutes = require("./routes/progressionRoutes");
const exerciceRoutes = require("./routes/exerciceRoutes");
const tentativeRoutes = require("./routes/tentativeRoutes");

// Certificats et paiements
const certificatRoutes = require("./routes/certificatRoutes");
const paiementCertificatRoutes = require("./routes/paiementCertificatRoutes");

// Paramètres
const settingsRoutes = require("./routes/settingsRoutes");
const settingsPublicRoutes = require("./routes/settingsPublicRoutes");

// ======================================
// PROTECTION HELMET
// ======================================

app.use(
    helmet({
        crossOriginResourcePolicy: {
            policy: "cross-origin"
        },

        contentSecurityPolicy: false
    })
);

// ======================================
// CONFIGURATION CORS
// WEB + ANDROID + CAPACITOR
// ======================================

const allowedOrigins = [
    // Développement local
    "http://localhost:5173",

    // Application Capacitor Android
    "https://localhost",
    "http://localhost",
    "capacitor://localhost",

    // Site web en production
    process.env.FRONTEND_URL
].filter(Boolean);

console.log("Origines CORS autorisées :", allowedOrigins);

app.use(
    cors({
        origin: function (origin, callback) {

            // Autoriser les requêtes sans origine
            // (certaines requêtes natives ou serveur à serveur)
            if (!origin) {
                return callback(null, true);
            }

            // Autoriser uniquement les origines déclarées
            if (allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            console.warn("Origine CORS refusée :", origin);

            return callback(
                new Error("Origine non autorisée par CORS")
            );
        },

        credentials: true,

        methods: [
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS"
        ],

        allowedHeaders: [
            "Content-Type",
            "Authorization"
        ]
    })
);

// ======================================
// LIMITATION GLOBALE DES REQUÊTES API
// ======================================

const apiLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 1000,

    standardHeaders: "draft-8",

    legacyHeaders: false,

    skip: (req) => {
        return (
            req.method === "OPTIONS" ||
            req.path === "/health"
        );
    },

    message: {
        success: false,
        message: "Trop de requêtes. Veuillez réessayer plus tard."
    }
});

// ======================================
// LIMITATION DES CONNEXIONS
// ======================================

const loginLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 15,

    standardHeaders: "draft-8",

    legacyHeaders: false,

    skipSuccessfulRequests: true,

    message: {
        success: false,
        message: "Trop de tentatives de connexion. Réessayez dans 15 minutes."
    }
});

// ======================================
// LIMITATION DES INSCRIPTIONS
// ======================================

const registerLimiter = rateLimit({

    windowMs: 60 * 60 * 1000,

    limit: 5,

    standardHeaders: "draft-8",

    legacyHeaders: false,

    message: {
        success: false,
        message: "Trop de demandes d'inscription. Réessayez dans une heure."
    }
});

// ======================================
// APPLICATION DES LIMITATIONS
// ======================================

app.use("/api", apiLimiter);

app.use("/api/auth/login", loginLimiter);

app.use("/api/auth/admin/login", loginLimiter);

app.use("/api/auth/register", registerLimiter);

// ======================================
// MIDDLEWARES
// ======================================

app.use(express.json({
    limit: "50mb"
}));

app.use(
    express.urlencoded({
        extended: true,
        limit: "50mb"
    })
);

// ======================================
// DOSSIER DES FICHIERS UPLOADÉS
// ======================================

const uploadPath = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, {
        recursive: true
    });
}

console.log("Dossier des images locales :", uploadPath);

// ======================================
// SÉCURISATION DES PDF DES LEÇONS
// ======================================

app.use("/uploads/lecons", (req, res) => {

    res.setHeader("Cache-Control", "no-store");

    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.status(403).json({
        success: false,
        message: "Accès direct aux PDF interdit. Utilisez la route sécurisée."
    });
});

// ======================================
// FICHIERS UPLOADÉS PUBLICS
// ======================================

app.use(
    "/uploads",
    express.static(uploadPath)
);

// ======================================
// ROUTES PUBLIQUES
// ======================================

// Contact
app.use("/api/contact", require("./routes/contact"));

// Demandes de devis
app.use("/api/devis", require("./routes/devis"));

// Produits
app.use("/api/products", require("./routes/products"));

// Formations
app.use("/api/formations", require("./routes/formations"));

// Authentification
app.use("/api/auth", require("./routes/auth"));

// Blog public
app.use("/api/articles", articlePublicRoutes);

// ======================================
// ROUTES UTILISATEURS ET APPRENTISSAGE
// ======================================

// Progression des apprenants
app.use("/api/progression", progressionRoutes);

// Exercices
app.use("/api/exercices", exerciceRoutes);

// Tentatives d'exercices
app.use("/api/tentatives", tentativeRoutes);

// Chapitres
app.use("/api/chapitres", chapitreRoutes);

// Leçons
app.use("/api/lecons", leconRoutes);

// Certificats
app.use("/api/certificats", certificatRoutes);

// Paiements des certificats
app.use(
    "/api/paiements-certificats",
    paiementCertificatRoutes
);

// ======================================
// ROUTES ADMINISTRATEUR
// ======================================

// Administration générale
app.use("/api/admin", require("./routes/admin"));

// Messages
app.use("/api/admin/messages", messageRoutes);

// Gestion des utilisateurs
app.use("/api/users", userRoutes);

// Gestion des articles
app.use("/api/admin/articles", articleRoutes);

// Rapports
app.use("/api/admin/reports", require("./routes/reports"));

// Paramètres administrateur
app.use("/api/admin/settings", settingsRoutes);

// Paramètres publics
app.use("/api/settings", settingsPublicRoutes);

// Gestion des administrateurs
app.use(
    "/api/admin/administrateurs",
    require("./routes/administrateurs")
);

// ======================================
// ROUTE D'ACCUEIL
// ======================================

app.get("/", (req, res) => {

    res.json({
        success: true,
        message: "Bienvenue sur l'API Broslain Tech Academy"
    });
});

// ======================================
// ROUTE DE VÉRIFICATION
// ======================================

app.get("/api/health", async (req, res) => {

    try {

        await db.query("SELECT NOW()");

        res.json({
            success: true,
            message: "API fonctionnelle",
            database: "PostgreSQL connecté",
            cloudinary: cloudinaryConfigured
                ? "Configuration détectée"
                : "Non configuré"
        });

    } catch (error) {

        console.error(
            "Erreur PostgreSQL :",
            error.message
        );

        res.status(500).json({
            success: false,
            message: "Erreur de connexion à PostgreSQL"
        });
    }
});

// ======================================
// ROUTE 404
// ======================================

app.use((req, res) => {

    res.status(404).json({
        success: false,
        message: "Route introuvable"
    });
});

// ======================================
// GESTION GLOBALE DES ERREURS
// ======================================

app.use((error, req, res, next) => {

    console.error(
        "Erreur serveur :",
        error.message
    );

    if (res.headersSent) {
        return next(error);
    }

    // Erreur CORS
    if (error.message === "Origine non autorisée par CORS") {
        return res.status(403).json({
            success: false,
            message: "Origine non autorisée."
        });
    }

    // Erreur JSON mal formé
    if (
        error instanceof SyntaxError &&
        error.status === 400 &&
        "body" in error
    ) {
        return res.status(400).json({
            success: false,
            message: "Le contenu JSON envoyé est invalide."
        });
    }

    // Erreur Multer
    if (error instanceof require("multer").MulterError) {

        const status = error.code === "LIMIT_FILE_SIZE"
            ? 413
            : 400;

        return res.status(status).json({
            success: false,
            message: error.code === "LIMIT_FILE_SIZE"
                ? "Le fichier dépasse la limite de 2 Mo."
                : "Erreur lors de l'importation du fichier."
        });
    }

    // Erreur de format de fichier
    if (error.message === "Format accepté : JPG, PNG ou WEBP.") {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    // Erreur interne
    const status = error.status >= 400 && error.status < 500
        ? error.status
        : 500;

    res.status(status).json({
        success: false,
        message: status === 500
            ? "Une erreur interne est survenue."
            : error.message
    });
});

// ======================================
// DÉMARRAGE DU SERVEUR
// ======================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {

    console.log("---------------------------------------");
    console.log("Broslain Tech Academy API");
    console.log("Protection Helmet : activée");
    console.log("Rate Limiting : activé");
    console.log("Protection CORS : activée");
    console.log("Protection PDF : activée");

    console.log(
        "Cloudinary :",
        cloudinaryConfigured ? "activé" : "non configuré"
    );

    console.log(`Port du serveur : ${PORT}`);
    console.log(`Dossier images : ${uploadPath}`);

    console.log("---------------------------------------");
});