import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

import {
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowLeft,
  Loader2,
  AlertCircle,
} from "lucide-react";

import { API_URL } from "../../config/api";

import "./LoginAdmin.css";

function LoginAdmin() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();

    setError("");

    if (!email.trim() || !password) {
      setError("Veuillez remplir tous les champs.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Email ou mot de passe incorrect."
        );
      }

      if (!data.token || !data.user) {
        throw new Error(
          "Les informations reçues du serveur sont invalides."
        );
      }

      const role = String(data.user.role || "")
        .trim()
        .toLowerCase();

      if (role !== "admin") {
        throw new Error(
          "Accès refusé. Vous n'êtes pas administrateur."
        );
      }

      // Enregistrement de la session
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      // Vérification de l'enregistrement
      const savedToken = localStorage.getItem("token");
      const savedUser = localStorage.getItem("user");

      if (!savedToken || !savedUser) {
        throw new Error(
          "Impossible d'enregistrer votre session."
        );
      }

      console.log("Connexion administrateur réussie.");
      console.log("Token enregistré :", !!savedToken);
      console.log("Rôle :", role);

      // Redirection
      navigate("/admin", { replace: true });

    } catch (err) {
      console.error("Erreur LoginAdmin :", err);
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">

      <div className="admin-login-background"></div>

      <div className="admin-login-card">

        <div className="admin-login-logo">
          <div className="admin-logo-icon">B</div>
          <h1>Broslain Tech</h1>
          <p>Administration</p>
        </div>

        <div className="admin-login-heading">

          <div className="admin-security-icon">
            <ShieldCheck size={30} />
          </div>

          <h2>Connexion administrateur</h2>

          <p>
            Bienvenue dans votre espace d'administration.
          </p>

        </div>

        {error && (
          <div className="admin-login-error">
            <AlertCircle size={19} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin}>

          <div className="admin-form-group">

            <label htmlFor="admin-email">
              Adresse email
            </label>

            <div className="admin-input-wrapper">

              <Mail size={20} />

              <input
                id="admin-email"
                type="email"
                placeholder="admin@broslaintech.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />

            </div>

          </div>

          <div className="admin-form-group">

            <label htmlFor="admin-password">
              Mot de passe
            </label>

            <div className="admin-input-wrapper">

              <LockKeyhole size={20} />

              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                placeholder="Entrez votre mot de passe"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="admin-password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Afficher ou masquer le mot de passe"
              >
                {showPassword ? (
                  <EyeOff size={20} />
                ) : (
                  <Eye size={20} />
                )}
              </button>

            </div>

          </div>

          <button
            type="submit"
            className="admin-login-button"
            disabled={loading}
          >

            {loading ? (
              <>
                <Loader2
                  size={20}
                  className="admin-spinner"
                />
                Connexion en cours...
              </>
            ) : (
              <>
                <LockKeyhole size={20} />
                Se connecter
              </>
            )}

          </button>

        </form>

        <div className="admin-login-security">
          <ShieldCheck size={17} />
          <span>
            Accès réservé aux administrateurs autorisés.
          </span>
        </div>

        <Link to="/" className="admin-login-back">
          <ArrowLeft size={18} />
          Retour au site
        </Link>

      </div>

      <footer className="admin-login-footer">
        © {new Date().getFullYear()} Broslain Tech.
        Tous droits réservés.
      </footer>

    </div>
  );
}

export default LoginAdmin;