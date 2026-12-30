
import React, {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import {
    CheckCircle,
    Clock,
    AlertCircle,
    Download,
    ExternalLink,
    FileText,
    PlayCircle
} from "lucide-react";

import { API_ORIGIN as API_URL } from "../../config/api";

import "./VideoPlayer.css";

// ======================================================
// CHARGEMENT DE L'API YOUTUBE
// ======================================================

let youtubeApiPromise = null;

const chargerYoutubeAPI = () => {
    if (window.YT && window.YT.Player) {
        return Promise.resolve(window.YT);
    }

    if (youtubeApiPromise) {
        return youtubeApiPromise;
    }

    youtubeApiPromise = new Promise((resolve, reject) => {
        const ancienScript = document.querySelector(
            'script[src="https://www.youtube.com/iframe_api"]'
        );

        const ancienCallback = window.onYouTubeIframeAPIReady;

        window.onYouTubeIframeAPIReady = () => {
            if (typeof ancienCallback === "function") {
                ancienCallback();
            }

            resolve(window.YT);
        };

        if (!ancienScript) {
            const script = document.createElement("script");

            script.src = "https://www.youtube.com/iframe_api";
            script.async = true;

            script.onerror = () => {
                youtubeApiPromise = null;
                reject(new Error("Impossible de charger YouTube."));
            };

            document.head.appendChild(script);
        }
    });

    return youtubeApiPromise;
};

// ======================================================
// EXTRACTION ID YOUTUBE
// ======================================================

const extraireYoutubeId = (url) => {
    if (!url) return null;

    try {
        const urlObj = new URL(url);

        if (urlObj.hostname.includes("youtu.be")) {
            return urlObj.pathname.replace("/", "");
        }

        if (urlObj.hostname.includes("youtube.com")) {
            if (urlObj.pathname === "/watch") {
                return urlObj.searchParams.get("v");
            }

            if (urlObj.pathname.startsWith("/embed/")) {
                return urlObj.pathname.split("/")[2];
            }

            if (urlObj.pathname.startsWith("/shorts/")) {
                return urlObj.pathname.split("/")[2];
            }
        }

        return null;
    } catch {
        return null;
    }
};

// ======================================================
// COMPOSANT PRINCIPAL
// ======================================================

function VideoPlayer({
    lecon,
    apiUrl = API_URL
}) {
    // --------------------------------------------------
    // REFS
    // --------------------------------------------------

    const videoRef = useRef(null);
    const youtubeContainerRef = useRef(null);
    const youtubePlayerRef = useRef(null);
    const heartbeatIntervalRef = useRef(null);
    const heartbeatEnCoursRef = useRef(false);
    const mountedRef = useRef(true);

    // --------------------------------------------------
    // ETATS
    // --------------------------------------------------

    const [secondes, setSecondes] = useState(0);
    const [secondesRequises, setSecondesRequises] = useState(0);
    const [valide, setValide] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [erreur, setErreur] = useState("");
    const [chargement, setChargement] = useState(true);

    // PDF sécurisé
    const [pdfBlobUrl, setPdfBlobUrl] = useState("");
    const [chargementPDF, setChargementPDF] = useState(false);
    const [erreurPDF, setErreurPDF] = useState("");

    // --------------------------------------------------
    // DONNEES LEÇON
    // --------------------------------------------------

    const leconId = lecon?.id;

    const typeContenu = lecon?.type_contenu || "";

    const url = lecon?.url_video || "";

    const dureeMinutes = Number(lecon?.duree_minutes || 0);

    const titre = lecon?.titre || "Contenu de la leçon";

    const description = lecon?.description || "";

    const token = localStorage.getItem("userToken");

    const youtubeId = extraireYoutubeId(url);

    const estYoutube = Boolean(youtubeId);

    const estVimeo = url.includes("vimeo.com");

    const estVideoLocale =
        typeContenu === "video" &&
        !estYoutube &&
        !estVimeo;

    const estPDF = typeContenu === "pdf";

    const estTexte = typeContenu === "texte";

    const estLien = typeContenu === "lien";

    // --------------------------------------------------
    // URL DU CONTENU
    // --------------------------------------------------

    const obtenirUrl = useCallback((fichier) => {
        if (!fichier) return "";

        if (
            fichier.startsWith("http://") ||
            fichier.startsWith("https://") ||
            fichier.startsWith("blob:")
        ) {
            return fichier;
        }

        return `${apiUrl.replace(/\/$/, "")}/${fichier.replace(
            /^\//,
            ""
        )}`;
    }, [apiUrl]);

    const videoUrl = obtenirUrl(url);

    // --------------------------------------------------
    // HEADERS
    // --------------------------------------------------

    const obtenirHeaders = useCallback(() => ({
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
    }), [token]);

    // --------------------------------------------------
    // CHARGEMENT PDF AUTHENTIFIÉ
    // --------------------------------------------------

    useEffect(() => {
        if (!estPDF || !leconId || !token) {
            setPdfBlobUrl("");
            setChargementPDF(false);

            if (estPDF && !token) {
                setErreurPDF("Vous devez être connecté pour consulter ce PDF.");
            }

            return;
        }

        const controller = new AbortController();

        let nouvelleUrl = "";

        setChargementPDF(true);
        setErreurPDF("");
        setPdfBlobUrl("");

        const chargerPDF = async () => {
            try {
                const response = await fetch(
                    `${apiUrl.replace(/\/$/, "")}/api/lecons/${leconId}/pdf`,
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${token}`
                        },
                        signal: controller.signal
                    }
                );

                if (!response.ok) {
                    let message = "Impossible de charger le document PDF.";

                    try {
                        const data = await response.json();
                        message = data.message || message;
                    } catch {
                        // La réponse n'est pas nécessairement du JSON.
                    }

                    throw new Error(message);
                }

                const blob = await response.blob();

                if (
                    blob.type &&
                    blob.type !== "application/pdf" &&
                    !blob.type.includes("octet-stream")
                ) {
                    throw new Error("Le fichier reçu n'est pas un PDF valide.");
                }

                nouvelleUrl = URL.createObjectURL(blob);

                if (!controller.signal.aborted) {
                    setPdfBlobUrl(nouvelleUrl);
                } else {
                    URL.revokeObjectURL(nouvelleUrl);
                }

            } catch (error) {
                if (error.name !== "AbortError") {
                    console.error("ERREUR CHARGEMENT PDF :", error);
                    setErreurPDF(error.message);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setChargementPDF(false);
                }
            }
        };

        chargerPDF();

        return () => {
            controller.abort();

            if (nouvelleUrl) {
                URL.revokeObjectURL(nouvelleUrl);
            }
        };

    }, [
        estPDF,
        leconId,
        token,
        apiUrl
    ]);

    // --------------------------------------------------
    // CHARGER LE VISIONNAGE
    // --------------------------------------------------

    const chargerVisionnage = useCallback(async () => {
        if (!leconId || !token) {
            setChargement(false);
            return;
        }

        try {
            const response = await fetch(
                `${apiUrl}/api/progression/visionnage/${leconId}`,
                {
                    method: "GET",
                    headers: obtenirHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Erreur de récupération du visionnage."
                );
            }

            if (!mountedRef.current) return;

            setSecondes(Number(data.secondes_visionnees || 0));
            setSecondesRequises(Number(data.secondes_requises || 0));
            setValide(Boolean(data.valide));

        } catch (error) {
            console.error("ERREUR CHARGEMENT VISIONNAGE :", error);

            if (mountedRef.current) {
                setErreur(error.message);
            }
        } finally {
            if (mountedRef.current) {
                setChargement(false);
            }
        }
    }, [
        leconId,
        token,
        apiUrl,
        obtenirHeaders
    ]);

    // --------------------------------------------------
    // DEMARRER LE SUIVI
    // --------------------------------------------------

    const demarrerVisionnage = useCallback(async () => {
        if (!leconId || !token) return;

        try {
            const response = await fetch(
                `${apiUrl}/api/progression/visionnage/${leconId}/demarrer`,
                {
                    method: "POST",
                    headers: obtenirHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Impossible de démarrer le suivi."
                );
            }

        } catch (error) {
            console.error("ERREUR DEMARRAGE VISIONNAGE :", error);

            if (mountedRef.current) {
                setErreur(error.message);
            }
        }
    }, [
        leconId,
        token,
        apiUrl,
        obtenirHeaders
    ]);

    // --------------------------------------------------
    // ENVOYER HEARTBEAT
    // --------------------------------------------------

    const envoyerHeartbeat = useCallback(async (lectureActive) => {
        if (!leconId || !token || valide) return;

        if (heartbeatEnCoursRef.current) return;

        heartbeatEnCoursRef.current = true;

        try {
            const response = await fetch(
                `${apiUrl}/api/progression/visionnage/${leconId}/coeur`,
                {
                    method: "POST",
                    headers: obtenirHeaders(),
                    body: JSON.stringify({
                        lecture_active: Boolean(lectureActive)
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Erreur pendant le suivi."
                );
            }

            if (!mountedRef.current) return;

            setSecondes(Number(data.secondes_visionnees || 0));
            setSecondesRequises(Number(data.secondes_requises || 0));

            if (data.valide) {
                setValide(true);
                setPlaying(false);

                if (heartbeatIntervalRef.current) {
                    clearInterval(heartbeatIntervalRef.current);
                    heartbeatIntervalRef.current = null;
                }
            }

        } catch (error) {
            console.error("ERREUR HEARTBEAT :", error);
        } finally {
            heartbeatEnCoursRef.current = false;
        }
    }, [
        leconId,
        token,
        apiUrl,
        valide,
        obtenirHeaders
    ]);

    // --------------------------------------------------
    // INITIALISATION LEÇON
    // --------------------------------------------------

    useEffect(() => {
        mountedRef.current = true;

        setSecondes(0);
        setSecondesRequises(0);
        setValide(false);
        setPlaying(false);
        setErreur("");
        setChargement(true);

        heartbeatEnCoursRef.current = false;

        if (heartbeatIntervalRef.current) {
            clearInterval(heartbeatIntervalRef.current);
            heartbeatIntervalRef.current = null;
        }

        if (youtubePlayerRef.current) {
            try {
                youtubePlayerRef.current.destroy();
            } catch (error) {
                console.error(error);
            }

            youtubePlayerRef.current = null;
        }

        chargerVisionnage();

        if (typeContenu === "video") {
            demarrerVisionnage();
        }

        return () => {
            mountedRef.current = false;

            if (heartbeatIntervalRef.current) {
                clearInterval(heartbeatIntervalRef.current);
                heartbeatIntervalRef.current = null;
            }

            if (youtubePlayerRef.current) {
                try {
                    youtubePlayerRef.current.destroy();
                } catch (error) {
                    console.error(error);
                }

                youtubePlayerRef.current = null;
            }
        };

    }, [
        leconId,
        typeContenu,
        chargerVisionnage,
        demarrerVisionnage
    ]);

    // --------------------------------------------------
    // GESTION DU TIMER
    // --------------------------------------------------

    useEffect(() => {
        if (!playing || valide) {
            if (heartbeatIntervalRef.current) {
                clearInterval(heartbeatIntervalRef.current);
                heartbeatIntervalRef.current = null;
            }

            return;
        }

        envoyerHeartbeat(true);

        heartbeatIntervalRef.current = setInterval(() => {
            envoyerHeartbeat(true);
        }, 15000);

        return () => {
            if (heartbeatIntervalRef.current) {
                clearInterval(heartbeatIntervalRef.current);
                heartbeatIntervalRef.current = null;
            }
        };

    }, [
        playing,
        valide,
        envoyerHeartbeat
    ]);

    // --------------------------------------------------
    // VISIBILITE DE LA PAGE
    // --------------------------------------------------

    useEffect(() => {
        const gererVisibilite = () => {
            if (document.hidden && playing) {
                setPlaying(false);
                envoyerHeartbeat(false);
            }
        };

        document.addEventListener("visibilitychange", gererVisibilite);

        return () => {
            document.removeEventListener("visibilitychange", gererVisibilite);
        };
    }, [
        playing,
        envoyerHeartbeat
    ]);

    // --------------------------------------------------
    // VIDEO LOCALE : PLAY
    // --------------------------------------------------

    const handlePlay = () => {
        if (valide) {
            videoRef.current?.pause();
            return;
        }

        setPlaying(true);
        setErreur("");
    };

    // --------------------------------------------------
    // VIDEO LOCALE : PAUSE
    // --------------------------------------------------

    const handlePause = () => {
        setPlaying(false);
        envoyerHeartbeat(false);
    };

    // --------------------------------------------------
    // VIDEO LOCALE : FIN
    // --------------------------------------------------

    const handleEnded = () => {
        setPlaying(false);
        envoyerHeartbeat(false);
    };

    // --------------------------------------------------
    // YOUTUBE
    // --------------------------------------------------

    useEffect(() => {
        if (
            !estYoutube ||
            !youtubeId ||
            !youtubeContainerRef.current ||
            valide
        ) {
            return;
        }

        let annule = false;

        const initialiserYoutube = async () => {
            try {
                const YT = await chargerYoutubeAPI();

                if (annule || !youtubeContainerRef.current) {
                    return;
                }

                const playerElement = document.createElement("div");

                playerElement.className = "youtube-player";

                youtubeContainerRef.current.innerHTML = "";

                youtubeContainerRef.current.appendChild(playerElement);

                youtubePlayerRef.current = new YT.Player(
                    playerElement,
                    {
                        videoId: youtubeId,

                        playerVars: {
                            autoplay: 0,
                            controls: 1,
                            rel: 0,
                            modestbranding: 1
                        },

                        events: {
                            onReady: () => {
                                if (mountedRef.current) {
                                    setChargement(false);
                                }
                            },

                            onStateChange: (event) => {
                                if (annule) return;

                                if (event.data === YT.PlayerState.PLAYING) {
                                    setPlaying(true);
                                } else {
                                    setPlaying(false);

                                    if (
                                        event.data === YT.PlayerState.PAUSED ||
                                        event.data === YT.PlayerState.ENDED
                                    ) {
                                        envoyerHeartbeat(false);
                                    }
                                }
                            },

                            onError: () => {
                                if (mountedRef.current) {
                                    setErreur(
                                        "Impossible de lire cette vidéo YouTube."
                                    );
                                }
                            }
                        }
                    }
                );

            } catch (error) {
                console.error(error);

                if (mountedRef.current) {
                    setErreur(
                        "Le lecteur YouTube n'a pas pu être chargé."
                    );
                }
            }
        };

        initialiserYoutube();

        return () => {
            annule = true;

            if (youtubePlayerRef.current) {
                try {
                    youtubePlayerRef.current.destroy();
                } catch (error) {
                    console.error(error);
                }

                youtubePlayerRef.current = null;
            }
        };

    }, [
        estYoutube,
        youtubeId
    ]);

    // --------------------------------------------------
    // POURCENTAGE VISIONNAGE
    // --------------------------------------------------

    const pourcentage = secondesRequises > 0
        ? Math.min(
            100,
            Math.round((secondes / secondesRequises) * 100)
        )
        : 0;

    // --------------------------------------------------
    // FORMAT TEMPS
    // --------------------------------------------------

    const formaterTemps = (temps) => {
        const minutes = Math.floor(temps / 60);

        const secondesRestantes = temps % 60;

        return `${minutes}:${String(secondesRestantes).padStart(2, "0")}`;
    };

    // --------------------------------------------------
    // AFFICHAGE CHARGEMENT
    // --------------------------------------------------

    if (chargement && !estYoutube) {
        return (
            <div className="video-player-empty">
                Chargement du contenu...
            </div>
        );
    }

    // --------------------------------------------------
    // AFFICHAGE PRINCIPAL
    // --------------------------------------------------

    return (
        <div className="video-player-container">

            {/* EN-TETE */}

            <div className="video-player-header">
                <div>
                    <h2>{titre}</h2>

                    <p>
                        {description ||
                            "Suivez cette leçon pour progresser dans votre formation."}
                    </p>
                </div>

                {typeContenu === "video" && (
                    <div className="video-duration">
                        <Clock size={16} />

                        <span>
                            {dureeMinutes > 0
                                ? `${dureeMinutes} min`
                                : "Vidéo"}
                        </span>
                    </div>
                )}
            </div>

            {/* ERREUR */}

            {erreur && (
                <div className="video-player-error">
                    <AlertCircle size={20} />
                    <span>{erreur}</span>
                </div>
            )}

            {/* VIDEO YOUTUBE */}

            {estYoutube && (
                <div
                    ref={youtubeContainerRef}
                    className="video-youtube-wrapper"
                />
            )}

            {/* VIDEO LOCALE */}

            {estVideoLocale && (
                <>
                    {videoUrl ? (
                        <video
                            ref={videoRef}
                            className="video-player"
                            src={videoUrl}
                            controls
                            playsInline
                            preload="metadata"
                            onPlay={handlePlay}
                            onPause={handlePause}
                            onEnded={handleEnded}
                            onError={() => {
                                setErreur(
                                    "Impossible de charger cette vidéo."
                                );
                            }}
                        />
                    ) : (
                        <div className="video-player-empty">
                            <AlertCircle size={24} />
                            <p>
                                Aucune vidéo n'est disponible pour cette leçon.
                            </p>
                        </div>
                    )}
                </>
            )}

            {/* VIMEO */}

            {estVimeo && (
                <div className="video-player-warning">
                    <AlertCircle size={20} />

                    <span>
                        Le suivi automatique du temps de visionnage
                        n'est pas encore disponible pour Vimeo.
                        Utilise une vidéo locale ou YouTube pour
                        bénéficier du suivi.
                    </span>
                </div>
            )}

            {/* PDF SÉCURISÉ */}

            {estPDF && (
                <>
                    {chargementPDF ? (
                        <div className="video-player-empty">
                            <FileText size={30} />
                            <p>Chargement sécurisé du document PDF...</p>
                        </div>
                    ) : erreurPDF ? (
                        <div className="video-player-error">
                            <AlertCircle size={20} />
                            <span>{erreurPDF}</span>
                        </div>
                    ) : pdfBlobUrl ? (
                        <>
                            <iframe
                                src={pdfBlobUrl}
                                title={titre}
                                className="pdf-player"
                            />

                            <a
                                href={pdfBlobUrl}
                                download={`${titre.replace(/[\\/:*?"<>|]/g, "_")}.pdf`}
                                className="video-player-download"
                            >
                                <Download size={17} />
                                Télécharger le document
                            </a>
                        </>
                    ) : (
                        <div className="video-player-empty">
                            <FileText size={30} />
                            <p>
                                Aucun document PDF disponible.
                            </p>
                        </div>
                    )}
                </>
            )}

            {/* TEXTE */}

            {estTexte && (
                <div className="lesson-text-content">
                    {lecon?.contenu ? (
                        <div
                            dangerouslySetInnerHTML={{
                                __html: lecon.contenu
                            }}
                        />
                    ) : (
                        <p>
                            Aucun contenu texte disponible.
                        </p>
                    )}
                </div>
            )}

            {/* LIEN EXTERNE */}

            {estLien && (
                <div className="video-player-empty">
                    <ExternalLink size={32} />

                    <p>
                        Consultez le contenu externe de cette leçon.
                    </p>

                    {url && (
                        <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="video-player-download"
                        >
                            <ExternalLink size={17} />
                            Ouvrir le contenu
                        </a>
                    )}
                </div>
            )}

            {/* PROGRESSION VIDEO */}

            {typeContenu === "video" && (
                <div className="video-progress-info">
                    <div className="video-progress-title">
                        <span>
                            Temps de visionnage validé
                        </span>

                        <strong>
                            {pourcentage} %
                        </strong>
                    </div>

                    <div className="video-progress-track">
                        <div
                            className="video-progress-fill"
                            style={{
                                width: `${pourcentage}%`
                            }}
                        />
                    </div>

                    <div className="video-progress-time">
                        {formaterTemps(secondes)}
                        {" / "}
                        {formaterTemps(secondesRequises)}
                    </div>

                    {valide ? (
                        <div className="video-success">
                            <CheckCircle size={18} />
                            Visionnage validé !
                        </div>
                    ) : (
                        <div className="video-waiting">
                            <Clock size={17} />
                            Continuez à regarder la vidéo
                            pour valider cette leçon.
                        </div>
                    )}

                    <p className="video-player-note">
                        Le temps est enregistré automatiquement.
                        Vous pouvez reprendre votre visionnage
                        ultérieurement.
                    </p>
                </div>
            )}

            {/* INFORMATION CONTENU */}

            {typeContenu !== "video" && (
                <div className="video-player-note">
                    <PlayCircle size={15} />
                    Consultez entièrement le contenu de cette leçon
                    avant de passer à la suivante.
                </div>
            )}

        </div>
    );
}

export default VideoPlayer;

