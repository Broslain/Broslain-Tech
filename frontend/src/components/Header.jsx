import { useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { useTranslation } from "../i18n/useTranslation";

import "./Header.css";

export default function Header() {
    const [menuOpen, setMenuOpen] = useState(false);

    const { settings, logoUrl, loading } = useSettings();
    const { t } = useTranslation();

    const closeMenu = () => {
        setMenuOpen(false);
    };

    const toggleMenu = () => {
        setMenuOpen((previous) => !previous);
    };

    return (
        <header>
            <div className="topbar">
                <span>✉ broslaintech@gmail.com</span>
                <span>☎ +235 63 12 23 43</span>
                <span>📍 N'Djamena, Tchad</span>

                <div className="socials">
                    <a href="https://www.facebook.com/people/BroslainTech/61595877488054/">
                        Facebook
                    </a>
                    <a href="https://www.youtube.com/@BroslainTech">
                        YouTube
                    </a>
                    <a href="https://www.linkedin.com/in/broslain-tech-b73143391/">
                        LinkedIn
                    </a>
                </div>
            </div>

            <nav className="navbar">
                <Link
                    to="/"
                    className="brand"
                    onClick={closeMenu}
                >
                    {!loading && (
                        <>
                            <img
                                src={logoUrl}
                                alt={settings.platformName}
                                className="brand-logo"
                            />

                            <span>
                                <strong>{settings.platformName}</strong>
                                <small>{settings.slogan}</small>
                            </span>
                        </>
                    )}
                </Link>

                <button
                    type="button"
                    className="menu-toggle"
                    onClick={toggleMenu}
                    aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
                    aria-expanded={menuOpen}
                    aria-controls="main-navigation"
                >
                    {menuOpen ? "✕" : "☰"}
                </button>

                <div
                    id="main-navigation"
                    className={`navigation ${menuOpen ? "show" : ""}`}
                >
                    <div className="nav-links">
                        <Link to="/" onClick={closeMenu}>
                            {t("nav.home")}
                        </Link>

                        <Link to="/services" onClick={closeMenu}>
                            {t("nav.services")}
                        </Link>

                        <Link to="/produits" onClick={closeMenu}>
                            {t("nav.products")}
                        </Link>

                        <Link to="/formations" onClick={closeMenu}>
                            {t("nav.formations")}
                        </Link>

                        <Link to="/apropos" onClick={closeMenu}>
                            {t("nav.about")}
                        </Link>

                        <Link to="/blog" onClick={closeMenu}>
                            {t("nav.blog")}
                        </Link>

                        <Link to="/contact" onClick={closeMenu}>
                            {t("nav.contact")}
                        </Link>
                    </div>

                    <div className="nav-actions">
                        <Link to="/connexion" onClick={closeMenu}>
                            {t("nav.login")}
                        </Link>

                        <Link to="/inscription" onClick={closeMenu}>
                            {t("nav.register")}
                        </Link>
                    </div>
                </div>
            </nav>
        </header>
    );
}