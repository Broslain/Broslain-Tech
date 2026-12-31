const express = require("express");
const router = express.Router();

const multer = require("multer");

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

const {
    getSettings,
    updateSettings,
    uploadLogo,
    backupDatabase
} = require("../controllers/settingsController");

// ========================================
// FILTRE DES IMAGES
// ========================================

const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(
            new Error("Format accepté : JPG, PNG ou WEBP."),
            false
        );
    }
};

// ========================================
// CONFIGURATION MULTER
// STOCKAGE EN MÉMOIRE
// ========================================

const upload = multer({
    storage: multer.memoryStorage(),

    fileFilter,

    limits: {
        fileSize: 2 * 1024 * 1024
    }
});

// ========================================
// AUTHENTIFICATION ADMIN
// ========================================

router.use(authenticateToken);
router.use(requireAdmin);

// ========================================
// PARAMÈTRES
// ========================================

router.get("/", getSettings);

router.put("/", updateSettings);

// ========================================
// IMPORTATION LOGO CLOUDINARY
// ========================================

router.post(
    "/logo",
    upload.single("logo"),
    uploadLogo
);

// ========================================
// SAUVEGARDE POSTGRESQL
// ========================================

router.get(
    "/backup/database",
    backupDatabase
);

module.exports = router;