const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const router = express.Router();

const leconController = require("../controllers/leconController");

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

// ============================================
// DOSSIER DE STOCKAGE
// ============================================

const uploadDirectory = path.join(
    __dirname,
    "../uploads/lecons"
);

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, {
        recursive: true
    });
}

// ============================================
// CONFIGURATION MULTER
// ============================================

const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {

        const extension = path.extname(file.originalname).toLowerCase();

        const safeName = `lecon-${Date.now()}-${Math.round(
            Math.random() * 1E9
        )}${extension}`;

        cb(null, safeName);
    }

});

// ============================================
// VALIDATION PDF
// ============================================

const fileFilter = (req, file, cb) => {

    const extension = path.extname(file.originalname).toLowerCase();

    if (
        extension !== ".pdf" ||
        file.mimetype !== "application/pdf"
    ) {
        return cb(
            new Error("Seuls les documents PDF sont autorisés.")
        );
    }

    cb(null, true);
};

const uploadPDF = multer({

    storage,

    fileFilter,

    limits: {
        fileSize: 20 * 1024 * 1024
    }

});

// ============================================
// GESTION DES ERREURS MULTER
// ============================================

const handlePDFUpload = (req, res, next) => {

    uploadPDF.single("fichier_pdf")(req, res, (err) => {

        if (!err) {
            return next();
        }

        if (err instanceof multer.MulterError) {

            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({
                    success: false,
                    message: "Le PDF ne doit pas dépasser 20 Mo."
                });
            }

            return res.status(400).json({
                success: false,
                message: err.message
            });
        }

        return res.status(400).json({
            success: false,
            message: err.message || "Erreur lors de l'importation du PDF."
        });

    });

};

// ============================================
// AUTHENTIFICATION
// ============================================

router.use(authenticateToken);

// ============================================
// CONSULTATION
// ============================================

router.get("/", leconController.getLecons);

router.get("/:id", leconController.getLeconById);

// ============================================
// ADMINISTRATION
// ============================================

router.post(
    "/",
    requireAdmin,
    handlePDFUpload,
    leconController.createLecon
);

router.put(
    "/:id",
    requireAdmin,
    handlePDFUpload,
    leconController.updateLecon
);

router.delete(
    "/:id",
    requireAdmin,
    leconController.deleteLecon
);

module.exports = router;