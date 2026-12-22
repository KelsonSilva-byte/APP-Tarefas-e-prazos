const UI = {
    undoTimer: null,

    formatSafeMarkdown(text) {
        const escaped = String(text)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");

        return escaped
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            .replace(/~~(.+?)~~/g, '<del>$1</del>')
            .replace(/`(.+?)`/g, '<code>$1</code>');
    },

    showUndoToast(rawTitle, onUndoCallback) {
        const toast = document.getElementById('undoToast');
        const msg = document.getElementById('undoMessage');
        const clean = PriorityEngine.stripMarkdown(rawTitle);
        const shortName = clean.length > 26 ? clean.slice(0, 26) + '...' : clean;

        msg.textContent = `Concluída: ${shortName}`;
        toast.classList.add('visible');

        if (this.undoTimer) clearTimeout(this.undoTimer);
        this.undoTimer = setTimeout(() => {
            toast.classList.remove('visible');
            if (onUndoCallback) onUndoCallback();
        }, 6000);
    },

    hideUndoToast() {
        const toast = document.getElementById('undoToast');
        toast.classList.remove('visible');
        if (this.undoTimer) clearTimeout(this.undoTimer);
    },

    renderTasks(tasks) {
        const listEl = document.getElementById('taskList');
        const bannerEl = document.getElementById('alertBanner');

        // Banner de Atenção Imediata: calculado sobre TODAS as tarefas,
        // independente de filtros, para nunca esconder prazos críticos do usuário.
        const allTasksWithCalc = tasks
            .map(task => ({ ...task, calc: PriorityEngine.calculate(task) }));

        const urgentTitles = [];
        allTasksWithCalc.forEach(task => {
            const { hoursLeft } = task.calc;
            const isUrgent = hoursLeft <= 2;
            if (isUrgent) urgentTitles.push(task.title);
        });

        this.renderUrgentBanner(bannerEl, urgentTitles);

        // Sem filtro externo: exibe todas as tarefas
        const filteredTasks = tasks;

        listEl.innerHTML = '';

        if (filteredTasks.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'empty-state';
            empty.textContent = 'Nenhuma tarefa encontrada.';
            listEl.appendChild(empty);
            return;
        }

        const sortedTasks = filteredTasks
            .map(task => ({ ...task, calc: PriorityEngine.calculate(task) }))
            .sort((a, b) => b.calc.totalScore - a.calc.totalScore);

        sortedTasks.forEach(task => {
            const { hoursLeft, level } = task.calc;
            const isUrgent = hoursLeft <= 2;

            const dateObj = new Date(task.deadline);
            const dateFormatted = isNaN(dateObj.getTime())
                ? 'Data inválida'
                : dateObj.toLocaleString('pt-BR', {
                    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
                });

            const row = document.createElement('div');
            row.className = `task-row ${level.tagClass}`;

            const mainDiv = document.createElement('div');
            mainDiv.className = 'task-main';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'checkbox-done';
            checkbox.title = 'Concluir';
            checkbox.addEventListener('change', () => App.completeTask(task.id));

            const textWrapper = document.createElement('div');
            textWrapper.style.minWidth = '0';
            textWrapper.style.flex = '1';
            textWrapper.style.cursor = 'pointer';
            textWrapper.title = 'Toque para editar';
            
            textWrapper.addEventListener('click', () => EditManager.open(task));

            textWrapper.style.minWidth = '0';

            const titleDiv = document.createElement('div');
            titleDiv.className = 'task-title';
            titleDiv.innerHTML = this.formatSafeMarkdown(task.title);

            const catDiv = document.createElement('div');
            catDiv.className = 'task-category';
            catDiv.textContent = task.category;

            textWrapper.appendChild(titleDiv);
            textWrapper.appendChild(catDiv);
            mainDiv.appendChild(checkbox);
            mainDiv.appendChild(textWrapper);

            const metaDiv = document.createElement('div');
            metaDiv.className = 'task-meta';

            const tagSpan = document.createElement('span');
            tagSpan.className = `tag ${level.tagClass}`;
            tagSpan.textContent = level.label;

            const timeInfo = document.createElement('div');
            timeInfo.className = 'time-info';

            const timeRem = document.createElement('span');
            timeRem.className = `time-remaining ${isUrgent ? 'urgent' : ''}`;
            timeRem.textContent = PriorityEngine.formatTimeRemaining(hoursLeft);

            const timeDate = document.createElement('span');
            timeDate.className = 'time-date';
            timeDate.textContent = dateFormatted;

            timeInfo.appendChild(timeRem);
            timeInfo.appendChild(timeDate);
            metaDiv.appendChild(tagSpan);
            metaDiv.appendChild(timeInfo);

            // Indicador visual de nota existente
            const notesIndicator = document.createElement('span');
            notesIndicator.className = 'notes-indicator';
            notesIndicator.textContent = task.notes ? '📎' : '';
            notesIndicator.title = task.notes ? 'Tem notas' : '';
            notesIndicator.style.cssText = 'font-size: 0.8rem; margin-left: 6px; cursor: default;';
            metaDiv.appendChild(notesIndicator);

            // Área de notas expansível
            const notesWrapper = document.createElement('div');
            notesWrapper.className = 'task-notes-wrapper';
            notesWrapper.style.cssText = 'display: none; margin-top: 8px; padding: 8px 12px; background: rgba(255,255,255,0.03); border-radius: 4px; border: 1px dashed var(--border-medium); font-size: 0.85rem; color: var(--text-secondary); overflow-wrap: anywhere;';
            notesWrapper.textContent = task.notes || '';

            const notesToggle = document.createElement('div');
            notesToggle.className = 'task-notes-toggle';
            notesToggle.style.cssText = 'margin-top: 6px; font-size: 0.78rem; color: var(--accent-high); cursor: pointer;';
            notesToggle.textContent = task.notes ? '▲ Ocultar notas' : '▶ Ver notas';
            notesToggle.onclick = (e) => {
                e.stopPropagation();
                const isHidden = notesWrapper.style.display === 'none';
                notesWrapper.style.display = isHidden ? 'block' : 'none';
                notesToggle.textContent = isHidden ? '▲ Ocultar notas' : '▶ Ver notas';
            };

            row.appendChild(mainDiv);
            row.appendChild(metaDiv);
            row.appendChild(notesToggle);
            row.appendChild(notesWrapper);
            listEl.appendChild(row);
        });
    },

    renderUrgentBanner(bannerEl, urgentTitles) {
        if (urgentTitles.length === 0) {
            bannerEl.style.display = 'none';
            return;
        }

        bannerEl.innerHTML = '';
        bannerEl.style.display = 'block';

        const header = document.createElement('div');
        header.textContent = 'Atenção imediata:';
        header.style.fontWeight = '600';
        header.style.marginBottom = '6px';
        bannerEl.appendChild(header);

        const MAX_VISIBLE = 3;
        urgentTitles.slice(0, MAX_VISIBLE).forEach(t => {
            const item = document.createElement('div');
            item.textContent = `— ${PriorityEngine.stripMarkdown(t)}`;
            item.style.paddingLeft = '4px';
            item.style.lineHeight = '1.4';
            bannerEl.appendChild(item);
        });

        if (urgentTitles.length > MAX_VISIBLE) {
            const extra = document.createElement('div');
            const remaining = urgentTitles.length - MAX_VISIBLE;
            extra.textContent = `+ ${remaining} ${remaining === 1 ? 'outro item crítico' : 'outros itens críticos'} na lista abaixo`;
            extra.style.fontSize = '0.78rem';
            extra.style.marginTop = '6px';
            extra.style.opacity = '0.85';
            bannerEl.appendChild(extra);
        }
    }
};
