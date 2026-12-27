import { useEffect, useState } from "react";

import {
    UserRound,
    Lock,
    Bell,
    Globe,
    ShieldCheck,
    Save,
    LoaderCircle,
    CheckCircle,
    AlertCircle,
    Eye,
    EyeOff,
    Mail,
    Phone,
    User,
    KeyRound,
    GraduationCap,
    Languages,
    RefreshCw
} from "lucide-react";

import "./Parametres.css";

// ======================================================
// CONFIGURATION API
// ======================================================

const API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_BASE = API_URL.endsWith("/api")
    ? API_URL
    : `${API_URL}/api`;

// ======================================================
// COMPOSANT PRINCIPAL
// ======================================================

function Parametres() {

    // ==================================================
    // ÉTATS GÉNÉRAUX
    // ==================================================

    const [activeTab, setActiveTab] = useState("profil");

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [success, setSuccess] = useState("");
    const [error, setError] = useState("");

    const [user, setUser] = useState(null);

    // ==================================================
    // PROFIL
    // ==================================================

    const [profile, setProfile] = useState({
        nom: "",
        prenom: "",
        email: "",
        telephone: ""
    });

    // ==================================================
    // MOT DE PASSE
    // ==================================================

    const [password, setPassword] = useState({
        ancienMotDePasse: "",
        nouveauMotDePasse: "",
        confirmationMotDePasse: ""
    });

    const [showPassword, setShowPassword] = useState({
        ancien: false,
        nouveau: false,
        confirmation: false
    });

    // ==================================================
    // NOTIFICATIONS
    // ==================================================

    const [notifications, setNotifications] = useState({
        nouvelles_formations: true,
        nouveaux_cours: true,
        exercices: true,
        examens: true,
        certificats: true,
        paiements: true,
        annonces: true
    });

    const [loadingNotifications, setLoadingNotifications] =
        useState(false);

    // ==================================================
    // PRÉFÉRENCES GÉNÉRALES
    // ==================================================

    const [preferences, setPreferences] = useState({
        langue: localStorage.getItem("learnerLanguage") || "fr",
        affichage: localStorage.getItem("learnerDisplay") || "clair"
    });

    // ==================================================
    // TOKEN
    // ==================================================

    const getToken = () => localStorage.getItem("token");

    const getHeaders = () => ({
        "Content-Type": "application/json",
        Authorization: `Bearer ${getToken()}`
    });

    // ==================================================
    // GESTION DES MESSAGES
    // ==================================================

    const showSuccess = (message) => {
        setSuccess(message);
        setError("");

        setTimeout(() => {
            setSuccess("");
        }, 4000);
    };

    const showError = (message) => {
        setError(message);
        setSuccess("");

        setTimeout(() => {
            setError("");
        }, 5000);
    };

    // ==================================================
    // RÉCUPÉRATION DU PROFIL
    // ==================================================

    const fetchProfile = async () => {

        try {

            setLoading(true);
            setError("");

            const token = getToken();

            if (!token) {
                throw new Error(
                    "Votre session a expiré. Veuillez vous reconnecter."
                );
            }

            const response = await fetch(
                `${API_BASE}/auth/me`,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Impossible de récupérer votre profil."
                );
            }

            const userData =
                data.user ||
                data.profile ||
                data.utilisateur ||
                data;

            setUser(userData);

            setProfile({
                nom: userData.nom || "",
                prenom: userData.prenom || "",
                email: userData.email || "",
                telephone: userData.telephone || ""
            });

            localStorage.setItem(
                "user",
                JSON.stringify(userData)
            );

        } catch (err) {

            console.error("Erreur profil :", err);

            setError(err.message);

        } finally {

            setLoading(false);
        }
    };

    // ==================================================
    // MODIFICATION DES CHAMPS DU PROFIL
    // ==================================================

    const handleProfileChange = (e) => {

        const { name, value } = e.target;

        setProfile((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    // ==================================================
    // ENREGISTRER LE PROFIL
    // ==================================================

    const saveProfile = async (e) => {

        e.preventDefault();

        try {

            setSaving(true);
            setError("");
            setSuccess("");

            if (!profile.nom.trim()) {
                throw new Error("Veuillez saisir votre nom.");
            }

            if (!profile.prenom.trim()) {
                throw new Error("Veuillez saisir votre prénom.");
            }

            if (!profile.email.trim()) {
                throw new Error("Veuillez saisir votre adresse email.");
            }

            const response = await fetch(
                `${API_BASE}/auth/me`,
                {
                    method: "PUT",
                    headers: getHeaders(),
                    body: JSON.stringify({
                        nom: profile.nom.trim(),
                        prenom: profile.prenom.trim(),
                        email: profile.email.trim(),
                        telephone: profile.telephone.trim()
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Erreur lors de la modification du profil."
                );
            }

            const updatedUser =
                data.user ||
                data.profile ||
                data.utilisateur ||
                {
                    ...user,
                    ...profile
                };

            setUser(updatedUser);

            localStorage.setItem(
                "user",
                JSON.stringify(updatedUser)
            );

            showSuccess("Votre profil a été mis à jour avec succès.");

        } catch (err) {

            console.error("Erreur modification profil :", err);

            showError(err.message);

        } finally {

            setSaving(false);
        }
    };

    // ==================================================
    // MODIFICATION DES CHAMPS DU MOT DE PASSE
    // ==================================================

    const handlePasswordChange = (e) => {

        const { name, value } = e.target;

        setPassword((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    // ==================================================
    // AFFICHER / MASQUER LES MOTS DE PASSE
    // ==================================================

    const togglePassword = (field) => {

        setShowPassword((previous) => ({
            ...previous,
            [field]: !previous[field]
        }));
    };

    // ==================================================
    // CHANGER LE MOT DE PASSE
    // ==================================================

    const changePassword = async (e) => {

        e.preventDefault();

        try {

            setSaving(true);
            setError("");
            setSuccess("");

            if (!password.ancienMotDePasse) {
                throw new Error("Veuillez saisir votre ancien mot de passe.");
            }

            if (!password.nouveauMotDePasse) {
                throw new Error("Veuillez saisir votre nouveau mot de passe.");
            }

            if (password.nouveauMotDePasse.length < 8) {
                throw new Error(
                    "Le nouveau mot de passe doit contenir au moins 8 caractères."
                );
            }

            if (
                password.nouveauMotDePasse !==
                password.confirmationMotDePasse
            ) {
                throw new Error(
                    "Les deux nouveaux mots de passe ne correspondent pas."
                );
            }

            const response = await fetch(
                `${API_BASE}/auth/change-password`,
                {
                    method: "PUT",
                    headers: getHeaders(),
                    body: JSON.stringify(password)
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Impossible de modifier votre mot de passe."
                );
            }

            setPassword({
                ancienMotDePasse: "",
                nouveauMotDePasse: "",
                confirmationMotDePasse: ""
            });

            showSuccess("Votre mot de passe a été modifié avec succès.");

        } catch (err) {

            console.error("Erreur changement mot de passe :", err);

            showError(err.message);

        } finally {

            setSaving(false);
        }
    };

    // ==================================================
    // RÉCUPÉRER LES PRÉFÉRENCES DE NOTIFICATIONS
    // ==================================================

    const fetchNotifications = async () => {

        try {

            setLoadingNotifications(true);

            const response = await fetch(
                `${API_BASE}/auth/notification-settings`,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message ||
                    "Impossible de récupérer les préférences de notifications."
                );
            }

            if (data.settings) {

                setNotifications((previous) => ({
                    ...previous,
                    ...data.settings
                }));
            }

        } catch (err) {

            console.error("Erreur notifications :", err);

            showError(err.message);

        } finally {

            setLoadingNotifications(false);
        }
    };

    // ==================================================
    // MODIFIER UNE NOTIFICATION
    // ==================================================

    const handleNotificationChange = (name) => {

        setNotifications((previous) => ({
            ...previous,
            [name]: !previous[name]
        }));
    };

    // ==================================================
    // ENREGISTRER LES NOTIFICATIONS
    // ==================================================

    const saveNotifications = async () => {

        try {

            setSaving(true);
            setError("");
            setSuccess("");

            const response = await fetch(
                `${API_BASE}/auth/notification-settings`,
                {
                    method: "PUT",
                    headers: getHeaders(),
                    body: JSON.stringify(notifications)
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message ||
                    "Impossible d'enregistrer vos préférences."
                );
            }

            if (data.settings) {
                setNotifications((previous) => ({
                    ...previous,
                    ...data.settings
                }));
            }

            showSuccess(
                "Vos préférences de notifications ont été enregistrées."
            );

        } catch (err) {

            console.error("Erreur sauvegarde notifications :", err);

            showError(err.message);

        } finally {

            setSaving(false);
        }
    };

    // ==================================================
    // MODIFIER LES PRÉFÉRENCES GÉNÉRALES
    // ==================================================

    const handlePreferenceChange = (e) => {

        const { name, value } = e.target;

        setPreferences((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    // ==================================================
    // ENREGISTRER LES PRÉFÉRENCES GÉNÉRALES
    // ==================================================

    const savePreferences = () => {

        try {

            localStorage.setItem(
                "learnerLanguage",
                preferences.langue
            );

            localStorage.setItem(
                "learnerDisplay",
                preferences.affichage
            );

            showSuccess(
                "Vos préférences ont été enregistrées sur cet appareil."
            );

        } catch (err) {

            console.error("Erreur préférences :", err);

            showError("Impossible d'enregistrer vos préférences.");

        }
    };

    // ==================================================
    // CHARGEMENT INITIAL
    // ==================================================

    useEffect(() => {
        fetchProfile();
    }, []);

    // ==================================================
    // CHARGEMENT DES NOTIFICATIONS À L'OUVERTURE DE L'ONGLET
    // ==================================================

    useEffect(() => {

        if (activeTab === "notifications" && user) {
            fetchNotifications();
        }

    }, [activeTab, user]);

    // ==================================================
    // ONGLETS
    // ==================================================

    const tabs = [
        {
            id: "profil",
            label: "Mon profil",
            description: "Informations personnelles",
            icon: UserRound
        },
        {
            id: "securite",
            label: "Sécurité",
            description: "Mot de passe et protection",
            icon: ShieldCheck
        },
        {
            id: "notifications",
            label: "Notifications",
            description: "Alertes et informations",
            icon: Bell
        },
        {
            id: "preferences",
            label: "Préférences",
            description: "Langue et affichage",
            icon: Globe
        }
    ];

    // ==================================================
    // CHARGEMENT
    // ==================================================

    if (loading) {

        return (
            <div className="learner-settings">
                <div className="settings-loading">
                    <LoaderCircle
                        size={35}
                        className="settings-spinner"
                    />

                    <p>Chargement de vos paramètres...</p>
                </div>
            </div>
        );
    }

    // ==================================================
    // AFFICHAGE PRINCIPAL
    // ==================================================

    return (

        <div className="learner-settings">

            {/* ==========================================
                BANNIÈRE
            ========================================== */}

            <div className="settings-banner">

                <div className="settings-banner-content">

                    <div className="settings-banner-icon">
                        <GraduationCap size={35} />
                    </div>

                    <div>
                        <span className="settings-eyebrow">
                            ESPACE APPRENANT
                        </span>

                        <h1>Mes paramètres</h1>

                        <p>
                            Gérez votre profil, votre sécurité
                            et vos préférences personnelles.
                        </p>
                    </div>

                </div>

                <div className="settings-banner-decoration">
                    <ShieldCheck size={110} />
                </div>

            </div>

            {/* ==========================================
                NOTIFICATIONS DE SUCCÈS / ERREUR
            ========================================== */}

            {success && (

                <div className="settings-alert settings-alert-success">

                    <CheckCircle size={19} />

                    <span>{success}</span>

                </div>

            )}

            {error && (

                <div className="settings-alert settings-alert-error">

                    <AlertCircle size={19} />

                    <span>{error}</span>

                </div>

            )}

            {/* ==========================================
                CONTENU
            ========================================== */}

            <div className="settings-layout">

                {/* ======================================
                    MENU LATÉRAL
                ====================================== */}

                <aside className="settings-sidebar">

                    <div className="settings-user">

                        <div className="settings-avatar">
                            <UserRound size={30} />
                        </div>

                        <div className="settings-user-info">

                            <h3>
                                {profile.prenom} {profile.nom}
                            </h3>

                            <p>{profile.email}</p>

                            <span>
                                Apprenant
                            </span>

                        </div>

                    </div>

                    <div className="settings-menu">

                        {tabs.map((tab) => {

                            const Icon = tab.icon;

                            return (

                                <button
                                    key={tab.id}
                                    type="button"
                                    className={
                                        activeTab === tab.id
                                            ? "settings-menu-item active"
                                            : "settings-menu-item"
                                    }
                                    onClick={() => {
                                        setActiveTab(tab.id);
                                        setSuccess("");
                                        setError("");
                                    }}
                                >

                                    <Icon size={20} />

                                    <div className="settings-menu-text">

                                        <strong>{tab.label}</strong>

                                        <small>{tab.description}</small>

                                    </div>

                                </button>

                            );

                        })}

                    </div>

                </aside>

                {/* ======================================
                    PANNEAU PRINCIPAL
                ====================================== */}

                <main className="settings-content">

                    {/* ==================================
                        PROFIL
                    ================================== */}

                    {activeTab === "profil" && (

                        <div className="settings-panel">

                            <div className="settings-panel-heading">

                                <div>
                                    <h2>Informations personnelles</h2>

                                    <p>
                                        Modifiez les informations
                                        associées à votre compte.
                                    </p>
                                </div>

                                <UserRound size={27} />

                            </div>

                            <form onSubmit={saveProfile}>

                                <div className="settings-form-grid">

                                    <div className="settings-field">

                                        <label>Nom</label>

                                        <div className="settings-input-wrapper">

                                            <User size={18} />

                                            <input
                                                type="text"
                                                name="nom"
                                                value={profile.nom}
                                                onChange={handleProfileChange}
                                                placeholder="Votre nom"
                                                required
                                            />

                                        </div>

                                    </div>

                                    <div className="settings-field">

                                        <label>Prénom</label>

                                        <div className="settings-input-wrapper">

                                            <User size={18} />

                                            <input
                                                type="text"
                                                name="prenom"
                                                value={profile.prenom}
                                                onChange={handleProfileChange}
                                                placeholder="Votre prénom"
                                                required
                                            />

                                        </div>

                                    </div>

                                    <div className="settings-field">

                                        <label>Adresse email</label>

                                        <div className="settings-input-wrapper">

                                            <Mail size={18} />

                                            <input
                                                type="email"
                                                name="email"
                                                value={profile.email}
                                                onChange={handleProfileChange}
                                                placeholder="exemple@email.com"
                                                required
                                            />

                                        </div>

                                    </div>

                                    <div className="settings-field">

                                        <label>Téléphone</label>

                                        <div className="settings-input-wrapper">

                                            <Phone size={18} />

                                            <input
                                                type="tel"
                                                name="telephone"
                                                value={profile.telephone}
                                                onChange={handleProfileChange}
                                                placeholder="Votre numéro de téléphone"
                                            />

                                        </div>

                                    </div>

                                </div>

                                <div className="settings-form-footer">

                                    <button
                                        type="submit"
                                        className="settings-save-btn"
                                        disabled={saving}
                                    >

                                        {saving ? (
                                            <LoaderCircle
                                                size={18}
                                                className="settings-spinner"
                                            />
                                        ) : (
                                            <Save size={18} />
                                        )}

                                        {saving
                                            ? "Enregistrement..."
                                            : "Enregistrer les modifications"
                                        }

                                    </button>

                                </div>

                            </form>

                        </div>

                    )}

                    {/* ==================================
                        SÉCURITÉ
                    ================================== */}

                    {activeTab === "securite" && (

                        <div className="settings-panel">

                            <div className="settings-panel-heading">

                                <div>
                                    <h2>Sécurité du compte</h2>

                                    <p>
                                        Protégez votre compte en utilisant
                                        un mot de passe sécurisé.
                                    </p>
                                </div>

                                <ShieldCheck size={27} />

                            </div>

                            <form onSubmit={changePassword}>

                                <div className="settings-password-list">

                                    {/* ANCIEN MOT DE PASSE */}

                                    <div className="settings-field">

                                        <label>Ancien mot de passe</label>

                                        <div className="settings-input-wrapper">

                                            <Lock size={18} />

                                            <input
                                                type={
                                                    showPassword.ancien
                                                        ? "text"
                                                        : "password"
                                                }
                                                name="ancienMotDePasse"
                                                value={password.ancienMotDePasse}
                                                onChange={handlePasswordChange}
                                                placeholder="Votre ancien mot de passe"
                                                required
                                            />

                                            <button
                                                type="button"
                                                className="settings-eye"
                                                onClick={() =>
                                                    togglePassword("ancien")
                                                }
                                            >
                                                {showPassword.ancien
                                                    ? <EyeOff size={18} />
                                                    : <Eye size={18} />
                                                }
                                            </button>

                                        </div>

                                    </div>

                                    {/* NOUVEAU MOT DE PASSE */}

                                    <div className="settings-field">

                                        <label>Nouveau mot de passe</label>

                                        <div className="settings-input-wrapper">

                                            <KeyRound size={18} />

                                            <input
                                                type={
                                                    showPassword.nouveau
                                                        ? "text"
                                                        : "password"
                                                }
                                                name="nouveauMotDePasse"
                                                value={password.nouveauMotDePasse}
                                                onChange={handlePasswordChange}
                                                placeholder="Nouveau mot de passe"
                                                minLength={8}
                                                required
                                            />

                                            <button
                                                type="button"
                                                className="settings-eye"
                                                onClick={() =>
                                                    togglePassword("nouveau")
                                                }
                                            >
                                                {showPassword.nouveau
                                                    ? <EyeOff size={18} />
                                                    : <Eye size={18} />
                                                }
                                            </button>

                                        </div>

                                        <small>
                                            Minimum 8 caractères.
                                        </small>

                                    </div>

                                    {/* CONFIRMATION */}

                                    <div className="settings-field">

                                        <label>Confirmer le nouveau mot de passe</label>

                                        <div className="settings-input-wrapper">

                                            <Lock size={18} />

                                            <input
                                                type={
                                                    showPassword.confirmation
                                                        ? "text"
                                                        : "password"
                                                }
                                                name="confirmationMotDePasse"
                                                value={password.confirmationMotDePasse}
                                                onChange={handlePasswordChange}
                                                placeholder="Confirmer le mot de passe"
                                                required
                                            />

                                            <button
                                                type="button"
                                                className="settings-eye"
                                                onClick={() =>
                                                    togglePassword("confirmation")
                                                }
                                            >
                                                {showPassword.confirmation
                                                    ? <EyeOff size={18} />
                                                    : <Eye size={18} />
                                                }
                                            </button>

                                        </div>

                                    </div>

                                </div>

                                <div className="settings-security-info">

                                    <ShieldCheck size={21} />

                                    <p>
                                        Ne partagez jamais votre mot de passe.
                                        Utilisez un mot de passe unique et difficile
                                        à deviner.
                                    </p>

                                </div>

                                <div className="settings-form-footer">

                                    <button
                                        type="submit"
                                        className="settings-save-btn"
                                        disabled={saving}
                                    >

                                        {saving ? (
                                            <LoaderCircle
                                                size={18}
                                                className="settings-spinner"
                                            />
                                        ) : (
                                            <Lock size={18} />
                                        )}

                                        {saving
                                            ? "Modification..."
                                            : "Modifier mon mot de passe"
                                        }

                                    </button>

                                </div>

                            </form>

                        </div>

                    )}

                    {/* ==================================
                        NOTIFICATIONS
                    ================================== */}

                    {activeTab === "notifications" && (

                        <div className="settings-panel">

                            <div className="notification-heading">

                                <div>
                                    <h2>Préférences de notifications</h2>

                                    <p>
                                        Choisissez les informations que
                                        vous souhaitez recevoir.
                                    </p>
                                </div>

                                <Bell size={27} />

                            </div>

                            {loadingNotifications ? (

                                <div className="notification-loading">

                                    <LoaderCircle
                                        size={25}
                                        className="settings-spinner"
                                    />

                                    Chargement de vos préférences...

                                </div>

                            ) : (

                                <div className="notification-list">

                                    {[
                                        {
                                            key: "nouvelles_formations",
                                            title: "Nouvelles formations",
                                            description:
                                                "Soyez informé des nouvelles formations disponibles."
                                        },
                                        {
                                            key: "nouveaux_cours",
                                            title: "Nouveaux cours",
                                            description:
                                                "Recevez les informations sur les nouvelles leçons."
                                        },
                                        {
                                            key: "exercices",
                                            title: "Exercices",
                                            description:
                                                "Soyez informé des nouveaux exercices disponibles."
                                        },
                                        {
                                            key: "examens",
                                            title: "Examens",
                                            description:
                                                "Recevez les rappels et informations sur les examens."
                                        },
                                        {
                                            key: "certificats",
                                            title: "Certificats",
                                            description:
                                                "Soyez informé de la disponibilité de vos certificats."
                                        },
                                        {
                                            key: "paiements",
                                            title: "Paiements",
                                            description:
                                                "Recevez les confirmations concernant vos paiements."
                                        },
                                        {
                                            key: "annonces",
                                            title: "Annonces Broslain Tech",
                                            description:
                                                "Découvrez les actualités et annonces de la plateforme."
                                        }
                                    ].map((item) => (

                                        <div
                                            className="notification-item"
                                            key={item.key}
                                        >

                                            <div className="notification-text">

                                                <h3>{item.title}</h3>

                                                <p>{item.description}</p>

                                            </div>

                                            <label className="notification-switch">

                                                <input
                                                    type="checkbox"
                                                    checked={
                                                        Boolean(
                                                            notifications[item.key]
                                                        )
                                                    }
                                                    onChange={() =>
                                                        handleNotificationChange(
                                                            item.key
                                                        )
                                                    }
                                                />

                                                <span className="notification-slider"></span>

                                            </label>

                                        </div>

                                    ))}

                                    <button
                                        type="button"
                                        className="notification-save"
                                        onClick={saveNotifications}
                                        disabled={saving}
                                    >

                                        {saving ? (
                                            <LoaderCircle
                                                size={18}
                                                className="settings-spinner"
                                            />
                                        ) : (
                                            <Save size={18} />
                                        )}

                                        {saving
                                            ? "Enregistrement..."
                                            : "Enregistrer mes préférences"
                                        }

                                    </button>

                                </div>

                            )}

                        </div>

                    )}

                    {/* ==================================
                        PRÉFÉRENCES
                    ================================== */}

                    {activeTab === "preferences" && (

                        <div className="settings-panel">

                            <div className="settings-panel-heading">

                                <div>
                                    <h2>Préférences générales</h2>

                                    <p>
                                        Personnalisez votre expérience
                                        sur Broslain Tech Academy.
                                    </p>
                                </div>

                                <Globe size={27} />

                            </div>

                            <div className="settings-form-grid">

                                {/* LANGUE */}

                                <div className="settings-field">

                                    <label>
                                        <Languages size={16} />
                                        Langue de la plateforme
                                    </label>

                                    <select
                                        name="langue"
                                        value={preferences.langue}
                                        onChange={handlePreferenceChange}
                                    >

                                        <option value="fr">Français</option>

                                        <option value="ar">العربية</option>

                                        <option value="en">English</option>

                                    </select>

                                </div>

                                {/* AFFICHAGE */}

                                <div className="settings-field">

                                    <label>
                                        <Globe size={16} />
                                        Mode d'affichage
                                    </label>

                                    <select
                                        name="affichage"
                                        value={preferences.affichage}
                                        onChange={handlePreferenceChange}
                                    >

                                        <option value="clair">
                                            Mode clair
                                        </option>

                                        <option value="sombre">
                                            Mode sombre
                                        </option>

                                    </select>

                                </div>

                            </div>

                            <div className="settings-preference-info">

                                <RefreshCw size={20} />

                                <p>
                                    Ces préférences sont enregistrées
                                    dans votre navigateur. Leur application
                                    à toute la plateforme nécessite
                                    une intégration globale.
                                </p>

                            </div>

                            <div className="settings-form-footer">

                                <button
                                    type="button"
                                    className="settings-save-btn"
                                    onClick={savePreferences}
                                >

                                    <Save size={18} />

                                    Enregistrer mes préférences

                                </button>

                            </div>

                        </div>

                    )}

                </main>

            </div>

        </div>

    );

}

export default Parametres;