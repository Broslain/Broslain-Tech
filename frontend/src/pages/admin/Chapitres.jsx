import React, { useCallback, useEffect, useState } from "react";

import {
    BookOpen,
    GraduationCap,
    Layers,
    Video,
    FileText,
    Link as LinkIcon,
    Plus,
    Search,
    RefreshCw,
    Pencil,
    Trash2,
    ChevronDown,
    ChevronRight,
    X,
    Save,
    Clock,
    AlertCircle,
    CheckCircle,
    Book,
    ListVideo,
    Upload,
    Download,
    File
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";

import "./Chapitres.css";

const API_URL = "http://localhost:5000/api";
const UPLOAD_URL = "http://localhost:5000";

const getToken = () => localStorage.getItem("token");

const getHeaders = () => ({
    Authorization: `Bearer ${getToken()}`
});

const getJsonHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`
});

function Chapitres() {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [formations, setFormations] = useState([]);
    const [formationId, setFormationId] = useState("");

    const [chapitres, setChapitres] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [expandedChapters, setExpandedChapters] = useState({});

    const [chapterModal, setChapterModal] = useState(false);
    const [lessonModal, setLessonModal] = useState(false);

    const [editingChapter, setEditingChapter] = useState(null);
    const [editingLesson, setEditingLesson] = useState(null);

    const [selectedChapter, setSelectedChapter] = useState(null);

    // Fichier PDF sélectionné depuis l'ordinateur
    const [pdfFile, setPdfFile] = useState(null);

    const initialChapter = {
        titre: "",
        description: "",
        ordre: 1,
        statut: "publie"
    };

    const initialLesson = {
        titre: "",
        description: "",
        type_contenu: "video",
        url_video: "",
        fichier_pdf: "",
        contenu: "",
        duree_minutes: 0,
        ordre: 1,
        statut: "publie"
    };

    const [chapterForm, setChapterForm] = useState(initialChapter);
    const [lessonForm, setLessonForm] = useState(initialLesson);

    // =====================================
    // MESSAGES
    // =====================================

    const showMessage = (message, type = "success") => {
        if (type === "error") {
            setError(message);
            setSuccess("");
        } else {
            setSuccess(message);
            setError("");
        }

        window.setTimeout(() => {
            setError("");
            setSuccess("");
        }, 4000);
    };

    // =====================================
    // RÉPONSE API
    // =====================================

    const handleResponse = async (response) => {
        let data = {};

        try {
            data = await response.json();
        } catch {
            throw new Error("Réponse invalide du serveur.");
        }

        if (response.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");

            window.location.href = "/connexion";

            throw new Error("Votre session a expiré.");
        }

        if (response.status === 403) {
            throw new Error("Accès réservé aux administrateurs.");
        }

        if (!response.ok || data.success === false) {
            throw new Error(data.message || "Une erreur est survenue.");
        }

        return data;
    };

    // =====================================
    // CHARGEMENT DES FORMATIONS
    // =====================================

    const fetchFormations = useCallback(async () => {
        try {
            const response = await fetch(
                `${API_URL}/formations?limit=100`,
                {
                    headers: getHeaders()
                }
            );

            const data = await handleResponse(response);

            const list = Array.isArray(data)
                ? data
                : data.formations || [];

            setFormations(list);

            if (list.length > 0) {
                setFormationId((previous) => {
                    if (
                        previous &&
                        list.some((formation) =>
                            String(formation.id) === String(previous)
                        )
                    ) {
                        return previous;
                    }

                    return String(list[0].id);
                });
            } else {
                setFormationId("");
            }
        } catch (err) {
            showMessage(err.message, "error");
        }
    }, []);

    // =====================================
    // CHARGEMENT CHAPITRES ET LEÇONS
    // =====================================

    const fetchChapitres = useCallback(async () => {
        if (!formationId) {
            setChapitres([]);
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(
                `${API_URL}/chapitres?formation_id=${formationId}`,
                {
                    headers: getHeaders()
                }
            );

            const data = await handleResponse(response);

            const list = data.chapitres || [];

            const chaptersWithLessons = await Promise.all(
                list.map(async (chapter) => {
                    const lessonResponse = await fetch(
                        `${API_URL}/lecons?chapitre_id=${chapter.id}`,
                        {
                            headers: getHeaders()
                        }
                    );

                    const lessonData = await handleResponse(lessonResponse);

                    return {
                        ...chapter,
                        lecons: lessonData.lecons || []
                    };
                })
            );

            setChapitres(chaptersWithLessons);
        } catch (err) {
            showMessage(err.message, "error");
        } finally {
            setLoading(false);
        }
    }, [formationId]);

    useEffect(() => {
        fetchFormations();
    }, [fetchFormations]);

    useEffect(() => {
        fetchChapitres();
    }, [fetchChapitres]);

    // =====================================
    // STATISTIQUES
    // =====================================

    const totalChapitres = chapitres.length;

    const totalLecons = chapitres.reduce(
        (total, chapter) =>
            total + (chapter.lecons?.length || 0),
        0
    );

    const publishedChapters = chapitres.filter(
        (chapter) => chapter.statut === "publie"
    ).length;

    const totalVideos = chapitres.reduce(
        (total, chapter) =>
            total +
            (chapter.lecons || []).filter(
                (lesson) => lesson.type_contenu === "video"
            ).length,
        0
    );

    // =====================================
    // RECHERCHE
    // =====================================

    const filteredChapitres = chapitres.filter((chapter) => {
        const value = search.toLowerCase();

        return (
            (chapter.titre || "").toLowerCase().includes(value) ||
            (chapter.description || "").toLowerCase().includes(value)
        );
    });

    // =====================================
    // EXPANSION CHAPITRES
    // =====================================

    const toggleChapter = (id) => {
        setExpandedChapters((previous) => ({
            ...previous,
            [id]: !previous[id]
        }));
    };

    // =====================================
    // FORMULAIRE CHAPITRE
    // =====================================

    const openChapterModal = (chapter = null) => {
        setEditingChapter(chapter);

        if (chapter) {
            setChapterForm({
                titre: chapter.titre || "",
                description: chapter.description || "",
                ordre: chapter.ordre || 1,
                statut: chapter.statut || "publie"
            });
        } else {
            setChapterForm({
                ...initialChapter,
                ordre: chapitres.length + 1
            });
        }

        setChapterModal(true);
    };

    const saveChapter = async (e) => {
        e.preventDefault();

        if (!formationId) {
            showMessage("Veuillez sélectionner une formation.", "error");
            return;
        }

        if (!chapterForm.titre.trim()) {
            showMessage("Le titre du chapitre est obligatoire.", "error");
            return;
        }

        setSaving(true);

        try {
            const editing = Boolean(editingChapter);

            const url = editing
                ? `${API_URL}/chapitres/${editingChapter.id}`
                : `${API_URL}/chapitres`;

            const response = await fetch(url, {
                method: editing ? "PUT" : "POST",
                headers: getJsonHeaders(),
                body: JSON.stringify({
                    ...chapterForm,
                    formation_id: formationId
                })
            });

            await handleResponse(response);

            setChapterModal(false);
            setEditingChapter(null);

            await fetchChapitres();

            showMessage(
                editing
                    ? "Chapitre modifié avec succès."
                    : "Chapitre ajouté avec succès."
            );
        } catch (err) {
            showMessage(err.message, "error");
        } finally {
            setSaving(false);
        }
    };

    // =====================================
    // SUPPRESSION CHAPITRE
    // =====================================

    const deleteChapter = async (chapter) => {
        const confirmation = window.confirm(
            `Supprimer le chapitre "${chapter.titre}" et toutes ses leçons ?`
        );

        if (!confirmation) return;

        try {
            const response = await fetch(
                `${API_URL}/chapitres/${chapter.id}`,
                {
                    method: "DELETE",
                    headers: getHeaders()
                }
            );

            await handleResponse(response);

            await fetchChapitres();

            showMessage("Chapitre supprimé avec succès.");
        } catch (err) {
            showMessage(err.message, "error");
        }
    };

    // =====================================
    // FORMULAIRE LEÇON
    // =====================================

    const openLessonModal = (chapter, lesson = null) => {
        setSelectedChapter(chapter);
        setEditingLesson(lesson);
        setPdfFile(null);

        if (lesson) {
            setLessonForm({
                titre: lesson.titre || "",
                description: lesson.description || "",
                type_contenu: lesson.type_contenu || "video",
                url_video: lesson.url_video || "",
                fichier_pdf: lesson.fichier_pdf || "",
                contenu: lesson.contenu || "",
                duree_minutes: lesson.duree_minutes || 0,
                ordre: lesson.ordre || 1,
                statut: lesson.statut || "publie"
            });
        } else {
            setLessonForm({
                ...initialLesson,
                ordre: (chapter.lecons?.length || 0) + 1
            });
        }

        setLessonModal(true);
    };

    // =====================================
    // SÉLECTION DU PDF
    // =====================================

    const handlePdfChange = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        if (
            file.type !== "application/pdf" &&
            !file.name.toLowerCase().endsWith(".pdf")
        ) {
            showMessage("Veuillez sélectionner un fichier PDF.", "error");
            e.target.value = "";
            return;
        }

        if (file.size > 20 * 1024 * 1024) {
            showMessage(
                "Le fichier PDF ne doit pas dépasser 20 Mo.",
                "error"
            );
            e.target.value = "";
            return;
        }

        setPdfFile(file);
    };

    const clearSelectedPdf = () => {
        setPdfFile(null);

        const input = document.getElementById("lesson-pdf-input");

        if (input) {
            input.value = "";
        }
    };

    // =====================================
    // ENREGISTRER UNE LEÇON
    // =====================================

    const saveLesson = async (e) => {
        e.preventDefault();

        if (!selectedChapter) {
            showMessage("Veuillez sélectionner un chapitre.", "error");
            return;
        }

        if (!lessonForm.titre.trim()) {
            showMessage("Le titre de la leçon est obligatoire.", "error");
            return;
        }

        if (
            lessonForm.type_contenu === "pdf" &&
            !pdfFile &&
            !lessonForm.fichier_pdf
        ) {
            showMessage("Veuillez importer un document PDF.", "error");
            return;
        }

        setSaving(true);

        try {
            const editing = Boolean(editingLesson);

            const url = editing
                ? `${API_URL}/lecons/${editingLesson.id}`
                : `${API_URL}/lecons`;

            // FormData permet d'envoyer les champs et le fichier PDF
            const formData = new FormData();

            formData.append("chapitre_id", selectedChapter.id);
            formData.append("titre", lessonForm.titre);
            formData.append("description", lessonForm.description);
            formData.append("type_contenu", lessonForm.type_contenu);
            formData.append("url_video", lessonForm.url_video);
            formData.append("contenu", lessonForm.contenu);
            formData.append("duree_minutes", lessonForm.duree_minutes);
            formData.append("ordre", lessonForm.ordre);
            formData.append("statut", lessonForm.statut);

            if (pdfFile) {
                formData.append("fichier_pdf", pdfFile);
            }

            const response = await fetch(url, {
                method: editing ? "PUT" : "POST",
                headers: getHeaders(),
                body: formData
            });

            await handleResponse(response);

            setLessonModal(false);
            setEditingLesson(null);
            setSelectedChapter(null);
            setPdfFile(null);

            await fetchChapitres();

            showMessage(
                editing
                    ? "Leçon modifiée avec succès."
                    : "Leçon ajoutée avec succès."
            );
        } catch (err) {
            showMessage(err.message, "error");
        } finally {
            setSaving(false);
        }
    };

    // =====================================
    // SUPPRESSION LEÇON
    // =====================================

    const deleteLesson = async (lesson) => {
        const confirmation = window.confirm(
            `Supprimer la leçon "${lesson.titre}" ?`
        );

        if (!confirmation) return;

        try {
            const response = await fetch(
                `${API_URL}/lecons/${lesson.id}`,
                {
                    method: "DELETE",
                    headers: getHeaders()
                }
            );

            await handleResponse(response);

            await fetchChapitres();

            showMessage("Leçon supprimée avec succès.");
        } catch (err) {
            showMessage(err.message, "error");
        }
    };

    // =====================================
    // TYPES DE CONTENU
    // =====================================

    const getLessonIcon = (type) => {
        switch (type) {
            case "video":
                return <Video size={19} />;

            case "pdf":
                return <FileText size={19} />;

            case "lien":
                return <LinkIcon size={19} />;

            default:
                return <BookOpen size={19} />;
        }
    };

    const getLessonTypeLabel = (type) => {
        const labels = {
            video: "Vidéo",
            pdf: "Document PDF",
            texte: "Texte",
            lien: "Lien externe"
        };

        return labels[type] || "Contenu";
    };

    // =====================================
    // RENDU
    // =====================================

    return (
        <div className="admin-layout">

            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <main className="admin-main">

                <AdminHeader
                    title="Chapitres & Leçons"
                    onToggleSidebar={() =>
                        setSidebarOpen(!sidebarOpen)
                    }
                />

                <div className="chapitres-page">

                    <section className="chapitres-banner">

                        <div className="chapitres-banner-icon">
                            <GraduationCap size={45} />
                        </div>

                        <div>
                            <h1>Gestion des chapitres & leçons</h1>
                            <p>
                                Organisez vos formations, créez des chapitres
                                et ajoutez des contenus pédagogiques.
                            </p>
                        </div>

                        <div className="chapitres-banner-decoration">
                            <BookOpen size={65} />
                            <Layers size={45} />
                        </div>

                    </section>

                    {error && (
                        <div className="chapitres-alert error-alert">
                            <AlertCircle size={20} />
                            <span>{error}</span>
                            <button onClick={() => setError("")}>
                                <X size={17} />
                            </button>
                        </div>
                    )}

                    {success && (
                        <div className="chapitres-alert success-alert">
                            <CheckCircle size={20} />
                            <span>{success}</span>
                            <button onClick={() => setSuccess("")}>
                                <X size={17} />
                            </button>
                        </div>
                    )}

                    <section className="formation-selector-card">

                        <div className="selector-heading">
                            <GraduationCap size={22} />
                            <div>
                                <h3>Formation sélectionnée</h3>
                                <p>
                                    Choisissez une formation pour gérer son contenu.
                                </p>
                            </div>
                        </div>

                        <select
                            value={formationId}
                            onChange={(e) => setFormationId(e.target.value)}
                        >
                            {formations.length === 0 && (
                                <option value="">
                                    Aucune formation disponible
                                </option>
                            )}

                            {formations.map((formation) => (
                                <option
                                    key={formation.id}
                                    value={formation.id}
                                >
                                    {formation.titre || formation.nom}
                                </option>
                            ))}
                        </select>

                    </section>

                    <section className="chapitres-stats">

                        <div className="chapitre-stat-card stat-blue">
                            <div className="stat-icon">
                                <Layers size={27} />
                            </div>
                            <div>
                                <h2>{totalChapitres}</h2>
                                <p>Chapitres</p>
                            </div>
                        </div>

                        <div className="chapitre-stat-card stat-green">
                            <div className="stat-icon">
                                <BookOpen size={27} />
                            </div>
                            <div>
                                <h2>{totalLecons}</h2>
                                <p>Leçons</p>
                            </div>
                        </div>

                        <div className="chapitre-stat-card stat-orange">
                            <div className="stat-icon">
                                <Video size={27} />
                            </div>
                            <div>
                                <h2>{totalVideos}</h2>
                                <p>Vidéos</p>
                            </div>
                        </div>

                        <div className="chapitre-stat-card stat-purple">
                            <div className="stat-icon">
                                <CheckCircle size={27} />
                            </div>
                            <div>
                                <h2>{publishedChapters}</h2>
                                <p>Chapitres publiés</p>
                            </div>
                        </div>

                    </section>

                    <section className="chapitres-toolbar">

                        <div className="chapitres-search">
                            <Search size={19} />

                            <input
                                type="search"
                                placeholder="Rechercher un chapitre..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <button
                            className="chapitre-refresh-button"
                            onClick={fetchChapitres}
                            disabled={loading}
                        >
                            <RefreshCw
                                size={18}
                                className={loading ? "refresh-spin" : ""}
                            />
                            Actualiser
                        </button>

                        <button
                            className="chapitre-add-button"
                            onClick={() => openChapterModal()}
                            disabled={!formationId}
                        >
                            <Plus size={19} />
                            Nouveau chapitre
                        </button>

                    </section>

                    <section className="chapitres-content-card">

                        <div className="chapitres-content-header">
                            <div>
                                <h2>
                                    <Layers size={21} />
                                    Contenu de la formation
                                </h2>
                                <p>
                                    {filteredChapitres.length} chapitre(s) trouvé(s)
                                </p>
                            </div>
                        </div>

                        {loading ? (
                            <div className="chapitres-loading">
                                <RefreshCw size={30} className="refresh-spin" />
                                <p>Chargement des chapitres...</p>
                            </div>
                        ) : filteredChapitres.length === 0 ? (
                            <div className="chapitres-empty">
                                <BookOpen size={55} />
                                <h3>Aucun chapitre trouvé</h3>
                                <p>
                                    Ajoutez votre premier chapitre pour commencer
                                    à organiser cette formation.
                                </p>

                                {formationId && (
                                    <button
                                        onClick={() => openChapterModal()}
                                        className="chapitre-add-button"
                                    >
                                        <Plus size={18} />
                                        Ajouter un chapitre
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="chapitres-list">

                                {filteredChapitres.map((chapter, index) => (
                                    <article
                                        className="chapitre-card"
                                        key={chapter.id}
                                    >

                                        <div className="chapitre-card-header">

                                            <button
                                                className="chapter-expand-button"
                                                onClick={() => toggleChapter(chapter.id)}
                                                aria-label="Afficher les leçons"
                                            >
                                                {expandedChapters[chapter.id]
                                                    ? <ChevronDown size={22} />
                                                    : <ChevronRight size={22} />
                                                }
                                            </button>

                                            <div className="chapter-number">
                                                {index + 1}
                                            </div>

                                            <div className="chapter-main-info">
                                                <h3>{chapter.titre}</h3>
                                                <p>
                                                    {chapter.description ||
                                                        "Aucune description"}
                                                </p>

                                                <div className="chapter-meta">
                                                    <span>
                                                        <BookOpen size={15} />
                                                        {chapter.lecons?.length || 0} leçon(s)
                                                    </span>

                                                    <span className={
                                                        chapter.statut === "publie"
                                                            ? "chapter-status published"
                                                            : "chapter-status draft"
                                                    }>
                                                        {chapter.statut === "publie"
                                                            ? "Publié"
                                                            : "Brouillon"}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="chapter-actions">

                                                <button
                                                    className="action-add"
                                                    title="Ajouter une leçon"
                                                    onClick={() =>
                                                        openLessonModal(chapter)
                                                    }
                                                >
                                                    <Plus size={18} />
                                                </button>

                                                <button
                                                    className="action-edit"
                                                    title="Modifier"
                                                    onClick={() =>
                                                        openChapterModal(chapter)
                                                    }
                                                >
                                                    <Pencil size={17} />
                                                </button>

                                                <button
                                                    className="action-delete"
                                                    title="Supprimer"
                                                    onClick={() =>
                                                        deleteChapter(chapter)
                                                    }
                                                >
                                                    <Trash2 size={17} />
                                                </button>

                                            </div>

                                        </div>

                                        {expandedChapters[chapter.id] && (
                                            <div className="chapter-lessons">

                                                <div className="lessons-heading">
                                                    <h4>
                                                        <ListVideo size={19} />
                                                        Leçons du chapitre
                                                    </h4>

                                                    <button
                                                        onClick={() =>
                                                            openLessonModal(chapter)
                                                        }
                                                    >
                                                        <Plus size={16} />
                                                        Ajouter une leçon
                                                    </button>
                                                </div>

                                                {chapter.lecons?.length > 0 ? (
                                                    chapter.lecons.map((lesson, lessonIndex) => (
                                                        <div
                                                            className="lesson-row"
                                                            key={lesson.id}
                                                        >

                                                            <div className="lesson-icon">
                                                                {getLessonIcon(
                                                                    lesson.type_contenu
                                                                )}
                                                            </div>

                                                            <div className="lesson-info">
                                                                <h5>
                                                                    {lessonIndex + 1}. {lesson.titre}
                                                                </h5>

                                                                <div className="lesson-meta">
                                                                    <span>
                                                                        {getLessonTypeLabel(
                                                                            lesson.type_contenu
                                                                        )}
                                                                    </span>

                                                                    {lesson.duree_minutes > 0 && (
                                                                        <span>
                                                                            <Clock size={13} />
                                                                            {lesson.duree_minutes} min
                                                                        </span>
                                                                    )}

                                                                    <span className={
                                                                        lesson.statut === "publie"
                                                                            ? "lesson-published"
                                                                            : "lesson-draft"
                                                                    }>
                                                                        {lesson.statut === "publie"
                                                                            ? "Publié"
                                                                            : "Brouillon"}
                                                                    </span>
                                                                </div>

                                                                {lesson.type_contenu === "pdf" &&
                                                                    lesson.fichier_pdf && (
                                                                        <a
                                                                            className="lesson-pdf-link"
                                                                            href={
                                                                                lesson.fichier_pdf.startsWith("http")
                                                                                    ? lesson.fichier_pdf
                                                                                    : `${UPLOAD_URL}${lesson.fichier_pdf.startsWith("/")
                                                                                        ? ""
                                                                                        : "/"
                                                                                    }${lesson.fichier_pdf}`
                                                                            }
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                        >
                                                                            <FileText size={14} />
                                                                            Consulter le PDF
                                                                        </a>
                                                                    )}
                                                            </div>

                                                            <div className="lesson-actions">

                                                                <button
                                                                    className="action-edit"
                                                                    title="Modifier"
                                                                    onClick={() =>
                                                                        openLessonModal(
                                                                            chapter,
                                                                            lesson
                                                                        )
                                                                    }
                                                                >
                                                                    <Pencil size={16} />
                                                                </button>

                                                                <button
                                                                    className="action-delete"
                                                                    title="Supprimer"
                                                                    onClick={() =>
                                                                        deleteLesson(lesson)
                                                                    }
                                                                >
                                                                    <Trash2 size={16} />
                                                                </button>

                                                            </div>

                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="lessons-empty">
                                                        <Book size={25} />
                                                        <span>
                                                            Aucune leçon dans ce chapitre.
                                                        </span>
                                                    </div>
                                                )}

                                            </div>
                                        )}

                                    </article>
                                ))}

                            </div>
                        )}

                    </section>

                </div>

            </main>

            {/* =====================================
                MODALE CHAPITRE
            ===================================== */}

            {chapterModal && (
                <div
                    className="chapitre-modal-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setChapterModal(false);
                        }
                    }}
                >
                    <div className="chapitre-modal">

                        <div className="chapitre-modal-header">
                            <div>
                                <Layers size={23} />
                                <h2>
                                    {editingChapter
                                        ? "Modifier le chapitre"
                                        : "Nouveau chapitre"}
                                </h2>
                            </div>

                            <button onClick={() => setChapterModal(false)}>
                                <X size={21} />
                            </button>
                        </div>

                        <form onSubmit={saveChapter}>

                            <div className="chapitre-modal-body">

                                <label>Titre du chapitre *</label>
                                <input
                                    type="text"
                                    placeholder="Ex : Introduction à la programmation"
                                    value={chapterForm.titre}
                                    onChange={(e) =>
                                        setChapterForm({
                                            ...chapterForm,
                                            titre: e.target.value
                                        })
                                    }
                                    required
                                />

                                <label>Description</label>
                                <textarea
                                    rows="4"
                                    placeholder="Description du chapitre..."
                                    value={chapterForm.description}
                                    onChange={(e) =>
                                        setChapterForm({
                                            ...chapterForm,
                                            description: e.target.value
                                        })
                                    }
                                />

                                <div className="form-grid">
                                    <div>
                                        <label>Ordre</label>
                                        <input
                                            type="number"
                                            min="1"
                                            value={chapterForm.ordre}
                                            onChange={(e) =>
                                                setChapterForm({
                                                    ...chapterForm,
                                                    ordre: Number(e.target.value)
                                                })
                                            }
                                        />
                                    </div>

                                    <div>
                                        <label>Statut</label>
                                        <select
                                            value={chapterForm.statut}
                                            onChange={(e) =>
                                                setChapterForm({
                                                    ...chapterForm,
                                                    statut: e.target.value
                                                })
                                            }
                                        >
                                            <option value="publie">Publié</option>
                                            <option value="brouillon">Brouillon</option>
                                        </select>
                                    </div>
                                </div>

                            </div>

                            <div className="chapitre-modal-footer">
                                <button
                                    type="button"
                                    className="modal-cancel"
                                    onClick={() => setChapterModal(false)}
                                >
                                    Annuler
                                </button>

                                <button
                                    type="submit"
                                    className="modal-save"
                                    disabled={saving}
                                >
                                    <Save size={17} />
                                    {saving ? "Enregistrement..." : "Enregistrer"}
                                </button>
                            </div>

                        </form>

                    </div>
                </div>
            )}

            {/* =====================================
                MODALE LEÇON
            ===================================== */}

            {lessonModal && (
                <div
                    className="chapitre-modal-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setLessonModal(false);
                        }
                    }}
                >
                    <div className="chapitre-modal lesson-modal">

                        <div className="chapitre-modal-header">
                            <div>
                                <BookOpen size={23} />
                                <h2>
                                    {editingLesson
                                        ? "Modifier la leçon"
                                        : "Nouvelle leçon"}
                                </h2>
                            </div>

                            <button onClick={() => setLessonModal(false)}>
                                <X size={21} />
                            </button>
                        </div>

                        <form onSubmit={saveLesson}>

                            <div className="chapitre-modal-body">

                                <div className="selected-chapter-info">
                                    <Layers size={17} />
                                    <span>
                                        Chapitre : {selectedChapter?.titre}
                                    </span>
                                </div>

                                <label>Titre de la leçon *</label>
                                <input
                                    type="text"
                                    placeholder="Ex : Présentation du cours"
                                    value={lessonForm.titre}
                                    onChange={(e) =>
                                        setLessonForm({
                                            ...lessonForm,
                                            titre: e.target.value
                                        })
                                    }
                                    required
                                />

                                <label>Description</label>
                                <textarea
                                    rows="3"
                                    placeholder="Description de la leçon..."
                                    value={lessonForm.description}
                                    onChange={(e) =>
                                        setLessonForm({
                                            ...lessonForm,
                                            description: e.target.value
                                        })
                                    }
                                />

                                <label>Type de contenu</label>
                                <select
                                    value={lessonForm.type_contenu}
                                    onChange={(e) =>
                                        setLessonForm({
                                            ...lessonForm,
                                            type_contenu: e.target.value
                                        })
                                    }
                                >
                                    <option value="video">Vidéo</option>
                                    <option value="pdf">Document PDF</option>
                                    <option value="texte">Texte</option>
                                    <option value="lien">Lien externe</option>
                                </select>

                                {lessonForm.type_contenu === "video" && (
                                    <>
                                        <label>URL de la vidéo</label>
                                        <input
                                            type="url"
                                            placeholder="https://..."
                                            value={lessonForm.url_video}
                                            onChange={(e) =>
                                                setLessonForm({
                                                    ...lessonForm,
                                                    url_video: e.target.value
                                                })
                                            }
                                        />
                                    </>
                                )}

                                {/* IMPORTATION PDF DEPUIS L'ORDINATEUR */}

                                {lessonForm.type_contenu === "pdf" && (
                                    <div className="pdf-upload-group">

                                        <label>Document PDF</label>

                                        <div className="pdf-upload-zone">

                                            <input
                                                type="file"
                                                id="lesson-pdf-input"
                                                accept=".pdf,application/pdf"
                                                onChange={handlePdfChange}
                                            />

                                            <label
                                                htmlFor="lesson-pdf-input"
                                                className="pdf-upload-label"
                                            >
                                                <Upload size={27} />

                                                <strong>
                                                    Choisir un document PDF
                                                </strong>

                                                <span>
                                                    Cliquez pour importer depuis votre ordinateur
                                                </span>

                                                <small>
                                                    Format PDF — Maximum 20 Mo
                                                </small>
                                            </label>

                                        </div>

                                        {pdfFile && (
                                            <div className="pdf-selected-file">
                                                <div>
                                                    <File size={22} />
                                                    <div>
                                                        <strong>{pdfFile.name}</strong>
                                                        <span>
                                                            {(pdfFile.size / (1024 * 1024)).toFixed(2)} Mo
                                                        </span>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={clearSelectedPdf}
                                                    title="Retirer le fichier sélectionné"
                                                >
                                                    <X size={18} />
                                                </button>
                                            </div>
                                        )}

                                        {!pdfFile && lessonForm.fichier_pdf && (
                                            <div className="pdf-selected-file existing-pdf">
                                                <div>
                                                    <FileText size={22} />
                                                    <div>
                                                        <strong>
                                                            Document PDF déjà enregistré
                                                        </strong>
                                                        <span>
                                                            Le fichier actuel sera conservé si vous n'en choisissez pas un autre.
                                                        </span>
                                                    </div>
                                                </div>

                                                <a
                                                    href={
                                                        lessonForm.fichier_pdf.startsWith("http")
                                                            ? lessonForm.fichier_pdf
                                                            : `${UPLOAD_URL}${lessonForm.fichier_pdf.startsWith("/")
                                                                ? ""
                                                                : "/"
                                                            }${lessonForm.fichier_pdf}`
                                                    }
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    title="Consulter le PDF"
                                                >
                                                    <Download size={18} />
                                                </a>
                                            </div>
                                        )}

                                    </div>
                                )}

                                {(lessonForm.type_contenu === "texte" ||
                                    lessonForm.type_contenu === "lien") && (
                                    <>
                                        <label>
                                            {lessonForm.type_contenu === "texte"
                                                ? "Contenu de la leçon"
                                                : "Lien externe"}
                                        </label>

                                        {lessonForm.type_contenu === "texte" ? (
                                            <textarea
                                                rows="5"
                                                value={lessonForm.contenu}
                                                onChange={(e) =>
                                                    setLessonForm({
                                                        ...lessonForm,
                                                        contenu: e.target.value
                                                    })
                                                }
                                            />
                                        ) : (
                                            <input
                                                type="url"
                                                placeholder="https://..."
                                                value={lessonForm.contenu}
                                                onChange={(e) =>
                                                    setLessonForm({
                                                        ...lessonForm,
                                                        contenu: e.target.value
                                                    })
                                                }
                                            />
                                        )}
                                    </>
                                )}

                                <div className="form-grid">
                                    <div>
                                        <label>Durée (minutes)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={lessonForm.duree_minutes}
                                            onChange={(e) =>
                                                setLessonForm({
                                                    ...lessonForm,
                                                    duree_minutes: Number(e.target.value)
                                                })
                                            }
                                        />
                                    </div>

                                    <div>
                                        <label>Ordre</label>
                                        <input
                                            type="number"
                                            min="1"
                                            value={lessonForm.ordre}
                                            onChange={(e) =>
                                                setLessonForm({
                                                    ...lessonForm,
                                                    ordre: Number(e.target.value)
                                                })
                                            }
                                        />
                                    </div>
                                </div>

                                <label>Statut</label>
                                <select
                                    value={lessonForm.statut}
                                    onChange={(e) =>
                                        setLessonForm({
                                            ...lessonForm,
                                            statut: e.target.value
                                        })
                                    }
                                >
                                    <option value="publie">Publié</option>
                                    <option value="brouillon">Brouillon</option>
                                </select>

                            </div>

                            <div className="chapitre-modal-footer">
                                <button
                                    type="button"
                                    className="modal-cancel"
                                    onClick={() => setLessonModal(false)}
                                >
                                    Annuler
                                </button>

                                <button
                                    type="submit"
                                    className="modal-save"
                                    disabled={saving}
                                >
                                    <Save size={17} />
                                    {saving ? "Enregistrement..." : "Enregistrer"}
                                </button>
                            </div>

                        </form>

                    </div>
                </div>
            )}

        </div>
    );
}

export default Chapitres;