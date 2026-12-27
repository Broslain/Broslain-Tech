const express = require("express");
const router = express.Router();

const multer = require("multer");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");

const formationController = require("../controllers/formationController");

const {
    getFormations,
    getFormationById,
    createFormation,
    updateFormation,
    deleteFormation,
} = formationController;

// =============================================
// AUTHENTIFICATION ADMINISTRATEUR
// =============================================

const authenticateAdmin = (req, res, next) => {
    try {
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentification requise.",
            });
        }

        const token = authorization.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const user = decoded.user || decoded;

        const role = user.role || user.type;

        if (!["admin", "administrateur"].includes(role)) {
            return res.status(403).json({
                success: false,
                message: "Accès réservé aux administrateurs.",
            });
        }

        req.user = user;

        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Session expirée ou token invalide.",
        });
    }
};

// =============================================
// AUTHENTIFICATION FACULTATIVE
// =============================================

const optionalAdminAuth = (req, res, next) => {

    req.publicAccess = true;

    try {
        const authorization = req.headers.authorization;

        if (
            authorization &&
            authorization.startsWith("Bearer ") &&
            process.env.JWT_SECRET
        ) {
            const token = authorization.split(" ")[1];

            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET
            );

            const user = decoded.user || decoded;

            const role = user.role || user.type;

            if (["admin", "administrateur"].includes(role)) {
                req.user = user;
                req.publicAccess = false;
            }
        }

    } catch (error) {
        req.publicAccess = true;
    }

    next();
};

// =============================================
// DOSSIER IMAGES
// =============================================

const uploadDir = path.join(__dirname, "../uploads");

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// =============================================
// MULTER
// =============================================

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        const filename =
            `formation-${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`;

        cb(null, filename);
    },
});

const upload = multer({
    storage,

    limits: {
        fileSize: 5 * 1024 * 1024,
    },

    fileFilter: (req, file, cb) => {
        const allowed = [
            "image/jpeg",
            "image/png",
            "image/webp",
        ];

        if (allowed.includes(file.mimetype)) {
            return cb(null, true);
        }

        cb(new Error("Format accepté : JPG, PNG ou WEBP."));
    },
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
                    message: "L'image ne doit pas dépasser 5 Mo.",
                });
            }

            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        if (error) {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        next();
    });
};

// =============================================
// ROUTES PUBLIQUES ET CONSULTATION ADMIN
// =============================================

router.get("/", optionalAdminAuth, getFormations);

router.get("/:id", optionalAdminAuth, getFormationById);

// =============================================
// ROUTES ADMINISTRATEUR
// =============================================

router.post(
    "/",
    authenticateAdmin,
    handleUpload,
    createFormation
);

router.put(
    "/:id",
    authenticateAdmin,
    handleUpload,
    updateFormation
);

router.delete(
    "/:id",
    authenticateAdmin,
    deleteFormation
);

module.exports = router;