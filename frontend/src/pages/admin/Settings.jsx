import { useState, useEffect, useCallback } from "react";

import {
    Settings as SettingsIcon,
    Palette,
    ShieldCheck,
    Bell,
    CreditCard,
    Blocks,
    Database,
    Info,
    Upload,
    Save,
    Menu,
    Monitor,
    RefreshCw,
    Wrench,
    Clock,
    CheckCircle,
    Globe,
    KeyRound,
    Server,
    Download,
    X,
    Mail,
    Smartphone,
    AlertCircle,
    Loader2,
    RotateCcw,
    FileJson,
    ShieldAlert,
    CloudDownload,
    PackageCheck,
    HardDriveDownload,
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import { API_ORIGIN as API_URL } from "../../config/api";

import "./Settings.css";

// ======================================================
// CONFIGURATION API
// ======================================================

const API_BASE = String(API_URL || "http://localhost:5000").replace(/\/+$/, "");

const getToken = () => localStorage.getItem("adminToken");

const getAuthHeaders = () => ({
    Authorization: `Bearer ${getToken()}`,
});

// ======================================================
// OUTILS API
// ======================================================

const readResponse = async (response) => {
    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
        return await response.json();
    }

    const text = await response.text();

    return {
        message: text || "Une erreur est survenue.",
    };
};

// ======================================================
// URL DES IMAGES
// ======================================================

const getImageUrl = (image) => {
    if (!image) return "";

    if (
        image.startsWith("http://") ||
        image.startsWith("https://") ||
        image.startsWith("data:")
    ) {
        return image;
    }

    return `${API_BASE}/${image.replace(/^\/+/, "")}`;
};

// ======================================================
// PARAMÈTRES PAR DÉFAUT
// ======================================================

const defaultSettings = {
    platformName: "Broslain Tech",
    slogan: "Innovation • Technologie • Avenir",
    description:
        "Une plateforme moderne pour apprendre, bosser et innover au Tchad.",

    primaryColor: "#0B63CE",
    secondaryColor: "#00C896",

    theme: "light",

    twoFactor: true,
    sessionDuration: 60,
    maxAttempts: 5,
    allowedIps: "",

    emailNotification: true,
    smsNotification: false,
    dashboardNotification: true,

    adminEmail: "admin@broslain.tech",

    maintenanceMode: false,
    paymentEnabled: true,

    currency: "XAF",
    language: "fr",
};

// ======================================================
// ONGLETS
// ======================================================

const tabs = [
    {
        id: "general",
        label: "Général",
        icon: SettingsIcon,
    },
    {
        id: "appearance",
        label: "Apparence",
        icon: Palette,
    },
    {
        id: "security",
        label: "Sécurité",
        icon: ShieldCheck,
    },
    {
        id: "notifications",
        label: "Notifications",
        icon: Bell,
    },
    {
        id: "payments",
        label: "Paiements",
        icon: CreditCard,
    },
    {
        id: "api",
        label: "API & Intégrations",
        icon: Blocks,
    },
    {
        id: "backup",
        label: "Sauvegarde",
        icon: Database,
    },
    {
        id: "updates",
        label: "Mises à jour",
        icon: CloudDownload,
    },
];

// ======================================================
// COMPOSANT PRINCIPAL
// ======================================================

