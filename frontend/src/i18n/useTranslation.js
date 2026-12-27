import { useSettings } from "../context/SettingsContext";
import translations from "./translations";

export function useTranslation() {
    const { settings } = useSettings();

    const language = settings?.language === "ar" ? "ar" : "fr";

    const t = (key) => {
        const keys = key.split(".");

        let value = translations[language];

        for (const part of keys) {
            value = value?.[part];
        }

        if (value === undefined || value === null) {
            console.warn(`Traduction manquante : ${key}`);
            return key;
        }

        return value;
    };

    return {
        t,
        language,
        isArabic: language === "ar",
        direction: language === "ar" ? "rtl" : "ltr"
    };
}