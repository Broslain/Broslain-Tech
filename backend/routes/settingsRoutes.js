const express = require("express");
const router = express.Router();

const multer = require("multer");
const path = require("path");
const fs = require("fs");

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

const {
    getSettings,
    updateSettings,
    uploadLogo
} = require("../controllers/settingsController");

// ========================================
// DOSSIER DE STOCKAGE
// ========================================

const uploadDirectory = path.join(
    __dirname,
    "../uploads/settings"
);

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, {
        recursive: true
    });
}

// ========================================
// CONFIGURATION MULTER
// ========================================

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        cb(
            null,
            `logo-${Date.now()}${extension}`
        );
    }
});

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

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 2 * 1024 * 1024
    }
});

// ========================================
// SÉCURISATION ADMIN
// ========================================

router.use(authenticateToken);
router.use(requireAdmin);

// ========================================
// ROUTES ADMIN
// ========================================

router.get("/", getSettings);

router.put("/", updateSettings);

router.post(
    "/logo",
    upload.single("logo"),
    uploadLogo
);

module.exports = router;