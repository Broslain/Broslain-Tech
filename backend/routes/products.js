const express = require("express");
const router = express.Router();

const path = require("path");
const fs = require("fs");
const multer = require("multer");

const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/productController");

const {
  authenticateToken,
  requireAdmin,
} = require("../middleware/authMiddleware");

// =============================================
// DOSSIER DE STOCKAGE DES IMAGES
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
    const extension = path.extname(file.originalname).toLowerCase();

    const uniqueName =
      "product-" +
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      extension;

    cb(null, uniqueName);
  },
});

// =============================================
// VALIDATION DES IMAGES
// =============================================

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error("Format invalide. Utilisez JPG, PNG ou WEBP."),
      false
    );
  }
};

const upload = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

// =============================================
// GESTION DES ERREURS MULTER
// =============================================

const uploadProductImage = (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "L'image ne doit pas dépasser 5 Mo.",
        });
      }

      return res.status(400).json({
        success: false,
        message: "Erreur lors de l'importation de l'image.",
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message,
    });
  });
};

// =============================================
// CONSULTATION PUBLIQUE
// =============================================

router.get("/", getProducts);
router.get("/:id", getProductById);

// =============================================
// GESTION ADMINISTRATEUR
// =============================================

router.post(
  "/",
  authenticateToken,
  requireAdmin,
  uploadProductImage,
  createProduct
);

router.put(
  "/:id",
  authenticateToken,
  requireAdmin,
  uploadProductImage,
  updateProduct
);

router.delete(
  "/:id",
  authenticateToken,
  requireAdmin,
  deleteProduct
);

module.exports = router;