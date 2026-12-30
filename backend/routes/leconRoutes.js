const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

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
// STOCKAGE MULTER
// ============================================

const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {

        const extension = path.extname(
            file.originalname
        ).toLowerCase();

        const safeName = `lecon-${crypto.randomUUID()}${extension}`;

        cb(null, safeName);
    }

});

// ============================================
// FILTRE PDF
// ============================================

const fileFilter = (req, file, cb) => {

    const extension = path.extname(
        file.originalname
    ).toLowerCase();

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

// ============================================
// CONFIGURATION MULTER
// ============================================

const uploadPDF = multer({

    storage,

    fileFilter,

    limits: {
        fileSize: 20 * 1024 * 1024,
        files: 1
    }

});

// ============================================
// VÉRIFICATION SIGNATURE PDF
// ============================================

const verifierSignaturePDF = (filePath) => {

    const buffer = Buffer.alloc(1024);

    const fd = fs.openSync(filePath, "r");

    try {

        const bytesRead = fs.readSync(
            fd,
            buffer,
            0,
            buffer.length,
            0
        );

        const contenu = buffer
            .subarray(0, bytesRead)
            .toString("latin1");

        return contenu.includes("%PDF-");

    } finally {
        fs.closeSync(fd);
    }
};

// ============================================
// GESTION DES ERREURS
// ============================================

const handlePDFUpload = (req, res, next) => {

    uploadPDF.single("fichier_pdf")(req, res, (err) => {

        if (err) {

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
                message: err.message ||
                    "Erreur lors de l'importation du PDF."
            });
        }

        if (!req.file) {
            return next();
        }

        try {

            const pdfValide = verifierSignaturePDF(
                req.file.path
            );

            if (!pdfValide) {

                fs.unlinkSync(req.file.path);

                return res.status(400).json({
                    success: false,
                    message: "Le fichier envoyé n'est pas un véritable PDF."
                });
            }

            return next();

        } catch (error) {

            if (
                req.file?.path &&
                fs.existsSync(req.file.path)
            ) {
                fs.unlinkSync(req.file.path);
            }

            console.error("ERREUR VALIDATION PDF :", error);

            return res.status(500).json({
                success: false,
                message: "Impossible de vérifier le fichier PDF."
            });
        }
    });
};

// ============================================
// AUTHENTIFICATION
// ============================================

router.use(authenticateToken);

// ============================================
// CONSULTATION
// ============================================

// Télécharger un PDF sécurisé
router.get(
    "/:id/pdf",
    leconController.downloadLeconPdf
);

// Liste des leçons
router.get(
    "/",
    leconController.getLecons
);

// Détail d'une leçon
router.get(
    "/:id",
    leconController.getLeconById
);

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

// ============================================
// EXPORTATION
// ============================================

module.exports = router;