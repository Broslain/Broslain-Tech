const {
    app,
    BrowserWindow,
    shell,
    ipcMain
} = require("electron");

const path = require("path");
const { autoUpdater } = require("electron-updater");

let mainWindow;
let updateCheckStarted = false;
let isChecking = false;

const APP_URL = "https://broslain-tech.pages.dev/admin/login";
const APP_ORIGIN = "https://broslain-tech.pages.dev";

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.allowDowngrade = false;

// Vérification de l'origine des appels IPC
function isTrustedSender(event) {
    try {
        return new URL(event.senderFrame.url).origin === APP_ORIGIN;
    } catch {
        return false;
    }
}

// Envoyer les informations de mise à jour à React
function sendUpdateStatus(data) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("updater:status", data);
    }
}

// Création de la fenêtre
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1100,
        minHeight: 700,

        title: `Broslain Tech - Administration v${app.getVersion()}`,

        backgroundColor: "#f3f6fc",
        autoHideMenuBar: true,

        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true
        }
    });

    mainWindow.loadURL(APP_URL);

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith("https://")) {
            shell.openExternal(url);
        }

        return { action: "deny" };
    });

    mainWindow.on("closed", () => {
        mainWindow = null;
    });
}

// Configuration des communications React / Electron
function configureIPC() {

    ipcMain.handle("updater:get-version", (event) => {
        if (!isTrustedSender(event)) {
            throw new Error("Accès non autorisé.");
        }

        return app.getVersion();
    });

    ipcMain.handle("updater:check", async (event) => {
        if (!isTrustedSender(event)) {
            throw new Error("Accès non autorisé.");
        }

        if (!app.isPackaged) {
            return {
                state: "error",
                message: "Les mises à jour sont disponibles uniquement dans l'application installée."
            };
        }

        if (isChecking) {
            return { state: "checking" };
        }

        try {
            isChecking = true;

            sendUpdateStatus({
                state: "checking"
            });

            await autoUpdater.checkForUpdates();

            return {
                state: "checking",
                message: "Recherche des mises à jour en cours..."
            };

        } catch (error) {
            isChecking = false;

            sendUpdateStatus({
                state: "error",
                message: error.message
            });

            return {
                state: "error",
                message: error.message
            };
        }
    });

    ipcMain.handle("updater:install", (event) => {
        if (!isTrustedSender(event)) {
            throw new Error("Accès non autorisé.");
        }

        autoUpdater.quitAndInstall(false, true);

        return { success: true };
    });
}

// Gestion des événements de mise à jour
function configureUpdater() {

    if (!app.isPackaged) {
        console.log("Mises à jour désactivées en développement.");
        return;
    }

    autoUpdater.on("checking-for-update", () => {
        isChecking = true;

        sendUpdateStatus({
            state: "checking",
            message: "Recherche des mises à jour..."
        });
    });

    autoUpdater.on("update-available", (info) => {
        sendUpdateStatus({
            state: "available",
            version: info.version,
            message: "Une nouvelle version est disponible."
        });
    });

    autoUpdater.on("update-not-available", (info) => {
        isChecking = false;

        sendUpdateStatus({
            state: "not-available",
            version: info.version || app.getVersion(),
            message: "Votre application est à jour."
        });
    });

    autoUpdater.on("download-progress", (progress) => {
        sendUpdateStatus({
            state: "progress",
            percent: Math.round(progress.percent),
            transferred: progress.transferred,
            total: progress.total,
            bytesPerSecond: progress.bytesPerSecond,
            message: "Téléchargement de la mise à jour..."
        });
    });

    autoUpdater.on("update-downloaded", (info) => {
        isChecking = false;

        sendUpdateStatus({
            state: "downloaded",
            version: info.version,
            percent: 100,
            message: "Mise à jour téléchargée. Redémarrez pour l'installer."
        });
    });

    autoUpdater.on("error", (error) => {
        isChecking = false;

        console.error("Erreur de mise à jour :", error.message);

        sendUpdateStatus({
            state: "error",
            message: error.message
        });
    });

    // Première vérification automatique
    if (!updateCheckStarted) {
        updateCheckStarted = true;

        setTimeout(() => {
            autoUpdater.checkForUpdates().catch((error) => {
                console.error("Vérification impossible :", error.message);
            });
        }, 5000);

        // Vérification automatique toutes les 4 heures
        setInterval(() => {
            autoUpdater.checkForUpdates().catch((error) => {
                console.error("Vérification impossible :", error.message);
            });
        }, 4 * 60 * 60 * 1000);
    }
}

// Démarrage de l'application
app.whenReady().then(() => {
    configureIPC();

    createWindow();

    configureUpdater();

    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});