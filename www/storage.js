const StorageService = {
    KEY: 'smartTasks_android_v1',

    _getPreferences() {
        return Capacitor?.Plugins?.Preferences;
    },

    async getTasks() {
        const Preferences = this._getPreferences();
        if (Preferences) {
            try {
                const { value } = await Preferences.get({ key: this.KEY });
                if (!value) return [];
                const parsed = JSON.parse(value);
                return Array.isArray(parsed) ? parsed : [];
            } catch (err) {
                console.error('Erro ao ler dados salvos (Preferences):', err);
            }
        }
        // Fallback localStorage para teste em navegador
        try {
            const raw = localStorage.getItem(this.KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
            console.error('Erro ao ler dados salvos (localStorage):', err);
            return [];
        }
    },

    async saveTasks(tasks) {
        const Preferences = this._getPreferences();
        if (Preferences) {
            try {
                await Preferences.set({
                    key: this.KEY,
                    value: JSON.stringify(tasks)
                });
                return;
            } catch (err) {
                console.error('Erro ao salvar dados (Preferences):', err);
            }
        }
        // Fallback localStorage para teste em navegador
        try {
            localStorage.setItem(this.KEY, JSON.stringify(tasks));
        } catch (err) {
            console.error('Erro ao salvar dados (localStorage):', err);
        }
    },

    async addTask(task) {
        const tasks = await this.getTasks();
        tasks.push(task);
        await this.saveTasks(tasks);
    },

    async removeTask(id) {
        const tasks = await this.getTasks();
        const filtered = tasks.filter(t => t.id !== id);
        await this.saveTasks(filtered);
    }
};
