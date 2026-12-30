const db = require("../config/database");

const {
    createNotification
} = require("../services/notificationService");

// ======================================================
// CONFIGURATION ET VALIDATION
// ======================================================

const LIMITES = Object.freeze({
    nom: 150,
    email: 150,
    telephone: 30,
    entreprise: 150,
    service: 150,
    description: 5000
});

const STATUTS_AUTORISES = Object.freeze([
    "en_attente",
    "accepte",
    "refuse",
    "termine"
]);

const MAX_ID = 2147483647;

const estObjetValide = (objet) =>
    objet !== null &&
    typeof objet === "object" &&
    !Array.isArray(objet);

const estTexteValide = (valeur, longueurMax) =>
    typeof valeur === "string" &&
    valeur.trim().length > 0 &&
    valeur.trim().length <= longueurMax;

const validerIdentifiant = (id) => {
    const valeur = String(id ?? "");

    if (!/^[1-9]\d*$/.test(valeur)) {
        return false;
    }

    const nombre = Number(valeur);

    return (
        Number.isSafeInteger(nombre) &&
        nombre <= MAX_ID
    );
};

const emailValide = (email) => {
    if (typeof email !== "string") {
        return false;
    }

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
};

const telephoneValide = (telephone) => {
    if (typeof telephone !== "string") {
        return false;
    }

    const valeur = telephone.trim();

    return (
        valeur.length >= 6 &&
        valeur.length <= LIMITES.telephone &&
        /^[0-9+\s().-]+$/.test(valeur)
    );
};

const normaliserStatut = (statut) => {
    if (typeof statut !== "string") {
        return null;
    }

    const valeur = statut.trim();

    return STATUTS_AUTORISES.includes(valeur)
        ? valeur
        : null;
};

// ======================================================
// NOTIFICATION ADMIN
// ======================================================

const notifierAdmin = async (notification) => {
    try {
        await createNotification(notification);
    } catch (error) {
        console.error(
            "ERREUR NOTIFICATION DEVIS :",
            error.message
        );
    }
};

// ======================================================
// 1. CRÉER UNE DEMANDE DE DEVIS
// POST /api/devis
// ======================================================

exports.createDevis = async (req, res) => {
    try {
        if (!estObjetValide(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Données envoyées invalides."
            });
        }

        const {
            nom,
            email,
            telephone,
            entreprise,
            service,
            description
        } = req.body;

        // Champs obligatoires

        if (
            !estTexteValide(nom, LIMITES.nom) ||
            !estTexteValide(email, LIMITES.email) ||
            !estTexteValide(telephone, LIMITES.telephone) ||
            !estTexteValide(service, LIMITES.service) ||
            !estTexteValide(description, LIMITES.description)
        ) {
            return res.status(400).json({
                success: false,
                message: "Veuillez remplir correctement les champs obligatoires."
            });
        }

        // Validation email

        if (!emailValide(email)) {
            return res.status(400).json({
                success: false,
                message: "Adresse e-mail invalide."
            });
        }

        // Validation téléphone

        if (!telephoneValide(telephone)) {
            return res.status(400).json({
                success: false,
                message: "Numéro de téléphone invalide."
            });
        }

        // Validation entreprise facultative

        if (
            entreprise !== undefined &&
            entreprise !== null &&
            entreprise !== "" &&
            !estTexteValide(entreprise, LIMITES.entreprise)
        ) {
            return res.status(400).json({
                success: false,
                message: "Nom de l'entreprise invalide."
            });
        }

        const nomNettoye = nom.trim();
        const emailNettoye = email.trim().toLowerCase();
        const telephoneNettoye = telephone.trim();
        const entrepriseNettoyee =
            typeof entreprise === "string" && entreprise.trim()
                ? entreprise.trim()
                : null;
        const serviceNettoye = service.trim();
        const descriptionNettoyee = description.trim();

        const result = await db.query(
            `
            INSERT INTO devis (
                nom,
                email,
                telephone,
                entreprise,
                service,
                description,
                statut
            )
            VALUES ($1, $2, $3, $4, $5, $6, 'en_attente')
            RETURNING *
            `,
            [
                nomNettoye,
                emailNettoye,
                telephoneNettoye,
                entrepriseNettoyee,
                serviceNettoye,
                descriptionNettoyee
            ]
        );

        const devis = result.rows[0];

        // Notification automatique administrateur

        await notifierAdmin({
            type: "devis",
            titre: "Nouvelle demande de devis",
            message:
                `${devis.nom} a envoyé une demande de devis ` +
                `pour le service : ${devis.service}.`,
            lien: "/admin/devis",
            reference_id: devis.id,
            reference_table: "devis"
        });

        return res.status(201).json({
            success: true,
            message: "Demande de devis envoyée.",
            devis
        });

    } catch (error) {
        console.error(
            "ERREUR CRÉATION DEVIS :",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Une erreur est survenue lors de la création du devis."
        });
    }
};

// ======================================================
// 2. LISTE DES DEVIS
// GET /api/devis
// ======================================================

exports.getDevis = async (req, res) => {
    try {
        const result = await db.query(
            `
            SELECT *
            FROM devis
            ORDER BY created_at DESC
            `
        );

        return res.status(200).json({
            success: true,
            devis: result.rows
        });

    } catch (error) {
        console.error(
            "ERREUR RÉCUPÉRATION DEVIS :",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la récupération des devis."
        });
    }
};

// ======================================================
// 3. DÉTAIL D'UN DEVIS
// GET /api/devis/:id
// ======================================================

exports.getDevisById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validerIdentifiant(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de devis invalide."
            });
        }

        const result = await db.query(
            `
            SELECT *
            FROM devis
            WHERE id = $1
            `,
            [Number(id)]
        );

        if (!result.rowCount) {
            return res.status(404).json({
                success: false,
                message: "Devis introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            devis: result.rows[0]
        });

    } catch (error) {
        console.error(
            "ERREUR DÉTAIL DEVIS :",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la récupération du devis."
        });
    }
};

// ======================================================
// 4. MODIFIER LE STATUT D'UN DEVIS
// PUT /api/devis/:id
// ======================================================

exports.updateDevis = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validerIdentifiant(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de devis invalide."
            });
        }

        if (!estObjetValide(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Données envoyées invalides."
            });
        }

        const statut = normaliserStatut(req.body.statut);

        if (!statut) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        const result = await db.query(
            `
            UPDATE devis
            SET statut = $1
            WHERE id = $2
            RETURNING *
            `,
            [
                statut,
                Number(id)
            ]
        );

        if (!result.rowCount) {
            return res.status(404).json({
                success: false,
                message: "Devis introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Devis mis à jour.",
            devis: result.rows[0]
        });

    } catch (error) {
        console.error(
            "ERREUR MODIFICATION DEVIS :",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la modification du devis."
        });
    }
};

// ======================================================
// 5. SUPPRIMER UN DEVIS
// DELETE /api/devis/:id
// ======================================================

exports.deleteDevis = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validerIdentifiant(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de devis invalide."
            });
        }

        const result = await db.query(
            `
            DELETE FROM devis
            WHERE id = $1
            RETURNING id
            `,
            [Number(id)]
        );

        if (!result.rowCount) {
            return res.status(404).json({
                success: false,
                message: "Devis introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Devis supprimé."
        });

    } catch (error) {
        console.error(
            "ERREUR SUPPRESSION DEVIS :",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la suppression du devis."
        });
    }
};