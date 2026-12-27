import React from "react";
import { Trophy, CheckCircle } from "lucide-react";
import "./ProgressionBar.css";

function ProgressionBar({
    totalLecons = 0,
    leconsTerminees = 0,
}) {

    const pourcentage = totalLecons > 0
        ? Math.round((leconsTerminees / totalLecons) * 100)
        : 0;

    return (
        <div className="progression-bar-card">

            <div className="progression-bar-header">

                <div>
                    <span>Votre progression</span>
                    <strong>{pourcentage}%</strong>
                </div>

                <div className="progression-bar-icon">
                    {pourcentage === 100
                        ? <CheckCircle size={25} />
                        : <Trophy size={25} />}
                </div>

            </div>

            <div
                className="progression-bar-track"
                role="progressbar"
                aria-valuenow={pourcentage}
                aria-valuemin="0"
                aria-valuemax="100"
                aria-label="Progression de la formation"
            >
                <div
                    className="progression-bar-fill"
                    style={{ width: `${pourcentage}%` }}
                />
            </div>

            <p>
                {leconsTerminees} leçon(s) terminée(s)
                sur {totalLecons}
            </p>

        </div>
    );
}

export default ProgressionBar;