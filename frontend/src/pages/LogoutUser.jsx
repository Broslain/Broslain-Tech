import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { apiUrl } from "../config/api";

export default function LogoutUser() {
    const navigate = useNavigate();

    useEffect(() => {
        let actif = true;

        const logout = async () => {
            const token =
                localStorage.getItem("userToken") ||
                sessionStorage.getItem("userToken");

            try {
                if (token) {
                    await fetch(apiUrl("auth/logout"), {
                        method: "POST",
                        headers: {
                            Authorization: `Bearer ${token}`,
                            "Content-Type": "application/json",
                        },
                    });
                }
            } catch (error) {
                console.error(
                    "Erreur déconnexion apprenant :",
                    error
                );
            } finally {
                localStorage.removeItem("userToken");
                localStorage.removeItem("userUser");
                localStorage.removeItem("utilisateur");

                sessionStorage.removeItem("userToken");
                sessionStorage.removeItem("userUser");
                sessionStorage.removeItem("utilisateur");

                if (actif) {
                    navigate("/connexion", {
                        replace: true,
                    });
                }
            }
        };

        logout();

        return () => {
            actif = false;
        };
    }, [navigate]);

    return (
        <div className="logout-loading">
            <p>Déconnexion en cours...</p>
        </div>
    );
}