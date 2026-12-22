const NotificationService = {
    CHANNEL_DAILY: 'prazos_dia_v1',
    CHANNEL_URGENT: 'prazos_urgentes_v1',

    _getLocalNotifications() {
        const ln = Capacitor?.Plugins?.LocalNotifications;
        console.log('[DEBUG] LocalNotifications plugin:', ln ? 'disponível' : 'NÃO DISPONÍVEL');
        return ln;
    },

    async setupChannels() {
        const LocalNotifications = this._getLocalNotifications();
        if (!LocalNotifications) {
            console.log('[DEBUG] setupChannels: plugin não disponível');
            return;
        }
        console.log('[DEBUG] setupChannels: criando canais...');
        try {
            await LocalNotifications.createChannel({
                id: this.CHANNEL_DAILY,
                name: 'Lembretes do Dia',
                description: 'Resumo de compromissos e prazos do dia',
                importance: 3,
                visibility: 1
            });
            console.log('[DEBUG] Canal DIÁRIO criado com sucesso');

            await LocalNotifications.createChannel({
                id: this.CHANNEL_URGENT,
                name: 'Alertas Críticos de Prazo',
                description: 'Avisos de 1 hora antes e vencimento imediato',
                importance: 5,
                visibility: 1,
                vibration: true
            });
            console.log('[DEBUG] Canal URGENTE criado com sucesso');
        } catch (err) {
            console.warn('[DEBUG] Canais não configurados:', err);
        }
    },

    async requestPermission() {
        const LocalNotifications = this._getLocalNotifications();
        if (!LocalNotifications) {
            console.log('[DEBUG] requestPermission: plugin não disponível');
            return;
        }
        console.log('[DEBUG] requestPermission: solicitando permissão ao sistema...');
        try {
            const status = await LocalNotifications.requestPermissions();
            console.log('[DEBUG] requestPermission: status recebido =', JSON.stringify(status));
            const btn = document.getElementById('btnNotify');
            if (status.display === 'granted') {
                console.log('[DEBUG] Permissão CONCEDIDA pelo usuário');
                await this.setupChannels();
                if (btn) btn.textContent = "Notificações ativas";
            } else {
                console.log('[DEBUG] Permissão NÃO concedida:', status);
                if (btn) btn.textContent = "Notificações bloqueadas";
            }
        } catch (err) {
            console.warn('[DEBUG] Permissão de notificação indisponível:', err);
        }
    },

    // Sincroniza apenas os próximos 100 alarmes (evita o limite fatal de 500 alarmes do Android)
    async syncUpcomingAlerts(tasks) {
        const LocalNotifications = this._getLocalNotifications();
        if (!LocalNotifications) {
            console.log('[DEBUG] syncUpcomingAlerts: plugin não disponível');
            return;
        }
        console.log('[DEBUG] syncUpcomingAlerts: iniciando com', tasks.length, 'tarefas');
        try {
            await this.setupChannels();

            const pending = await LocalNotifications.getPending();
            console.log('[DEBUG] Alarmes pendentes antes de cancelar:', pending.notifications ? pending.notifications.length : 0);
            if (pending.notifications && pending.notifications.length > 0) {
                await LocalNotifications.cancel({ notifications: pending.notifications });
                console.log('[DEBUG] Alarmes pendentes cancelados');
            }

            const now = Date.now();
            const futureTasks = tasks
                .filter(t => new Date(t.deadline).getTime() > now)
                .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
                .slice(0, 100);
            
            console.log('[DEBUG] Tarefas futuras para alarmar:', futureTasks.length);
            futureTasks.forEach((t, i) => {
                console.log(`[DEBUG] Tarefa ${i+1}: "${t.title}" | deadline: ${t.deadline} | baseId: ${t.notifBaseId}`);
            });

            const notifications = [];

            futureTasks.forEach(task => {
                const cleanTitle = PriorityEngine.stripMarkdown(task.title);
                const dueDate = new Date(task.deadline);
                const dueTime = dueDate.getTime();
                const baseId = task.notifBaseId;

                console.log(`[DEBUG] Processando: "${cleanTitle}" | now: ${new Date(now).toISOString()} | dueTime: ${new Date(dueTime).toISOString()}`);

                // 1. No dia do evento às 08:00 (Prioridade 3)
                const morningOfEvent = new Date(
                    dueDate.getFullYear(),
                    dueDate.getMonth(),
                    dueDate.getDate(),
                    8, 0, 0
                );
                const cond1 = morningOfEvent.getTime() > now && (dueTime - morningOfEvent.getTime()) > (60 * 60 * 1000);
                console.log(`[DEBUG] Notificação manhã (08:00): ${cond1 ? 'AGENDAR' : 'pular'} | morningOfEvent: ${morningOfEvent.toISOString()}`);
                if (cond1) {
                    const horaFormatada = dueDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    notifications.push({
                        id: baseId + 1,
                        channelId: this.CHANNEL_DAILY,
                        title: `Hoje às ${horaFormatada}: ${cleanTitle}`,
                        body: `Compromisso/Prazo agendado para hoje (${task.category}).`,
                        schedule: { at: morningOfEvent, allowWhileIdle: true }
                    });
                }

                // 2. 1 hora antes (Prioridade 5)
                const oneHourBefore = dueTime - (60 * 60 * 1000);
                const cond2 = oneHourBefore > now;
                console.log(`[DEBUG] Notificação 1h antes: ${cond2 ? 'AGENDAR' : 'pular'} | oneHourBefore: ${new Date(oneHourBefore).toISOString()}`);
                if (cond2) {
                    notifications.push({
                        id: baseId + 2,
                        channelId: this.CHANNEL_URGENT,
                        title: `Falta 1 hora: ${cleanTitle}`,
                        body: `O prazo desta ${task.category.toLowerCase()} encerra em 60 minutos.`,
                        schedule: { at: new Date(oneHourBefore), allowWhileIdle: true }
                    });
                }

                // 3. Na hora exata (Prioridade 5)
                const cond3 = dueTime > now;
                console.log(`[DEBUG] Notificação hora exata: ${cond3 ? 'AGENDAR' : 'pular'} | dueTime: ${new Date(dueTime).toISOString()}`);
                if (cond3) {
                    notifications.push({
                        id: baseId + 3,
                        channelId: this.CHANNEL_URGENT,
                        title: `Prazo encerrado: ${cleanTitle}`,
                        body: `O horário limite definido chegou agora.`,
                        schedule: { at: new Date(dueTime), allowWhileIdle: true }
                    });
                }
            });

            console.log('[DEBUG] Total de notificações para agendar:', notifications.length);
            notifications.forEach(n => console.log(`[DEBUG] Agendando id=${n.id} | canal=${n.channelId} | em: ${new Date(n.schedule.at).toISOString()}`));

            if (notifications.length > 0) {
                await LocalNotifications.schedule({ notifications });
                console.log('[DEBUG] Notificações agendadas com sucesso!');
            } else {
                console.log('[DEBUG] Nenhuma notificação para agendar.');
            }
        } catch (err) {
            console.warn('[DEBUG] Falha ao agendar alarmes no Android:', err);
        }
    }
};