function Settings({ initialTab = "general" }) {
    const [activeTab, setActiveTab] = useState(initialTab);

    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [notificationCount] = useState(15);

    const [settings, setSettings] = useState(defaultSettings);

    const [logo, setLogo] = useState(null);

    const [saving, setSaving] = useState(false);

    const [loading, setLoading] = useState(true);

    const [uploadingLogo, setUploadingLogo] = useState(false);

    const [message, setMessage] = useState("");

    const [messageType, setMessageType] = useState("success");

    const [lastUpdated, setLastUpdated] = useState(null);

    const [apiStatus, setApiStatus] = useState("checking");

    const [databaseStatus, setDatabaseStatus] = useState("checking");

    // ==================================================
    // CENTRE DE MISES À JOUR ELECTRON
    // ==================================================

    const isDesktopApp = Boolean(
        window.desktopUpdater?.isElectron
    );

    const [desktopVersion, setDesktopVersion] = useState(null);

    const [latestVersion, setLatestVersion] = useState(null);

    const [updateState, setUpdateState] = useState("idle");

    const [downloadPercent, setDownloadPercent] = useState(0);

    const [updateMessage, setUpdateMessage] = useState(
        "Prêt à rechercher les mises à jour."
    );

    const [checkingUpdate, setCheckingUpdate] = useState(false);

    // ==================================================
    // SYNCHRONISER L'ONGLET AVEC LA ROUTE
    // ==================================================

    useEffect(() => {
        setActiveTab(initialTab);
    }, [initialTab]);

    // ==================================================
    // AFFICHAGE DES MESSAGES
    // ==================================================

    const showMessage = (text, type = "success") => {
        setMessage(text);
        setMessageType(type);
    };

    // ==================================================
    // CHARGER LES PARAMÈTRES DEPUIS POSTGRESQL
    // ==================================================

    const loadSettings = useCallback(async () => {
        setLoading(true);
        setMessage("");

        try {
            const token = getToken();

            if (!token) {
                throw new Error(
                    "Votre session a expiré. Veuillez vous reconnecter."
                );
            }

            const response = await fetch(
                `${API_BASE}/api/admin/settings`,
                {
                    method: "GET",
                    headers: getAuthHeaders(),
                }
            );

            const data = await readResponse(response);

            if (!response.ok) {
                throw new Error(
                    data.message || "Impossible de charger les paramètres."
                );
            }

            setSettings({
                ...defaultSettings,
                ...(data.settings || {}),
            });

            setLogo(data.logo || null);

            setLastUpdated(data.updatedAt || null);

        } catch (error) {
            console.error("Chargement paramètres :", error);

            showMessage(error.message, "error");

        } finally {
            setLoading(false);
        }
    }, []);

    // ==================================================
    // CHARGEMENT INITIAL
    // ==================================================

    useEffect(() => {
        loadSettings();
    }, [loadSettings]);

    // ==================================================
    // INITIALISER LE SYSTÈME DE MISE À JOUR
    // ==================================================

    useEffect(() => {
        if (!isDesktopApp) {
            setUpdateMessage(
                "Le centre de mises à jour est disponible uniquement dans l'application Windows."
            );

            return;
        }

        let unsubscribe;

        const initializeUpdater = async () => {
            try {
                const version = await window.desktopUpdater.getVersion();

                setDesktopVersion(version);

                unsubscribe = window.desktopUpdater.onStatus((data) => {
                    setUpdateState(data.state);

                    if (data.version) {
                        setLatestVersion(data.version);
                    }

                    if (data.percent !== undefined) {
                        setDownloadPercent(data.percent);
                    }

                    if (data.message) {
                        setUpdateMessage(data.message);
                    }

                    if (
                        data.state === "checking" ||
                        data.state === "available" ||
                        data.state === "progress"
                    ) {
                        setCheckingUpdate(true);
                    } else {
                        setCheckingUpdate(false);
                    }
                });

            } catch (error) {
                console.error(
                    "Initialisation updater :",
                    error
                );

                setUpdateState("error");

                setUpdateMessage(
                    "Impossible de communiquer avec le système de mise à jour."
                );
            }
        };

        initializeUpdater();

        return () => {
            if (unsubscribe) {
                unsubscribe();
            }
        };
    }, [isDesktopApp]);

    // ==================================================
    // RECHERCHER UNE MISE À JOUR WINDOWS
    // ==================================================

    const checkDesktopUpdates = async () => {
        if (!isDesktopApp) return;

        setCheckingUpdate(true);

        setDownloadPercent(0);

        setUpdateState("checking");

        setUpdateMessage(
            "Recherche de la dernière version disponible..."
        );

        try {
            const result =
                await window.desktopUpdater.checkForUpdates();

            if (result?.state === "error") {
                setUpdateState("error");

                setUpdateMessage(
                    result.message || "Erreur de vérification."
                );

                setCheckingUpdate(false);
            }

        } catch (error) {
            console.error(
                "Vérification des mises à jour :",
                error
            );

            setUpdateState("error");

            setUpdateMessage(
                error.message ||
                "Impossible de rechercher les mises à jour."
            );

            setCheckingUpdate(false);
        }
    };

    // ==================================================
    // INSTALLER LA MISE À JOUR
    // ==================================================

    const installDesktopUpdate = async () => {
        if (!isDesktopApp) return;

        try {
            setUpdateMessage(
                "Préparation de l'installation et redémarrage..."
            );

            await window.desktopUpdater.installUpdate();

        } catch (error) {
            console.error(
                "Installation mise à jour :",
                error
            );

            setUpdateState("error");

            setUpdateMessage(
                error.message ||
                "Impossible d'installer la mise à jour."
            );
        }
    };

    // ==================================================
    // APPLIQUER LE THÈME ET LES COULEURS
    // ==================================================

    useEffect(() => {
        const root = document.documentElement;

        root.style.setProperty(
            "--platform-primary",
            settings.primaryColor
        );

        root.style.setProperty(
            "--platform-secondary",
            settings.secondaryColor
        );

        let selectedTheme = settings.theme;

        if (selectedTheme === "system") {
            selectedTheme = window.matchMedia(
                "(prefers-color-scheme: dark)"
            ).matches
                ? "dark"
                : "light";
        }

        root.setAttribute("data-theme", selectedTheme);

    }, [
        settings.primaryColor,
        settings.secondaryColor,
        settings.theme,
    ]);

    // ==================================================
    // MODIFIER UN PARAMÈTRE
    // ==================================================

    const updateSetting = (name, value) => {
        setSettings((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    // ==================================================
    // ENREGISTRER LES PARAMÈTRES
    // ==================================================

    const saveSettings = async () => {
        setSaving(true);
        setMessage("");

        try {
            if (!getToken()) {
                throw new Error(
                    "Votre session a expiré. Veuillez vous reconnecter."
                );
            }

            if (!settings.platformName.trim()) {
                throw new Error(
                    "Le nom de la plateforme est obligatoire."
                );
            }

            if (!settings.adminEmail.trim()) {
                throw new Error(
                    "L'adresse email administrateur est obligatoire."
                );
            }

            if (
                Number(settings.sessionDuration) < 5 ||
                Number(settings.sessionDuration) > 1440
            ) {
                throw new Error(
                    "La durée de session doit être comprise entre 5 et 1440 minutes."
                );
            }

            if (
                Number(settings.maxAttempts) < 1 ||
                Number(settings.maxAttempts) > 20
            ) {
                throw new Error(
                    "Le nombre de tentatives doit être compris entre 1 et 20."
                );
            }

            const response = await fetch(
                `${API_BASE}/api/admin/settings`,
                {
                    method: "PUT",

                    headers: {
                        ...getAuthHeaders(),
                        "Content-Type": "application/json",
                    },

                    body: JSON.stringify(settings),
                }
            );

            const data = await readResponse(response);

            if (!response.ok) {
                throw new Error(
                    data.message || "Erreur lors de l'enregistrement."
                );
            }

            if (data.settings) {
                setSettings({
                    ...defaultSettings,
                    ...data.settings,
                });
            }

            setLastUpdated(
                data.updatedAt || new Date().toISOString()
            );

            showMessage(
                "Tous les paramètres ont été enregistrés dans PostgreSQL."
            );

        } catch (error) {
            console.error("Enregistrement :", error);

            showMessage(error.message, "error");

        } finally {
            setSaving(false);
        }
    };

    // ==================================================
    // IMPORTER LE LOGO SUR LE SERVEUR
    // ==================================================

    const handleLogo = async (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
        ];

        if (!allowedTypes.includes(file.type)) {
            showMessage(
                "Formats autorisés : JPG, PNG et WEBP.",
                "error"
            );

            event.target.value = "";
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            showMessage(
                "Le logo ne doit pas dépasser 2 Mo.",
                "error"
            );

            event.target.value = "";
            return;
        }

        setUploadingLogo(true);
        setMessage("");

        try {
            const formData = new FormData();

            formData.append("logo", file);

            const response = await fetch(
                `${API_BASE}/api/admin/settings/logo`,
                {
                    method: "POST",
                    headers: getAuthHeaders(),
                    body: formData,
                }
            );

            const data = await readResponse(response);

            if (!response.ok) {
                throw new Error(
                    data.message || "Erreur lors de l'importation du logo."
                );
            }

            if (!data.logo) {
                throw new Error(
                    "Le serveur n'a pas retourné le chemin du logo."
                );
            }

            setLogo(data.logo);

            showMessage(
                "Le logo a été importé et enregistré sur le serveur."
            );

        } catch (error) {
            console.error("Importation logo :", error);

            showMessage(error.message, "error");

        } finally {
            setUploadingLogo(false);
            event.target.value = "";
        }
    };

    // ==================================================
    // EXPORTER LES PARAMÈTRES JSON
    // ==================================================

    const downloadSettings = () => {
        const exportData = {
            platform: "Broslain Tech Academy",
            exportedAt: new Date().toISOString(),
            settings,
            logo,
        };

        const blob = new Blob(
            [JSON.stringify(exportData, null, 2)],
            {
                type: "application/json",
            }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = "broslain-tech-settings.json";

        document.body.appendChild(link);

        link.click();

        link.remove();

        URL.revokeObjectURL(url);

        showMessage("Exportation des paramètres terminée.");
    };

    // ==================================================
    // SAUVEGARDE COMPLÈTE POSTGRESQL
    // ==================================================

    const backupPostgreSQL = async () => {
        if (!getToken()) {
            showMessage(
                "Votre session a expiré. Veuillez vous reconnecter.",
                "error"
            );
            return;
        }

        const confirmation = window.confirm(
            "Voulez-vous télécharger une sauvegarde complète de la base PostgreSQL ?"
        );

        if (!confirmation) return;

        setSaving(true);
        setMessage("");

        try {
            const response = await fetch(
                `${API_BASE}/api/admin/settings/backup/database`,
                {
                    method: "GET",
                    headers: getAuthHeaders(),
                }
            );

            if (!response.ok) {
                const data = await readResponse(response);

                throw new Error(
                    data.message || "Échec de la sauvegarde PostgreSQL."
                );
            }

            const blob = await response.blob();

            if (!blob.size) {
                throw new Error(
                    "Le fichier de sauvegarde reçu est vide."
                );
            }

            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = url;

            link.download =
                `broslain-tech-backup-${new Date()
                    .toISOString()
                    .slice(0, 10)}.dump`;

            document.body.appendChild(link);

            link.click();

            link.remove();

            URL.revokeObjectURL(url);

            showMessage(
                "Sauvegarde PostgreSQL téléchargée avec succès."
            );

        } catch (error) {
            console.error("Sauvegarde PostgreSQL :", error);

            showMessage(error.message, "error");

        } finally {
            setSaving(false);
        }
    };

    // ==================================================
    // RÉINITIALISER LES PARAMÈTRES
    // ==================================================

    const clearCache = async () => {
        const confirmation = window.confirm(
            "Voulez-vous vraiment réinitialiser les paramètres de la plateforme ?"
        );

        if (!confirmation) return;

        setSaving(true);
        setMessage("");

        try {
            const response = await fetch(
                `${API_BASE}/api/admin/settings`,
                {
                    method: "PUT",

                    headers: {
                        ...getAuthHeaders(),
                        "Content-Type": "application/json",
                    },

                    body: JSON.stringify(defaultSettings),
                }
            );

            const data = await readResponse(response);

            if (!response.ok) {
                throw new Error(
                    data.message || "Erreur de réinitialisation."
                );
            }

            setSettings({
                ...defaultSettings,
                ...(data.settings || {}),
            });

            setLastUpdated(
                data.updatedAt || new Date().toISOString()
            );

            showMessage(
                "Les paramètres ont été réinitialisés avec succès."
            );

        } catch (error) {
            console.error("Réinitialisation :", error);

            showMessage(error.message, "error");

        } finally {
            setSaving(false);
        }
    };

    // ==================================================
    // VÉRIFIER LE BACKEND ET POSTGRESQL
    // ==================================================

    const checkSystem = async () => {
        setApiStatus("checking");
        setDatabaseStatus("checking");

        try {
            const response = await fetch(
                `${API_BASE}/api/health`
            );

            const data = await readResponse(response);

            if (!response.ok || !data.success) {
                throw new Error("API indisponible");
            }

            setApiStatus("online");

            setDatabaseStatus(
                data.database === "PostgreSQL connecté"
                    ? "online"
                    : "unknown"
            );

        } catch (error) {
            console.error("Vérification système :", error);

            setApiStatus("offline");
            setDatabaseStatus("offline");
        }
    };

    useEffect(() => {
        checkSystem();
    }, []);

    // ==================================================
    // COMPOSANT TOGGLE
    // ==================================================

    const renderToggle = (
        label,
        name,
        description = "",
        icon = null
    ) => (
        <div className="setting-row">

            <div className="setting-row-info">

                {icon && (
                    <div className="setting-row-icon">
                        {icon}
                    </div>
                )}

                <div>
                    <strong>{label}</strong>

                    {description && (
                        <small>{description}</small>
                    )}
                </div>

            </div>

            <label className="switch">

                <input
                    type="checkbox"
                    checked={Boolean(settings[name])}
                    onChange={(event) =>
                        updateSetting(name, event.target.checked)
                    }
                />

                <span className="slider"></span>

            </label>

        </div>
    );

    // ==================================================
    // PAGE GÉNÉRALE
    // ==================================================

    const renderGeneral = () => (
        <div className="settings-grid">

            <section className="settings-card general-card">

                <h3>
                    <Info />
                    Informations générales
                </h3>

                <div className="general-content">

                    <div className="logo-area">

                        <div className="logo-preview">

                            {logo ? (
                                <img
                                    src={getImageUrl(logo)}
                                    alt="Logo Broslain Tech"
                                    onError={(event) => {
                                        event.currentTarget.style.display = "none";
                                    }}
                                />
                            ) : (
                                <div className="default-logo">
                                    <span>B</span>
                                </div>
                            )}

                            <strong>
                                {settings.platformName}
                            </strong>

                        </div>

                        <label className="upload-button">

                            {uploadingLogo ? (
                                <Loader2 className="spin" size={17} />
                            ) : (
                                <Upload size={17} />
                            )}

                            {uploadingLogo
                                ? "Importation..."
                                : "Changer le logo"
                            }

                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={handleLogo}
                                hidden
                                disabled={uploadingLogo}
                            />

                        </label>

                        <small>
                            JPG, PNG ou WEBP. Maximum 2 Mo.
                        </small>

                    </div>

                    <div className="form-fields">

                        <label>
                            Nom de la plateforme *

                            <input
                                type="text"
                                value={settings.platformName}
                                onChange={(event) =>
                                    updateSetting(
                                        "platformName",
                                        event.target.value
                                    )
                                }
                                placeholder="Broslain Tech"
                            />

                        </label>

                        <label>
                            Slogan *

                            <input
                                type="text"
                                value={settings.slogan}
                                onChange={(event) =>
                                    updateSetting(
                                        "slogan",
                                        event.target.value
                                    )
                                }
                                placeholder="Innovation • Technologie • Avenir"
                            />

                        </label>

                        <label>
                            Description

                            <textarea
                                rows="4"
                                value={settings.description}
                                onChange={(event) =>
                                    updateSetting(
                                        "description",
                                        event.target.value
                                    )
                                }
                                placeholder="Description de votre plateforme..."
                            />

                        </label>

                    </div>

                </div>

            </section>

        </div>
    );

    // ==================================================
    // PAGE APPARENCE
    // ==================================================

    const renderAppearance = () => (
        <div className="settings-grid">

            <section className="settings-card">

                <h3>
                    <Palette />
                    Personnalisation visuelle
                </h3>

                <div className="form-fields">

                    <label>
                        Thème par défaut

                        <select
                            value={settings.theme}
                            onChange={(event) =>
                                updateSetting("theme", event.target.value)
                            }
                        >
                            <option value="light">
                                ☀️ Thème clair
                            </option>

                            <option value="dark">
                                🌙 Thème sombre
                            </option>

                            <option value="system">
                                💻 Automatique
                            </option>

                        </select>

                    </label>

                    <label>
                        Couleur principale

                        <div className="color-field">

                            <input
                                type="color"
                                value={settings.primaryColor}
                                onChange={(event) =>
                                    updateSetting(
                                        "primaryColor",
                                        event.target.value
                                    )
                                }
                            />

                            <span>
                                {settings.primaryColor}
                            </span>

                        </div>

                    </label>

                    <label>
                        Couleur secondaire

                        <div className="color-field">

                            <input
                                type="color"
                                value={settings.secondaryColor}
                                onChange={(event) =>
                                    updateSetting(
                                        "secondaryColor",
                                        event.target.value
                                    )
                                }
                            />

                            <span>
                                {settings.secondaryColor}
                            </span>

                        </div>

                    </label>

                    <label>
                        Langue de la plateforme

                        <select
                            value={settings.language}
                            onChange={(event) =>
                                updateSetting("language", event.target.value)
                            }
                        >
                            <option value="fr">Français</option>
                            <option value="en">English</option>
                            <option value="ar">العربية</option>
                        </select>

                    </label>

                </div>

            </section>

            <section className="settings-card">

                <h3>
                    <Globe />
                    Aperçu de votre plateforme
                </h3>

                <div className="theme-preview">

                    <div
                        className="preview-window"
                        style={{
                            "--preview-primary": settings.primaryColor,
                            "--preview-secondary": settings.secondaryColor,
                        }}
                    >

                        <div className="preview-header">

                            <span>B</span>

                            <strong>
                                {settings.platformName}
                            </strong>

                            <Menu size={19} />

                        </div>

                        <div className="preview-body">

                            <h3>
                                {settings.slogan}
                            </h3>

                            <p>
                                {settings.description}
                            </p>

                            <button type="button">
                                Découvrir
                            </button>

                        </div>

                    </div>

                </div>

                <div className="info-box">
                    <Info size={19} />

                    Les couleurs et le thème sont appliqués à cette interface.
                    Leur application à toutes les pages nécessite également
                    leur intégration dans les styles globaux de l'application.
                </div>

            </section>

        </div>
    );

    // ==================================================
    // PAGE SÉCURITÉ
    // ==================================================

    const renderSecurity = () => (
        <section className="settings-card">

            <h3>
                <ShieldCheck />
                Sécurité et contrôle des accès
            </h3>

            {renderToggle(
                "Authentification à deux facteurs (2FA)",
                "twoFactor",
                "Option enregistrée. L'authentification 2FA doit encore être intégrée au système de connexion.",
                <ShieldCheck size={20} />
            )}

            <div className="form-fields security-fields">

                <label>
                    Expiration de session (minutes)

                    <input
                        type="number"
                        min="5"
                        max="1440"
                        value={settings.sessionDuration}
                        onChange={(event) =>
                            updateSetting(
                                "sessionDuration",
                                Number(event.target.value)
                            )
                        }
                    />

                    <small>
                        Durée souhaitée avant expiration de la session.
                    </small>

                </label>

                <label>
                    Tentatives de connexion maximum

                    <input
                        type="number"
                        min="1"
                        max="20"
                        value={settings.maxAttempts}
                        onChange={(event) =>
                            updateSetting(
                                "maxAttempts",
                                Number(event.target.value)
                            )
                        }
                    />

                    <small>
                        Limite souhaitée de tentatives de connexion.
                    </small>

                </label>

                <label>
                    Adresses IP autorisées

                    <textarea
                        rows="3"
                        value={settings.allowedIps}
                        onChange={(event) =>
                            updateSetting(
                                "allowedIps",
                                event.target.value
                            )
                        }
                        placeholder={"Ex : 192.168.1.10\n192.168.1.20"}
                    />

                    <small>
                        Liste indicative. Le filtrage IP doit être appliqué
                        dans le backend pour être effectif.
                    </small>

                </label>

            </div>

            <div className="info-box">
                <ShieldAlert size={20} />

                Ces options sont enregistrées dans PostgreSQL. Leur
                application effective aux sessions et aux connexions
                nécessite leur intégration dans le middleware
                d'authentification.
            </div>

        </section>
    );

    // ==================================================
    // PAGE NOTIFICATIONS
    // ==================================================

    const renderNotifications = () => (
        <section className="settings-card">

            <h3>
                <Bell />
                Gestion des notifications
            </h3>

            {renderToggle(
                "Notifications par email",
                "emailNotification",
                "Activer les préférences de notifications par courrier électronique.",
                <Mail size={20} />
            )}

            {renderToggle(
                "Notifications par SMS",
                "smsNotification",
                "Activer les préférences de notifications par SMS.",
                <Smartphone size={20} />
            )}

            {renderToggle(
                "Notifications du tableau de bord",
                "dashboardNotification",
                "Afficher les notifications dans l'administration.",
                <Bell size={20} />
            )}

            <div className="form-fields admin-email-field">

                <label>
                    Adresse email d'administration

                    <input
                        type="email"
                        value={settings.adminEmail}
                        onChange={(event) =>
                            updateSetting(
                                "adminEmail",
                                event.target.value
                            )
                        }
                        placeholder="admin@broslain.tech"
                    />

                </label>

            </div>

            <div className="info-box">
                <Info size={19} />

                Les préférences sont enregistrées. L'envoi réel des emails
                et SMS nécessite la configuration de services de notification.
            </div>

        </section>
    );

    // ==================================================
    // PAGE PAIEMENTS
    // ==================================================

    const renderPayments = () => (
        <section className="settings-card">

            <h3>
                <CreditCard />
                Paramètres de paiement
            </h3>

            {renderToggle(
                "Activer les paiements",
                "paymentEnabled",
                "Autoriser les opérations de paiement sur la plateforme.",
                <CreditCard size={20} />
            )}

            <div className="form-fields">

                <label>
                    Devise principale

                    <select
                        value={settings.currency}
                        onChange={(event) =>
                            updateSetting(
                                "currency",
                                event.target.value
                            )
                        }
                    >
                        <option value="XAF">
                            FCFA (XAF)
                        </option>

                        <option value="EUR">
                            Euro (EUR)
                        </option>

                        <option value="USD">
                            Dollar américain (USD)
                        </option>

                    </select>

                </label>

            </div>

            <div className="info-box">
                <Info size={19} />

                Broslain Tech Academy utilise notamment Airtel Money et
                Moov Money pour les paiements manuels de certificats.
                La désactivation effective des paiements doit également
                être contrôlée par le backend.
            </div>

        </section>
    );

    // ==================================================
    // PAGE API ET INTÉGRATIONS
    // ==================================================

    const renderApi = () => (
        <section className="settings-card">

            <h3>
                <Blocks />
                API et intégrations
            </h3>

            <div className="integration-item">

                <Server />

                <div>
                    <strong>Backend Broslain Tech</strong>
                    <small>{API_BASE}</small>
                </div>

                <span
                    className={`status-badge ${
                        apiStatus === "online" ? "" : "warning"
                    }`}
                >
                    {apiStatus === "checking"
                        ? "Vérification..."
                        : apiStatus === "online"
                            ? "Connecté"
                            : "Indisponible"
                    }
                </span>

            </div>

            <div className="integration-item">

                <Database />

                <div>
                    <strong>PostgreSQL</strong>
                    <small>Base de données Broslain Tech Academy</small>
                </div>

                <span
                    className={`status-badge ${
                        databaseStatus === "online" ? "" : "warning"
                    }`}
                >
                    {databaseStatus === "checking"
                        ? "Vérification..."
                        : databaseStatus === "online"
                            ? "Connecté"
                            : "Indisponible"
                    }
                </span>

            </div>

            <div className="integration-item">

                <KeyRound />

                <div>
                    <strong>Clés API</strong>
                    <small>
                        Les clés secrètes doivent rester dans le backend.
                    </small>
                </div>

                <span className="status-badge warning">
                    À configurer
                </span>

            </div>

            <button
                type="button"
                className="secondary-button"
                onClick={checkSystem}
            >
                <RefreshCw size={17} />
                Vérifier les connexions
            </button>

        </section>
    );

    // ==================================================
    // PAGE SAUVEGARDE
    // ==================================================

    const renderBackup = () => (
        <section className="settings-card">

            <h3>
                <Database />
                Sauvegarde et maintenance
            </h3>

            <div className="backup-info">

                <div>
                    <Database size={30} />

                    <strong>
                        Exportation des paramètres
                    </strong>

                    <p>
                        Téléchargez une copie de vos paramètres
                        au format JSON.
                    </p>

                </div>

                <button
                    type="button"
                    className="secondary-button"
                    onClick={downloadSettings}
                >
                    <Download size={17} />
                    Exporter les paramètres
                </button>

            </div>

            {renderToggle(
                "Mode maintenance",
                "maintenanceMode",
                "Option enregistrée. Son application aux visiteurs doit être gérée côté serveur.",
                <Wrench size={20} />
            )}

            <div className="system-tools">

                <h4>
                    <Wrench />
                    Outils système
                </h4>

                <button
                    type="button"
                    className="tool-button blue"
                    onClick={downloadSettings}
                >
                    <FileJson size={18} />
                    Exporter la configuration
                </button>

                <button
                    type="button"
                    className="tool-button green"
                    onClick={loadSettings}
                    disabled={loading || saving}
                >
                    <RefreshCw size={18} />
                    Recharger depuis PostgreSQL
                </button>

                <button
                    type="button"
                    className="tool-button orange"
                    onClick={clearCache}
                    disabled={saving}
                >
                    <RotateCcw size={18} />
                    Réinitialiser les paramètres
                </button>

                <button
                    type="button"
                    className="tool-button purple"
                    onClick={backupPostgreSQL}
                    disabled={saving || loading}
                >
                    {saving ? (
                        <Loader2 size={18} className="spin" />
                    ) : (
                        <Database size={18} />
                    )}

                    {saving
                        ? "Traitement en cours..."
                        : "Sauvegarde de la base PostgreSQL"
                    }

                </button>

            </div>

            <div className="info-box">
                <Info size={19} />

                L'exportation JSON ne constitue pas une sauvegarde
                complète de PostgreSQL. La sauvegarde complète nécessite
                une route backend fonctionnelle et une configuration
                PostgreSQL côté serveur.
            </div>

        </section>
    );

    // ==================================================
    // CENTRE DE MISES À JOUR WINDOWS
    // ==================================================

    const renderUpdates = () => {
        const statusConfig = {
            idle: {
                title: "Système prêt",
                icon: CloudDownload,
                className: "",
            },

            checking: {
                title: "Recherche en cours",
                icon: RefreshCw,
                className: "checking",
            },

            available: {
                title: "Mise à jour disponible",
                icon: CloudDownload,
                className: "available",
            },

            progress: {
                title: "Téléchargement en cours",
                icon: Download,
                className: "progress",
            },

            downloaded: {
                title: "Mise à jour téléchargée",
                icon: PackageCheck,
                className: "downloaded",
            },

            error: {
                title: "Erreur de mise à jour",
                icon: AlertCircle,
                className: "error",
            },

            "not-available": {
                title: "Application à jour",
                icon: CheckCircle,
                className: "not-available",
            },
        };

        const currentStatus =
            statusConfig[updateState] || statusConfig.idle;

        const StatusIcon = currentStatus.icon;

        return (
            <div className="settings-grid update-grid">

                <section className="settings-card update-center">

                    <div className="update-header">

                        <div className="update-header-content">

                            <div className="update-main-icon">
                                <CloudDownload size={29} />
                            </div>

                            <div>
                                <h3>
                                    Centre de mises à jour
                                </h3>

                                <p>
                                    Gérez les nouvelles versions de Broslain Tech Administration.
                                </p>
                            </div>

                        </div>

                        <span className="update-platform-badge">
                            <Monitor size={15} />
                            Windows Desktop
                        </span>

                    </div>

                    {!isDesktopApp ? (
                        <div className="update-browser-warning">

                            <AlertCircle size={23} />

                            <div>
                                <strong>
                                    Application Windows requise
                                </strong>

                                <p>
                                    Le système de mise à jour automatique est
                                    disponible uniquement dans la version
                                    installée de Broslain Tech Administration.
                                </p>
                            </div>

                        </div>
                    ) : (
                        <>
                            <div className="update-version-grid">

                                <div className="update-version-card">

                                    <div className="update-version-icon">
                                        <Monitor size={21} />
                                    </div>

                                    <div>
                                        <small>
                                            Version installée
                                        </small>

                                        <strong>
                                            {desktopVersion
                                                ? `v${desktopVersion}`
                                                : "Chargement..."
                                            }
                                        </strong>
                                    </div>

                                </div>

                                <div className="update-version-card">

                                    <div className="update-version-icon latest">
                                        <PackageCheck size={21} />
                                    </div>

                                    <div>
                                        <small>
                                            Dernière version
                                        </small>

                                        <strong>
                                            {latestVersion
                                                ? `v${latestVersion}`
                                                : "Non vérifiée"
                                            }
                                        </strong>
                                    </div>

                                </div>

                            </div>

                            <div
                                className={`update-status-box ${currentStatus.className}`}
                            >

                                <div className="update-status-icon">

                                    <StatusIcon
                                        size={25}
                                        className={
                                            updateState === "checking" ||
                                            updateState === "progress"
                                                ? "spin"
                                                : ""
                                        }
                                    />

                                </div>

                                <div className="update-status-content">

                                    <strong>
                                        {currentStatus.title}
                                    </strong>

                                    <p>
                                        {updateMessage}
                                    </p>

                                </div>

                            </div>

                            {updateState === "progress" && (
                                <div className="update-progress-container">

                                    <div className="update-progress-label">

                                        <span>
                                            Téléchargement
                                        </span>

                                        <strong>
                                            {Math.round(downloadPercent)}%
                                        </strong>

                                    </div>

                                    <div className="update-progress-track">

                                        <div
                                            className="update-progress-fill"
                                            style={{
                                                width: `${Math.min(
                                                    100,
                                                    Math.max(0, downloadPercent)
                                                )}%`,
                                            }}
                                        />

                                    </div>

                                </div>
                            )}

                            <div className="update-actions">

                                <button
                                    type="button"
                                    className="update-check-button"
                                    onClick={checkDesktopUpdates}
                                    disabled={checkingUpdate}
                                >

                                    {checkingUpdate ? (
                                        <Loader2
                                            size={19}
                                            className="spin"
                                        />
                                    ) : (
                                        <RefreshCw size={19} />
                                    )}

                                    {checkingUpdate
                                        ? "Vérification en cours..."
                                        : "Rechercher une mise à jour"
                                    }

                                </button>

                                {updateState === "downloaded" && (
                                    <button
                                        type="button"
                                        className="update-install-button"
                                        onClick={installDesktopUpdate}
                                    >
                                        <HardDriveDownload size={19} />

                                        Installer et redémarrer

                                    </button>
                                )}

                            </div>
                        </>
                    )}

                </section>

                <section className="settings-card update-information">

                    <h3>
                        <Info size={21} />
                        Informations sur les mises à jour
                    </h3>

                    <div className="update-info-item">

                        <div className="update-info-icon">
                            <RefreshCw size={19} />
                        </div>

                        <div>
                            <strong>
                                Vérification automatique
                            </strong>

                            <p>
                                L'application recherche automatiquement
                                les nouvelles versions disponibles.
                            </p>
                        </div>

                    </div>

                    <div className="update-info-item">

                        <div className="update-info-icon">
                            <CloudDownload size={19} />
                        </div>

                        <div>
                            <strong>
                                Téléchargement sécurisé
                            </strong>

                            <p>
                                Les fichiers de mise à jour sont récupérés
                                depuis le serveur de publication configuré
                                pour l'application.
                            </p>
                        </div>

                    </div>

                    <div className="update-info-item">

                        <div className="update-info-icon">
                            <PackageCheck size={19} />
                        </div>

                        <div>
                            <strong>
                                Installation et redémarrage
                            </strong>

                            <p>
                                Une fois le téléchargement terminé,
                                vous pouvez installer la nouvelle version
                                et redémarrer l'application.
                            </p>
                        </div>

                    </div>

                    <div className="update-security-note">
                        <ShieldCheck size={19} />

                        <span>
                            Utilisez uniquement les mises à jour publiées
                            officiellement pour Broslain Tech Administration.
                        </span>
                    </div>

                </section>

            </div>
        );
    };

    // ==================================================
    // AFFICHER L'ONGLET ACTIF
    // ==================================================

    const renderActiveTab = () => {
        switch (activeTab) {
            case "general":
                return renderGeneral();

            case "appearance":
                return renderAppearance();

            case "security":
                return renderSecurity();

            case "notifications":
                return renderNotifications();

            case "payments":
                return renderPayments();

            case "api":
                return renderApi();

            case "backup":
                return renderBackup();

            case "updates":
                return renderUpdates();

            default:
                return renderGeneral();
        }
    };

    // ==================================================
    // TITRE DE L'ONGLET
    // ==================================================

    const activeLabel =
        tabs.find((tab) => tab.id === activeTab)?.label || "Général";

    // ==================================================
    // AFFICHAGE
    // ==================================================

    return (
        <div className="settings-layout">

            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <main className="settings-main">

                <AdminHeader
                    title={
                        activeTab === "security"
                            ? "Sécurité"
                            : activeTab === "updates"
                                ? "Mises à jour"
                                : "Paramètres"
                    }
                    onToggleSidebar={() =>
                        setSidebarOpen(!sidebarOpen)
                    }
                    notificationCount={notificationCount}
                />

                <div className="settings-container">

                    {/* BANNIÈRE */}

                    <div className="settings-banner">

                        <div className="banner-icon">
                            <SettingsIcon size={54} />
                        </div>

                        <div>
                            <h1>Paramètres</h1>

                            <p>
                                Configurez et gérez votre plateforme
                                Broslain Tech Academy.
                            </p>
                        </div>

                        <div className="banner-slogan">
                            Personnalisez • Sécurisez • Optimisez
                        </div>

                    </div>

                    {/* ONGLETS */}

                    <div className="settings-tabs">

                        {tabs.map((tab) => {
                            const Icon = tab.icon;

                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    className={
                                        activeTab === tab.id
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() => {
                                        setActiveTab(tab.id);
                                        setMessage("");
                                    }}
                                >
                                    <Icon size={19} />

                                    {tab.label}

                                </button>
                            );
                        })}

                    </div>

                    {/* TITRE ET MESSAGES */}

                    <div className="tab-heading">

                        <span>
                            {activeLabel}
                        </span>

                        {message && (
                            <div
                                className={`settings-message ${messageType}`}
                            >

                                {messageType === "error" ? (
                                    <AlertCircle size={17} />
                                ) : (
                                    <Info size={17} />
                                )}

                                <span>{message}</span>

                                <button
                                    type="button"
                                    onClick={() => setMessage("")}
                                    aria-label="Fermer le message"
                                >
                                    <X size={15} />
                                </button>

                            </div>
                        )}

                    </div>

                    {/* CONTENU */}

                    {loading ? (
                        <div className="settings-loading">

                            <Loader2
                                size={35}
                                className="spin"
                            />

                            <p>
                                Chargement des paramètres...
                            </p>

                        </div>
                    ) : (
                        renderActiveTab()
                    )}

                    {/* PIED DE PAGE */}

                    {activeTab !== "updates" && (
                        <div className="settings-footer">

                            <div className="system-status">

                                <CheckCircle size={20} />

                                <strong>
                                    {apiStatus === "online"
                                        ? "API opérationnelle"
                                        : "Vérification du système"
                                    }
                                </strong>

                                <span>|</span>

                                <Clock size={17} />

                                <span>
                                    Dernière modification :{" "}

                                    {lastUpdated
                                        ? new Date(lastUpdated).toLocaleString("fr-FR")
                                        : "Non disponible"
                                    }
                                </span>

                            </div>

                            <button
                                type="button"
                                className="save-button"
                                onClick={saveSettings}
                                disabled={
                                    saving ||
                                    loading ||
                                    uploadingLogo
                                }
                            >

                                {saving ? (
                                    <Loader2
                                        size={19}
                                        className="spin"
                                    />
                                ) : (
                                    <Save size={19} />
                                )}

                                {saving
                                    ? "Enregistrement..."
                                    : "Enregistrer les paramètres"
                                }

                            </button>

                        </div>
                    )}

                </div>

            </main>

        </div>
    );
}

export default Settings;