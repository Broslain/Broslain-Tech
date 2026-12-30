const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDir = path.join(__dirname, "../uploads");

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

const allowedMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

const storage = multer.memoryStorage();

const upload = multer({
    storage,

    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1
    },

    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        if (!allowedExtensions.includes(extension)) {
            return cb(new Error("Extension d'image non autorisée."));
        }

        if (!allowedMimeTypes.includes(file.mimetype)) {
            return cb(new Error("Type MIME non autorisé."));
        }

        cb(null, true);
    }
});

const validateAndSaveImage = async (req, res, next) => {
    try {
        if (!req.file) {
            return next();
        }

        // Import dynamique : file-type v22 est ESM.
        const { fileTypeFromBuffer } = await import("file-type");

        const detected = await fileTypeFromBuffer(req.file.buffer);

        if (!detected || !allowedMimeTypes.includes(detected.mime)) {
            return res.status(400).json({
                success: false,
                message: "Le fichier envoyé n'est pas une image valide."
            });
        }

        const extension = path.extname(
            req.file.originalname
        ).toLowerCase();

        const detectedExtensions = {
            "image/jpeg": [".jpg", ".jpeg"],
            "image/png": [".png"],
            "image/webp": [".webp"]
        };

        if (!detectedExtensions[detected.mime].includes(extension)) {
            return res.status(400).json({
                success: false,
                message: "L'extension ne correspond pas au format réel de l'image."
            });
        }

        const filename =
            `article-${crypto.randomUUID()}.${detected.ext}`;

        const filePath = path.join(uploadDir, filename);

        await fs.promises.writeFile(
            filePath,
            req.file.buffer,
            { flag: "wx" }
        );

        req.file.filename = filename;
        req.file.path = filePath;
        req.file.destination = uploadDir;
        req.file.mimetype = detected.mime;

        delete req.file.buffer;

        return next();

    } catch (error) {
        console.error("Erreur validation image article :", error.message);

        return res.status(500).json({
            success: false,
            message: "Impossible de traiter l'image."
        });
    }
};

const uploadArticle = {
    single: (fieldName) => {
        const multerMiddleware = upload.single(fieldName);

        return (req, res, next) => {
            multerMiddleware(req, res, (error) => {
                if (error) {
                    return res.status(400).json({
                        success: false,
                        message: error.code === "LIMIT_FILE_SIZE"
                            ? "L'image ne doit pas dépasser 5 Mo."
                            : error.message
                    });
                }

                validateAndSaveImage(req, res, next);
            });
        };
    }
};

module.exports = uploadArticle;