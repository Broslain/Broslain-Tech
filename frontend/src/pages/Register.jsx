import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
    User,
    Mail,
    Phone,
    LockKeyhole,
    Eye,
    EyeOff,
    Loader2,
    AlertCircle,
    UserPlus
} from "lucide-react";

import { API_URL } from "../config/api";

import "./Auth.css";

function Register() {

    const navigate = useNavigate();

    const [form, setForm] = useState({
        nom: "",
        prenom: "",
        telephone: "",
        email: "",
        password: "",
        confirmPassword: ""
    });

    const [showPassword, setShowPassword] = useState(false);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    // ==========================================
    // GESTION DES CHAMPS
    // ==========================================

    const handleChange = (e) => {

        const { name, value } = e.target;

        setForm(previous => ({
            ...previous,
            [name]: value
        }));

    };

    // ==========================================
    // INSCRIPTION
    // ==========================================

    const handleSubmit = async (e) => {

        e.preventDefault();

        setMessage("");

        if (
            !form.nom.trim() ||
            !form.prenom.trim() ||
            !form.email.trim() ||
            !form.password ||
            !form.confirmPassword
        ) {

            setMessage("Veuillez remplir tous les champs obligatoires.");
            return;

        }

        if (form.password.length < 8) {

            setMessage(
                "Le mot de passe doit contenir au moins 8 caractères."
            );

            return;

        }

        if (form.password !== form.confirmPassword) {

            setMessage(
                "Les mots de passe ne correspondent pas."
            );

            return;

        }

        setLoading(true);

        try {

            const response = await fetch(
                `${API_URL}/auth/register`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json"
                    },

                    body: JSON.stringify({

                        nom: form.nom.trim(),

                        prenom: form.prenom.trim(),

                        telephone: form.telephone.trim(),

                        email: form.email.trim().toLowerCase(),

                        password: form.password

                    })
                }
            );

            const data = await response.json().catch(() => ({}));

            console.log("Réponse API :", response.status, data);

            if (!response.ok) {

                throw new Error(
                    data.message || "Inscription impossible."
                );

            }

            navigate("/connexion", {

                replace: true,

                state: {
                    message:
                        "Inscription réussie. Connectez-vous à votre compte."
                }

            });

        } catch (error) {

            console.error("Erreur inscription :", error);

            setMessage(
                error.message || "Impossible de contacter le serveur."
            );

        } finally {

            setLoading(false);

        }

    };

    // ==========================================
    // AFFICHAGE
    // ==========================================

    return (

        <main className="auth-page">

            <form
                className="auth-card register-card"
                onSubmit={handleSubmit}
            >

                {/* LOGO */}

                <div className="auth-logo">
                    BT
                </div>

                <h1>Créer un compte</h1>

                <p>
                    Rejoignez la communauté Broslain Tech.
                </p>

                {/* MESSAGE */}

                {message && (

                    <div className="auth-message">

                        <AlertCircle size={18} />

                        <span>{message}</span>

                    </div>

                )}

                {/* PRÉNOM ET NOM */}

                <div className="register-grid">

                    <div className="register-field">

                        <label htmlFor="prenom">
                            Prénom <span>*</span>
                        </label>

                        <div className="auth-input-wrapper">

                            <User size={19} />

                            <input
                                id="prenom"
                                type="text"
                                name="prenom"
                                placeholder="Votre prénom"
                                value={form.prenom}
                                onChange={handleChange}
                                autoComplete="given-name"
                                required
                            />

                        </div>

                    </div>

                    <div className="register-field">

                        <label htmlFor="nom">
                            Nom <span>*</span>
                        </label>

                        <div className="auth-input-wrapper">

                            <User size={19} />

                            <input
                                id="nom"
                                type="text"
                                name="nom"
                                placeholder="Votre nom"
                                value={form.nom}
                                onChange={handleChange}
                                autoComplete="family-name"
                                required
                            />

                        </div>

                    </div>

                </div>

                {/* TÉLÉPHONE */}

                <label htmlFor="telephone">
                    Numéro de téléphone
                </label>

                <div className="auth-input-wrapper">

                    <Phone size={19} />

                    <input
                        id="telephone"
                        type="tel"
                        name="telephone"
                        placeholder="Votre numéro de téléphone"
                        value={form.telephone}
                        onChange={handleChange}
                        autoComplete="tel"
                    />

                </div>

                {/* EMAIL */}

                <label htmlFor="email">
                    Adresse e-mail <span>*</span>
                </label>

                <div className="auth-input-wrapper">

                    <Mail size={19} />

                    <input
                        id="email"
                        type="email"
                        name="email"
                        placeholder="exemple@email.com"
                        value={form.email}
                        onChange={handleChange}
                        autoComplete="email"
                        required
                    />

                </div>

                {/* MOT DE PASSE */}

                <label htmlFor="password">
                    Mot de passe <span>*</span>
                </label>

                <div className="auth-input-wrapper">

                    <LockKeyhole size={19} />

                    <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        name="password"
                        placeholder="8 caractères minimum"
                        value={form.password}
                        onChange={handleChange}
                        autoComplete="new-password"
                        minLength={8}
                        required
                    />

                    <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={
                            showPassword
                                ? "Masquer le mot de passe"
                                : "Afficher le mot de passe"
                        }
                    >

                        {showPassword ? (
                            <EyeOff size={19} />
                        ) : (
                            <Eye size={19} />
                        )}

                    </button>

                </div>

                {/* CONFIRMATION */}

                <label htmlFor="confirmPassword">
                    Confirmer le mot de passe <span>*</span>
                </label>

                <div className="auth-input-wrapper">

                    <LockKeyhole size={19} />

                    <input
                        id="confirmPassword"
                        type={showPassword ? "text" : "password"}
                        name="confirmPassword"
                        placeholder="Confirmez votre mot de passe"
                        value={form.confirmPassword}
                        onChange={handleChange}
                        autoComplete="new-password"
                        minLength={8}
                        required
                    />

                </div>

                {/* AFFICHER MOT DE PASSE */}

                <label className="register-show-password">

                    <input
                        type="checkbox"
                        checked={showPassword}
                        onChange={(e) =>
                            setShowPassword(e.target.checked)
                        }
                    />

                    Afficher les mots de passe

                </label>

                {/* BOUTON */}

                <button
                    type="submit"
                    disabled={loading}
                >

                    {loading ? (

                        <>
                            <Loader2 size={19} className="auth-spinner" />
                            Inscription en cours...
                        </>

                    ) : (

                        <>
                            <UserPlus size={19} />
                            Créer mon compte
                        </>

                    )}

                </button>

                {/* CONNEXION */}

                <div className="auth-bottom">

                    Vous avez déjà un compte ?

                    <Link to="/connexion">
                        {" "}Se connecter
                    </Link>

                </div>

            </form>

        </main>

    );

}

export default Register;