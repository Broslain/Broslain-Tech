import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import {
    LockKeyhole,
    Mail,
    Eye,
    EyeOff,
    Loader2,
    AlertCircle
} from "lucide-react";

import { API_URL } from "../config/api";

import "./Auth.css";

function Login() {
    const navigate = useNavigate();
    const location = useLocation();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const [message, setMessage] = useState(
        location.state?.message || ""
    );

    const [loading, setLoading] = useState(false);

    // ==========================================
    // CONNEXION UTILISATEUR
    // ==========================================

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage("");

        if (!email.trim() || !password) {
            setMessage("Veuillez remplir tous les champs.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(
                `${API_URL}/auth/login`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json"
                    },
                    body: JSON.stringify({
                        email: email.trim().toLowerCase(),
                        password
                    })
                }
            );

            const data = await response
                .json()
                .catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Email ou mot de passe incorrect."
                );
            }

            if (!data.token || !data.user) {
                throw new Error(
                    "Informations de connexion invalides."
                );
            }

            const role = String(data.user.role || "")
                .trim()
                .toLowerCase();

            // Cette page accepte uniquement les utilisateurs.
            if (role !== "user") {
                throw new Error(
                    "Accès réservé aux utilisateurs. Utilisez la connexion administrateur."
                );
            }

            if (data.user.statut !== "actif") {
                throw new Error(
                    "Votre compte n'est pas actif. Veuillez contacter l'administration."
                );
            }

            // ==================================
            // VÉRIFICATION DU JWT
            // ==================================

            let payload;

            try {
                const parts = data.token.split(".");

                if (parts.length !== 3) {
                    throw new Error("JWT invalide");
                }

                const base64 = parts[1]
                    .replace(/-/g, "+")
                    .replace(/_/g, "/");

                payload = JSON.parse(
                    decodeURIComponent(
                        atob(base64)
                            .split("")
                            .map(char =>
                                "%" +
                                char.charCodeAt(0)
                                    .toString(16)
                                    .padStart(2, "0")
                            )
                            .join("")
                    )
                );

            } catch {
                throw new Error("Token reçu invalide.");
            }

            if (
                String(payload.id) !== String(data.user.id) ||
                payload.role !== role ||
                !payload.jti ||
                !payload.exp ||
                payload.exp * 1000 <= Date.now()
            ) {
                throw new Error(
                    "Les informations de session ne sont pas cohérentes."
                );
            }

            // ==================================
            // ENREGISTREMENT SESSION UTILISATEUR
            // ==================================

            localStorage.setItem(
                "userToken",
                data.token
            );

            localStorage.setItem(
                "userUser",
                JSON.stringify(data.user)
            );

            console.log("Connexion utilisateur réussie.");

            // ==================================
            // REDIRECTION
            // ==================================

            navigate("/mes-formations", {
                replace: true
            });

        } catch (error) {
            console.error("Erreur connexion :", error);

            setMessage(
                error.message || "Erreur de connexion."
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
                className="auth-card"
                onSubmit={handleSubmit}
            >

                <div className="auth-logo">
                    BT
                </div>

                <h1>Bienvenue !</h1>

                <p>
                    Connectez-vous à votre compte Broslain Tech.
                </p>

                {message && (
                    <div className="auth-message">
                        <AlertCircle size={18} />
                        <span>{message}</span>
                    </div>
                )}

                <label htmlFor="email">
                    Adresse e-mail
                </label>

                <div className="auth-input-wrapper">
                    <Mail size={19} />

                    <input
                        id="email"
                        type="email"
                        placeholder="exemple@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="username"
                        required
                    />
                </div>

                <label htmlFor="password">
                    Mot de passe
                </label>

                <div className="auth-input-wrapper">
                    <LockKeyhole size={19} />

                    <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Votre mot de passe"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                    />

                    <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label="Afficher ou masquer le mot de passe"
                    >
                        {showPassword ? (
                            <EyeOff size={19} />
                        ) : (
                            <Eye size={19} />
                        )}
                    </button>
                </div>

                <button
                    type="submit"
                    disabled={loading}
                >
                    {loading ? (
                        <>
                            <Loader2 size={19} />
                            Connexion en cours...
                        </>
                    ) : (
                        "Se connecter"
                    )}
                </button>

                <div className="auth-bottom">
                    Vous n'avez pas de compte ?

                    <Link to="/inscription">
                        {" "}Créer un compte
                    </Link>
                </div>

                <div className="auth-admin-link">
                    <Link to="/admin/login">
                        Accès à l'administration
                    </Link>
                </div>

            </form>

        </main>
    );
}

export default Login;