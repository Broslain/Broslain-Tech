import React, {
    createContext,
    useContext,
    useCallback,
    useEffect,
    useState
} from "react";

import { API_ORIGIN as API_URL } from "../config/api";

const SettingsContext = createContext(null);

// ========================================
// PARAMÈTRES PAR DÉFAUT
// ========================================

const DEFAULT_SETTINGS = {
    platformName: "Broslain Tech",

    slogan: "Innovation • Technologie • Avenir",

    description:
        "Une plateforme moderne pour apprendre, bosser et innover au Tchad.",

    theme: "light",

    primaryColor: "#0B63CE",

    secondaryColor: "#00C896",

    language: "fr",

    currency: "XAF",

    maintenanceMode: false,

    paymentEnabled: true
};

// ========================================
// SETTINGS PROVIDER
// ========================================

export function SettingsProvider({ children }) {

    const [settings, setSettings] = useState(DEFAULT_SETTINGS);

    const [logo, setLogo] = useState(null);

    const [loading, setLoading] = useState(true);

    // ========================================
    // APPLICATION DES PARAMÈTRES GLOBAUX
    // ========================================

    const applySettings = useCallback((newSettings) => {

        const root = document.documentElement;

        const theme = newSettings.theme || "light";

        const language = newSettings.language || "fr";

        root.dataset.theme = theme;

        root.style.setProperty(
            "--primary-color",
            newSettings.primaryColor || "#0B63CE"
        );

        root.style.setProperty(
            "--secondary-color",
            newSettings.secondaryColor || "#00C896"
        );

        root.style.setProperty(
            "--background-color",
            theme === "dark" ? "#111827" : "#ffffff"
        );

        root.style.setProperty(
            "--text-color",
            theme === "dark" ? "#f9fafb" : "#202938"
        );

        root.style.setProperty(
            "--card-background",
            theme === "dark" ? "#1f2937" : "#ffffff"
        );

        root.style.setProperty(
            "--border-color",
            theme === "dark" ? "#374151" : "#e5e7eb"
        );

        root.style.colorScheme = theme === "dark"
            ? "dark"
            : "light";

        root.lang = language;

        root.dir = language === "ar"
            ? "rtl"
            : "ltr";

    }, []);

    // ========================================
    // CHARGEMENT DES PARAMÈTRES
    // ========================================

    const loadSettings = useCallback(async () => {

        try {

            const response = await fetch(
                `${API_URL}/api/settings/public`
            );

            const data = await response.json();

            if (!response.ok || !data.success) {

                throw new Error(
                    data.message ||
                    "Impossible de charger les paramètres."
                );
            }

            const newSettings = {
                ...DEFAULT_SETTINGS,
                ...(data.settings || {})
            };

            setSettings(newSettings);

            setLogo(data.logo || null);

            applySettings(newSettings);

        } catch (error) {

            console.error(
                "Erreur chargement paramètres :",
                error
            );

            applySettings(DEFAULT_SETTINGS);

        } finally {

            setLoading(false);

        }

    }, [applySettings]);

    // ========================================
    // CHARGEMENT INITIAL
    // ========================================

    useEffect(() => {

        loadSettings();

    }, [loadSettings]);

    // ========================================
    // URL DU LOGO
    // ========================================

    const getLogoUrl = useCallback(() => {

        if (!logo) {
            return "/logo.png";
        }

        // Cloudinary ou autre URL HTTPS
        if (/^https?:\/\//i.test(logo)) {
            return logo;
        }

        // Ancien système : fichiers locaux
        const cleanLogo = logo.replace(/^\/+/, "");

        return `${API_URL}/${cleanLogo}`;

    }, [logo]);

    // ========================================
    // CONTEXT
    // ========================================

    return (

        <SettingsContext.Provider
            value={{
                settings,

                logo,

                logoUrl: getLogoUrl(),

                loading,

                refreshSettings: loadSettings,

                API_URL
            }}
        >

            {children}

        </SettingsContext.Provider>

    );

}

// ========================================
// HOOK SETTINGS
// ========================================

export function useSettings() {

    const context = useContext(SettingsContext);

    if (!context) {

        throw new Error(
            "useSettings doit être utilisé dans SettingsProvider."
        );

    }

    return context;

}