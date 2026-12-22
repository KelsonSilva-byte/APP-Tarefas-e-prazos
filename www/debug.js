const DebugUI = {
    enabled: false,
    panel: null,
    list: null,
    messages: [],

    init() {
        // Cria o painel de debug se ainda não existir
        if (document.getElementById('debugPanel')) return;

        const panel = document.createElement('div');
        panel.id = 'debugPanel';
        panel.style.cssText = `
            position: fixed;
            top: 10px;
            left: 10px;
            width: 90%;
            max-width: 400px;
            max-height: 300px;
            background: #111;
            color: #0f0;
            border: 1px solid #333;
            border-radius: 6px;
            padding: 8px;
            font-family: monospace;
            font-size: 11px;
            overflow-y: auto;
            z-index: 9999;
            display: none;
            box-shadow: 0 4px 12px rgba(0,0,0,0.8);
        `;

        const header = document.createElement('div');
        header.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; border-bottom:1px solid #333; padding-bottom:4px;';
        header.innerHTML = '<strong>DEBUG LOG</strong>';

        const btnToggle = document.createElement('button');
        btnToggle.textContent = '✕';
        btnToggle.style.cssText = 'background:none;border:none;color:#0f0;cursor:pointer;font-size:14px;';
        btnToggle.onclick = () => this.toggle();

        const btnClear = document.createElement('button');
        btnClear.textContent = 'Limpar';
        btnClear.style.cssText = 'background:#333;border:1px solid #555;color:#fff;cursor:pointer;padding:2px 6px;font-size:10px;border-radius:3px;';
        btnClear.onclick = () => this.clear();

        header.appendChild(btnToggle);
        header.appendChild(btnClear);

        const list = document.createElement('div');
        list.id = 'debugList';
        list.style.cssText = 'margin:0; padding:0; line-height:1.4;';

        panel.appendChild(header);
        panel.appendChild(list);
        document.body.appendChild(panel);

        this.panel = panel;
        this.list = list;

        // Botão flutuante para abrir/fechar o painel
        const floatBtn = document.createElement('button');
        floatBtn.id = 'debugFloatBtn';
        floatBtn.textContent = '🐛 Logs';
        floatBtn.style.cssText = `
            position: fixed;
            bottom: 10px;
            right: 10px;
            background: #ff6b6b;
            color: #fff;
            border: none;
            border-radius: 4px;
            padding: 6px 10px;
            font-size: 11px;
            cursor: pointer;
            z-index: 9998;
            box-shadow: 0 2px 8px rgba(0,0,0,0.4);
        `;
        floatBtn.onclick = () => this.toggle();
        document.body.appendChild(floatBtn);
    },

    log(msg) {
        const ts = new Date().toLocaleTimeString('pt-BR', { hour12: false });
        const line = `[${ts}] ${msg}`;
        this.messages.push(line);

        // Também escreve no console do navegador (se estiver aberto)
        try { console.log('[DEBUG]', msg); } catch (e) {}

        if (!this.list) return;

        const div = document.createElement('div');
        div.textContent = line;
        div.style.cssText = 'margin:2px 0; white-space:pre-wrap; word-break:break-word; color:#0f0;';
        this.list.appendChild(div);
        this.list.scrollTop = this.list.scrollHeight;
    },

    warn(msg) {
        const ts = new Date().toLocaleTimeString('pt-BR', { hour12: false });
        const line = `[${ts}] ⚠ ${msg}`;
        this.messages.push(line);
        try { console.warn('[DEBUG]', msg); } catch (e) {}
        if (!this.list) return;
        const div = document.createElement('div');
        div.textContent = line;
        div.style.cssText = 'margin:2px 0; white-space:pre-wrap; word-break:break-word; color:#ff6b6b;';
        this.list.appendChild(div);
        this.list.scrollTop = this.list.scrollHeight;
    },

    error(msg) {
        const ts = new Date().toLocaleTimeString('pt-BR', { hour12: false });
        const line = `[${ts}] ✖ ${msg}`;
        this.messages.push(line);
        try { console.error('[DEBUG]', msg); } catch (e) {}
        if (!this.list) return;
        const div = document.createElement('div');
        div.textContent = line;
        div.style.cssText = 'margin:2px 0; white-space:pre-wrap; word-break:break-word; color:#ff4444; font-weight:bold;';
        this.list.appendChild(div);
        this.list.scrollTop = this.list.scrollHeight;
    },

    toggle() {
        if (!this.panel) this.init();
        this.enabled = !this.enabled;
        this.panel.style.display = this.enabled ? 'block' : 'none';
        const btn = document.getElementById('debugFloatBtn');
        if (btn) btn.textContent = this.enabled ? '🐛 Esconder' : '🐛 Logs';
    },

    clear() {
        this.messages = [];
        if (this.list) this.list.innerHTML = '';
    }
};

// Expoe globalmente para usar em outros arquivos
window.DebugUI = DebugUI;
window.logDebug = (msg) => DebugUI.log(msg);
window.warnDebug = (msg) => DebugUI.warn(msg);
window.errorDebug = (msg) => DebugUI.error(msg);