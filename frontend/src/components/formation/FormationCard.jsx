import React from "react";
import { GraduationCap, CheckCircle, BookOpen } from "lucide-react";
import "./FormationCard.css";

function FormationCard({
    formation,
    totalLecons = 0,
    leconsTerminees = 0,
}) {
    if (!formation) return null;

    const pourcentage = totalLecons > 0
        ? Math.round((leconsTerminees / totalLecons) * 100)
        : 0;

    return (
        <section className="formation-card">

            <div className="formation-card-content">

                <span className="formation-card-category">
                    {formation.categorie || "Formation"}
                </span>

                <h1>
                    {formation.nom || formation.titre || "Ma formation"}
                </h1>

                <p>
                    {formation.description ||
                        "Développez vos compétences grâce à cette formation."}
                </p>

                <div className="formation-card-infos">

                    <span>
                        <BookOpen size={17} />
                        {totalLecons} leçon(s)
                    </span>

                    <span>
                        <CheckCircle size={17} />
                        {leconsTerminees} terminée(s)
                    </span>

                    <span className="formation-card-free">
                        <GraduationCap size={17} />
                        Formation gratuite
                    </span>

                </div>

            </div>

            <div className="formation-card-progress">

                <div className="formation-card-progress-header">
                    <span>Votre progression</span>
                    <strong>{pourcentage}%</strong>
                </div>

                <div className="formation-card-track">
                    <div
                        className="formation-card-fill"
                        style={{ width: `${pourcentage}%` }}
                    />
                </div>

                <small>
                    {leconsTerminees} leçon(s) terminée(s) sur {totalLecons}
                </small>

            </div>

        </section>
    );
}

export default FormationCard;