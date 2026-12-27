import { useEffect, useState } from "react";

import {
  Users,
  ShoppingCart,
  GraduationCap,
  Mail,
  FileText,
  RefreshCw,
  Download,
  CalendarDays,
  BarChart3,
  PieChart as PieIcon,
  TrendingUp,
  AlertCircle,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import "./Reports.css";

const API_URL = "http://localhost:5000/api/admin/reports";

const COLORS = [
  "#0866e9",
  "#10b981",
  "#f59e0b",
  "#9333ea",
  "#06b6d4",
];

const formatNumber = (number) =>
  Number(number || 0).toLocaleString("fr-FR");

function Reports() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [stats, setStats] = useState({
    utilisateurs: 0,
    produits: 0,
    formations: 0,
    messages: 0,
    devis: 0,
    total: 0,
  });

  const [evolution, setEvolution] = useState([]);
  const [repartition, setRepartition] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ====================================
  // CHARGER LES DONNÉES DU BACKEND
  // ====================================

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Votre session a expiré. Reconnectez-vous.");
      }

      const response = await fetch(`${API_URL}/stats`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Erreur lors du chargement des statistiques."
        );
      }

      setStats(data.statistiques || {});
      setEvolution(data.evolution || []);
      setRepartition(data.repartition || []);
    } catch (err) {
      console.error("Erreur Reports:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  // ====================================
  // EXPORT CSV
  // ====================================

  const exportCSV = () => {
    const rows = [
      ["Indicateur", "Valeur"],
      ["Utilisateurs", stats.utilisateurs],
      ["Produits", stats.produits],
      ["Formations", stats.formations],
      ["Messages", stats.messages],
      ["Devis", stats.devis],
      ["Total", stats.total],
    ];

    const csv = rows
      .map((row) => row.join(";"))
      .join("\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "rapport-broslain-tech.csv";

    link.click();

    URL.revokeObjectURL(url);
  };

  // ====================================
  // CARTES STATISTIQUES
  // ====================================

  const cards = [
    {
      title: "Utilisateurs inscrits",
      value: stats.utilisateurs,
      icon: Users,
      color: "blue",
    },
    {
      title: "Produits enregistrés",
      value: stats.produits,
      icon: ShoppingCart,
      color: "green",
    },
    {
      title: "Formations",
      value: stats.formations,
      icon: GraduationCap,
      color: "purple",
    },
    {
      title: "Messages reçus",
      value: stats.messages,
      icon: Mail,
      color: "orange",
    },
    {
      title: "Demandes de devis",
      value: stats.devis,
      icon: FileText,
      color: "cyan",
    },
  ];

  // ====================================
  // AFFICHAGE
  // ====================================

  return (
    <div className="admin-layout reports-layout">

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="admin-main reports-main">

        <AdminHeader
          title="Statistiques et Rapports"
          onToggleSidebar={() =>
            setSidebarOpen(!sidebarOpen)
          }
        />

        <div className="reports-page">

          {/* BANNIÈRE */}

          <section className="reports-banner">

            <div className="reports-banner-icon">
              <TrendingUp size={55} />
            </div>

            <div>
              <h1>Statistiques et Rapports</h1>

              <p>
                Analysez les performances de votre plateforme
                Broslain Tech.
              </p>
            </div>

            <div className="reports-banner-actions">

              <div className="reports-period">
                <CalendarDays size={20} />
                <span>12 derniers mois</span>
              </div>

              <button
                className="reports-refresh"
                onClick={fetchReports}
                disabled={loading}
              >
                <RefreshCw size={18} />
                Actualiser
              </button>

            </div>

          </section>

          {/* ERREUR */}

          {error && (
            <div className="reports-error">
              <AlertCircle size={20} />
              <span>{error}</span>
              <button onClick={fetchReports}>
                Réessayer
              </button>
            </div>
          )}

          {/* STATISTIQUES */}

          <section className="reports-stats">

            {cards.map((card, index) => {
              const Icon = card.icon;

              return (
                <div
                  className={`report-stat-card ${card.color}`}
                  key={index}
                >

                  <div className="report-stat-icon">
                    <Icon size={30} />
                  </div>

                  <div className="report-stat-content">

                    <h3>
                      {loading
                        ? "..."
                        : formatNumber(card.value)}
                    </h3>

                    <p>{card.title}</p>

                  </div>

                </div>
              );
            })}

          </section>

          {/* GRAPHIQUES */}

          <section className="reports-charts">

            {/* ÉVOLUTION */}

            <div className="report-panel">

              <div className="report-panel-header">
                <h2>
                  <BarChart3 size={21} />
                  Évolution générale
                </h2>
              </div>

              <div className="report-chart">

                {loading ? (
                  <p className="report-loading">
                    Chargement des données...
                  </p>
                ) : evolution.length === 0 ? (
                  <p className="report-empty">
                    Aucune donnée mensuelle disponible.
                  </p>
                ) : (

                  <ResponsiveContainer width="100%" height={300}>

                    <LineChart data={evolution}>

                      <CartesianGrid strokeDasharray="3 3" />

                      <XAxis dataKey="mois" />

                      <YAxis />

                      <Tooltip />

                      <Legend />

                      <Line
                        type="monotone"
                        dataKey="utilisateurs"
                        name="Utilisateurs"
                        stroke="#0866e9"
                        strokeWidth={3}
                      />

                      <Line
                        type="monotone"
                        dataKey="produits"
                        name="Produits"
                        stroke="#10b981"
                        strokeWidth={3}
                      />

                      <Line
                        type="monotone"
                        dataKey="formations"
                        name="Formations"
                        stroke="#9333ea"
                        strokeWidth={3}
                      />

                      <Line
                        type="monotone"
                        dataKey="messages"
                        name="Messages"
                        stroke="#f59e0b"
                        strokeWidth={3}
                      />

                    </LineChart>

                  </ResponsiveContainer>

                )}

              </div>

            </div>

            {/* RÉPARTITION */}

            <div className="report-panel">

              <div className="report-panel-header">
                <h2>
                  <PieIcon size={21} />
                  Répartition par service
                </h2>
              </div>

              <div className="report-chart">

                {loading ? (
                  <p className="report-loading">
                    Chargement...
                  </p>
                ) : stats.total === 0 ? (
                  <p className="report-empty">
                    Aucune donnée disponible.
                  </p>
                ) : (

                  <ResponsiveContainer width="100%" height={300}>

                    <PieChart>

                      <Pie
                        data={repartition}
                        dataKey="valeur"
                        nameKey="nom"
                        cx="50%"
                        cy="50%"
                        outerRadius={105}
                        innerRadius={55}
                        paddingAngle={3}
                        label
                      >

                        {repartition.map((entry, index) => (
                          <Cell
                            key={entry.nom}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}

                      </Pie>

                      <Tooltip
                        formatter={(value) => formatNumber(value)}
                      />

                      <Legend />

                    </PieChart>

                  </ResponsiveContainer>

                )}

              </div>

            </div>

          </section>

          {/* RAPPORTS DISPONIBLES */}

          <section className="reports-bottom">

            <div className="report-panel report-download-panel">

              <div className="report-panel-header">
                <h2>
                  <Download size={21} />
                  Rapports disponibles
                </h2>
              </div>

              <div className="report-download-content">

                <div className="report-download-info">
                  <FileText size={45} />

                  <div>
                    <h3>Rapport général</h3>
                    <p>
                      Résumé des données enregistrées
                      dans Broslain Tech.
                    </p>
                  </div>
                </div>

                <button
                  className="report-export-button"
                  onClick={exportCSV}
                  disabled={loading}
                >
                  <Download size={18} />
                  Télécharger le rapport CSV
                </button>

              </div>

            </div>

            {/* RÉSUMÉ */}

            <div className="report-panel">

              <div className="report-panel-header">
                <h2>
                  <TrendingUp size={21} />
                  Résumé de la plateforme
                </h2>
              </div>

              <div className="report-summary">

                <div>
                  <span>Utilisateurs</span>
                  <strong>{formatNumber(stats.utilisateurs)}</strong>
                </div>

                <div>
                  <span>Produits</span>
                  <strong>{formatNumber(stats.produits)}</strong>
                </div>

                <div>
                  <span>Formations</span>
                  <strong>{formatNumber(stats.formations)}</strong>
                </div>

                <div>
                  <span>Messages</span>
                  <strong>{formatNumber(stats.messages)}</strong>
                </div>

                <div>
                  <span>Devis</span>
                  <strong>{formatNumber(stats.devis)}</strong>
                </div>

                <div className="report-summary-total">
                  <span>Total des enregistrements</span>
                  <strong>{formatNumber(stats.total)}</strong>
                </div>

              </div>

            </div>

          </section>

          <footer className="reports-footer">
            © 2026 Broslain Tech. Tous droits réservés.
            <span>Sécurité | Performance | Innovation</span>
            <span>Version 1.0.0</span>
          </footer>

        </div>

      </main>

    </div>
  );
}

export default Reports;