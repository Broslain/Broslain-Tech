const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopUpdater", {
    isElectron: true,

    getVersion: () => {
        return ipcRenderer.invoke("updater:get-version");
    },

    checkForUpdates: () => {
        return ipcRenderer.invoke("updater:check");
    },

    installUpdate: () => {
        return ipcRenderer.invoke("updater:install");
    },

    onStatus: (callback) => {
        const listener = (_event, data) => callback(data);

        ipcRenderer.on("updater:status", listener);

        return () => {
            ipcRenderer.removeListener("updater:status", listener);
        };
    }
});