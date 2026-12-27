import React, { useEffect, useState } from "react";

import {
    User,
    Mail,
    Phone,
    ShieldCheck,
    Lock,
    Save,
    RefreshCw,
    Eye,
    EyeOff,
    CheckCircle,
    AlertCircle,
    CalendarDays
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import "./AdminProfil.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

const initialPasswordForm = {
    ancienMotDePasse: "",
    nouveauMotDePasse: "",
    confirmationMotDePasse: ""
};

function AdminProfil() {
    const [user, setUser] = useState(null);

    const [form, setForm] = useState({
        nom: "",
        prenom: "",
        telephone: "",
        email: ""
    });

    const [passwordForm, setPasswordForm] = useState(
        initialPasswordForm
    );

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [changingPassword, setChangingPassword] = useState(false);

    const [message, setMessage] = useState({
        type: "",
        text: ""
    });

    const [showPasswords, setShowPasswords] = useState({
        ancien: false,
        nouveau: false,
        confirmation: false
    });

    const [sidebarOpen, setSidebarOpen] = useState(false);

    // ==================================================
    // TOKEN
    // ==================================================

    const getToken = () => localStorage.getItem("token");

    const getHeaders = () => ({
        Authorization: `Bearer ${getToken()}`,
        "Content-Type": "application/json"
    });

    // ==================================================
    // CHARGER LE PROFIL
    // ==================================================

    const fetchProfile = async () => {
        try {
            setLoading(true);
            setMessage({ type: "", text: "" });

            const response = await fetch(
                `${API_URL}/api/admin/profil`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${getToken()}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Impossible de charger votre profil."
                );
            }

            setUser(data.user);

            setForm({
                nom: data.user.nom || "",
                prenom: data.user.prenom || "",
                telephone: data.user.telephone || "",
                email: data.user.email || ""
            });

            // Synchroniser les données locales
            localStorage.setItem(
                "user",
                JSON.stringify(data.user)
            );

            window.dispatchEvent(
                new Event("admin-profile-updated")
            );

        } catch (error) {
            console.error("Erreur chargement profil :", error);

            setMessage({
                type: "error",
                text: error.message
            });

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProfile();
    }, []);

    // ==================================================
    // CHAMPS DU PROFIL
    // ==================================================

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    // ==================================================
    // MODIFIER LE PROFIL
    // ==================================================

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            setSaving(true);
            setMessage({ type: "", text: "" });

            const response = await fetch(
                `${API_URL}/api/admin/profil`,
                {
                    method: "PUT",
                    headers: getHeaders(),
                    body: JSON.stringify(form)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Erreur lors de la modification."
                );
            }

            setUser(data.user);

            setForm({
                nom: data.user.nom || "",
                prenom: data.user.prenom || "",
                telephone: data.user.telephone || "",
                email: data.user.email || ""
            });

            // Actualiser localStorage
            localStorage.setItem(
                "user",
                JSON.stringify(data.user)
            );

            // Actualiser immédiatement AdminHeader
            window.dispatchEvent(
                new Event("admin-profile-updated")
            );

            setMessage({
                type: "success",
                text: data.message
            });

        } catch (error) {
            console.error("Erreur modification profil :", error);

            setMessage({
                type: "error",
                text: error.message
            });

        } finally {
            setSaving(false);
        }
    };

    // ==================================================
    // CHAMPS MOT DE PASSE
    // ==================================================

    const handlePasswordChange = (e) => {
        const { name, value } = e.target;

        setPasswordForm((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    const togglePassword = (field) => {
        setShowPasswords((previous) => ({
            ...previous,
            [field]: !previous[field]
        }));
    };

    // ==================================================
    // CHANGER LE MOT DE PASSE
    // ==================================================

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();

        try {
            setChangingPassword(true);
            setMessage({ type: "", text: "" });

            const response = await fetch(
                `${API_URL}/api/admin/profil/mot-de-passe`,
                {
                    method: "PATCH",
                    headers: getHeaders(),
                    body: JSON.stringify(passwordForm)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Impossible de modifier le mot de passe."
                );
            }

            setPasswordForm(initialPasswordForm);

            setMessage({
                type: "success",
                text: data.message
            });

        } catch (error) {
            console.error("Erreur mot de passe :", error);

            setMessage({
                type: "error",
                text: error.message
            });

        } finally {
            setChangingPassword(false);
        }
    };

    // ==================================================
    // AFFICHAGE
    // ==================================================

    const fullName = user
        ? `${user.prenom || ""} ${user.nom || ""}`.trim()
        : "Administrateur";

    const initial = fullName.charAt(0).toUpperCase() || "A";

    return (
        <div className="admin-layout">

            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <main className="admin-main">

                <AdminHeader
                    title="Mon profil"
                    onToggleSidebar={() =>
                        setSidebarOpen(!sidebarOpen)
                    }
                />

                <div className="admin-profile-page">

                    {/* BANNIÈRE */}

                    <div className="profile-banner">

                        <div className="profile-banner-content">

                            <div className="profile-banner-icon">
                                <User size={30} />
                            </div>

                            <div>
                                <h1>Mon profil</h1>
                                <p>
                                    Gérez vos informations personnelles
                                    et la sécurité de votre compte.
                                </p>
                            </div>

                        </div>

                        <div className="profile-banner-badge">
                            <ShieldCheck size={17} />
                            Espace administrateur
                        </div>

                    </div>

                    {/* MESSAGE */}

                    {message.text && (
                        <div className={`profile-alert ${message.type}`}>

                            {message.type === "success"
                                ? <CheckCircle size={19} />
                                : <AlertCircle size={19} />
                            }

                            <span>{message.text}</span>

                        </div>
                    )}

                    {loading ? (

                        <div className="profile-loading">
                            <RefreshCw className="profile-spinner" size={30} />
                            <p>Chargement de votre profil...</p>
                        </div>

                    ) : (

                        <div className="profile-grid">

                            {/* INFORMATIONS PERSONNELLES */}

                            <section className="profile-card">

                                <div className="profile-card-heading">

                                    <div className="profile-card-icon">
                                        <User size={21} />
                                    </div>

                                    <div>
                                        <h2>Informations personnelles</h2>
                                        <p>
                                            Modifiez les informations de votre compte.
                                        </p>
                                    </div>

                                </div>

                                {/* IDENTITÉ */}

                                <div className="profile-identity">

                                    <div className="profile-avatar">
                                        {initial}
                                    </div>

                                    <div>
                                        <h3>{fullName}</h3>
                                        <span>
                                            <ShieldCheck size={15} />
                                            Administrateur
                                        </span>
                                    </div>

                                </div>

                                <form onSubmit={handleSubmit}>

                                    <div className="profile-form-grid">

                                        <div className="profile-field">

                                            <label htmlFor="prenom">
                                                Prénom
                                            </label>

                                            <div className="profile-input">
                                                <User size={18} />

                                                <input
                                                    id="prenom"
                                                    name="prenom"
                                                    type="text"
                                                    value={form.prenom}
                                                    onChange={handleChange}
                                                    placeholder="Votre prénom"
                                                    required
                                                />
                                            </div>

                                        </div>

                                        <div className="profile-field">

                                            <label htmlFor="nom">
                                                Nom
                                            </label>

                                            <div className="profile-input">
                                                <User size={18} />

                                                <input
                                                    id="nom"
                                                    name="nom"
                                                    type="text"
                                                    value={form.nom}
                                                    onChange={handleChange}
                                                    placeholder="Votre nom"
                                                    required
                                                />
                                            </div>

                                        </div>

                                        <div className="profile-field">

                                            <label htmlFor="email">
                                                Adresse e-mail
                                            </label>

                                            <div className="profile-input">
                                                <Mail size={18} />

                                                <input
                                                    id="email"
                                                    name="email"
                                                    type="email"
                                                    value={form.email}
                                                    onChange={handleChange}
                                                    placeholder="Votre adresse e-mail"
                                                    required
                                                />
                                            </div>

                                        </div>

                                        <div className="profile-field">

                                            <label htmlFor="telephone">
                                                Téléphone
                                            </label>

                                            <div className="profile-input">
                                                <Phone size={18} />

                                                <input
                                                    id="telephone"
                                                    name="telephone"
                                                    type="tel"
                                                    value={form.telephone}
                                                    onChange={handleChange}
                                                    placeholder="Votre numéro de téléphone"
                                                />
                                            </div>

                                        </div>

                                    </div>

                                    <div className="profile-account-info">

                                        <div>
                                            <span>Rôle</span>
                                            <strong>Administrateur</strong>
                                        </div>

                                        <div>
                                            <span>Statut</span>
                                            <strong className="profile-status-active">
                                                {user?.statut || "actif"}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Date de création</span>
                                            <strong>
                                                <CalendarDays size={15} />
                                                {user?.created_at
                                                    ? new Date(
                                                        user.created_at
                                                    ).toLocaleDateString("fr-FR")
                                                    : "Non disponible"
                                                }
                                            </strong>
                                        </div>

                                    </div>

                                    <div className="profile-form-actions">

                                        <button
                                            type="submit"
                                            className="profile-save-button"
                                            disabled={saving}
                                        >

                                            {saving ? (
                                                <>
                                                    <RefreshCw
                                                        size={18}
                                                        className="profile-spinner"
                                                    />
                                                    Enregistrement...
                                                </>
                                            ) : (
                                                <>
                                                    <Save size={18} />
                                                    Enregistrer les modifications
                                                </>
                                            )}

                                        </button>

                                    </div>

                                </form>

                            </section>

                            {/* SÉCURITÉ */}

                            <section className="profile-card password-card">

                                <div className="profile-card-heading">

                                    <div className="profile-card-icon security-icon">
                                        <Lock size={21} />
                                    </div>

                                    <div>
                                        <h2>Sécurité du compte</h2>
                                        <p>
                                            Modifiez votre mot de passe.
                                        </p>
                                    </div>

                                </div>

                                <div className="security-information">

                                    <ShieldCheck size={23} />

                                    <div>
                                        <strong>Protégez votre compte</strong>
                                        <p>
                                            Utilisez un mot de passe personnel
                                            d'au moins 8 caractères.
                                        </p>
                                    </div>

                                </div>

                                <form onSubmit={handlePasswordSubmit}>

                                    <div className="profile-field">

                                        <label htmlFor="ancienMotDePasse">
                                            Ancien mot de passe
                                        </label>

                                        <div className="profile-input">

                                            <Lock size={18} />

                                            <input
                                                id="ancienMotDePasse"
                                                name="ancienMotDePasse"
                                                type={
                                                    showPasswords.ancien
                                                        ? "text"
                                                        : "password"
                                                }
                                                value={passwordForm.ancienMotDePasse}
                                                onChange={handlePasswordChange}
                                                placeholder="Ancien mot de passe"
                                                required
                                            />

                                            <button
                                                type="button"
                                                onClick={() => togglePassword("ancien")}
                                                aria-label="Afficher ou masquer"
                                            >
                                                {showPasswords.ancien
                                                    ? <EyeOff size={18} />
                                                    : <Eye size={18} />
                                                }
                                            </button>

                                        </div>

                                    </div>

                                    <div className="profile-field">

                                        <label htmlFor="nouveauMotDePasse">
                                            Nouveau mot de passe
                                        </label>

                                        <div className="profile-input">

                                            <Lock size={18} />

                                            <input
                                                id="nouveauMotDePasse"
                                                name="nouveauMotDePasse"
                                                type={
                                                    showPasswords.nouveau
                                                        ? "text"
                                                        : "password"
                                                }
                                                value={passwordForm.nouveauMotDePasse}
                                                onChange={handlePasswordChange}
                                                placeholder="Nouveau mot de passe"
                                                minLength={8}
                                                required
                                            />

                                            <button
                                                type="button"
                                                onClick={() => togglePassword("nouveau")}
                                                aria-label="Afficher ou masquer"
                                            >
                                                {showPasswords.nouveau
                                                    ? <EyeOff size={18} />
                                                    : <Eye size={18} />
                                                }
                                            </button>

                                        </div>

                                    </div>

                                    <div className="profile-field">

                                        <label htmlFor="confirmationMotDePasse">
                                            Confirmer le nouveau mot de passe
                                        </label>

                                        <div className="profile-input">

                                            <Lock size={18} />

                                            <input
                                                id="confirmationMotDePasse"
                                                name="confirmationMotDePasse"
                                                type={
                                                    showPasswords.confirmation
                                                        ? "text"
                                                        : "password"
                                                }
                                                value={passwordForm.confirmationMotDePasse}
                                                onChange={handlePasswordChange}
                                                placeholder="Confirmer le mot de passe"
                                                minLength={8}
                                                required
                                            />

                                            <button
                                                type="button"
                                                onClick={() => togglePassword("confirmation")}
                                                aria-label="Afficher ou masquer"
                                            >
                                                {showPasswords.confirmation
                                                    ? <EyeOff size={18} />
                                                    : <Eye size={18} />
                                                }
                                            </button>

                                        </div>

                                    </div>

                                    <button
                                        type="submit"
                                        className="profile-password-button"
                                        disabled={changingPassword}
                                    >

                                        {changingPassword ? (
                                            <>
                                                <RefreshCw
                                                    size={18}
                                                    className="profile-spinner"
                                                />
                                                Modification...
                                            </>
                                        ) : (
                                            <>
                                                <Lock size={18} />
                                                Changer mon mot de passe
                                            </>
                                        )}

                                    </button>

                                </form>

                            </section>

                        </div>

                    )}

                </div>

            </main>

        </div>
    );
}

export default AdminProfil;