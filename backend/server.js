
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();

const db = require("./config/database");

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
// CONFIGURATION CORS
// ======================================

const allowedOrigins = [
    "http://localhost:5173",
    process.env.FRONTEND_URL
].filter(Boolean);

app.use(
    cors({
        origin: function (origin, callback) {
            // Autoriser les requêtes sans origine (ex: Postman)
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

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
// MIDDLEWARES
// ======================================

app.use(express.json({ limit: "50mb" }));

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

// Créer le dossier s'il n'existe pas
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}

// Afficher le chemin réel au démarrage
console.log("Dossier des images :", uploadPath);

// Servir les images et autres fichiers uploadés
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
app.use("/api/paiements-certificats", paiementCertificatRoutes);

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
            database: "PostgreSQL connecté"
        });

    } catch (error) {
        console.error("Erreur PostgreSQL :", error.message);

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
        message: "Route introuvable",
        route: req.originalUrl
    });
});

// ======================================
// GESTION GLOBALE DES ERREURS
// ======================================

app.use((error, req, res, next) => {
    console.error("Erreur serveur :", error.message);

    res.status(error.status || 500).json({
        success: false,
        message: error.message || "Une erreur interne est survenue."
    });
});

// ======================================
// DÉMARRAGE DU SERVEUR
// ======================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log("---------------------------------------");
    console.log("Broslain Tech Academy API");
    console.log(`Port du serveur : ${PORT}`);
    console.log(`Dossier images : ${uploadPath}`);
    console.log("---------------------------------------");
});
