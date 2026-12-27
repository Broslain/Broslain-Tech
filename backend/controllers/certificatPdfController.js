const db = require("../config/database");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const DOSSIER_CERTIFICATS = path.join(
    __dirname,
    "../uploads/certificats"
);

if (!fs.existsSync(DOSSIER_CERTIFICATS)) {
    fs.mkdirSync(DOSSIER_CERTIFICATS, { recursive: true });
}

// ======================================================
// OUTILS
// ======================================================

const genererNumeroCertificat = () => {
    const annee = new Date().getFullYear();

    const aleatoire = Math.random()
        .toString(36)
        .substring(2, 10)
        .toUpperCase();

    return `BTA-${annee}-${aleatoire}`;
};

const attendreFinPDF = (doc, stream) => {
    return new Promise((resolve, reject) => {
        stream.once("finish", resolve);
        stream.once("error", reject);
        doc.once("error", reject);
    });
};

// ======================================================
// GÉNÉRER LE CERTIFICAT PDF
// POST /api/certificats/:id/generer-pdf
// ======================================================

exports.genererCertificatPDF = async (req, res) => {
    let client;
    let transactionOuverte = false;
    let fichierCree = null;

    try {
        const certificatId = Number(req.params.id);

        if (!Number.isInteger(certificatId) || certificatId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Identifiant du certificat invalide."
            });
        }

        client = await db.connect();

        await client.query("BEGIN");
        transactionOuverte = true;

        const result = await client.query(
            `
            SELECT
                c.id,
                c.utilisateur_id,
                c.formation_id,
                c.numero_certificat,
                c.statut,
                c.fichier_pdf,

                u.nom,
                u.prenom,
                u.email,

                COALESCE(f.titre, f.nom) AS formation_titre,
                f.formateur

            FROM certificats c

            INNER JOIN users u
                ON u.id = c.utilisateur_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE c.id = $1

            FOR UPDATE OF c
            `,
            [certificatId]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionOuverte = false;

            return res.status(404).json({
                success: false,
                message: "Certificat introuvable."
            });
        }

        const certificat = result.rows[0];

        if (certificat.statut !== "paye") {
            await client.query("ROLLBACK");
            transactionOuverte = false;

            return res.status(400).json({
                success: false,
                message: "Le paiement doit être confirmé avant la génération du certificat."
            });
        }

        const numero =
            certificat.numero_certificat || genererNumeroCertificat();

        const nomFichier = `certificat-${certificat.id}.pdf`;

        const cheminFichier = path.join(
            DOSSIER_CERTIFICATS,
            nomFichier
        );

        fichierCree = cheminFichier;

        const doc = new PDFDocument({
            size: "A4",
            layout: "landscape",
            margins: {
                top: 45,
                bottom: 45,
                left: 55,
                right: 55
            }
        });

        const stream = fs.createWriteStream(cheminFichier);

        const pdfTermine = attendreFinPDF(doc, stream);

        doc.pipe(stream);

        // Cadre extérieur
        doc
            .lineWidth(5)
            .strokeColor("#174ea6")
            .rect(25, 25, 792, 545)
            .stroke();

        // Cadre intérieur
        doc
            .lineWidth(1)
            .strokeColor("#d4a84b")
            .rect(35, 35, 772, 525)
            .stroke();

        // En-tête
        doc
            .font("Helvetica-Bold")
            .fontSize(19)
            .fillColor("#174ea6")
            .text("BROSLain TECH ACADEMY".toUpperCase(), {
                align: "center"
            });

        doc.moveDown(1);

        doc
            .font("Helvetica-Bold")
            .fontSize(31)
            .fillColor("#142544")
            .text("CERTIFICAT DE RÉUSSITE", {
                align: "center"
            });

        doc.moveDown(1.2);

        doc
            .font("Helvetica")
            .fontSize(16)
            .fillColor("#64748b")
            .text("Ce certificat est décerné à", {
                align: "center"
            });

        doc.moveDown(0.8);

        doc
            .font("Helvetica-Bold")
            .fontSize(28)
            .fillColor("#174ea6")
            .text(
                `${certificat.prenom || ""} ${certificat.nom || ""}`.trim(),
                { align: "center" }
            );

        doc.moveDown(1);

        doc
            .font("Helvetica")
            .fontSize(15)
            .fillColor("#475569")
            .text(
                "Pour avoir suivi et validé avec succès la formation :",
                { align: "center" }
            );

        doc.moveDown(0.8);

        doc
            .font("Helvetica-Bold")
            .fontSize(22)
            .fillColor("#142544")
            .text(certificat.formation_titre || "Formation", {
                align: "center"
            });

        doc.moveDown(1.5);

        doc
            .font("Helvetica")
            .fontSize(12)
            .fillColor("#64748b")
            .text(`Numéro du certificat : ${numero}`, {
                align: "center"
            });

        doc.moveDown(0.5);

        doc
            .font("Helvetica")
            .fontSize(12)
            .text(
                `Date de délivrance : ${new Date().toLocaleDateString("fr-FR")}`,
                { align: "center" }
            );

        doc.moveDown(2);

        doc
            .font("Helvetica-Bold")
            .fontSize(12)
            .fillColor("#142544")
            .text("La Direction", {
                align: "center"
            });

        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor("#64748b")
            .text("Broslain Tech Academy", {
                align: "center"
            });

        doc.end();

        await pdfTermine;

        const fichierPdf = `/uploads/certificats/${nomFichier}`;

        await client.query(
            `
            UPDATE certificats
            SET
                numero_certificat = $1,
                statut = 'genere',
                date_emission = CURRENT_TIMESTAMP,
                fichier_pdf = $2
            WHERE id = $3
            `,
            [numero, fichierPdf, certificatId]
        );

        await client.query("COMMIT");
        transactionOuverte = false;

        return res.status(200).json({
            success: true,
            message: "Certificat PDF généré avec succès.",
            certificat: {
                id: certificatId,
                numero_certificat: numero,
                statut: "genere",
                fichier_pdf: fichierPdf
            }
        });

    } catch (error) {
        if (client && transactionOuverte) {
            await client.query("ROLLBACK").catch(() => {});
        }

        if (fichierCree && fs.existsSync(fichierCree)) {
            fs.unlinkSync(fichierCree);
        }

        console.error("ERREUR GÉNÉRATION CERTIFICAT :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de générer le certificat PDF."
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};

// ======================================================
// TÉLÉCHARGER LE CERTIFICAT
// GET /api/certificats/:id/telecharger
// ======================================================

exports.telechargerCertificatPDF = async (req, res) => {
    try {
        const certificatId = Number(req.params.id);
        const utilisateurId = req.user?.id;

        if (!Number.isInteger(certificatId) || certificatId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Identifiant du certificat invalide."
            });
        }

        if (!utilisateurId) {
            return res.status(401).json({
                success: false,
                message: "Authentification nécessaire."
            });
        }

        const result = await db.query(
            `
            SELECT
                id,
                utilisateur_id,
                statut,
                fichier_pdf
            FROM certificats
            WHERE id = $1
            `,
            [certificatId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Certificat introuvable."
            });
        }

        const certificat = result.rows[0];

        const estAdmin = [
            "admin",
            "administrateur"
        ].includes(
            String(req.user?.role || "").toLowerCase()
        );

        if (
            Number(certificat.utilisateur_id) !== Number(utilisateurId) &&
            !estAdmin
        ) {
            return res.status(403).json({
                success: false,
                message: "Vous n'avez pas accès à ce certificat."
            });
        }

        if (
            certificat.statut !== "genere" ||
            !certificat.fichier_pdf
        ) {
            return res.status(400).json({
                success: false,
                message: "Le certificat PDF n'est pas encore disponible."
            });
        }

        const nomFichier = path.basename(certificat.fichier_pdf);

        const cheminFichier = path.join(
            DOSSIER_CERTIFICATS,
            nomFichier
        );

        if (!fs.existsSync(cheminFichier)) {
            return res.status(404).json({
                success: false,
                message: "Le fichier PDF est introuvable sur le serveur."
            });
        }

        return res.download(
            cheminFichier,
            `Certificat-Broslain-Tech-Academy-${certificat.id}.pdf`
        );

    } catch (error) {
        console.error("ERREUR TÉLÉCHARGEMENT CERTIFICAT :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de télécharger le certificat."
        });
    }
};