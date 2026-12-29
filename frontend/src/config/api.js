// ======================================================
// BROSLAIN TECH — CONFIGURATION CENTRALE DE L'API
// ======================================================

const API_BASE_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

export const API_URL = `${API_BASE_URL}/api`;

export const API_ORIGIN = API_BASE_URL;

// Construction des URL API
export function apiUrl(path = "") {
    const cleanPath = path.replace(/^\/+/, "");
    return cleanPath
        ? `${API_URL}/${cleanPath}`
        : API_URL;
}

// Construction des URL des images et fichiers
export function fileUrl(path) {
    if (!path) return "";

    if (/^https?:\/\//i.test(path)) {
        return path;
    }

    return `${API_ORIGIN}/${path.replace(/^\/+/, "")}`;
}

export default API_URL;