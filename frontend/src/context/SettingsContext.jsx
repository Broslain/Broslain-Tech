import React, {
    createContext,
    useContext,
    useCallback,
    useEffect,
    useState
} from "react";

const SettingsContext = createContext(null);

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

const DEFAULT_SETTINGS = {
    platformName: "Broslain Tech",
    slogan: "Innovation • Technologie • Avenir",
    description: "Une plateforme moderne pour apprendre, bosser et innover au Tchad.",

    theme: "light",

    primaryColor: "#0B63CE",
    secondaryColor: "#00C896",

    language: "fr",
    currency: "XAF",

    maintenanceMode: false,
    paymentEnabled: true
};

export function SettingsProvider({ children }) {
    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [logo, setLogo] = useState(null);
    const [loading, setLoading] = useState(true);

    // APPLICATION DES PARAMÈTRES GLOBAUX
    const applySettings = useCallback((newSettings) => {
        const root = document.documentElement;

        root.dataset.theme = newSettings.theme || "light";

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
            newSettings.theme === "dark" ? "#111827" : "#ffffff"
        );

        root.style.setProperty(
            "--text-color",
            newSettings.theme === "dark" ? "#f9fafb" : "#202938"
        );

        root.style.setProperty(
            "--card-background",
            newSettings.theme === "dark" ? "#1f2937" : "#ffffff"
        );

        root.style.setProperty(
            "--border-color",
            newSettings.theme === "dark" ? "#374151" : "#e5e7eb"
        );

        root.style.colorScheme =
            newSettings.theme === "dark" ? "dark" : "light";

        root.lang = newSettings.language || "fr";

        root.dir = newSettings.language === "ar" ? "rtl" : "ltr";
    }, []);

    // CHARGEMENT DES PARAMÈTRES
    const loadSettings = useCallback(async () => {
        try {
            const response = await fetch(
                `${API_URL}/api/settings/public`
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Impossible de charger les paramètres."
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
            console.error("Erreur chargement paramètres :", error);

            applySettings(DEFAULT_SETTINGS);
        } finally {
            setLoading(false);
        }
    }, [applySettings]);

    useEffect(() => {
        loadSettings();
    }, [loadSettings]);

    // URL DU LOGO
    const getLogoUrl = () => {
        if (!logo) return "/logo.png";

        if (/^https?:\/\//i.test(logo)) {
            return logo;
        }

        return `${API_URL}/${logo.replace(/^\/+/, "")}`;
    };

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

export function useSettings() {
    const context = useContext(SettingsContext);

    if (!context) {
        throw new Error(
            "useSettings doit être utilisé dans SettingsProvider."
        );
    }

    return context;
}