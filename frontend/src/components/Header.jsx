import { useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";

import { useTranslation } from "../i18n/useTranslation";

import "./Header.css";

export default function Header() {
    const [menuOpen, setMenuOpen] = useState(false);

    const { settings, logoUrl, loading } = useSettings();

    const closeMenu = () => setMenuOpen(false);

    const { t, isArabic } = useTranslation();

    return (
        <header>
            <div className="topbar">
                <span>✉ broslaintech@gmail.com</span>
                <span>☎ +235 63 12 23 43</span>
                <span>📍 N'Djamena, Tchad</span>

                <div className="socials">
                    <a href="https://www.facebook.com/people/BroslainTech/61595877488054/">Facebook</a>
                    <a href="https://www.youtube.com/@BroslainTech">YouTube</a>
                    <a href="https://www.linkedin.com/in/broslain-tech-b73143391/">LinkedIn</a>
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
                    className="menu-toggle"
                    onClick={() => setMenuOpen(!menuOpen)}
                    aria-label="Ouvrir le menu"
                    aria-expanded={menuOpen}
                >
                    {menuOpen ? "✕" : "☰"}
                </button>

                <div className={`navigation ${menuOpen ? "show" : ""}`}>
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
                        <Link to="/connexion">
    {t("nav.login")}
</Link>

<Link to="/inscription">
    {t("nav.register")}
</Link>
                    </div>
                </div>
            </nav>
        </header>
    );
}