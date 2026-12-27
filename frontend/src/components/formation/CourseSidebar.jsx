import React from "react";

import {
    BookOpen,
    CheckCircle,
    ChevronDown,
    ChevronRight,
    Circle,
    PlayCircle,
    X,
} from "lucide-react";

import "./CourseSidebar.css";

function CourseSidebar({
    chapitres = [],
    progression = {},
    leconActive,
    chapitresOuverts = [],
    menuOpen = true,
    onToggleMenu,
    onToggleChapitre,
    onSelectLesson,
}) {

    const chapitreEstTermine = (chapitre) => {
        const liste = chapitre.lecons || [];

        return (
            liste.length > 0 &&
            liste.every((lecon) =>
                Number(progression[String(lecon.id)]?.progression || 0) >= 100
            )
        );
    };

    const totalLecons = chapitres.reduce(
        (total, chapitre) => total + (chapitre.lecons?.length || 0),
        0
    );

    return (
        <aside
            className={`course-sidebar ${
                menuOpen ? "course-sidebar-open" : "course-sidebar-closed"
            }`}
        >

            <div className="course-sidebar-heading">

                <div>
                    <BookOpen size={20} />
                    <h2>Programme</h2>
                </div>

                <button
                    type="button"
                    onClick={onToggleMenu}
                    className="course-sidebar-close"
                    aria-label="Fermer le programme"
                >
                    <X size={20} />
                </button>

            </div>

            <div className="course-sidebar-summary">
                <span>{chapitres.length} chapitre(s)</span>
                <span>{totalLecons} leçon(s)</span>
            </div>

            <div className="course-sidebar-chapters">

                {chapitres.length === 0 ? (
                    <p className="course-sidebar-empty">
                        Aucun chapitre disponible.
                    </p>
                ) : (

                    chapitres.map((chapitre, index) => {

                        const ouvert = chapitresOuverts.includes(chapitre.id);

                        return (
                            <div
                                className="course-chapter"
                                key={chapitre.id}
                            >

                                <button
                                    type="button"
                                    className="course-chapter-header"
                                    onClick={() => onToggleChapitre(chapitre.id)}
                                >

                                    <div className="course-chapter-number">
                                        {chapitreEstTermine(chapitre)
                                            ? <CheckCircle size={20} />
                                            : index + 1}
                                    </div>

                                    <div className="course-chapter-title">
                                        <strong>{chapitre.titre}</strong>

                                        <span>
                                            {chapitre.lecons?.length || 0} leçon(s)
                                        </span>
                                    </div>

                                    {ouvert
                                        ? <ChevronDown size={18} />
                                        : <ChevronRight size={18} />}

                                </button>

                                {ouvert && (
                                    <div className="course-chapter-lessons">

                                        {chapitre.lecons?.map((lecon, lessonIndex) => {

                                            const terminee =
                                                Number(
                                                    progression[String(lecon.id)]?.progression || 0
                                                ) >= 100;

                                            const active =
                                                String(leconActive?.id) === String(lecon.id);

                                            return (
                                                <button
                                                    type="button"
                                                    key={lecon.id}
                                                    className={`course-lesson ${
                                                        active ? "active" : ""
                                                    }`}
                                                    onClick={() => onSelectLesson(lecon)}
                                                >

                                                    <div className="course-lesson-status">
                                                        {terminee
                                                            ? <CheckCircle size={17} />
                                                            : active
                                                                ? <PlayCircle size={17} />
                                                                : <Circle size={17} />}
                                                    </div>

                                                    <div className="course-lesson-title">
                                                        <span>
                                                            {lessonIndex + 1}. {lecon.titre}
                                                        </span>

                                                        <small>
                                                            {lecon.duree_minutes
                                                                ? `${lecon.duree_minutes} min`
                                                                : "Leçon"}
                                                        </small>
                                                    </div>

                                                </button>
                                            );
                                        })}

                                    </div>
                                )}

                            </div>
                        );
                    })
                )}

            </div>

        </aside>
    );
}

export default CourseSidebar;