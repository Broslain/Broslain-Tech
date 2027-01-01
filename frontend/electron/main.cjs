
const {
    app,
    BrowserWindow,
    shell,
    dialog,
    Notification
} = require("electron");

const { autoUpdater } = require("electron-updater");

let mainWindow;
let updateCheckStarted = false;

const APP_URL = "https://broslain-tech.pages.dev/admin/login";

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;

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

function configureUpdater() {
    if (!app.isPackaged) {
        console.log("Mises à jour désactivées en mode développement.");
        return;
    }

    autoUpdater.on("checking-for-update", () => {
        console.log("Recherche de mises à jour...");
    });

    autoUpdater.on("update-available", (info) => {
        console.log("Mise à jour disponible :", info.version);

        dialog.showMessageBox(mainWindow, {
            type: "info",
            title: "Mise à jour disponible",
            message: "Une nouvelle version de Broslain Tech est disponible.",
            detail: `Version installée : ${app.getVersion()}\nNouvelle version : ${info.version}\n\nLe téléchargement va commencer automatiquement.`,
            buttons: ["OK"]
        });
    });

    autoUpdater.on("download-progress", (progress) => {
        console.log(
            `Téléchargement : ${Math.round(progress.percent)}%`
        );
    });

    autoUpdater.on("update-downloaded", async (info) => {
        const result = await dialog.showMessageBox(mainWindow, {
            type: "info",
            title: "Mise à jour prête",
            message: "La nouvelle version de Broslain Tech est téléchargée.",
            detail: `Version ${info.version} prête à être installée.\n\nVoulez-vous redémarrer maintenant ?`,
            buttons: ["Redémarrer maintenant", "Plus tard"],
            defaultId: 0,
            cancelId: 1
        });

        if (result.response === 0) {
            autoUpdater.quitAndInstall();
        } else if (Notification.isSupported()) {
            new Notification({
                title: "Broslain Tech",
                body: "La mise à jour sera installée à la fermeture de l'application."
            }).show();
        }
    });

    autoUpdater.on("update-not-available", () => {
        console.log("Broslain Tech est à jour.");
    });

    autoUpdater.on("error", (error) => {
        console.error("Erreur de mise à jour :", error.message);
    });

    if (!updateCheckStarted) {
        updateCheckStarted = true;

        setTimeout(() => {
            autoUpdater.checkForUpdates().catch((error) => {
                console.error("Vérification impossible :", error.message);
            });
        }, 5000);

        setInterval(() => {
            autoUpdater.checkForUpdates().catch((error) => {
                console.error("Vérification impossible :", error.message);
            });
        }, 4 * 60 * 60 * 1000);
    }
}

app.whenReady().then(() => {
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