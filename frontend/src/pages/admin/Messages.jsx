import { useEffect, useCallback, useState } from "react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";
import StatCard from "../../components/admin/StatCard";

import {
  Mail,
  CheckCircle,
  Clock,
  Trash2,
  Eye,
  Search,
  RefreshCw,
  CalendarDays,
  MessageCircle,
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";

import { API_ORIGIN as API_URL } from "../../config/api";

import "./Messages.css";

const ITEMS_PER_PAGE = 8;

function Messages() {
  const [messages, setMessages] = useState([]);

  const [stats, setStats] = useState({
    total: 0,
    lus: 0,
    non_lus: 0,
    traites: 0,
  });

  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
  });

  const [recherche, setRecherche] = useState("");
  const [statut, setStatut] = useState("");
  const [sujet, setSujet] = useState("");
  const [debut, setDebut] = useState("");
  const [fin, setFin] = useState("");

  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [selectedMessage, setSelectedMessage] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // AUTHENTIFICATION
  const getHeaders = () => {
    const token = localStorage.getItem("adminToken");

    if (!token) {
      throw new Error("Session expirée. Veuillez vous reconnecter.");
    }

    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  };

  // TRAITEMENT DES RÉPONSES
  const handleResponse = async (response) => {
    const data = await response.json().catch(() => ({}));

    if (response.status === 401 || response.status === 403) {
      throw new Error(
        data.message ||
          "Accès refusé. Vérifiez votre connexion administrateur."
      );
    }

    if (!response.ok) {
      throw new Error(data.message || "Une erreur est survenue.");
    }

    return data;
  };

  // RÉCUPÉRER LES MESSAGES
  const fetchMessages = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (recherche) params.set("recherche", recherche);
      if (statut) params.set("statut", statut);
      if (sujet) params.set("sujet", sujet);
      if (debut) params.set("debut", debut);
      if (fin) params.set("fin", fin);

      params.set("page", String(page));
      params.set("limit", String(ITEMS_PER_PAGE));

      const response = await fetch(
        `${API_URL}/api/contact?${params.toString()}`,
        {
          method: "GET",
          headers: getHeaders(),
        }
      );

      const data = await handleResponse(response);

      // Le contrôleur contact doit renvoyer { contacts: [...] }
      const liste = data.contacts || data.messages || [];

      setMessages(liste);

      setStats({
        total: Number(data.stats?.total || liste.length),
        lus: Number(data.stats?.lus || 0),
        non_lus: Number(data.stats?.non_lus || 0),
        traites: Number(data.stats?.traites || 0),
      });

      setPagination({
        page: Number(data.pagination?.page || page),
        pages: Math.max(1, Number(data.pagination?.pages || 1)),
        total: Number(data.pagination?.total ?? liste.length),
      });
    } catch (err) {
      console.error("Erreur messages :", err);
      setError(err.message);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, [recherche, statut, sujet, debut, fin, page]);

  useEffect(() => {
    const timer = setTimeout(fetchMessages, 300);
    return () => clearTimeout(timer);
  }, [fetchMessages]);

  // MODIFIER LE STATUT
  const updateStatus = async (id, newStatus) => {
    try {
      const response = await fetch(`${API_URL}/api/contact/${id}/statut`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({ statut: newStatus }),
      });

      await handleResponse(response);

      setSelectedMessage((previous) =>
        previous?.id === id
          ? { ...previous, statut: newStatus }
          : previous
      );

      await fetchMessages();
    } catch (err) {
      console.error(err);
      alert(err.message);
    }
  };

  // SUPPRIMER UN MESSAGE
  const deleteMessage = async (id) => {
    if (!window.confirm("Voulez-vous vraiment supprimer ce message ?")) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/contact/${id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });

      await handleResponse(response);

      setSelectedMessage(null);
      await fetchMessages();

      alert("Message supprimé avec succès.");
    } catch (err) {
      console.error(err);
      alert(err.message);
    }
  };

  // AFFICHER LES DÉTAILS
  const openMessage = async (message) => {
    try {
      const response = await fetch(`${API_URL}/api/contact/${message.id}`, {
        method: "GET",
        headers: getHeaders(),
      });

      const data = await handleResponse(response);

      const contact = data.contact || data.message || data;

      setSelectedMessage(contact);

      if (contact.statut === "non_lu") {
        await updateStatus(contact.id, "lu");
      }
    } catch (err) {
      console.error(err);
      alert(err.message);
    }
  };

  // RÉINITIALISER LES FILTRES
  const resetFilters = () => {
    setRecherche("");
    setStatut("");
    setSujet("");
    setDebut("");
    setFin("");
    setPage(1);
  };

  // FORMATAGE DATE
  const formatDate = (date) => {
    if (!date) return "-";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "-";

    return parsedDate.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // STATUT
  const getStatusLabel = (value) => {
    const labels = {
      non_lu: "Non lu",
      lu: "Lu",
      traite: "Traité",
    };

    return labels[value] || value || "Non lu";
  };

  const getStatusClass = (value) => {
    const classes = {
      non_lu: "status-unread",
      lu: "status-read",
      traite: "status-done",
    };

    return classes[value] || "status-unread";
  };

  // PAGINATION
  const getPaginationNumbers = () => {
    const totalPages = Math.max(1, pagination.pages);
    const start = Math.max(1, Math.min(page - 2, totalPages - 4));
    const end = Math.min(totalPages, start + 4);

    return Array.from(
      { length: end - start + 1 },
      (_, index) => start + index
    );
  };

  return (
    <div className="admin-layout">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        messagesCount={stats.non_lus}
      />

      <main className="admin-main">
        <AdminHeader
          title="Messages de contact"
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          notificationCount={stats.non_lus}
        />

        <div className="messages-page">
          <section className="messages-banner">
            <div className="messages-banner-icon">
              <Mail size={48} />
            </div>

            <div>
              <h1>Messages de contact</h1>
              <p>
                Consultez et gérez les messages reçus depuis votre site web.
              </p>
            </div>

            <div className="messages-banner-decoration">
              <Mail size={90} />
              <MessageCircle size={55} />
            </div>
          </section>

          {error && (
            <div className="messages-error">
              <AlertCircle size={19} />
              <span>{error}</span>
              <button onClick={fetchMessages}>Réessayer</button>
            </div>
          )}

          <section className="messages-stats">
            <StatCard
              title="Total des messages"
              value={stats.total}
              icon={Mail}
              color="blue"
              description="Messages reçus"
              loading={loading}
              link="/admin/messages"
            />

            <StatCard
              title="Messages lus"
              value={stats.lus}
              icon={CheckCircle}
              color="green"
              description="Messages consultés"
              loading={loading}
            />

            <StatCard
              title="Messages non lus"
              value={stats.non_lus}
              icon={Clock}
              color="orange"
              description="En attente de lecture"
              loading={loading}
            />

            <StatCard
              title="Messages traités"
              value={stats.traites}
              icon={MessageCircle}
              color="purple"
              description="Messages terminés"
              loading={loading}
            />
          </section>

          <section className="messages-toolbar">
            <select
              value={statut}
              onChange={(e) => {
                setStatut(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tous les statuts</option>
              <option value="non_lu">Non lus</option>
              <option value="lu">Lus</option>
              <option value="traite">Traités</option>
            </select>

            <select
              value={sujet}
              onChange={(e) => {
                setSujet(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tous les sujets</option>
              <option value="Développement Web">Développement Web</option>
              <option value="Formations">Formations</option>
              <option value="Produits">Produits</option>
              <option value="Assistance technique">
                Assistance technique
              </option>
              <option value="Partenariat">Partenariat</option>
              <option value="Autre demande">Autre demande</option>
            </select>

            <div className="date-filter">
              <CalendarDays size={18} />

              <input
                type="date"
                value={debut}
                onChange={(e) => {
                  setDebut(e.target.value);
                  setPage(1);
                }}
              />

              <span>au</span>

              <input
                type="date"
                value={fin}
                onChange={(e) => {
                  setFin(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <div className="messages-search">
              <Search size={19} />

              <input
                type="search"
                placeholder="Rechercher un message..."
                value={recherche}
                onChange={(e) => {
                  setRecherche(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <button
              className="refresh-button"
              onClick={fetchMessages}
              disabled={loading}
            >
              <RefreshCw
                size={17}
                className={loading ? "refresh-spin" : ""}
              />
              Rafraîchir
            </button>

            <button className="reset-button" onClick={resetFilters}>
              Réinitialiser
            </button>
          </section>

          <section className="messages-table-card">
            <div className="messages-table-scroll">
              <table className="messages-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Nom</th>
                    <th>Email</th>
                    <th>Téléphone</th>
                    <th>Sujet</th>
                    <th>Message</th>
                    <th>Statut</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan="9" className="table-empty">
                        Chargement des messages...
                      </td>
                    </tr>
                  )}

                  {!loading && messages.length === 0 && (
                    <tr>
                      <td colSpan="9" className="table-empty">
                        Aucun message trouvé.
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    messages.map((message, index) => (
                      <tr key={message.id}>
                        <td>{(page - 1) * ITEMS_PER_PAGE + index + 1}</td>

                        <td className="message-name">{message.nom}</td>
                        <td>{message.email}</td>
                        <td>{message.telephone || "-"}</td>

                        <td>
                          <span className="subject-badge">
                            {message.sujet}
                          </span>
                        </td>

                        <td className="message-preview">
                          {message.message?.length > 35
                            ? `${message.message.slice(0, 35)}...`
                            : message.message}
                        </td>

                        <td>
                          <span
                            className={`status-badge ${getStatusClass(
                              message.statut
                            )}`}
                          >
                            {getStatusLabel(message.statut)}
                          </span>
                        </td>

                        <td>{formatDate(message.created_at)}</td>

                        <td>
                          <div className="message-actions">
                            <button
                              className="action-view"
                              title="Voir le message"
                              onClick={() => openMessage(message)}
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              className="action-read"
                              title="Marquer comme lu"
                              onClick={() => updateStatus(message.id, "lu")}
                            >
                              <CheckCircle size={17} />
                            </button>

                            <button
                              className="action-delete"
                              title="Supprimer"
                              onClick={() => deleteMessage(message.id)}
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div className="messages-pagination">
              <span>
                Affichage de{" "}
                {messages.length ? (page - 1) * ITEMS_PER_PAGE + 1 : 0}
                {" "}à{" "}
                {(page - 1) * ITEMS_PER_PAGE + messages.length}
                {" "}sur {pagination.total} messages
              </span>

              <div className="pagination-buttons">
                <button
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((prev) => prev - 1)}
                >
                  <ChevronLeft size={18} />
                </button>

                {getPaginationNumbers().map((number) => (
                  <button
                    key={number}
                    className={page === number ? "active" : ""}
                    onClick={() => setPage(number)}
                    disabled={loading}
                  >
                    {number}
                  </button>
                ))}

                <button
                  disabled={page >= pagination.pages || loading}
                  onClick={() => setPage((prev) => prev + 1)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {selectedMessage && (
        <div
          className="message-modal-overlay"
          onClick={() => setSelectedMessage(null)}
        >
          <div
            className="message-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="message-modal-header">
              <div>
                <Mail size={25} />
                <h2>Détails du message</h2>
              </div>

              <button onClick={() => setSelectedMessage(null)}>
                <X size={23} />
              </button>
            </div>

            <div className="message-modal-body">
              <div className="detail-grid">
                <div>
                  <label>Nom</label>
                  <p>{selectedMessage.nom}</p>
                </div>

                <div>
                  <label>Email</label>
                  <p>{selectedMessage.email}</p>
                </div>

                <div>
                  <label>Téléphone</label>
                  <p>{selectedMessage.telephone || "-"}</p>
                </div>

                <div>
                  <label>Sujet</label>
                  <p>{selectedMessage.sujet}</p>
                </div>

                <div>
                  <label>Date de réception</label>
                  <p>{formatDate(selectedMessage.created_at)}</p>
                </div>

                <div>
                  <label>Statut</label>
                  <p>{getStatusLabel(selectedMessage.statut)}</p>
                </div>
              </div>

              <div className="detail-message">
                <label>Message complet</label>
                <p>{selectedMessage.message}</p>
              </div>
            </div>

            <div className="message-modal-footer">
              <button
                className="modal-close-button"
                onClick={() => setSelectedMessage(null)}
              >
                Fermer
              </button>

              <button
                className="modal-done-button"
                onClick={() => updateStatus(selectedMessage.id, "traite")}
              >
                <CheckCircle size={17} />
                Marquer comme traité
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Messages;

