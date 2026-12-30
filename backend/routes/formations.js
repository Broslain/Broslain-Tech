const express = require("express");
const router = express.Router();

const multer = require("multer");
const path = require("path");
const fs = require("fs");

const formationController = require("../controllers/formationController");

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

const {
    getFormations,
    getFormationById,
    createFormation,
    updateFormation,
    deleteFormation
} = formationController;


// =============================================
// AUTHENTIFICATION FACULTATIVE SÉCURISÉE
// =============================================

const optionalAuth = (req, res, next) => {

    // Par défaut, l'accès est public.
    req.publicAccess = true;

    const authorization = req.headers.authorization;

    // Aucun token : consultation publique.
    if (!authorization) {
        return next();
    }

    // Un token est fourni : vérifier réellement
    // sa signature, sa session et le statut du compte.
    return authenticateToken(req, res, () => {

        const role = req.user?.role;

        // Seul un administrateur authentifié
        // bénéficie de l'accès administrateur.
        req.publicAccess = ![
            "admin",
            "administrateur"
        ].includes(role);

        next();
    });
};


// =============================================
// DOSSIER IMAGES
// =============================================

const uploadDir = path.join(__dirname, "../uploads");

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}


// =============================================
// CONFIGURATION MULTER
// =============================================

const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {

        const extension = path
            .extname(file.originalname)
            .toLowerCase();

        const filename =
            `formation-${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`;

        cb(null, filename);
    }

});


const upload = multer({

    storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {

        const allowed = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (allowed.includes(file.mimetype)) {
            return cb(null, true);
        }

        return cb(
            new Error("Format accepté : JPG, PNG ou WEBP.")
        );
    }

});


// =============================================
// GESTION DES ERREURS UPLOAD
// =============================================

const handleUpload = (req, res, next) => {

    upload.single("image")(req, res, (error) => {

        if (error instanceof multer.MulterError) {

            if (error.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({
                    success: false,
                    message: "L'image ne doit pas dépasser 5 Mo."
                });
            }

            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        if (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        next();
    });

};


// =============================================
// ROUTES PUBLIQUES
// =============================================

// Liste des formations
// Les visiteurs voient uniquement les formations publiées.
// Les administrateurs authentifiés peuvent accéder à leur vue admin.

router.get(
    "/",
    optionalAuth,
    getFormations
);


// Détails d'une formation

router.get(
    "/:id",
    optionalAuth,
    getFormationById
);


// =============================================
// ROUTES ADMINISTRATEUR UNIQUEMENT
// =============================================

// Créer une formation

router.post(
    "/",
    authenticateToken,
    requireAdmin,
    handleUpload,
    createFormation
);


// Modifier une formation

router.put(
    "/:id",
    authenticateToken,
    requireAdmin,
    handleUpload,
    updateFormation
);


// Supprimer une formation

router.delete(
    "/:id",
    authenticateToken,
    requireAdmin,
    deleteFormation
);


// =============================================
// EXPORT
// =============================================

module.exports = router;