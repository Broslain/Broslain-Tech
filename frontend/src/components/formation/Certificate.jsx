import React from "react";

import {
    Award,
    Trophy,
    ArrowRight,
    CheckCircle,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import "./Certificate.css";

function Certificate({
    totalLecons = 0,
    leconsTerminees = 0,
}) {

    const navigate = useNavigate();

    const formationTerminee =
        totalLecons > 0 &&
        leconsTerminees === totalLecons;

    if (!formationTerminee) {
        return null;
    }

    return (
        <section className="certificate-completed">

            <div className="certificate-trophy">
                <Trophy size={42} />
            </div>

            <span className="certificate-success-badge">
                <CheckCircle size={15} />
                Formation terminée
            </span>

            <h2>Félicitations !</h2>

            <p>
                Vous avez terminé toutes les leçons de cette formation.
                Votre progression est de 100%.
            </p>

            <div className="certificate-info">
                <Award size={22} />

                <div>
                    <strong>Vous pouvez consulter vos certificats</strong>
                    <span>
                        Le certificat est payant après réussite.
                        Son émission dépend de la validation du paiement.
                    </span>
                </div>
            </div>

            <button
                type="button"
                onClick={() => navigate("/mes-certificats")}
            >
                Consulter mes certificats
                <ArrowRight size={18} />
            </button>

        </section>
    );
}

export default Certificate;