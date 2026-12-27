import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, TrendingUp, TrendingDown } from "lucide-react";

import "./StatCard.css";

function StatCard({
  title = "Statistique",
  value = 0,
  icon: Icon,
  color = "blue",
  link = "#",
  evolution,
  description,
  loading = false
}) {
  const isPositive = Number(evolution) >= 0;

  return (
    <Link
      to={link}
      className={`stat-card-component ${color}`}
    >

      {/* ICÔNE */}

      <div className="stat-card-icon">
        {Icon && <Icon size={32} strokeWidth={2} />}
      </div>

      {/* INFORMATIONS */}

      <div className="stat-card-content">

        <p className="stat-card-title">
          {title}
        </p>

        <h2 className="stat-card-value">
          {loading
            ? "..."
            : Number(value || 0).toLocaleString("fr-FR")}
        </h2>

        {/* ÉVOLUTION */}

        {evolution !== undefined && evolution !== null && (
          <div
            className={`stat-card-evolution ${
              isPositive ? "positive" : "negative"
            }`}
          >
            {isPositive ? (
              <TrendingUp size={15} />
            ) : (
              <TrendingDown size={15} />
            )}

            <span>
              {isPositive ? "+" : ""}
              {evolution}%
            </span>

            <small>vs période précédente</small>
          </div>
        )}

        {/* DESCRIPTION */}

        {description && (
          <p className="stat-card-description">
            {description}
          </p>
        )}

        {/* LIEN */}

        <div className="stat-card-link">
          <span>Voir tout</span>
          <ArrowRight size={16} />
        </div>

      </div>

    </Link>
  );
}

export default StatCard;