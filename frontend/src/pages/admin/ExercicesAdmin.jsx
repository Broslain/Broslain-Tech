
import React, { useCallback, useEffect, useMemo, useState } from "react";

import {
    ClipboardList,
    GraduationCap,
    Layers,
    BookOpen,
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
    CircleHelp,
    FileQuestion,
    ListChecks,
    Eye,
    EyeOff,
    Trophy,
    Target,
    CircleCheck,
    CircleX
} from "lucide-react";

import Sidebar from "../../components/admin/Sidebar";
import AdminHeader from "../../components/admin/AdminHeader";
import { API_URL } from "../../config/api";

import "./ExercicesAdmin.css";

const API = API_URL;

const getToken = () => localStorage.getItem("adminToken");

const getHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`
});

const TYPES_QUESTION = [
    "qcm",
    "vrai_faux",
    "reponse_courte"
];

const TYPES_EXERCICE = [
    "qcm",
    "vrai_faux",
    "mixte"
];

const INITIAL_EXERCICE = {
    chapitre_id: "",
    lecon_id: "",
    titre: "",
    description: "",
    instructions: "",
    type_exercice: "qcm",
    duree_minutes: "",
    note_maximale: "",
    note_minimale: "",
    nombre_tentatives: "0",
    statut: "brouillon"
};

const INITIAL_QUESTION = {
    enonce: "",
    type_question: "qcm",
    points: "1",
    explication: "",
    ordre: 1,
    reponses: [
        { texte: "", est_correcte: false },
        { texte: "", est_correcte: false }
    ]
};

function normaliserType(value) {
    return String(value ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[\s/-]+/g, "_");
}

function obtenirTypeQuestion(typeExercice, typeQuestion = "qcm") {
    const exercice = normaliserType(typeExercice);

    if (exercice === "qcm") {
        return "qcm";
    }

    if (exercice === "vrai_faux" || exercice === "vrai_ou_faux") {
        return "vrai_faux";
    }

    if (exercice === "mixte") {
        const question = normaliserType(typeQuestion);

        return TYPES_QUESTION.includes(question)
            ? question
            : "qcm";
    }

    return "qcm";
}

function ExercicesAdmin() {
    // ==================================================
    // ÉTATS GÉNÉRAUX
    // ==================================================

    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [formations, setFormations] = useState([]);
    const [chapitres, setChapitres] = useState([]);
    const [lecons, setLecons] = useState([]);
    const [exercices, setExercices] = useState([]);

    const [formationId, setFormationId] = useState("");
    const [chapitreId, setChapitreId] = useState("");

    const [loading, setLoading] = useState(false);
    const [loadingFormations, setLoadingFormations] = useState(false);
    const [saving, setSaving] = useState(false);

    const [search, setSearch] = useState("");
    const [filterStatut, setFilterStatut] = useState("tous");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // ==================================================
    // MODALES
    // ==================================================

    const [exerciceModal, setExerciceModal] = useState(false);
    const [questionModal, setQuestionModal] = useState(false);

    const [editingExercice, setEditingExercice] = useState(null);
    const [editingQuestion, setEditingQuestion] = useState(null);

    const [selectedExercice, setSelectedExercice] = useState(null);

    const [expandedExercices, setExpandedExercices] = useState({});

    const [exerciceForm, setExerciceForm] = useState(INITIAL_EXERCICE);
    const [questionForm, setQuestionForm] = useState(INITIAL_QUESTION);

    // ==================================================
    // MESSAGES
    // ==================================================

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
        }, 4500);
    };

    // ==================================================
    // GESTION DES RÉPONSES HTTP
    // ==================================================

    const handleResponse = async (response) => {
        let data = {};

        try {
            data = await response.json();
        } catch {
            throw new Error("Réponse invalide du serveur.");
        }

        if (response.status === 401) {
            localStorage.removeItem("adminToken");
            localStorage.removeItem("adminUser");

            window.location.href = "/connexion";

            throw new Error("Votre session a expiré.");
        }

        if (response.status === 403) {
            throw new Error("Accès réservé aux administrateurs.");
        }

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message || "Une erreur est survenue."
            );
        }

        return data;
    };

    // ==================================================
    // CHARGER LES FORMATIONS
    // ==================================================

    const fetchFormations = useCallback(async () => {
        setLoadingFormations(true);

        try {
            const response = await fetch(
                `${API}/formations?limit=100`,
                {
                    headers: getHeaders()
                }
            );

            const data = await handleResponse(response);

            const list = Array.isArray(data)
                ? data
                : data.formations || [];

            setFormations(list);

            setFormationId((previous) => {
                if (
                    previous &&
                    list.some(
                        (item) => String(item.id) === String(previous)
                    )
                ) {
                    return previous;
                }

                return list.length ? String(list[0].id) : "";
            });
        } catch (err) {
            showMessage(err.message, "error");
        } finally {
            setLoadingFormations(false);
        }
    }, []);

    // ==================================================
    // CHARGER LES CHAPITRES
    // ==================================================

    const fetchChapitres = useCallback(async () => {
        if (!formationId) {
            setChapitres([]);
            setChapitreId("");
            return;
        }

        try {
            const response = await fetch(
                `${API}/chapitres?formation_id=${formationId}`,
                {
                    headers: getHeaders()
                }
            );

            const data = await handleResponse(response);

            const list = data.chapitres || [];

            setChapitres(list);

            setChapitreId((previous) => {
                if (
                    previous &&
                    list.some(
                        (item) => String(item.id) === String(previous)
                    )
                ) {
                    return previous;
                }

                return "";
            });
        } catch (err) {
            showMessage(err.message, "error");
        }
    }, [formationId]);

    // ==================================================
    // CHARGER LES LEÇONS
    // ==================================================

    const fetchLecons = useCallback(async () => {
        if (!chapitreId) {
            setLecons([]);
            return;
        }

        try {
            const response = await fetch(
                `${API}/lecons?chapitre_id=${chapitreId}`,
                {
                    headers: getHeaders()
                }
            );

            const data = await handleResponse(response);

            setLecons(data.lecons || []);
        } catch (err) {
            showMessage(err.message, "error");
        }
    }, [chapitreId]);

    // ==================================================
    // CHARGER LES EXERCICES
    // ==================================================

    const fetchExercices = useCallback(async () => {
        if (!formationId) {
            setExercices([]);
            return;
        }

        setLoading(true);

        try {
            const params = new URLSearchParams();

            params.set("formation_id", formationId);

            if (chapitreId) {
                params.set("chapitre_id", chapitreId);
            }

            const response = await fetch(
                `${API}/exercices/admin?${params.toString()}`,
                {
                    headers: getHeaders()
                }
            );

            const data = await handleResponse(response);

            setExercices(data.exercices || []);
        } catch (err) {
            showMessage(err.message, "error");
        } finally {
            setLoading(false);
        }
    }, [formationId, chapitreId]);

    useEffect(() => {
        fetchFormations();
    }, [fetchFormations]);

    useEffect(() => {
        fetchChapitres();
    }, [fetchChapitres]);

    useEffect(() => {
        fetchLecons();
    }, [fetchLecons]);

    useEffect(() => {
        fetchExercices();
    }, [fetchExercices]);

    // ==================================================
    // STATISTIQUES
    // ==================================================

    const totalExercices = exercices.length;

    const exercicesPublies = exercices.filter(
        (item) => item.statut === "publie"
    ).length;

    const exercicesBrouillon = exercices.filter(
        (item) => item.statut === "brouillon"
    ).length;

    const totalQuestions = exercices.reduce(
        (total, item) =>
            total + Number(item.nombre_questions || 0),
        0
    );

    const totalTentatives = exercices.reduce(
        (total, item) =>
            total + Number(item.nombre_tentatives_effectuees || 0),
        0
    );

    // ==================================================
    // FILTRAGE
    // ==================================================

    const filteredExercices = useMemo(() => {
        const value = search.toLowerCase();

        return exercices.filter((item) => {
            const matchesSearch =
                (item.titre || "").toLowerCase().includes(value) ||
                (item.description || "").toLowerCase().includes(value) ||
                (item.chapitre_titre || "").toLowerCase().includes(value);

            const matchesStatus =
                filterStatut === "tous" ||
                item.statut === filterStatut;

            return matchesSearch && matchesStatus;
        });
    }, [exercices, search, filterStatut]);

    // ==================================================
    // FORMULAIRE EXERCICE
    // ==================================================

    const openExerciceModal = (exercice = null) => {
        setEditingExercice(exercice);

        if (exercice) {
            setExerciceForm({
                chapitre_id: String(exercice.chapitre_id || ""),
                lecon_id: exercice.lecon_id
                    ? String(exercice.lecon_id)
                    : "",
                titre: exercice.titre || "",
                description: exercice.description || "",
                instructions: exercice.instructions || "",
                type_exercice: exercice.type_exercice || "qcm",
                duree_minutes: exercice.duree_minutes ?? "",
                note_maximale: exercice.note_maximale ?? "",
                note_minimale: exercice.note_minimale ?? "",
                nombre_tentatives: exercice.nombre_tentatives ?? "0",
                statut: exercice.statut || "brouillon"
            });
        } else {
            setExerciceForm({
                ...INITIAL_EXERCICE,
                chapitre_id: chapitreId,
                lecon_id: "",
                titre: "",
                statut: "brouillon"
            });
        }

        setExerciceModal(true);
    };

    const saveExercice = async (e) => {
        e.preventDefault();

        if (!exerciceForm.chapitre_id) {
            showMessage("Veuillez sélectionner un chapitre.", "error");
            return;
        }

        if (!exerciceForm.titre.trim()) {
            showMessage("Le titre de l'exercice est obligatoire.", "error");
            return;
        }

        if (!TYPES_EXERCICE.includes(normaliserType(exerciceForm.type_exercice))) {
            showMessage("Le type d'exercice est invalide.", "error");
            return;
        }

        if (
            exerciceForm.duree_minutes !== "" &&
            Number(exerciceForm.duree_minutes) <= 0
        ) {
            showMessage("La durée doit être supérieure à zéro.", "error");
            return;
        }

        if (
            exerciceForm.note_maximale !== "" &&
            Number(exerciceForm.note_maximale) <= 0
        ) {
            showMessage("La note maximale doit être supérieure à zéro.", "error");
            return;
        }

        if (
            exerciceForm.note_minimale !== "" &&
            Number(exerciceForm.note_minimale) < 0
        ) {
            showMessage("La note minimale ne peut pas être négative.", "error");
            return;
        }

        if (
            exerciceForm.note_maximale !== "" &&
            exerciceForm.note_minimale !== "" &&
            Number(exerciceForm.note_minimale) >
            Number(exerciceForm.note_maximale)
        ) {
            showMessage(
                "La note minimale ne peut pas dépasser la note maximale.",
                "error"
            );
            return;
        }

        setSaving(true);

        try {
            const editing = Boolean(editingExercice);

            const url = editing
                ? `${API}/exercices/${editingExercice.id}`
                : `${API}/exercices`;

            const payload = {
                ...exerciceForm,
                type_exercice: normaliserType(exerciceForm.type_exercice),
                chapitre_id: Number(exerciceForm.chapitre_id),
                lecon_id: exerciceForm.lecon_id
                    ? Number(exerciceForm.lecon_id)
                    : null,
                duree_minutes: exerciceForm.duree_minutes === ""
                    ? null
                    : Number(exerciceForm.duree_minutes),
                note_maximale: exerciceForm.note_maximale === ""
                    ? null
                    : Number(exerciceForm.note_maximale),
                note_minimale: exerciceForm.note_minimale === ""
                    ? null
                    : Number(exerciceForm.note_minimale),
                nombre_tentatives: Number(exerciceForm.nombre_tentatives)
            };

            const response = await fetch(url, {
                method: editing ? "PUT" : "POST",
                headers: getHeaders(),
                body: JSON.stringify(payload)
            });

            await handleResponse(response);

            setExerciceModal(false);

            await fetchExercices();

            showMessage(
                editing
                    ? "Exercice modifié avec succès."
                    : "Exercice créé avec succès."
            );
        } catch (err) {
            showMessage(err.message, "error");
        } finally {
            setSaving(false);
        }
    };

    // ==================================================
    // SUPPRIMER EXERCICE
    // ==================================================

    const deleteExercice = async (exercice) => {
        const confirmation = window.confirm(
            `Supprimer l'exercice "${exercice.titre}" ? Cette action est irréversible.`
        );

        if (!confirmation) return;

        try {
            const response = await fetch(
                `${API}/exercices/${exercice.id}`,
                {
                    method: "DELETE",
                    headers: getHeaders()
                }
            );

            await handleResponse(response);

            await fetchExercices();

            showMessage("Exercice supprimé avec succès.");
        } catch (err) {
            showMessage(err.message, "error");
        }
    };

    // ==================================================
    // PUBLICATION
    // ==================================================

    const changeStatut = async (exercice) => {
        const publier = exercice.statut !== "publie";

        const action = publier ? "publier" : "brouillon";

        const confirmation = window.confirm(
            publier
                ? `Publier l'exercice "${exercice.titre}" ?`
                : `Remettre "${exercice.titre}" en brouillon ?`
        );

        if (!confirmation) return;

        try {
            const response = await fetch(
                `${API}/exercices/${exercice.id}/${action}`,
                {
                    method: "PATCH",
                    headers: getHeaders()
                }
            );

            await handleResponse(response);

            await fetchExercices();

            showMessage(
                publier
                    ? "Exercice publié avec succès."
                    : "Exercice remis en brouillon."
            );
        } catch (err) {
            showMessage(err.message, "error");
        }
    };

    // ==================================================
    // DÉTAIL EXERCICE
    // ==================================================

    const toggleExercice = async (exercice) => {
        const alreadyExpanded = expandedExercices[exercice.id];

        if (alreadyExpanded) {
            setExpandedExercices((previous) => ({
                ...previous,
                [exercice.id]: false
            }));

            return;
        }

        try {
            const response = await fetch(
                `${API}/exercices/admin/${exercice.id}`,
                {
                    headers: getHeaders()
                }
            );

            const data = await handleResponse(response);

            setExercices((previous) =>
                previous.map((item) =>
                    String(item.id) === String(exercice.id)
                        ? {
                            ...item,
                            questions: data.exercice.questions || []
                        }
                        : item
                )
            );

            setExpandedExercices((previous) => ({
                ...previous,
                [exercice.id]: true
            }));
        } catch (err) {
            showMessage(err.message, "error");
        }
    };

    // ==================================================
    // FORMULAIRE QUESTION
    // ==================================================

    const openQuestionModal = (exercice, question = null) => {
        setSelectedExercice(exercice);
        setEditingQuestion(question);

        const typeExercice = normaliserType(
            exercice.type_exercice || "qcm"
        );

        const typeQuestion = obtenirTypeQuestion(
            typeExercice,
            question?.type_question || "qcm"
        );

        if (question) {
            setQuestionForm({
                enonce: question.enonce || "",
                type_question: typeQuestion,
                points: String(question.points ?? 1),
                explication: question.explication || "",
                ordre: question.ordre || 1,
                reponses: (question.reponses || []).map((item) => ({
                    id: item.id,
                    texte: item.texte || "",
                    est_correcte: Boolean(item.est_correcte)
                }))
            });
        } else {
            setQuestionForm({
                ...INITIAL_QUESTION,
                type_question: typeQuestion,
                ordre: (exercice.questions?.length || 0) + 1,
                reponses: [
                    { texte: "", est_correcte: false },
                    { texte: "", est_correcte: false }
                ]
            });
        }

        setQuestionModal(true);
    };

    const updateQuestionField = (field, value) => {
        setQuestionForm((previous) => ({
            ...previous,
            [field]: value
        }));
    };

    const addAnswerField = () => {
        setQuestionForm((previous) => ({
            ...previous,
            reponses: [
                ...previous.reponses,
                { texte: "", est_correcte: false }
            ]
        }));
    };

    const removeAnswerField = (index) => {
        setQuestionForm((previous) => ({
            ...previous,
            reponses: previous.reponses.filter(
                (_, i) => i !== index
            )
        }));
    };

    const updateAnswerField = (index, field, value) => {
        setQuestionForm((previous) => ({
            ...previous,
            reponses: previous.reponses.map((answer, i) =>
                i === index
                    ? { ...answer, [field]: value }
                    : answer
            )
        }));
    };

    const markCorrectAnswer = (index) => {
        setQuestionForm((previous) => ({
            ...previous,
            reponses: previous.reponses.map((answer, i) => ({
                ...answer,
                est_correcte: i === index
            }))
        }));
    };

    // ==================================================
    // ENREGISTRER QUESTION
    // ==================================================

    const saveQuestion = async (e) => {
        e.preventDefault();

        if (!selectedExercice) {
            showMessage("Veuillez sélectionner un exercice.", "error");
            return;
        }

        if (!questionForm.enonce.trim()) {
            showMessage("L'énoncé de la question est obligatoire.", "error");
            return;
        }

        if (
            !questionForm.points ||
            Number(questionForm.points) <= 0
        ) {
            showMessage("Le nombre de points doit être positif.", "error");
            return;
        }

        // Toujours déterminer le type depuis l'exercice sélectionné.
        const typeExercice = normaliserType(
            selectedExercice.type_exercice
        );

        const typeQuestion = obtenirTypeQuestion(
            typeExercice,
            questionForm.type_question
        );

        if (!TYPES_QUESTION.includes(typeQuestion)) {
            showMessage("Type de question invalide.", "error");
            return;
        }

        const answers = questionForm.reponses
            .filter((item) => item.texte.trim())
            .map((item) => ({
                ...item,
                texte: item.texte.trim()
            }));

        if (typeQuestion !== "reponse_courte" && answers.length < 2) {
            showMessage(
                "Ajoutez au moins deux réponses à cette question.",
                "error"
            );
            return;
        }

        if (
            typeQuestion !== "reponse_courte" &&
            !answers.some((item) => item.est_correcte)
        ) {
            showMessage(
                "Désignez au moins une bonne réponse.",
                "error"
            );
            return;
        }

        if (
            typeQuestion === "vrai_faux" &&
            (
                answers.length !== 2 ||
                answers.filter((item) => item.est_correcte).length !== 1
            )
        ) {
            showMessage(
                "Une question vrai/faux doit avoir exactement deux réponses et une seule correcte.",
                "error"
            );
            return;
        }

        setSaving(true);

        try {
            const editing = Boolean(editingQuestion);

            if (editing) {
                const response = await fetch(
                    `${API}/exercices/questions/${editingQuestion.id}`,
                    {
                        method: "PUT",
                        headers: getHeaders(),
                        body: JSON.stringify({
                            enonce: questionForm.enonce,
                            type_question: typeQuestion,
                            points: Number(questionForm.points),
                            explication: questionForm.explication,
                            ordre: Number(questionForm.ordre)
                        })
                    }
                );

                await handleResponse(response);

                const oldAnswers = editingQuestion.reponses || [];

                const currentIds = answers
                    .filter((item) => item.id)
                    .map((item) => String(item.id));

                for (const oldAnswer of oldAnswers) {
                    if (!currentIds.includes(String(oldAnswer.id))) {
                        const deleteResponse = await fetch(
                            `${API}/exercices/reponses/${oldAnswer.id}`,
                            {
                                method: "DELETE",
                                headers: getHeaders()
                            }
                        );

                        await handleResponse(deleteResponse);
                    }
                }

                for (let index = 0; index < answers.length; index++) {
                    const answer = answers[index];

                    const payload = {
                        texte: answer.texte,
                        est_correcte: answer.est_correcte,
                        ordre: index + 1
                    };

                    const url = answer.id
                        ? `${API}/exercices/reponses/${answer.id}`
                        : `${API}/exercices/questions/${editingQuestion.id}/reponses`;

                    const response = await fetch(url, {
                        method: answer.id ? "PUT" : "POST",
                        headers: getHeaders(),
                        body: JSON.stringify(payload)
                    });

                    await handleResponse(response);
                }
            } else {
                const response = await fetch(
                    `${API}/exercices/${selectedExercice.id}/questions`,
                    {
                        method: "POST",
                        headers: getHeaders(),
                        body: JSON.stringify({
                            enonce: questionForm.enonce,
                            type_question: typeQuestion,
                            points: Number(questionForm.points),
                            explication: questionForm.explication,
                            ordre: Number(questionForm.ordre),
                            reponses: answers
                        })
                    }
                );

                await handleResponse(response);
            }

            setQuestionModal(false);

            await refreshExerciceDetails(selectedExercice.id);

            showMessage(
                editing
                    ? "Question modifiée avec succès."
                    : "Question ajoutée avec succès."
            );
        } catch (err) {
            showMessage(err.message, "error");
        } finally {
            setSaving(false);
        }
    };

    // ==================================================
    // RAFRAÎCHIR DÉTAIL EXERCICE
    // ==================================================

    const refreshExerciceDetails = async (id) => {
        const response = await fetch(
            `${API}/exercices/admin/${id}`,
            {
                headers: getHeaders()
            }
        );

        const data = await handleResponse(response);

        setExercices((previous) =>
            previous.map((item) =>
                String(item.id) === String(id)
                    ? {
                        ...item,
                        questions: data.exercice.questions || [],
                        nombre_questions: data.exercice.questions?.length || 0
                    }
                    : item
            )
        );

        setExpandedExercices((previous) => ({
            ...previous,
            [id]: true
        }));
    };

    // ==================================================
    // SUPPRIMER QUESTION
    // ==================================================

    const deleteQuestion = async (question) => {
        const confirmation = window.confirm(
            "Supprimer définitivement cette question et ses réponses ?"
        );

        if (!confirmation) return;

        try {
            const response = await fetch(
                `${API}/exercices/questions/${question.id}`,
                {
                    method: "DELETE",
                    headers: getHeaders()
                }
            );

            await handleResponse(response);

            await refreshExerciceDetails(question.exercice_id);

            showMessage("Question supprimée avec succès.");
        } catch (err) {
            showMessage(err.message, "error");
        }
    };

    // ==================================================
    // ICÔNES ET LIBELLÉS
    // ==================================================

    const getTypeLabel = (type) => {
        const labels = {
            qcm: "QCM",
            vrai_faux: "Vrai / Faux",
            mixte: "Mixte",
            reponse_courte: "Réponse courte"
        };

        return labels[type] || type;
    };

    // ==================================================
    // RENDU
    // ==================================================

    return (
        <div className="admin-layout exercices-admin-layout">
            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <main className="admin-main">
                <AdminHeader
                    title="Gestion des exercices"
                    onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
                />

                <div className="exercices-page">

                    <section className="exercices-banner">
                        <div className="exercices-banner-icon">
                            <ClipboardList size={44} />
                        </div>

                        <div>
                            <h1>Gestion des exercices</h1>
                            <p>
                                Créez des évaluations, gérez les questions
                                et préparez les exercices de vos apprenants.
                            </p>
                        </div>

                        <div className="exercices-banner-decoration">
                            <FileQuestion size={60} />
                            <Trophy size={45} />
                        </div>
                    </section>

                    {error && (
                        <div className="exercices-alert error-alert">
                            <AlertCircle size={20} />
                            <span>{error}</span>
                            <button onClick={() => setError("")}>
                                <X size={17} />
                            </button>
                        </div>
                    )}

                    {success && (
                        <div className="exercices-alert success-alert">
                            <CheckCircle size={20} />
                            <span>{success}</span>
                            <button onClick={() => setSuccess("")}>
                                <X size={17} />
                            </button>
                        </div>
                    )}

                    <section className="exercices-selector-card">
                        <div className="exercices-selector-heading">
                            <GraduationCap size={23} />

                            <div>
                                <h3>Organisation pédagogique</h3>
                                <p>
                                    Sélectionnez une formation et un chapitre.
                                </p>
                            </div>
                        </div>

                        <div className="exercices-select-grid">
                            <div>
                                <label>Formation</label>

                                <select
                                    value={formationId}
                                    onChange={(e) => {
                                        setFormationId(e.target.value);
                                        setChapitreId("");
                                    }}
                                    disabled={loadingFormations}
                                >
                                    <option value="">
                                        Sélectionner une formation
                                    </option>

                                    {formations.map((formation) => (
                                        <option
                                            key={formation.id}
                                            value={formation.id}
                                        >
                                            {formation.titre || formation.nom}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label>Chapitre</label>

                                <select
                                    value={chapitreId}
                                    onChange={(e) => setChapitreId(e.target.value)}
                                    disabled={!formationId}
                                >
                                    <option value="">
                                        Tous les chapitres
                                    </option>

                                    {chapitres.map((chapter) => (
                                        <option
                                            key={chapter.id}
                                            value={chapter.id}
                                        >
                                            {chapter.titre}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </section>

                    <section className="exercices-stats">
                        <div className="exercice-stat-card stat-blue">
                            <div className="stat-icon">
                                <ClipboardList size={25} />
                            </div>
                            <div>
                                <h2>{totalExercices}</h2>
                                <p>Exercices</p>
                            </div>
                        </div>

                        <div className="exercice-stat-card stat-green">
                            <div className="stat-icon">
                                <Eye size={25} />
                            </div>
                            <div>
                                <h2>{exercicesPublies}</h2>
                                <p>Publiés</p>
                            </div>
                        </div>

                        <div className="exercice-stat-card stat-orange">
                            <div className="stat-icon">
                                <EyeOff size={25} />
                            </div>
                            <div>
                                <h2>{exercicesBrouillon}</h2>
                                <p>Brouillons</p>
                            </div>
                        </div>

                        <div className="exercice-stat-card stat-purple">
                            <div className="stat-icon">
                                <FileQuestion size={25} />
                            </div>
                            <div>
                                <h2>{totalQuestions}</h2>
                                <p>Questions</p>
                            </div>
                        </div>
                    </section>

                    <section className="exercices-extra-stat">
                        <div>
                            <Target size={21} />
                            <span>
                                <strong>{totalTentatives}</strong>
                                tentatives effectuées
                            </span>
                        </div>

                        <span>
                            Formation : {
                                formations.find(
                                    (item) =>
                                        String(item.id) === String(formationId)
                                )?.titre ||
                                formations.find(
                                    (item) =>
                                        String(item.id) === String(formationId)
                                )?.nom ||
                                "Non sélectionnée"
                            }
                        </span>
                    </section>

                    <section className="exercices-toolbar">
                        <div className="exercices-search">
                            <Search size={19} />

                            <input
                                type="search"
                                placeholder="Rechercher un exercice..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <select
                            className="exercices-filter"
                            value={filterStatut}
                            onChange={(e) => setFilterStatut(e.target.value)}
                        >
                            <option value="tous">Tous les statuts</option>
                            <option value="publie">Publiés</option>
                            <option value="brouillon">Brouillons</option>
                        </select>

                        <button
                            className="exercice-refresh-button"
                            onClick={fetchExercices}
                            disabled={loading}
                        >
                            <RefreshCw
                                size={17}
                                className={loading ? "exercice-spin" : ""}
                            />
                            Actualiser
                        </button>

                        <button
                            className="exercice-add-button"
                            onClick={() => openExerciceModal()}
                            disabled={!chapitres.length}
                        >
                            <Plus size={18} />
                            Nouvel exercice
                        </button>
                    </section>

                    <section className="exercices-content-card">
                        <div className="exercices-content-header">
                            <div>
                                <h2>
                                    <ClipboardList size={21} />
                                    Liste des exercices
                                </h2>

                                <p>
                                    {filteredExercices.length} exercice(s) trouvé(s)
                                </p>
                            </div>
                        </div>

                        {loading ? (
                            <div className="exercices-loading">
                                <RefreshCw size={30} className="exercice-spin" />
                                <p>Chargement des exercices...</p>
                            </div>
                        ) : filteredExercices.length === 0 ? (
                            <div className="exercices-empty">
                                <ClipboardList size={55} />

                                <h3>Aucun exercice trouvé</h3>

                                <p>
                                    Créez votre premier exercice pour commencer
                                    à évaluer les connaissances des apprenants.
                                </p>

                                {chapitres.length > 0 && (
                                    <button
                                        className="exercice-add-button"
                                        onClick={() => openExerciceModal()}
                                    >
                                        <Plus size={18} />
                                        Créer un exercice
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="exercices-list">
                                {filteredExercices.map((exercice, index) => (
                                    <article
                                        className="exercice-card"
                                        key={exercice.id}
                                    >
                                        <div className="exercice-card-header">
                                            <button
                                                className="exercice-expand-button"
                                                onClick={() => toggleExercice(exercice)}
                                                title="Afficher les questions"
                                            >
                                                {expandedExercices[exercice.id]
                                                    ? <ChevronDown size={21} />
                                                    : <ChevronRight size={21} />
                                                }
                                            </button>

                                            <div className="exercice-number">
                                                {index + 1}
                                            </div>

                                            <div className="exercice-main-info">
                                                <h3>{exercice.titre}</h3>

                                                <p>
                                                    {exercice.description ||
                                                        "Aucune description"}
                                                </p>

                                                <div className="exercice-meta">
                                                    <span>
                                                        <Layers size={14} />
                                                        {exercice.chapitre_titre}
                                                    </span>

                                                    {exercice.lecon_titre && (
                                                        <span>
                                                            <BookOpen size={14} />
                                                            {exercice.lecon_titre}
                                                        </span>
                                                    )}

                                                    <span>
                                                        <FileQuestion size={14} />
                                                        {exercice.nombre_questions || 0} question(s)
                                                    </span>

                                                    {exercice.duree_minutes && (
                                                        <span>
                                                            <Clock size={14} />
                                                            {exercice.duree_minutes} min
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="exercice-badges">
                                                    <span className="exercice-type">
                                                        {getTypeLabel(exercice.type_exercice)}
                                                    </span>

                                                    <span className={
                                                        exercice.statut === "publie"
                                                            ? "exercice-status published"
                                                            : "exercice-status draft"
                                                    }>
                                                        {exercice.statut === "publie"
                                                            ? "Publié"
                                                            : "Brouillon"}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="exercice-actions">
                                                <button
                                                    className="action-question"
                                                    title="Ajouter une question"
                                                    onClick={() =>
                                                        openQuestionModal(exercice)
                                                    }
                                                >
                                                    <Plus size={17} />
                                                </button>

                                                <button
                                                    className="action-edit"
                                                    title="Modifier"
                                                    onClick={() =>
                                                        openExerciceModal(exercice)
                                                    }
                                                >
                                                    <Pencil size={17} />
                                                </button>

                                                <button
                                                    className={
                                                        exercice.statut === "publie"
                                                            ? "action-draft"
                                                            : "action-publish"
                                                    }
                                                    title={
                                                        exercice.statut === "publie"
                                                            ? "Mettre en brouillon"
                                                            : "Publier"
                                                    }
                                                    onClick={() => changeStatut(exercice)}
                                                >
                                                    {exercice.statut === "publie"
                                                        ? <EyeOff size={17} />
                                                        : <Eye size={17} />
                                                    }
                                                </button>

                                                <button
                                                    className="action-delete"
                                                    title="Supprimer"
                                                    onClick={() =>
                                                        deleteExercice(exercice)
                                                    }
                                                >
                                                    <Trash2 size={17} />
                                                </button>
                                            </div>
                                        </div>

                                        {expandedExercices[exercice.id] && (
                                            <div className="exercice-questions">
                                                <div className="questions-heading">
                                                    <h4>
                                                        <ListChecks size={19} />
                                                        Questions de l'exercice
                                                    </h4>

                                                    <button
                                                        onClick={() =>
                                                            openQuestionModal(exercice)
                                                        }
                                                    >
                                                        <Plus size={16} />
                                                        Ajouter une question
                                                    </button>
                                                </div>

                                                {exercice.questions?.length > 0 ? (
                                                    exercice.questions.map(
                                                        (question, questionIndex) => (
                                                            <div
                                                                className="question-card"
                                                                key={question.id}
                                                            >
                                                                <div className="question-header">
                                                                    <div className="question-icon">
                                                                        <CircleHelp size={21} />
                                                                    </div>

                                                                    <div className="question-info">
                                                                        <h5>
                                                                            {questionIndex + 1}. {question.enonce}
                                                                        </h5>

                                                                        <div className="question-meta">
                                                                            <span>
                                                                                {getTypeLabel(question.type_question)}
                                                                            </span>

                                                                            <span>
                                                                                {question.points} point(s)
                                                                            </span>

                                                                            <span>
                                                                                {question.reponses?.length || 0} réponse(s)
                                                                            </span>
                                                                        </div>
                                                                    </div>

                                                                    <div className="question-actions">
                                                                        <button
                                                                            className="action-edit"
                                                                            title="Modifier"
                                                                            onClick={() =>
                                                                                openQuestionModal(
                                                                                    exercice,
                                                                                    question
                                                                                )
                                                                            }
                                                                        >
                                                                            <Pencil size={15} />
                                                                        </button>

                                                                        <button
                                                                            className="action-delete"
                                                                            title="Supprimer"
                                                                            onClick={() =>
                                                                                deleteQuestion(question)
                                                                            }
                                                                        >
                                                                            <Trash2 size={15} />
                                                                        </button>
                                                                    </div>
                                                                </div>

                                                                <div className="question-answers">
                                                                    {question.reponses?.map(
                                                                        (answer) => (
                                                                            <div
                                                                                key={answer.id}
                                                                                className={
                                                                                    answer.est_correcte
                                                                                        ? "answer-item correct"
                                                                                        : "answer-item"
                                                                                }
                                                                            >
                                                                                {answer.est_correcte
                                                                                    ? <CircleCheck size={16} />
                                                                                    : <CircleX size={16} />
                                                                                }

                                                                                <span>{answer.texte}</span>

                                                                                {answer.est_correcte && (
                                                                                    <strong>Bonne réponse</strong>
                                                                                )}
                                                                            </div>
                                                                        )
                                                                    )}
                                                                </div>

                                                                {question.explication && (
                                                                    <div className="question-explanation">
                                                                        <strong>Explication :</strong>
                                                                        {question.explication}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )
                                                    )
                                                ) : (
                                                    <div className="questions-empty">
                                                        <FileQuestion size={28} />
                                                        <span>
                                                            Aucune question ajoutée.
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

            {/* MODALE EXERCICE */}

            {exerciceModal && (
                <div
                    className="exercice-modal-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setExerciceModal(false);
                        }
                    }}
                >
                    <div className="exercice-modal">
                        <div className="exercice-modal-header">
                            <div>
                                <ClipboardList size={23} />

                                <h2>
                                    {editingExercice
                                        ? "Modifier l'exercice"
                                        : "Créer un exercice"}
                                </h2>
                            </div>

                            <button onClick={() => setExerciceModal(false)}>
                                <X size={21} />
                            </button>
                        </div>

                        <form onSubmit={saveExercice}>
                            <div className="exercice-modal-body">
                                <label>Chapitre *</label>

                                <select
                                    value={exerciceForm.chapitre_id}
                                    onChange={(e) => {
                                        setExerciceForm({
                                            ...exerciceForm,
                                            chapitre_id: e.target.value,
                                            lecon_id: ""
                                        });
                                    }}
                                    required
                                >
                                    <option value="">
                                        Sélectionner un chapitre
                                    </option>

                                    {chapitres.map((chapter) => (
                                        <option
                                            key={chapter.id}
                                            value={chapter.id}
                                        >
                                            {chapter.titre}
                                        </option>
                                    ))}
                                </select>

                                <label>Leçon associée (facultatif)</label>

                                <select
                                    value={exerciceForm.lecon_id}
                                    onChange={(e) =>
                                        setExerciceForm({
                                            ...exerciceForm,
                                            lecon_id: e.target.value
                                        })
                                    }
                                >
                                    <option value="">
                                        Exercice général du chapitre
                                    </option>

                                    {(
                                        String(exerciceForm.chapitre_id) === String(chapitreId)
                                            ? lecons
                                            : []
                                    ).map((lesson) => (
                                        <option
                                            key={lesson.id}
                                            value={lesson.id}
                                        >
                                            {lesson.titre}
                                        </option>
                                    ))}
                                </select>

                                <label>Titre de l'exercice *</label>

                                <input
                                    type="text"
                                    value={exerciceForm.titre}
                                    onChange={(e) =>
                                        setExerciceForm({
                                            ...exerciceForm,
                                            titre: e.target.value
                                        })
                                    }
                                    placeholder="Ex : Évaluation sur les bases de données"
                                    required
                                />

                                <label>Description</label>

                                <textarea
                                    rows="3"
                                    value={exerciceForm.description}
                                    onChange={(e) =>
                                        setExerciceForm({
                                            ...exerciceForm,
                                            description: e.target.value
                                        })
                                    }
                                    placeholder="Description de l'exercice..."
                                />

                                <label>Consignes de l'exercice</label>

                                <textarea
                                    rows="4"
                                    value={exerciceForm.instructions}
                                    onChange={(e) =>
                                        setExerciceForm({
                                            ...exerciceForm,
                                            instructions: e.target.value
                                        })
                                    }
                                    placeholder="Instructions pour les apprenants..."
                                />

                                <label>Type d'exercice *</label>

                                <select
                                    value={exerciceForm.type_exercice}
                                    onChange={(e) =>
                                        setExerciceForm({
                                            ...exerciceForm,
                                            type_exercice: e.target.value
                                        })
                                    }
                                >
                                    <option value="qcm">QCM</option>
                                    <option value="vrai_faux">Vrai / Faux</option>
                                    <option value="mixte">Mixte</option>
                                </select>

                                <div className="exercice-form-grid">
                                    <div>
                                        <label>Durée (minutes)</label>

                                        <input
                                            type="number"
                                            min="1"
                                            value={exerciceForm.duree_minutes}
                                            onChange={(e) =>
                                                setExerciceForm({
                                                    ...exerciceForm,
                                                    duree_minutes: e.target.value
                                                })
                                            }
                                            placeholder="Ex : 30"
                                        />
                                    </div>

                                    <div>
                                        <label>Note maximale</label>

                                        <input
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={exerciceForm.note_maximale}
                                            onChange={(e) =>
                                                setExerciceForm({
                                                    ...exerciceForm,
                                                    note_maximale: e.target.value
                                                })
                                            }
                                            placeholder="Ex : 20"
                                        />
                                    </div>

                                    <div>
                                        <label>Note minimale</label>

                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={exerciceForm.note_minimale}
                                            onChange={(e) =>
                                                setExerciceForm({
                                                    ...exerciceForm,
                                                    note_minimale: e.target.value
                                                })
                                            }
                                            placeholder="Ex : 10"
                                        />
                                    </div>

                                    <div>
                                        <label>Nombre de tentatives</label>

                                        <input
                                            type="number"
                                            min="0"
                                            value={exerciceForm.nombre_tentatives}
                                            onChange={(e) =>
                                                setExerciceForm({
                                                    ...exerciceForm,
                                                    nombre_tentatives: e.target.value
                                                })
                                            }
                                            placeholder="0"
                                        />

                                        <small>
                                            0 = valeur non limitée/configurée selon le backend.
                                        </small>
                                    </div>
                                </div>

                                <label>Statut</label>

                                <select
                                    value={exerciceForm.statut}
                                    onChange={(e) =>
                                        setExerciceForm({
                                            ...exerciceForm,
                                            statut: e.target.value
                                        })
                                    }
                                >
                                    <option value="brouillon">Brouillon</option>
                                    <option value="publie">Publié</option>
                                </select>
                            </div>

                            <div className="exercice-modal-footer">
                                <button
                                    type="button"
                                    className="modal-cancel"
                                    onClick={() => setExerciceModal(false)}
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

            {/* MODALE QUESTION */}

            {questionModal && (
                <div
                    className="exercice-modal-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setQuestionModal(false);
                        }
                    }}
                >
                    <div className="exercice-modal question-modal">
                        <div className="exercice-modal-header">
                            <div>
                                <FileQuestion size={23} />

                                <h2>
                                    {editingQuestion
                                        ? "Modifier la question"
                                        : "Ajouter une question"}
                                </h2>
                            </div>

                            <button onClick={() => setQuestionModal(false)}>
                                <X size={21} />
                            </button>
                        </div>

                        <form onSubmit={saveQuestion}>
                            <div className="exercice-modal-body">
                                <div className="selected-exercice-info">
                                    <ClipboardList size={17} />

                                    <span>
                                        {selectedExercice?.titre}
                                    </span>
                                </div>

                                <label>Énoncé de la question *</label>

                                <textarea
                                    rows="4"
                                    value={questionForm.enonce}
                                    onChange={(e) =>
                                        updateQuestionField(
                                            "enonce",
                                            e.target.value
                                        )
                                    }
                                    placeholder="Saisissez votre question..."
                                    required
                                />

                                <div className="exercice-form-grid">
                                    <div>
                                        <label>Type de question</label>

                                        <select
                                            value={questionForm.type_question}
                                            onChange={(e) =>
                                                updateQuestionField(
                                                    "type_question",
                                                    e.target.value
                                                )
                                            }
                                            disabled={
                                                normaliserType(selectedExercice?.type_exercice) !== "mixte"
                                            }
                                        >
                                            {normaliserType(selectedExercice?.type_exercice) === "qcm" && (
                                                <option value="qcm">QCM</option>
                                            )}

                                            {normaliserType(selectedExercice?.type_exercice) === "vrai_faux" && (
                                                <option value="vrai_faux">
                                                    Vrai / Faux
                                                </option>
                                            )}

                                            {normaliserType(selectedExercice?.type_exercice) === "mixte" && (
                                                <>
                                                    <option value="qcm">QCM</option>
                                                    <option value="vrai_faux">
                                                        Vrai / Faux
                                                    </option>
                                                    <option value="reponse_courte">
                                                        Réponse courte
                                                    </option>
                                                </>
                                            )}
                                        </select>

                                        {normaliserType(selectedExercice?.type_exercice) !== "mixte" && (
                                            <small>
                                                Le type de question est imposé par l'exercice.
                                            </small>
                                        )}
                                    </div>

                                    <div>
                                        <label>Points *</label>

                                        <input
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={questionForm.points}
                                            onChange={(e) =>
                                                updateQuestionField(
                                                    "points",
                                                    e.target.value
                                                )
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="answers-editor">
                                    <div className="answers-editor-heading">
                                        <div>
                                            <h3>Réponses proposées</h3>

                                            <p>
                                                Cochez la ou les bonnes réponses.
                                            </p>
                                        </div>

                                        {questionForm.type_question !== "vrai_faux" && (
                                            <button
                                                type="button"
                                                onClick={addAnswerField}
                                            >
                                                <Plus size={16} />
                                                Ajouter
                                            </button>
                                        )}
                                    </div>

                                    {questionForm.reponses.map(
                                        (answer, index) => (
                                            <div
                                                className="answer-editor-row"
                                                key={answer.id || index}
                                            >
                                                <button
                                                    type="button"
                                                    className={
                                                        answer.est_correcte
                                                            ? "answer-correct-button active"
                                                            : "answer-correct-button"
                                                    }
                                                    title="Définir comme bonne réponse"
                                                    onClick={() =>
                                                        markCorrectAnswer(index)
                                                    }
                                                >
                                                    {answer.est_correcte
                                                        ? <CheckCircle size={19} />
                                                        : <CircleCheck size={19} />
                                                    }
                                                </button>

                                                <input
                                                    type="text"
                                                    value={answer.texte}
                                                    onChange={(e) =>
                                                        updateAnswerField(
                                                            index,
                                                            "texte",
                                                            e.target.value
                                                        )
                                                    }
                                                    placeholder={
                                                        questionForm.type_question === "vrai_faux"
                                                            ? index === 0
                                                                ? "Vrai"
                                                                : "Faux"
                                                            : `Réponse ${index + 1}`
                                                    }
                                                />

                                                {questionForm.type_question !== "vrai_faux" &&
                                                    questionForm.reponses.length > 2 && (
                                                        <button
                                                            type="button"
                                                            className="answer-remove-button"
                                                            onClick={() =>
                                                                removeAnswerField(index)
                                                            }
                                                        >
                                                            <Trash2 size={17} />
                                                        </button>
                                                    )}
                                            </div>
                                        )
                                    )}

                                    <div className="answer-help">
                                        <CheckCircle size={16} />
                                        Une réponse cochée est considérée comme correcte.
                                    </div>
                                </div>

                                <label>Explication de la correction</label>

                                <textarea
                                    rows="3"
                                    value={questionForm.explication}
                                    onChange={(e) =>
                                        updateQuestionField(
                                            "explication",
                                            e.target.value
                                        )
                                    }
                                    placeholder="Expliquez pourquoi cette réponse est correcte..."
                                />
                            </div>

                            <div className="exercice-modal-footer">
                                <button
                                    type="button"
                                    className="modal-cancel"
                                    onClick={() => setQuestionModal(false)}
                                >
                                    Annuler
                                </button>

                                <button
                                    type="submit"
                                    className="modal-save"
                                    disabled={saving}
                                >
                                    <Save size={17} />
                                    {saving
                                        ? "Enregistrement..."
                                        : "Enregistrer la question"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default ExercicesAdmin;
