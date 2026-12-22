const App = {
    isSubmitting: false,
    deletedTasksStack: [],

    async init() {
        this.setDefaultDateTime();
        DebugUI.init();
        await NotificationService.requestPermission();
        this.bindEvents();
        BackupManager.init();
        EditManager.init();


        const tasks = await this.ensureUniqueNotifIds();
        await NotificationService.syncUpcomingAlerts(tasks);
        await this.render(tasks);

        setInterval(() => {
            if (!document.hidden) this.render();
        }, 30000);

        document.addEventListener('resume', async () => {
            const currentTasks = await StorageService.getTasks();
            await NotificationService.syncUpcomingAlerts(currentTasks);
            await this.render(currentTasks);
        });
    },

    generateUniqueNotifId(existingTasks) {
        const usedIds = new Set(existingTasks.map(t => t.notifBaseId));
        let candidate;
        do {
            candidate = (Math.floor(Math.random() * 600000) + 1) * 10;
        } while (usedIds.has(candidate));
        return candidate;
    },

    async ensureUniqueNotifIds() {
        const tasks = await StorageService.getTasks();
        let changed = false;
        tasks.forEach(t => {
            if (!t.notifBaseId) {
                t.notifBaseId = this.generateUniqueNotifId(tasks);
                changed = true;
            }
        });
        if (changed) await StorageService.saveTasks(tasks);
        return tasks;
    },

    setDefaultDateTime() {
        const now = new Date();
        now.setHours(now.getHours() + 2);
        const pad = (n) => String(n).padStart(2, '0');
        const localISO = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
        document.getElementById('deadline').value = localISO;
    },

    bindEvents() {
        document.getElementById('btnNotify').addEventListener('click', async () => {
            await NotificationService.requestPermission();
        });

        document.getElementById('taskForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            if (this.isSubmitting) return;

            const titleInput = document.getElementById('title');
            const deadlineInput = document.getElementById('deadline');
            const cleanTitle = titleInput.value.trim();

            if (!cleanTitle || !deadlineInput.value || isNaN(new Date(deadlineInput.value).getTime())) {
                return;
            }

            this.isSubmitting = true;
            try {
                const currentTasks = await StorageService.getTasks();
                const newTask = {
                    id: Date.now(),
                    notifBaseId: this.generateUniqueNotifId(currentTasks),
                    title: cleanTitle,
                    category: document.getElementById('category').value,
                    importance: document.getElementById('importance').value,
                    deadline: deadlineInput.value,
                    notes: document.getElementById('notes').value.trim() || ''
                };

                currentTasks.push(newTask);
                await StorageService.saveTasks(currentTasks);

                try {
                    await NotificationService.syncUpcomingAlerts(currentTasks);
                } catch (notifyErr) {
                    console.warn('Notificacao falhou, mas continua renderizando:', notifyErr);
                }

                titleInput.value = '';
                document.getElementById('notes').value = '';
                await this.render(currentTasks);
            } finally {
                this.isSubmitting = false;
            }
        });

        document.getElementById('btnUndo').addEventListener('click', async () => {
            await this.undoCompleteTask();
        });
    },

    async render(preloadedTasks = null) {
        const tasks = preloadedTasks || await StorageService.getTasks();
        UI.renderTasks(tasks);
    },

    async completeTask(id) {
        const tasks = await StorageService.getTasks();
        const target = tasks.find(t => t.id === id);
        if (!target) return;

        this.deletedTasksStack.push(target);
        const filtered = tasks.filter(t => t.id !== id);

        await StorageService.saveTasks(filtered);

        try {
            await NotificationService.syncUpcomingAlerts(filtered);
        } catch (notifyErr) {
            console.warn('Notificacao falhou, mas continua renderizando:', notifyErr);
        }

        await this.render(filtered);

        const undoCallback = () => {
            const restored = this.deletedTasksStack.pop();
            if (restored) UI.hideUndoToast();
        };

        UI.showUndoToast(target.title, undoCallback);
    },

    async undoCompleteTask() {
        if (this.deletedTasksStack.length === 0) return;
        UI.hideUndoToast();

        const target = this.deletedTasksStack.pop();
        const tasks = await StorageService.getTasks();
        if (!tasks.some(t => t.id === target.id)) {
            tasks.push(target);
            await StorageService.saveTasks(tasks);

            try {
                await NotificationService.syncUpcomingAlerts(tasks);
            } catch (notifyErr) {
                console.warn('Notificacao falhou, mas continua renderizando:', notifyErr);
            }

            await this.render(tasks);
        }
    },

};

document.addEventListener('DOMContentLoaded', () => App.init());
