/* CueFlow — logica pagine di progetto (vanilla JS, no build) */
'use strict';
const $ = s => document.querySelector(s);
// Colori deterministici per scena: rimangono stabili se l'ordine o il nome cambiano.
const SCENE_PALETTE = ['#ff9e2c', '#43d33c', '#8e81ed', '#35c3ed', '#f45f9a', '#b9df55'];
const safeColor = color => /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#3d8bfd';
const sceneColor = (scene, scenes) => {
    const id = Number(scene.id);
    const index = Number.isSafeInteger(id) && id > 0 ? id - 1 : Math.max(0, scenes.findIndex(item => item === scene));
    return SCENE_PALETTE[index % SCENE_PALETTE.length];
};
const colorText = color => { const c = safeColor(color); return (parseInt(c.slice(1,3),16)*299 + parseInt(c.slice(3,5),16)*587 + parseInt(c.slice(5,7),16)*114) / 1000 > 150 ? '#111827' : '#fff'; };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtT = s => { s = Math.max(0, Math.round(s)); const h = String(Math.floor(s / 3600)).padStart(2, '0'), m = String(Math.floor(s % 3600 / 60)).padStart(2, '0'), x = String(s % 60).padStart(2, '0'); return `${h}:${m}:${x}`; };
const fmtTShort = s => { s = Math.max(0, Math.round(s)); const m = String(Math.floor(s / 60)).padStart(2, '0'), x = String(s % 60).padStart(2, '0'); return `${m}:${x}`; };

/* ---- icone SVG (stile stroke, 24x24) ---- */
const ICONS = {
    missing: '<circle cx="12" cy="12" r="10" fill="#e63c3c" stroke="none"/><path d="M12 6v7M12 17h.01" stroke="white" stroke-width="2.5"/>',
    gobbo: '<circle cx="17.5" cy="5" r="2"/><path d="M19 11c-2-1-3-3-6-3-4 0-7 3-7 7v2h5l2 4M8 17l-2 4M14 12l2 4h3"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6M9 6V3h6v3M10 10v6M14 10v6"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/>',
    play: '<polygon points="7 4 20 12 7 20 7 4" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" stroke="none"/>',
    skip: '<polygon points="5 4 15 12 5 20 5 4" fill="currentColor" stroke="none"/><rect x="16" y="4" width="3" height="16" fill="currentColor" stroke="none"/>',
    skipback: '<polygon points="19 4 9 12 19 20 19 4" fill="currentColor" stroke="none"/><rect x="5" y="4" width="3" height="16" fill="currentColor" stroke="none"/>',
    blackscreen: '<rect x="3" y="4" width="18" height="14" rx="2"/><line x1="9" y1="21" x2="15" y2="21"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" stroke="none"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9.5 9.5 0 0 1 0 13"/>',
    mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><line x1="15" y1="9" x2="21" y2="15"/><line x1="21" y1="9" x2="15" y2="15"/>',
    up: '<polyline points="18 15 12 9 6 15"/>',
    down: '<polyline points="6 9 12 15 18 9"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
    film: '<rect x="2" y="3" width="20" height="18" rx="2"/><line x1="7" y1="3" x2="7" y2="21"/><line x1="17" y1="3" x2="17" y2="21"/><line x1="2" y1="8" x2="7" y2="8"/><line x1="2" y1="16" x2="7" y2="16"/><line x1="17" y1="8" x2="22" y2="8"/><line x1="17" y1="16" x2="22" y2="16"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    audio: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    chevdown: '<polyline points="6 9 12 15 18 9"/>',
    monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
};
function icon(n, sz) {
    sz = sz || 14;
    return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex:none">${ICONS[n] || ''}</svg>`;
}

async function api(url, data) {
    try {
        const opt = data !== undefined ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : undefined;
        const response = await fetch(url, opt);
        const result = await response.json();
        if (response.ok === false || result.ok === false || result.status === 'error') {
            const message = result.error || result.message || 'Operazione non riuscita';
            reportError(message);
            return { ...result, ok: false, error: message };
        }
        return result;
    } catch (error) {
        const message = 'Impossibile comunicare con il server.';
        reportError(message);
        return { ok: false, error: message };
    }
}
let lastReportedError = { message: '', at: 0 };
function reportError(message) { toast(message, true); }
function toast(msg, err, record = true) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.style.display = 'block';
    clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', Math.max(1, Math.min(60, Number(CF.notificationSeconds) || 5)) * 1000);
    if (err && record && typeof CF !== 'undefined' && CF.projectId && (lastReportedError.message !== msg || Date.now() - lastReportedError.at >= 3000)) {
        lastReportedError = { message: msg, at: Date.now() };
        fetch('/api/cueflow/log/error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project_id: CF.projectId, message: msg }) }).catch(() => {});
    }
}
function modal(html) {
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-bg open"><div class="modal">${html}</div></div>`;
    root.querySelector('.modal-bg').addEventListener('mousedown', e => { if (e.target.classList.contains('modal-bg')) closeModal(); });
}
function closeModal() { $('#modalRoot').innerHTML = ''; }
function field(label, inner) { const id = inner.match(/\bid="([^"]+)"/)?.[1]; return `<label${id ? ` for="${esc(id)}"` : ''}>${label}</label>${inner}`; }

/* =================== Pagine =================== */
const PAGES = {
    scaletta: initScaletta,
    scene: initScenes,
    library: initLibrary,
    screens: initScreens,
    gobbo: initScreens,
    regia: initRegia,
    verify: initVerify,
    log: initLog,
    settings: initSettings,
};

async function boot() {
    const fn = PAGES[CF.page];
    if (fn) await fn();
    updateStatusBar();
}

/* ---------- barra di stato comune ---------- */
async function updateStatusBar(snapshot) {
    const sb = $('#statusbar'); if (!sb) return;
    try {
        const st = snapshot || await api(`/api/cueflow/execution/state?project_id=${CF.projectId}`);
        const badge = $('#execBadge');
        const s = st.scaletta_stato;
        badge.textContent = s === 'esecuzione' ? 'IN ESECUZIONE' : s === 'pausa' ? 'IN PAUSA' : 'FERMA';
        badge.className = s === 'esecuzione' ? 'on' : s === 'pausa' ? 'pause' : '';
        const missing = document.querySelectorAll('.file-missing').length;
        sb.innerHTML = `<span>Schermi: ${CF.screens.length}</span><span>Audio: ${st.audio?.occupant ? 'in uso' : 'silenzio'}</span>${missing ? `<span class="badge err">${missing} file mancanti</span>` : ''}`;
    } catch (e) { sb.textContent = 'stato non disponibile'; }
}

/* =================== SCALETTA =================== */
let SC_ITEMS = [];

async function initScaletta() {
    const page = $('#page');
    page.innerHTML = `<div class="sequence-page"><div class="sequence-heading"><div><h2>Scaletta</h2><p id="scHelp"></p></div><div class="spacer"></div><button class="primary" onclick="scSave()" title="Salva scaletta" aria-label="Salva scaletta">${icon('save',18)}</button></div>
        <div class="sequence-tools">
            <select id="scMode" aria-label="Modalità scaletta" onchange="renderScaletta()">
                <option value="sequence">Sequenza</option><option value="timeline">Timeline</option>
            </select>
            <select id="scSceneChoice" aria-label="Scena da aggiungere">${CF.scenes.map(s => `<option value="${s.id}">${esc(s.nome)}</option>`).join('')}</select><button onclick="scAdd('scene')" title="Aggiungi scena" aria-label="Aggiungi scena">${icon('plus')}</button><button onclick="scAdd('delay')" title="Aggiungi pausa a schermo nero" aria-label="Aggiungi pausa a schermo nero">${icon('pause')}</button><button onclick="scAdd('manual_pause')" title="Aggiungi pausa manuale a schermo nero" aria-label="Aggiungi pausa manuale a schermo nero">${icon('stop')}</button></div>
        <div id="scTimeline"></div><div id="scSequence" class="sequence-list"></div><p class="sequence-help">Le modifiche vengono applicate quando salvi. Una scena con contenuti senza durata definita prosegue finché non viene interrotta dalla regia.</p></div>`;
    const r = await api(`/api/cueflow/scaletta?project_id=${CF.projectId}`);
    SC_ITEMS = r.data || [];
    $('#scMode').value = SC_ITEMS.some(i => !i.config?.sequenza) ? 'timeline' : 'sequence';
    renderScaletta();
}
function scEffectiveStart(it, all) {
    let eff = parseFloat(it.inizio_sec || 0);
    if (it.tipo !== 'delay') for (const d of all) if (d.tipo === 'delay' && parseFloat(d.inizio_sec) <= parseFloat(it.inizio_sec)) eff += parseFloat(d.durata_sec || 0);
    return eff;
}
function scTipoLabel(t) { return { scene: 'Scena', delay: 'Pausa a tempo', manual_pause: 'Pausa manuale', note: 'Nota', screensaver: 'Salvaschermo', clock: 'Orologio', gobbo: 'Gobbo' }[t] || t; }
function renderSchedule(timed) {
    const chart = $('#scTimeline');
    chart.hidden = !timed || !SC_ITEMS.length;
    if (chart.hidden) return;
    const rows = SC_ITEMS.map(item => {
        const scene = CF.scenes.find(s => s.id == item.scene_id);
        return {
            start: scEffectiveStart(item, SC_ITEMS),
            infinite: !!scene?.indefinite,
            duration: Number(scene?.durata ?? item.durata_sec) || 0,
            name: scene?.nome || scTipoLabel(item.tipo),
            color: scene ? sceneColor(scene, CF.scenes) : '#344463'
        };
    });
    const end = Math.max(10, ...rows.map(row => row.start + (row.infinite ? 10 : row.duration)));
    chart.innerHTML = rows.map(row => `<div class="sc-track">
        <span>${row.infinite ? '∞ ' : ''}${esc(row.name)} · ${fmtT(row.start)}</span>
        <div><i style="left:${100 * row.start / end}%;width:${100 * (row.infinite ? end - row.start : row.duration) / end}%;background:${row.color}"></i></div>
    </div>`).join('');
}
function renderScaletta() {
    const root = $('#scSequence'); if (!root) return;
    const timed = $('#scMode').value === 'timeline';
    $('#scHelp').textContent = timed
        ? 'Imposta gli inizi in secondi. Le scene possono sovrapporsi. Un ritardo sposta gli avvii successivi.'
        : 'Ogni scena parte quando la precedente termina. Le pause oscurano lo schermo.';
    renderSchedule(timed);
    root.innerHTML = SC_ITEMS.map((item, index) => {
        const scene = CF.scenes.find(s => s.id == item.scene_id);
        const label = item.tipo === 'scene' ? (scene?.nome || item.scene_nome || 'Scena non disponibile') : scTipoLabel(item.tipo);
        const color = scene ? sceneColor(scene, CF.scenes) : '#344463';
        let info = item.tipo === 'scene' ? (scene?.indefinite ? '∞ Fino al comando manuale' : 'Durata ' + fmtT(scene?.durata || 0)) : item.tipo === 'manual_pause' ? 'Schermo nero fino a Prosegui' : item.tipo === 'delay' ? 'Schermo nero per il tempo indicato' : 'Elemento della scaletta precedente';
        if (timed && item.tipo === 'delay') info = 'Ritardo degli avvii';
        if (timed && item.tipo === 'manual_pause') info = 'Attende il comando Prosegui';
        const start = timed ? `<label class="sequence-duration">Inizio (s) <input type="number" min="0" step="0.1" value="${Number(item.inizio_sec || 0)}" oninput="SC_ITEMS[${index}].inizio_sec=this.value;renderSchedule(true)"></label>` : '';
        const duration = item.tipo === 'delay' ? `<label class="sequence-duration">Secondi <input type="number" min="0.5" step="0.5" value="${Number(item.durata_sec) || 5}" onchange="scSetDuration(${index},this.value)"></label>` : '';
        const openScene = scene ? ` onclick="location.href='/project?id=${CF.projectId}&page=scene&scene=${scene.id}'" style="cursor:pointer" title="Apri scena"` : '';
        return `<div class="card sequence-item ${scene ? 'sequence-scene' : ''}" style="--seq-color:${color};--seq-text:${colorText(color)}"><span class="sequence-number">${index + 1}</span><div class="sequence-name"${openScene}><b>${esc(label)}</b><small>${esc(info)}</small></div>${start}${duration}<div class="sequence-actions"><button class="small" onclick="scMove(${index},-1)" title="Sposta su" aria-label="Sposta su" ${index === 0 ? 'disabled' : ''}>${icon('up')}</button><button class="small" onclick="scMove(${index},1)" title="Sposta giù" aria-label="Sposta giù" ${index === SC_ITEMS.length - 1 ? 'disabled' : ''}>${icon('down')}</button><button class="small danger" onclick="scRemove(${index})" title="Rimuovi dalla scaletta" aria-label="Rimuovi dalla scaletta">${icon('trash')}</button></div></div>`;
    }).join('') || '<div class="card sequence-empty">La scaletta è vuota. Seleziona una scena e aggiungila.</div>';
}
function scAdd(tipo) {
    if (tipo === 'scene') {
        const id = Number($('#scSceneChoice').value);
        if (!id) return toast('Crea prima una scena.', true);
        SC_ITEMS.push({ tipo, scene_id: id, config: { sequenza: true } });
    } else SC_ITEMS.push({ tipo, durata_sec: tipo === 'delay' ? 5 : null, config: { sequenza: true } });
    renderScaletta();
}
function scMove(index, delta) {
    const to = index + delta; if (to < 0 || to >= SC_ITEMS.length) return;
    [SC_ITEMS[index], SC_ITEMS[to]] = [SC_ITEMS[to], SC_ITEMS[index]]; renderScaletta();
}
function scRemove(index) { SC_ITEMS.splice(index, 1); renderScaletta(); }
function scSetDuration(index, value) { SC_ITEMS[index].durata_sec = Number(value); renderSchedule($('#scMode').value === 'timeline'); }
async function scSave() {
    const timed = $('#scMode').value === 'timeline';
    if (timed && SC_ITEMS.some(i => i.inizio_sec === '' || !Number.isFinite(Number(i.inizio_sec ?? 0)) || Number(i.inizio_sec) < 0)) return toast('Indica un inizio valido per ogni elemento.', true);
    if (!timed && SC_ITEMS.some(i => !['scene', 'delay', 'manual_pause'].includes(i.tipo))) return toast('Rimuovi gli elementi precedenti diversi da scene e pause prima di convertire la scaletta.', true);
    if (SC_ITEMS.some(i => i.tipo === 'delay' && (!Number.isFinite(Number(i.durata_sec)) || Number(i.durata_sec) <= 0))) return toast('La durata della pausa deve essere maggiore di zero.', true);
    if (!timed && SC_ITEMS.some(i => !i.config?.sequenza || Number(i.inizio_sec) > 0) && !await cueDialog({ title: 'Converti scaletta', message: 'Gli orari e le sovrapposizioni precedenti saranno sostituiti dall’ordine mostrato. Le scene partiranno una alla volta.', confirmLabel: 'Converti e salva' })) return;
    const items = timed ? SC_ITEMS.map((it, i) => ({
        ...it, ordine: i, inizio_sec: Number(it.inizio_sec ?? 0), config: { ...it.config, sequenza: false }
    })) : SC_ITEMS.map((it, i) => ({ tipo: it.tipo, scene_id: it.scene_id || null, inizio_sec: 0, durata_sec: it.tipo === 'delay' ? Number(it.durata_sec) : null, config: { sequenza: true }, ordine: i, priorita: 'normale', ripresa: 'esegui' }));
    const r = await api('/api/cueflow/scaletta/items-save', { project_id: CF.projectId, items });
    if (r.ok) { toast('Scaletta salvata'); const fresh = await api(`/api/cueflow/scaletta?project_id=${CF.projectId}`); SC_ITEMS = fresh.data || []; renderScaletta(); } else toast(r.error || 'Errore', true);
}

/* =================== SCENE (lista + editor) =================== */
async function initScenes() {
    if (CF.sceneId) return initSceneEditor(CF.sceneId);
    const page = $('#page');
    page.innerHTML = `
    <div style="display:flex;gap:10px;align-items:center;margin-bottom:14px">
        <h2 style="font-size:16px">Scene</h2><div class="spacer" style="flex:1"></div>
        <input id="scSearch" placeholder="Cerca…" oninput="renderSceneList()">
        <button class="primary" onclick="sceneCreate()" title="Nuova scena" aria-label="Nuova scena">${icon('plus')}</button>
    </div><div id="sceneList" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))"></div>`;
    const r = await api(`/api/cueflow/scenes?project_id=${CF.projectId}`);
    window._scenes = r.data || [];
    renderSceneList();
}

function renderSceneList() {
    const q = ($('#scSearch')?.value || '').toLowerCase();
    const list = (window._scenes || []).filter(s => s.nome.toLowerCase().includes(q));
    $('#sceneList').innerHTML = list.map(s => `
        <div class="card scene-card" style="cursor:pointer;--scene-color:${sceneColor(s, window._scenes)};--scene-text:${colorText(sceneColor(s, window._scenes))}" onclick="location.href='/project?id=${CF.projectId}&page=scene&scene=${s.id}'">
            <div style="display:flex;gap:8px;align-items:center">
                <b>${esc(s.nome)}</b>
            </div>
            <div class="meta" style="color:var(--muted);font-size:12px;margin-top:6px">
                ${s.items?.length || 0} contenuti • ${s.indefinite ? '∞ Manuale' : fmtT(s.durata || 0)}
                ${s.descrizione ? '<br>' + esc(s.descrizione) : ''}
            </div>
            <div style="margin-top:10px;display:flex;gap:6px" onclick="event.stopPropagation()">
                <button class="small" onclick="location.href='/project?id=${CF.projectId}&page=scene&scene=${s.id}'" title="Modifica scena" aria-label="Modifica scena">${icon('edit')}</button>
                <button class="small" onclick="sceneDuplicate(${s.id})" title="Duplica" aria-label="Duplica">${icon('copy')}</button>
                <button class="small danger" onclick="sceneDelete(${s.id})" title="Elimina" aria-label="Elimina">${icon('trash')}</button>
            </div>
        </div>`).join('') || '<div class="empty" style="color:var(--muted)">Nessuna scena</div>';
}

async function sceneCreate() {
    const nome = await cueDialog({ title: 'Nuova scena', message: 'Nome della scena', value: '' }); if (!nome) return;
    const r = await api('/api/cueflow/scenes/save', { project_id: CF.projectId, nome });
    if (r.ok) location.href = `/project?id=${CF.projectId}&page=scene&scene=${r.id}`;
    else toast(r.error || 'Errore', true);
}
async function sceneDuplicate(id) { const r = await api('/api/cueflow/scenes/duplicate', { id }); if (r.ok) { toast('Scena duplicata'); initScenes(); } }
async function sceneDelete(id) {
    if (!await cueDialog({ title: 'Conferma', message: 'Eliminare la scena? La Scaletta perderà i riferimenti.', danger: true, confirmLabel: 'Conferma' })) return;
    await api('/api/cueflow/scenes/delete', { id }); initScenes();
}

/* ---------- editor scena ---------- */
let ED = null; // {scene, items, screens, library}
async function initSceneEditor(sceneId) {
    const page = $('#page');
    page.innerHTML = '<div style="color:var(--muted)">Caricamento scena…</div>';
    const [s, lib] = await Promise.all([
        api(`/api/cueflow/scene?id=${sceneId}`),
        api(`/api/cueflow/library?project_id=${CF.projectId}`),
    ]);
    if (!s.ok) { page.innerHTML = 'Scena non trovata'; return; }
    ED = { scene: s.data, library: lib.data || [], fileStatus: {} };
    ED.scene.items = ED.scene.items || [];
    edUpdateFileStatus();
    window._edIdx = null;
    page.innerHTML = `
    <div style="display:flex;gap:10px;align-items:center;margin-bottom:12px;flex-wrap:wrap">
        <button onclick="location.href='/project?id=${CF.projectId}&page=scene'" title="Torna alle scene" aria-label="Torna alle scene">${icon('back')}</button>
        <h2 style="font-size:16px">Modifica scena</h2>
        <span id="edDur" class="badge"></span>
        <div class="spacer" style="flex:1"></div>
        <div class="ed-menu-anchor"><button id="edAddButton" onclick="edAddMenu(event)" title="Aggiungi contenuto" aria-label="Aggiungi contenuto" aria-expanded="false">${icon('plus')}</button>
        <div id="edAddMenu" class="ed-add-menu hidden" role="menu">
            <div class="ed-menu-label">Contenuti</div>
            ${elementMenu(['video','image','audio'], 'edAddMedia')}
            <div class="ed-menu-label">Elementi</div>
            ${elementMenu(['delay','note','screensaver','clock','gobbo'], 'edAddElement')}
        </div></div>
        <button onclick="edSave()" class="primary" title="Salva scena" aria-label="Salva scena">${icon('save')}</button>
    </div>
    <div class="card ed-scene-meta">
        <div><label for="edSceneName">Nome scena</label><input id="edSceneName" value="${esc(ED.scene.nome)}" required></div>
        <div><label for="edSceneDescription">Descrizione</label><input id="edSceneDescription" value="${esc(ED.scene.descrizione || '')}"></div>
    </div>
    <p class="ed-timeline-help">Trascina un contenuto lungo la timeline o sulla corsia di un altro schermo. Puoi cambiare schermo anche nelle proprietà.</p>
    <div class="card" style="padding:0;overflow:auto"><div id="edTimeline" style="position:relative;min-width:100%;height:380px"></div></div>
    <div id="edProps" style="margin-top:12px"></div>`;
    renderSceneEditor();
    const edBox = page.querySelector('#edTimeline')?.closest('.card');
    if (edBox) {
        if (window._edRO) window._edRO.disconnect();
        let lastW = Math.round(edBox.clientWidth), resizeTimer = null;
        window._edRO = new ResizeObserver(() => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                if (!$('#edTimeline')) { window._edRO.disconnect(); return; }
                const w = Math.round(edBox.clientWidth);
                if (Math.abs(w - lastW) > 4) { lastW = w; renderSceneEditor(); }
            }, 150);
        });
        window._edRO.observe(edBox);
    }
}

const ELEMENTS = {
    video: ['Video', 'film', '#78adff'],
    image: ['Immagine', 'image', '#54dfbd'],
    audio: ['Audio', 'audio', '#c4a0ff'],
    delay: ['Ritardo', 'pause', '#ffab69'],
    note: ['Nota', 'message', '#ffe076'],
    screensaver: ['Salvaschermo', 'blackscreen', '#fc92bc'],
    clock: ['Orologio', 'clock', '#65dafa'],
    gobbo: ['Gobbo', 'gobbo', '#bbe777']
};

function elementMenu(types, action) {
    return types.map(type => {
        const [label, glyph, color] = ELEMENTS[type];
        return `<button role="menuitem" onclick="${action}('${type}')"><span style="color:${color}">${icon(glyph,16)}</span>${label}</button>`;
    }).join('');
}

function previewPath(item) {
    return item.file_path || item.config?.file_path || (item.tipo === 'screensaver' && CF.screensaver) || '';
}

function previewVideoUrl(item) {
    const path = previewPath(item);
    const stamp = Math.min(1, Number(item.durata_sec || 4) / 4);
    return esc(mediaUrl(path).split('#')[0]) + '#t=' + stamp;
}

function previewContent(item) {
    const path = previewPath(item);
    const src = esc(mediaUrl(path));
    const cfg = item.config || {};
    if (item.tipo === 'clock') return `<time>${new Date().toLocaleTimeString('it-IT', {hour:'2-digit', minute:'2-digit'})}</time>`;
    if (item.tipo === 'delay') return `<p>Ritardo di ${Number(item.durata_sec)} s</p>`;
    if (item.tipo === 'gobbo') {
        const text = CF.gobboTexts.find(t => t.id == (cfg.text_id || cfg.gobbo_text_id));
        return `<p>${esc(cfg.testo || text?.testo || 'Copione assente')}</p>`;
    }
    if (!src) return '<p>File non configurato</p>';
    if (item.tipo === 'audio') return `<p>${esc(CF.fileNames?.[path] || path.split('/').pop())}</p><audio controls muted preload="metadata" src="${src}"></audio>`;
    if (item.tipo === 'video' || /\.(mp4|mov|webm|m4v|mkv|avi)$/i.test(path)) {
        return `<video muted playsinline controls preload="metadata" src="${previewVideoUrl(item)}"></video>`;
    }
    return `<img alt="${esc(path.split('/').pop())}" src="${src}">`;
}

function previewScene(id) {
    const scene = CF.scenes.find(s => s.id === id);
    const items = scene.items || [];
    const dialog = document.createElement('dialog');
    dialog.className = 'scene-preview';
    dialog.setAttribute('aria-labelledby', 'previewName');
    const notes = items.filter(it => it.tipo === 'note');
    const time = it => {
        const seconds = scEffectiveStart(it, items);
        return Number.isInteger(seconds) ? fmtTShort(seconds) : seconds.toLocaleString('it-IT') + ' s';
    };
    dialog.innerHTML = `<header><div><small>PRIMA DELL’AVVIO · ${scene.indefinite ? '∞ Manuale' : fmtT(scene.durata)}</small>
        <h2 id="previewName">${esc(scene.nome)}</h2></div>
        <button aria-label="Chiudi anteprima" autofocus>${icon('x',18)}</button></header>
        <div class="preview-body">
        ${scene.descrizione ? `<p>${esc(scene.descrizione)}</p>` : ''}
        ${notes.length ? `<section class="preview-notes"><h3>${icon('message')} Note di regia</h3>${notes.map(it =>
            `<p><b>${time(it)}</b> ${esc(it.config?.text || it.config?.testo || 'Nota')}</p>`).join('')}</section>` : ''}
        <div class="preview-grid">${items.filter(it => it.tipo !== 'note').map(it => {
            const [label, glyph, color] = ELEMENTS[it.tipo];
            const ids = it.config?.screen_ids || [it.screen_id || it.config?.screen_id];
            const target = it.tipo === 'audio' ? 'Audio principale' : it.tipo === 'delay' ? '' :
                CF.screens.filter(sc => ids.map(Number).includes(sc.id)).map(sc => sc.nome).join(', ');
            return `<article><h3 style="color:${color}">${icon(glyph,16)} ${label} · ${time(it)}</h3>
                <div class="preview-media">${previewContent(it)}</div>
                <small>${esc(target)} ${it.durata_sec == null ? '∞' : Number(it.durata_sec) + ' s'}</small></article>`;
        }).join('')}</div>
        ${items.length ? '' : 'Scena vuota'}
        <small>Anteprima locale. Le uscite restano invariate.</small></div>`;
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('close', () => {
        dialog.querySelectorAll('video,audio').forEach(media => media.pause());
        dialog.remove();
    });
    dialog.addEventListener('error', event => {
        if (event.target.matches('video,audio,img')) event.target.replaceWith('Anteprima non disponibile');
    }, true);
    document.body.append(dialog);
    dialog.showModal();
}

function edAddMenu(event) {
    event.stopPropagation();
    const menu = $('#edAddMenu');
    menu.classList.toggle('hidden');
    $('#edAddButton').setAttribute('aria-expanded', String(!menu.classList.contains('hidden')));
}
document.addEventListener('click', event => {
    const menu = $('#edAddMenu');
    if (menu && !event.target.closest('.ed-menu-anchor')) { menu.classList.add('hidden'); $('#edAddButton')?.setAttribute('aria-expanded', 'false'); }
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && $('#edAddMenu') && !$('#edAddMenu').classList.contains('hidden')) {
        $('#edAddMenu').classList.add('hidden'); $('#edAddButton').setAttribute('aria-expanded', 'false'); $('#edAddButton').focus();
    }
});
function edUpdateFileStatus() {
    for (const media of ED.library) if (media.file_path && !/^https?:\/\//i.test(media.file_path) && typeof media.exists === 'boolean') ED.fileStatus[media.file_path] = media.exists;
    for (const item of ED.scene.items || []) {
        const path = item.file_path || item.config?.file_path;
        if (path && typeof item.file_exists === 'boolean') ED.fileStatus[path] = item.file_exists;
    }
}
function edFileStatus(path) {
    if (!path) return '';
    const status = ED.fileStatus[path];
    if (status === false) return `<span class="file-missing ed-file-status" title="File non trovato sul server" aria-label="File non trovato sul server">${icon('missing', 16)} <span>File non trovato</span></span>`;
    if (status === true) return '<span class="ed-file-status ed-file-ok">File disponibile</span>';
    return '<span class="ed-file-status">Il file sarà verificato al salvataggio</span>';
}
function edItems() { return ED.scene.items || []; }
const ED_LANE_H = 44;
function edEffectiveStart(it) {
    let eff = parseFloat(it.inizio_sec || 0);
    if (it.tipo !== 'delay') for (const d of edItems()) {
        if (d.tipo === 'delay' && (d.config?.scope || 'global') === 'global' && parseFloat(d.inizio_sec) <= parseFloat(it.inizio_sec)) eff += parseFloat(d.durata_sec || 0);
    }
    return eff;
}
function edMaxTime() {
    return Math.max(60, ...edItems().map(i => edEffectiveStart(i) + parseFloat(i.durata_sec || 60)));
}

function renderSceneEditor() {
    const tl = $('#edTimeline'); if (!tl || !ED) return;
    const box = tl.closest('.card') || tl.parentElement;
    const W = Math.max(500, box ? box.clientWidth - 2 : 900);
    const maxT = edMaxTime();
    const padT = maxT * 1.12 + 12; // margine di coda dopo l'ultimo elemento
    const pxSec = (W - 100) / padT; // zoom adattivo: la timeline riempie sempre la larghezza, senza scroll
    window._edPxSec = pxSec;
    const NICE_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800];
    const minorStep = NICE_STEPS.find(s => s * pxSec >= 70) || 3600;
    const labelStep = minorStep * 2;
    const tEnd = Math.ceil(padT / minorStep) * minorStep;
    const screens = CF.screens;
    const lanes = [
        ...screens.map(s => ({ key: 'screen:' + s.id, label: s.nome, icon: 'monitor', screen: s })),
        { key: 'gobbo', label: 'Gobbo', icon: 'gobbo', sep: true },
        { key: 'audio', label: 'Audio', icon: 'audio' },
        { key: 'note', label: 'Note', icon: 'message' },
        { key: 'delay', label: 'Ritardi', icon: 'pause' },
    ];
    let laneY = 26;
    lanes.forEach(lane => { lane.y = laneY; laneY += ED_LANE_H + (lane.sep ? 18 : 0); });
    window._edLanes = lanes;
    tl.style.height = Math.max(220, laneY + 8) + 'px';
    let html = `<div style="position:absolute;inset:0;width:${W}px;overflow:hidden">`;
    lanes.forEach(lane => {
        const y = lane.y;
        html += `<div class="ed-lane-label" style="position:absolute;left:2px;top:${y}px;height:${ED_LANE_H}px">${icon(lane.icon,15)}<span>${esc(lane.label)}</span></div>`;
        html += `<div class="ed-lane${lane.screen ? '' : ' ed-lane-overlay'}" ${lane.screen ? `data-screen-id="${lane.screen.id}"` : ''} style="position:absolute;left:100px;right:0;top:${y}px;height:${ED_LANE_H}px;border-top:${lane.sep ? '2px' : '1px'} solid var(--border)"></div>`;
        // tacche
        for (let t = 0; t <= tEnd; t += minorStep) {
            html += `<div style="position:absolute;top:${y}px;left:${100 + t * pxSec}px;font-size:9px;color:var(--border);border-left:1px solid var(--border);height:${ED_LANE_H - 8}px"></div>`;
        }
    });
    // overhead: header tempi
    for (let t = 0; t <= tEnd; t += labelStep) {
        html += `<div style="position:absolute;top:4px;left:${100 + t * pxSec}px;font-size:10px;color:var(--muted)">${fmtTShort(t)}</div>`;
    }
    // elementi
    edItems().forEach((it, idx) => {
        if (it.tipo === 'delay' && (it.config?.scope || 'global') !== 'lane') return;
        const screenId = it.screen_id || it.config?.screen_id || it.config?.screen_ids?.[0];
        const key = it.tipo === 'audio' ? 'audio' : it.tipo === 'gobbo' && it.config?.mode !== 'fullscreen' ? 'gobbo' : ['note', 'delay'].includes(it.tipo) ? it.tipo : 'screen:' + screenId;
        const laneIdx = lanes.findIndex(l => l.key === key);
        const lane = lanes[laneIdx >= 0 ? laneIdx : lanes.length - 1];
        const y = lane.y + 4;
        const x = 100 + edEffectiveStart(it) * pxSec;
        const infinite = it.durata_sec == null && !['note', 'delay'].includes(it.tipo);
        const w = infinite ? Math.max(30, W - x - 4) : Math.max(30, parseFloat(it.durata_sec || 30) * pxSec);
        const fadePx = Math.round(Math.min(220, Math.max(80, window.innerWidth * 0.08)));
        const fade = infinite ? `;mask-image:linear-gradient(to right,#000 calc(100% - ${fadePx}px),transparent 100%);-webkit-mask-image:linear-gradient(to right,#000 calc(100% - ${fadePx}px),transparent 100%)` : '';
        const label = (infinite ? '∞ ' : '') + edItemLabel(it);
        const path = it.file_path || it.config?.file_path;
        const missing = path && ED.fileStatus[path] === false ? `<span class="file-missing" title="File non trovato sul server" aria-label="File non trovato sul server">${icon('missing', 14)}</span> ` : '';
        const [typeLabel, glyph, bg] = ELEMENTS[it.tipo];
        html += `<div class="ed-item" data-type="${it.tipo}" role="button" tabindex="0" data-idx="${idx}" style="position:absolute;top:${y}px;left:${x}px;width:${w}px;height:${ED_LANE_H - 16}px;background:${bg};border-radius:4px;padding:2px 6px;font-size:11px;overflow:hidden;white-space:nowrap;cursor:grab;border:1px solid rgba(0,0,0,.3)${fade}" title="${typeLabel} · ${esc(label)}">${missing}${icon(glyph,14)} ${esc(label)}</div>`;
    });
    // ritardi globali: banda in alto
    edItems().filter(i => i.tipo === 'delay' && (i.config?.scope || 'global') === 'global').forEach(it => {
        const x = 100 + parseFloat(it.inizio_sec || 0) * pxSec;
        const w = Math.max(20, parseFloat(it.durata_sec || 0) * pxSec);
        html += `<div style="position:absolute;top:14px;left:${x}px;width:${w}px;height:8px;background:${ELEMENTS.delay[2]};border-radius:3px" title="Ritardo globale"></div>`;
    });
    html += `</div>`;
    tl.innerHTML = html;
    tl.style.width = W + 'px';
    tl.querySelectorAll('.ed-item').forEach(node => {
        node.addEventListener('pointerdown', e => edDrag(e, +node.dataset.idx));
        node.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); edSelect(+node.dataset.idx); } });
    });
    const infinite = edItems().some(i => !['note','delay'].includes(i.tipo) && i.durata_sec == null);
    const duration = Math.max(0, ...edItems().map(i => edEffectiveStart(i) + Number(i.durata_sec || 0)));
    $('#edDur').textContent = infinite ? '∞ Fino al comando manuale' : 'Durata: ' + fmtT(duration);
}

function edItemLabel(it) {
    if (it.tipo === 'delay') return fmtTShort(it.durata_sec || 0);
    if (it.tipo === 'note') return (it.config?.text || it.config?.testo || 'Nota').slice(0, 22);
    if (it.tipo === 'screensaver') return 'Salvaschermo';
    if (it.tipo === 'clock') return 'Orologio';
    if (it.tipo === 'gobbo') return 'Gobbo';
    const f = ED.library.find(file => file.file_path === it.file_path)?.file_name || (it.file_path || '').split('/').pop() || it.tipo;
    return `${f}`.slice(0, 30);
}

function edScreenMovable(item) {
    return ['video', 'image', 'clock', 'screensaver'].includes(item.tipo) || (item.tipo === 'gobbo' && item.config?.mode === 'fullscreen');
}
function edMoveScreen(item, destination) {
    const previous = Number(item.screen_id || item.config?.screen_id || item.config?.screen_ids?.[0]) || null;
    const next = Number(destination) || null;
    item.screen_id = next;
    item.config = { ...(item.config || {}) };
    if (['clock', 'screensaver'].includes(item.tipo)) {
        const ids = (item.config.screen_ids || (previous ? [previous] : [])).map(Number).filter(Boolean);
        const position = ids.indexOf(previous);
        if (position >= 0) ids.splice(position, 1);
        if (next && !ids.includes(next)) ids.splice(position < 0 ? ids.length : position, 0, next);
        item.config.screen_ids = ids;
    }
    if (item.tipo === 'gobbo') item.config.screen_id = next;
}
function edDrag(e, idx) {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    if (window._edIdx != null && $('#pInizio')) edReadProps(window._edIdx);
    const it = edItems()[idx]; if (!it) return;
    const startX = e.clientX, startY = e.clientY, orig = parseFloat(it.inizio_sec || 0), pxSec = window._edPxSec || 8;
    const node = e.currentTarget, timeline = $('#edTimeline');
    let moved = false, targetScreen = null;
    function mv(ev) {
        if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4) return;
        moved = true;
        it.inizio_sec = Math.max(0, Math.round((orig + (ev.clientX - startX) / pxSec) * 2) / 2);
        node.style.left = (100 + it.inizio_sec * pxSec) + 'px';
        targetScreen = null;
        const rect = timeline.getBoundingClientRect();
        const relY = ev.clientY - rect.top;
        const edLanes = window._edLanes || [];
        const laneIndex = edLanes.findIndex(l => relY >= l.y && relY < l.y + ED_LANE_H);
        if (edScreenMovable(it) && ev.clientX >= rect.left + 100 && ev.clientX <= rect.right && laneIndex >= 0 && laneIndex < CF.screens.length) {
            targetScreen = CF.screens[laneIndex].id;
            node.style.top = (edLanes[laneIndex].y + 4) + 'px';
        }
        timeline.querySelectorAll('.ed-lane[data-screen-id]').forEach(lane => lane.classList.toggle('ed-lane-target', targetScreen != null && Number(lane.dataset.screenId) === Number(targetScreen)));
    }
    function up() {
        document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', cancel);
        if (moved && targetScreen != null) edMoveScreen(it, targetScreen);
        if (moved) renderSceneEditor();
        edSelect(idx);
    }
    function cancel() {
        document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', cancel);
        it.inizio_sec = orig; renderSceneEditor(); edSelect(idx);
    }
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', cancel);
}
function edSelect(idx) {
    if (window._edIdx != null && window._edIdx !== idx && $('#pInizio')) { edReadProps(window._edIdx); renderSceneEditor(); }
    const it = edItems()[idx]; if (!it) return;
    const p = $('#edProps');
    const filePath = it.file_path || it.config?.file_path || '';
    const [label, glyph, color] = ELEMENTS[it.tipo];
    p.innerHTML = `<div class="card ed-properties" style="--type:${color}">
        <div class="ed-properties-head">
            <span class="ed-symbol">${icon(glyph,22)}</span>
            <div><small>ELEMENTO DI SCENA · ${idx + 1}</small><h3>${label}${filePath ? ' · ' + esc(CF.fileNames?.[filePath] || filePath.split('/').pop()) : ''}</h3></div>
            ${edFileStatus(filePath)}
            <button class="small remove-item" onclick="edDelete(${idx})" aria-label="Rimuovi">${icon('trash')} Rimuovi</button>
        </div>
        <div class="ed-properties-grid">
        ${['video','image','audio'].includes(it.tipo) ? `<div class="ed-field ed-field-wide">${field('Percorso del file', `<input id="pFile" value="${esc(filePath)}" placeholder="Percorso sul server">`)}<small>Il file deve essere raggiungibile dal server.</small></div>` : ''}
        <div>${field('Inizio (s)', `<input id="pInizio" type="number" step="0.5" value="${it.inizio_sec}">`)}</div>
        ${it.tipo === 'note' ? '' : `<div><label for="pDur">Durata (s)</label><div class="ed-duration">
            <input id="pDur" aria-label="Durata in secondi" type="number" min="0.01" step="any" placeholder="${it.tipo === 'delay' ? 'Secondi' : 'Manuale'}" value="${it.durata_sec ?? ''}" oninput="this.nextElementSibling?.setAttribute('aria-pressed',String(!this.value))">
            ${it.tipo === 'delay' ? '' : `<button class="small" type="button" aria-pressed="${it.durata_sec == null}" onclick="$('#pDur').value='';edApplyProps(${idx})">∞ Fino allo stop</button>`}</div></div>`}
        <div>${field('Priorità', `<select id="pPrio"><option value="normale" ${it.priorita !== 'alta' ? 'selected' : ''}>Normale</option><option value="alta" ${it.priorita === 'alta' ? 'selected' : ''}>Alta</option></select>`)}</div>
        ${it.tipo !== 'audio' && it.tipo !== 'delay' && it.tipo !== 'note' ? `<div>${field('Schermo', `<select id="pScreen"><option value="">—</option>${CF.screens.map(s => `<option value="${s.id}" ${s.id == (it.screen_id || it.config?.screen_id || it.config?.screen_ids?.[0]) ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select>`)}</div>` : ''}
        ${it.tipo === 'video' ? `<div>${field('Audio incorporato', `<input id="pUseAudio" type="checkbox" ${(it.config?.use_embedded_audio) ? 'checked' : ''}>`)}</div>` : ''}
        ${it.tipo === 'audio' ? `<div>${field('Volume', `<input id="pVol" type="number" min="0" max="1" step="0.05" value="${it.config?.volume ?? 1}">`)}</div>` : ''}
        ${it.tipo === 'delay' ? `<div>${field('Ambito', `<select id="pScope"><option value="global" ${(it.config?.scope || 'global') === 'global' ? 'selected' : ''}>Globale</option><option value="lane" ${it.config?.scope === 'lane' ? 'selected' : ''}>Locale (corsia)</option></select>`)}</div>` : ''}
        ${it.tipo === 'note' ? `<div style="grid-column:1/-1">${field('Testo', `<textarea id="pNoteText" rows="3">${esc(it.config?.text || it.config?.testo || '')}</textarea>`)}
            ${field('Visibile per (secondi, vuoto = fino a lettura)', `<input id="pNoteTtl" type="number" min="0" step="1" value="${it.config?.durata_vis ?? ''}">`)}</div>` : ''}
        ${it.tipo === 'video' || it.tipo === 'image' || it.tipo === 'audio' ? `<div>${field('Transizione entrata (s)', `<input id="pTransIn" type="number" min="0" step="0.1" value="${it.config?.transizione_in ?? ''}" placeholder="0.4">`)}
        ${field('Transizione uscita (s)', `<input id="pTransOut" type="number" min="0" step="0.1" value="${it.config?.transizione_out ?? ''}" placeholder="0.4">`)}</div>` : ''}
        ${it.tipo === 'gobbo' ? `<div>${field('Testo', `<select id="pGobboText">${CF.gobboTexts.map(g => `<option value="${g.id}" ${g.id == it.config?.text_id ? 'selected' : ''}>${esc(g.nome)}</option>`).join('')}</select>`)}</div>
        <div>${field('Modalità', `<select id="pGobboMode"><option value="overlay" ${it.config?.mode !== 'fullscreen' ? 'selected' : ''}>Sovrapposto</option><option value="fullscreen" ${it.config?.mode === 'fullscreen' ? 'selected' : ''}>Schermo intero</option></select>`)}</div>
        <div>${field('Velocità (px/s)', `<input id="pGobboSpeed" type="number" min="1" step="1" value="${it.config?.speed ?? ''}" placeholder="predefinita">`)}</div>
        <div>${field('Se sospeso', `<select id="pGobboRule"><option value="sospendi" ${(it.config?.suspend_rule || 'sospendi') === 'sospendi' ? 'selected' : ''}>Sospendi</option><option value="nascondi" ${it.config?.suspend_rule === 'nascondi' ? 'selected' : ''}>Nascondi</option></select>`)}</div>` : ''}
        ${it.tipo === 'screensaver' ? `<div>${field('File', `<input id="pSsFile" value="${esc(it.config?.file_path || it.file_path || '')}" style="width:100%" placeholder="percorso file">`)}</div>` : ''}
        </div>
        <div class="ed-actions"><span>Salva la scena per conservare le modifiche.</span>
            <button class="primary" onclick="edApplyProps(${idx})">${icon('save')} Applica modifiche</button>
        </div></div>`;
    document.querySelectorAll('.ed-item').forEach(node => node.setAttribute('aria-pressed', String(+node.dataset.idx === idx)));
    p.scrollIntoView?.({block:'nearest'});
    window._edIdx = idx;
}

function edReadProps(idx) {
    const it = edItems()[idx]; if (!it) return;
    it.inizio_sec = parseFloat($('#pInizio')?.value ?? it.inizio_sec);
    it.durata_sec = $('#pDur')?.value === '' || $('#pDur')?.value == null ? null : parseFloat($('#pDur').value);
    it.priorita = $('#pPrio')?.value || it.priorita;
    if ($('#pScreen')) {
        const previous = Number(it.screen_id || it.config?.screen_id || it.config?.screen_ids?.[0]) || null;
        const next = Number($('#pScreen').value) || null;
        if (previous !== next) edMoveScreen(it, next);
    }
    it.config = { ...(it.config || {}) };
    if ($('#pFile')) { const nextPath = $('#pFile').value.trim(); if (nextPath !== it.file_path) it.media_id = null; it.file_path = nextPath; }
    if (it.tipo === 'video') it.config.use_embedded_audio = $('#pUseAudio')?.checked || false;
    if (it.tipo === 'audio') it.config.volume = parseFloat($('#pVol')?.value ?? 1);
    if (it.tipo === 'delay') it.config.scope = $('#pScope')?.value || 'global';
    if (it.tipo === 'note') { it.config.text = $('#pNoteText')?.value || ''; it.config.durata_vis = $('#pNoteTtl')?.value === '' ? null : parseFloat($('#pNoteTtl').value); }
    if (it.tipo === 'video' || it.tipo === 'image' || it.tipo === 'audio') {
        it.config.transizione_in = $('#pTransIn')?.value === '' ? undefined : parseFloat($('#pTransIn').value);
        it.config.transizione_out = $('#pTransOut')?.value === '' ? undefined : parseFloat($('#pTransOut').value);
        if (it.config.transizione_in === undefined) delete it.config.transizione_in;
        if (it.config.transizione_out === undefined) delete it.config.transizione_out;
    }
    if (it.tipo === 'gobbo') { it.config.screen_id = it.screen_id || it.config.screen_id || null; it.config.text_id = +$('#pGobboText')?.value || null; it.config.mode = $('#pGobboMode')?.value || 'overlay';
        it.config.speed = $('#pGobboSpeed')?.value === '' ? undefined : parseFloat($('#pGobboSpeed').value);
        if (it.config.speed === undefined) delete it.config.speed;
        it.config.suspend_rule = $('#pGobboRule')?.value || 'sospendi'; }
    if (it.tipo === 'screensaver') { it.config.file_path = $('#pSsFile')?.value || ''; it.file_path = it.config.file_path; }
}
function edApplyProps(idx) { edReadProps(idx); renderSceneEditor(); edSelect(idx); }

function edEdit(idx) { edSelect(idx); }
function edDelete(idx) { edItems().splice(idx, 1); window._edIdx = null; renderSceneEditor(); $('#edProps').innerHTML = ''; }

async function edAddMedia(tipo) {
    $('#edAddMenu').classList.add('hidden'); $('#edAddButton').setAttribute('aria-expanded', 'false');
    const files = (ED.library || []).filter(m => {
        const t = (m.file_type || '').toUpperCase();
        return tipo === 'video' ? t === 'VIDEO' : tipo === 'image' ? t === 'FOTO' : t === 'AUDIO';
    });
    if (!files.length) {
        const path = await cueDialog({ title: 'Aggiungi file', message: 'Nessun file in libreria. Inserisci il percorso del file.', value: '' });
        if (!path) return;
        const registered = await api('/api/cueflow/library/register', { project_id: CF.projectId, file_path: path });
        if (!registered.ok) return;
        const library = await api(`/api/cueflow/library?project_id=${CF.projectId}`); ED.library = library.data || []; edUpdateFileStatus();
        ED.scene.items.push({ tipo, file_path: path, media_id: registered.id, screen_id: tipo === 'audio' ? null : CF.screens[0]?.id, inizio_sec: 0, durata_sec: null, config: {}, priorita: 'normale' });
        renderSceneEditor(); edSelect(ED.scene.items.length - 1); return;
    }
    modal(`<h2>Aggiungi ${tipo}</h2>` + files.map(f => `
        <div style="padding:8px;border:1px solid var(--border);border-radius:6px;margin-bottom:6px;cursor:pointer" onclick="edPickFile('${esc(f.file_path).replace(/'/g, "\\'")}','${tipo}')">
            <b>${esc(f.file_name)}</b> <span class="badge">${esc(f.file_type)}</span> ${edFileStatus(f.file_path)}
            <div style="color:var(--muted);font-size:11px">${esc(f.file_path)}${f.duration_sec ? ' • ' + fmtT(f.duration_sec) : ''}</div>
        </div>`).join('') + `<div class="row"><button onclick="closeModal()">Annulla</button></div>`);
}

function edPickFile(path, tipo) {
    closeModal();
    const it = { tipo, file_path: path, media_id: null, screen_id: tipo === 'audio' ? null : CF.screens[0]?.id, inizio_sec: 0, durata_sec: null, config: {}, priorita: 'normale' };
    if (tipo === 'video') it.config.use_embedded_audio = true;
    const entry = ED.library.find(m => m.file_path === path);
    it.media_id = entry?.id || null;
    if (Number(entry?.duration_sec) > 0) it.durata_sec = Number(entry.duration_sec);
    ED.scene.items.push(it);
    renderSceneEditor(); edSelect(ED.scene.items.length - 1);
}

function edAddElement(tipo) {
    $('#edAddMenu').classList.add('hidden'); $('#edAddButton').setAttribute('aria-expanded', 'false');
    const it = { tipo, screen_id: CF.screens[0]?.id, inizio_sec: 0, durata_sec: tipo === 'delay' ? 30 : null, config: {}, priorita: 'normale' };
    if (tipo === 'delay') it.config = { scope: 'global' };
    if (tipo === 'note') it.config = { text: 'Nota' };
    if (tipo === 'gobbo') it.config = { text_id: CF.gobboTexts[0]?.id || null, mode: 'overlay' };
    if (tipo === 'screensaver' || tipo === 'clock') it.config = { screen_ids: CF.screens.map(s => s.id) };
    ED.scene.items.push(it);
    renderSceneEditor();
    edSelect(ED.scene.items.length - 1);
}

async function edSave() {
    const nome = $('#edSceneName').value.trim();
    if (!nome) { toast('Inserisci il nome della scena.', true); $('#edSceneName').focus(); return; }
    if (window._edIdx != null && $('#pInizio')) edApplyProps(window._edIdx);
    for (const it of edItems()) {
        if (['video', 'image', 'audio'].includes(it.tipo) && !it.file_path?.trim()) { toast('Inserisci il percorso per ogni file multimediale.', true); return; }
        if (!Number.isFinite(Number(it.inizio_sec)) || Number(it.inizio_sec) < 0 || (it.durata_sec != null && (!Number.isFinite(Number(it.durata_sec)) || Number(it.durata_sec) < 0))) { toast('Inizio e durata devono essere numeri non negativi.', true); return; }
        if (it.file_path && !it.media_id && ['video', 'image', 'audio'].includes(it.tipo)) {
            const existing = ED.library.find(m => m.file_path === it.file_path);
            if (existing) it.media_id = existing.id;
            else { const result = await api('/api/cueflow/library/register', { project_id: CF.projectId, file_path: it.file_path }); if (!result.ok) return; it.media_id = result.id; }
        }
    }
    const items = edItems().map(it => ({ tipo: it.tipo, screen_id: it.screen_id, media_id: it.media_id, file_path: it.file_path, inizio_sec: it.inizio_sec, durata_sec: it.durata_sec, config: it.config, priorita: it.priorita }));
    const r = await api('/api/cueflow/scene-items/save', { scene_id: ED.scene.id, scene: { nome, descrizione: $('#edSceneDescription').value }, items });
    if (r.ok) {
        const [scene, library] = await Promise.all([api(`/api/cueflow/scene?id=${ED.scene.id}`), api(`/api/cueflow/library?project_id=${CF.projectId}`)]);
        if (!scene.ok) return;
        ED.scene = scene.data; ED.library = library.data || []; ED.fileStatus = {}; edUpdateFileStatus();
        window._edIdx = null; $('#edProps').innerHTML = ''; renderSceneEditor(); toast('Scena salvata');
    }
}

/* =================== LIBRERIA =================== */
let LIB = [];
async function initLibrary() {
    const page = $('#page');
    page.innerHTML = `
    <div style="display:flex;gap:10px;align-items:center;margin-bottom:14px;flex-wrap:wrap">
        <h2 style="font-size:16px">Libreria</h2>
        <input id="libSearch" placeholder="Cerca file…" oninput="renderLib()">
        <select id="libType" onchange="renderLib()"><option value="">Tutti</option><option>VIDEO</option><option>FOTO</option><option>AUDIO</option></select>
        <div class="spacer" style="flex:1"></div>
        <input hidden type="file" id="libFiles" multiple accept=".jpg,.jpeg,.png,.gif,.webp,.mp4,.webm,.ogg,.mov,.mp3,.wav,.flac" onchange="libUpload(this.files)">
        <button class="primary" id="libUpload" onclick="$('#libFiles').click()">Carica file</button>
        <button onclick="libRegister()" title="Registra file" aria-label="Registra file">${icon('plus')}</button>
    </div>
    <div class="card" style="padding:0;overflow:auto"><table><thead><tr>
        <th>File</th><th>Tipo</th><th>Percorso</th><th>Dimensione</th><th>Stato</th><th></th>
    </tr></thead><tbody id="libBody"></tbody></table></div>`;
    const r = await api(`/api/cueflow/library?project_id=${CF.projectId}`);
    LIB = r.data || [];
    renderLib();
}
function renderLib() {
    const q = ($('#libSearch')?.value || '').toLowerCase(), t = $('#libType')?.value || '';
    const list = LIB.filter(m => (!t || m.file_type === t) && ((m.file_name || '') + (m.file_path || '')).toLowerCase().includes(q));
    $('#libBody').innerHTML = list.map(m => `<tr>
        <td>${esc(m.file_name)}</td><td><span class="badge">${esc(m.file_type)}</span></td>
        <td style="font-size:11px;color:var(--muted);max-width:280px;overflow:hidden;text-overflow:ellipsis">${esc(m.file_path)}</td>
        <td>${m.file_size ? (m.file_size / 1048576).toFixed(1) + ' MB' : '—'}</td>
        <td>${/^https?:\/\//i.test(m.file_path || '') ? '<span class="badge">Non verificato</span>' : m.exists === false ? `<span class="badge err">${icon('missing', 14)} File non trovato</span>` : '<span class="badge ok">Disponibile</span>'}</td>
        <td><button class="small danger" onclick="libDelete(${m.id})" title="Elimina file" aria-label="Elimina file">${icon('trash')}</button></td></tr>`).join('')
        || '<tr><td colspan="6" style="color:var(--muted);text-align:center;padding:30px">Libreria vuota</td></tr>';
}
async function libUpload(files) {
    if (!files.length) return;
    const button = $('#libUpload');
    button.disabled = true;
    const failures = [];
    let count = 0;
    for (const file of files) {
        button.textContent = `Caricamento ${++count}/${files.length}`;
        try {
            const body = new FormData();
            body.append('file', file);
            const response = await fetch('/api/media-library/upload', { method: 'POST', body });
            const upload = await response.json();
            if (upload.status !== 'ok') throw new Error(upload.message || 'Caricamento fallito');
            const saved = await api('/api/cueflow/library/register', {
                project_id: CF.projectId, file_path: upload.data.file_path
            });
            if (!saved.ok) throw new Error(saved.error || 'Registrazione fallita');
        } catch (error) {
            failures.push(file.name + ' — ' + error.message);
        }
    }
    await initLibrary();
    toast(failures.length ? failures.join(' · ') : 'Caricamento completato', !!failures.length);
}
async function libRegister() {
    const path = await cueDialog({ title: 'Registra file', message: 'Percorso del file sul server', value: '' }); if (!path) return;
    const r = await api('/api/cueflow/library/register', { project_id: CF.projectId, file_path: path });
    if (r.ok) { toast('File registrato'); initLibrary(); } else toast(r.error || 'Errore', true);
}
async function libDelete(id) {
    if (!await cueDialog({ title: 'Conferma', message: 'Rimuovere dalla libreria? Il file su disco non viene toccato.', danger: true, confirmLabel: 'Conferma' })) return;
    await api('/api/cueflow/library/delete', { id }); LIB = LIB.filter(m => m.id !== id); renderLib();
}

/* =================== SCHERMI =================== */
async function initScreens() {
    const page = $('#page');
    page.innerHTML = `
    <div class="outputs-page">
        <div class="outputs-heading"><div><h2>Schermi e gobbo</h2><p>Gestisci le uscite video e i testi del gobbo.</p></div><div class="spacer"></div>
            <button class="primary" onclick="scrCreate()" title="Nuovo schermo" aria-label="Nuovo schermo">${icon('plus', 16)}</button></div>
        <div id="scrList" class="outputs-grid"></div>
        <section id="gobboTexts"><div class="outputs-section-head"><div><h3>Testi del gobbo</h3><p>Prepara i testi disponibili per scene e scaletta.</p></div><div class="spacer"></div>
            <button class="primary" onclick="gobCreate()" title="Nuovo testo gobbo" aria-label="Nuovo testo gobbo">${icon('plus', 16)}</button></div>
            <div id="gobList" class="outputs-grid"></div></section>
    </div>`;
    await Promise.all([renderScreens(), loadGobboTexts()]);
    if (CF.page === 'gobbo') $('#gobboTexts')?.scrollIntoView({ block: 'start' });
}
async function renderScreens() {
    const r = await api(`/api/cueflow/screens?project_id=${CF.projectId}`);
    window._screens = r.data || [];
    const root = $('#scrList'); if (!root) return;
    root.innerHTML = `<div class="card output-card output-gobbo"><div class="output-card-header"><span class="output-icon">${icon('gobbo', 18)}</span><div><b>Gobbo</b><div style="font-size:11px;color:var(--muted)">Uscita speciale</div></div></div><p>Mostra il testo in sovrimpressione o a schermo intero.</p><div class="output-actions"><button class="small" onclick="document.querySelector('#gobboTexts').scrollIntoView({behavior:'smooth'})" title="Gestisci testi del gobbo" aria-label="Gestisci testi del gobbo">${icon('edit')}</button></div></div>` + window._screens.map(s => `
        <div class="card output-card"><div class="output-card-header"><span class="output-icon">${icon('blackscreen', 18)}</span><div><b>${esc(s.nome)}</b><div style="font-size:11px;color:var(--muted)">Schermo #${s.id}</div></div></div>
            <p>Black Screen: ${s.include_black_screen ? 'sì' : 'no'}<br>Uscita: ${esc(s.output_label || 'Non specificata')}</p>
            <div class="output-actions"><button class="small" onclick="scrEditById(${Number(s.id)})" title="Modifica schermo" aria-label="Modifica schermo">${icon('edit')}</button>
                <button class="small danger" onclick="scrDelete(${Number(s.id)})" title="Elimina schermo" aria-label="Elimina schermo">${icon('trash')}</button></div>
        </div>`).join('');
}
function scrEditById(id) {
    const screen = (window._screens || []).find(s => Number(s.id) === id);
    if (screen) scrEdit(id, screen.nome, screen.include_black_screen, screen.output_label || '');
}
function scrCreate() { scrEdit(0, '', 1, ''); }
function scrEdit(id, nome, bs, out) {
    modal(`<h2>${id ? 'Modifica' : 'Nuovo'} schermo</h2>
        ${field('Nome *', `<input id="sNome" value="${esc(nome)}" style="width:100%">`)}
        ${field('Etichetta uscita', `<input id="sOut" value="${esc(out)}" style="width:100%" placeholder="es. HDMI 1">`)}
        ${field('Includi nel Black Screen', `<input id="sBs" type="checkbox" ${bs ? 'checked' : ''}>`)}
        <div class="row"><button onclick="closeModal()">Annulla</button><button class="primary" onclick="scrSave(${id})" title="Salva" aria-label="Salva">${icon('save')}</button></div>`);
}
async function scrSave(id) {
    const nome = $('#sNome').value.trim(); if (!nome) return toast('Nome obbligatorio', true);
    const d = { project_id: CF.projectId, nome, output_label: $('#sOut').value, include_black_screen: $('#sBs').checked ? 1 : 0 };
    if (id) d.id = id;
    const r = await api('/api/cueflow/screens/save', d);
    if (r.ok) { closeModal(); renderScreens(); location.reload(); } else toast(r.error || 'Errore', true);
}
async function scrDelete(id) {
    const r = await api('/api/cueflow/screens/delete', { id });
    if (r.ok) { toast('Schermo eliminato'); renderScreens(); location.reload(); }
    else toast((r.error || 'Errore') + (r.usage ? ' — in uso da ' + r.usage.length + ' elementi' : ''), true);
}

/* =================== GOBBO =================== */
async function loadGobboTexts() {
    const r = await api(`/api/cueflow/gobbo?project_id=${CF.projectId}`);
    window._gob = r.data || [];
    if ($('#gobList')) renderGobList();
}
function renderGobList() {
    $('#gobList').innerHTML = (window._gob || []).map(g => `
        <div class="card">
            <b>${esc(g.nome)}</b>
            <div class="meta" style="color:var(--muted);font-size:12px;margin-top:6px">${esc((g.testo || '').slice(0, 120))}${(g.testo || '').length > 120 ? '…' : ''}</div>
            <div style="margin-top:10px;display:flex;gap:6px">
                <button class="small" onclick="gobEdit(${g.id})" title="Modifica" aria-label="Modifica">${icon('edit')}</button>
                <button class="small danger" onclick="gobDelete(${g.id})" title="Elimina" aria-label="Elimina">${icon('trash')}</button>
            </div>
        </div>`).join('') || '<div class="empty" style="color:var(--muted)">Nessun testo gobbo</div>';
}
function gobCreate() { gobEdit(0); }
function gobEdit(id) {
    const g = id ? (window._gob || []).find(x => Number(x.id) === id) : null;
    modal(`<h2>${id ? 'Modifica' : 'Nuovo'} testo gobbo</h2>
        ${field('Nome *', `<input id="gNome" value="${esc(g?.nome || '')}" style="width:100%">`)}
        ${field('Descrizione', `<input id="gDesc" value="${esc(g?.descrizione || '')}" style="width:100%">`)}
        ${field('Testo', `<textarea id="gTesto" rows="10" style="width:100%">${esc(g?.testo || '')}</textarea>`)}
        <div class="row">${id ? `<button class="danger" onclick="gobDelete(${id})" title="Elimina" aria-label="Elimina">${icon('trash')}</button>` : ''}<button onclick="closeModal()">Annulla</button><button class="primary" onclick="gobSave(${id})" title="Salva" aria-label="Salva">${icon('save')}</button></div>`);
}
async function gobSave(id) {
    const nome = $('#gNome').value.trim(); if (!nome) return toast('Nome obbligatorio', true);
    const d = { project_id: CF.projectId, nome, descrizione: $('#gDesc').value, testo: $('#gTesto').value };
    if (id) d.id = id;
    const r = await api('/api/cueflow/gobbo/save', d);
    if (r.ok) { closeModal(); await loadGobboTexts(); } else toast(r.error || 'Errore', true);
}
async function gobDelete(id) {
    if (id && !await cueDialog({ title: 'Elimina testo', message: 'Eliminare questo testo?', danger: true, confirmLabel: 'Elimina' })) return;
    if (id) await api('/api/cueflow/gobbo/delete', { id });
    closeModal(); await loadGobboTexts();
}

/* =================== VERIFICA =================== */
async function initVerify() {
    const page = $('#page');
    page.innerHTML = `<div style="display:flex;gap:10px;align-items:center;margin-bottom:14px">
        <h2 style="font-size:16px">Verifica e prova</h2><div class="spacer" style="flex:1"></div>
        <button onclick="runVerify()">Esegui verifica</button>
        <button onclick="location.href='/project?id=${CF.projectId}&page=regia&sim=1'">Simulazione</button>
    </div><div id="verifyReport"></div>`;
}
async function runVerify() {
    $('#verifyReport').innerHTML = '<div class="card">Verifica in corso…</div>';
    const r = await api(`/api/cueflow/verify?project_id=${CF.projectId}`);
    if (!r.ok) { $('#verifyReport').innerHTML = 'Errore verifica'; return; }
    const d = r.data;
    const sec = (title, arr, cls) => arr?.length ? `<div class="card" style="margin-bottom:12px"><h3 style="color:${cls};font-size:14px;margin-bottom:8px">${title} (${arr.length})</h3>${arr.map(x => `<div style="padding:4px 0;font-size:13px">${typeof x === 'string' ? esc(x) : esc(JSON.stringify(x))}</div>`).join('')}</div>` : '';
    $('#verifyReport').innerHTML =
        sec('Critici', d.critici, 'var(--red)') + sec('Errori', d.errori, 'var(--red)') +
        sec('Avvisi', d.avvisi, 'var(--yellow)') + sec('Informazioni', d.info, 'var(--muted)') ||
        '<div class="card">Nessun problema rilevato</div>';
}

/* =================== REGISTRO =================== */
async function initLog() {
    const page = $('#page');
    page.innerHTML = `<div style="display:flex;gap:10px;align-items:center;margin-bottom:14px">
        <h2 style="font-size:16px">Registro eventi</h2>
        <select id="logTipo" onchange="loadLog()"><option value="">Tutti</option><option>comando</option><option>avvio</option><option>fine</option><option>conflitto</option><option>assegnazione</option><option>avviso</option><option>errore</option><option>nota</option></select>
        <div class="spacer" style="flex:1"></div>
        <button class="danger small" onclick="logClear()" title="Svuota registro" aria-label="Svuota registro">${icon('trash')}</button>
    </div><div class="card" style="padding:0;overflow:auto"><table><thead><tr><th>Orario</th><th>Tipo</th><th>Descrizione</th><th>Risorsa</th></tr></thead><tbody id="logBody"></tbody></table></div>`;
    loadLog();
}
async function loadLog() {
    const t = $('#logTipo')?.value || '';
    const r = await api(`/api/cueflow/log?project_id=${CF.projectId}${t ? '&tipo=' + t : ''}`);
    $('#logBody').innerHTML = (r.data || []).map(e => `<tr>
        <td style="white-space:nowrap;font-size:12px">${esc((e.ts || '').slice(11, 19))}</td>
        <td><span class="badge ${e.tipo === 'errore' ? 'err' : e.tipo === 'conflitto' || e.tipo === 'avviso' ? 'warn' : 'info'}">${esc(e.tipo)}</span></td>
        <td>${esc(e.descrizione)}</td><td style="font-size:11px;color:var(--muted)">${esc(e.risorsa || '')}</td></tr>`).join('')
        || '<tr><td colspan="4" style="color:var(--muted);text-align:center;padding:30px">Nessun evento</td></tr>';
}
async function logClear() {
    if (!await cueDialog({ title: 'Conferma', message: 'Svuotare il registro?', danger: true, confirmLabel: 'Conferma' })) return;
    await api('/api/cueflow/log/clear', { project_id: CF.projectId }); loadLog();
}

/* =================== IMPOSTAZIONI =================== */
async function initSettings() {
    const page = $('#page');
    const p = await api(`/api/cueflow/project?id=${CF.projectId}`);
    const d = p.data || {}, imp = d.impostazioni && !Array.isArray(d.impostazioni) ? d.impostazioni : {};
    const mediaFiles = (d.library || []).filter(m => m.exists !== false);
    window._setImp = imp;
    const input = (id, label, content, full = false) => `<div class="settings-field${full ? ' full' : ''}"><label for="${id}">${label}</label>${content}</div>`;
    const card = (title, description, body, extra = '') => `<section class="card settings-card ${extra}"><header><h3>${title}</h3><p>${description}</p></header><div class="settings-body">${body}</div></section>`;
    page.innerHTML = `<div class="settings-page"><div class="settings-head"><h2>Impostazioni progetto</h2><p>Configura il progetto, le uscite e le regole dello spettacolo.</p></div>
    <div class="settings-actions">
        <input type="search" id="settingsSearch" aria-label="Cerca impostazioni" placeholder="Cerca impostazioni…">
        <span id="settingsState" role="status"></span>
        <button onclick="initSettings()">Annulla modifiche</button>
        <button class="primary" onclick="setSave()" title="Salva impostazioni" aria-label="Salva impostazioni">${icon('save', 18)} Salva</button></div><div class="settings-grid">
    ${card('Generale', 'Nome e descrizione del progetto.',
        input('setNome', 'Nome progetto', `<input id="setNome" required maxlength="120" value="${esc(d.nome || '')}">`, true) +
        input('setDesc', 'Descrizione', `<textarea id="setDesc" rows="3">${esc(d.descrizione || '')}</textarea>`, true))}
    ${card('Audio', 'Controlla volume, dissolvenza e gestione della sorgente.',
        input('setMaster', 'Uscita audio principale', `<select id="setMaster"><option value="">Primo schermo disponibile</option>${CF.screens.map(sc => `<option value="${sc.id}" ${imp.audio?.screen_id == sc.id ? 'selected' : ''}>${esc(sc.nome)}</option>`).join('')}</select>`, true) +
        input('setVol', 'Volume predefinito (0–1)', `<input id="setVol" type="number" min="0" max="1" step="0.05" value="${imp.audio?.volume ?? 1}">`) +
        input('setFade', 'Dissolvenza (secondi)', `<input id="setFade" type="number" min="0" step="0.1" value="${imp.audio?.fade ?? 0}">`) +
        input('setAudioRule', 'Quando la sorgente è occupata', `<select id="setAudioRule"><option value="attendi" ${(imp.audio?.on_busy || 'attendi') === 'attendi' ? 'selected' : ''}>Attendi</option><option value="escludi" ${imp.audio?.on_busy === 'escludi' ? 'selected' : ''}>Escludi</option></select>`, true))}
    ${card('Orologio', 'Aspetto e posizione dell’orologio sulle uscite.',
        input('setClkFmt', 'Formato', `<select id="setClkFmt"><option value="24" ${(imp.orologio?.format || '24') === '24' ? 'selected' : ''}>24 ore</option><option value="12" ${imp.orologio?.format === '12' ? 'selected' : ''}>12 ore</option></select>`) +
        input('setClkPos', 'Posizione', `<select id="setClkPos"><option value="center" ${(imp.orologio?.position || 'center') === 'center' ? 'selected' : ''}>Centro</option><option value="top" ${imp.orologio?.position === 'top' ? 'selected' : ''}>Alto</option><option value="bottom" ${imp.orologio?.position === 'bottom' ? 'selected' : ''}>Basso</option></select>`) +
        input('setClkSize', 'Dimensione (px)', `<input id="setClkSize" type="number" min="1" value="${imp.orologio?.size || 120}">`) +
        `<div class="settings-field"><label for="setClkDate">Data</label><div class="settings-check"><input id="setClkDate" type="checkbox" ${(imp.orologio?.show_date ?? true) ? 'checked' : ''}><label for="setClkDate">Mostra data</label></div></div>`)}
    ${card('Gobbo', 'Imposta la leggibilità e la velocità di scorrimento.',
        input('setGobSpeed', 'Velocità (px/s)', `<input id="setGobSpeed" type="number" min="1" step="1" value="${imp.gobbo?.speed || 40}">`) +
        input('setGobFont', 'Dimensione carattere (px)', `<input id="setGobFont" type="number" min="8" step="1" value="${imp.gobbo?.font_size || 42}">`) +
        input('setGobColor', 'Colore testo', `<input id="setGobColor" type="color" value="${esc(imp.gobbo?.color || '#ffffff')}">`) +
        input('setGobBg', 'Colore sfondo', `<input id="setGobBg" value="${esc(imp.gobbo?.background || 'rgba(0,0,0,.55)')}">`))}
    ${card('Salvaschermo', 'Scegli il contenuto mostrato quando previsto.',
        input('setSsFile', 'File predefinito', `<select id="setSsFile"><option value="">Nessun file</option>${mediaFiles.map(m => `<option value="${esc(m.file_path)}" ${imp.salvaschermo?.default_file === m.file_path ? 'selected' : ''}>${esc(m.file_name)}</option>`).join('')}</select>`, true) +
        `<p class="settings-help" style="grid-column:1/-1">Registra immagini e filmati nella <a href="/project?id=${CF.projectId}&page=library">Libreria</a>.</p>`)}
    ${card('Regole di esecuzione', 'Definisci cosa succede durante lo spettacolo.',
        input('setValidita', 'Validità (secondi, vuoto = nessuna)', `<input id="setValidita" type="number" min="0" step="1" value="${imp.regole?.validita_sec ?? ''}">`, true) +
        input('setRipresa', 'Ripresa in ritardo', `<select id="setRipresa"><option value="esegui" ${(imp.regole?.ripresa || 'esegui') === 'esegui' ? 'selected' : ''}>Esegui</option><option value="salta" ${imp.regole?.ripresa === 'salta' ? 'selected' : ''}>Salta</option><option value="chiedi" ${imp.regole?.ripresa === 'chiedi' ? 'selected' : ''}>Chiedi conferma</option></select>`, true) +
        `<div class="settings-field full"><div class="settings-check"><input id="setBlackGob" type="checkbox" ${imp.regole?.oscura_gobbo ? 'checked' : ''}><label for="setBlackGob">Oscura anche il gobbo con Black Screen</label></div></div>`)}
    ${card('Notifiche', 'Decidi per quanto tempo restano visibili gli avvisi.', input('setToastDuration', 'Durata notifiche (secondi)', `<input id="setToastDuration" type="number" min="1" max="60" step="1" value="${imp.notifiche?.durata_sec ?? 5}">`, true))}
    ${card('Elimina progetto', 'L’operazione elimina definitivamente il progetto.', `<div class="settings-field full"><button class="danger" style="align-self:flex-start" onclick="setDelete()" title="Elimina progetto" aria-label="Elimina progetto">${icon('trash', 18)}</button></div>`, 'settings-danger')}
    </div></div>`;
    const filter = $('#settingsSearch');
    filter.oninput = () => {
        const query = filter.value.trim().toLowerCase();
        let found = false;
        page.querySelectorAll('.settings-card').forEach(section => {
            section.hidden = !section.textContent.toLowerCase().includes(query);
            if (!section.hidden) found = true;
        });
        $('#settingsState').textContent = found ? '' : 'Nessun risultato';
    };
    $('.settings-grid').oninput = () => { $('#settingsState').textContent = 'Modifiche da salvare'; };
}
function collectImpostazioni() {
    const imp = JSON.parse(JSON.stringify(window._setImp && !Array.isArray(window._setImp) ? window._setImp : {}));
    imp.audio = { ...(imp.audio || {}), screen_id: Number($('#setMaster').value) || null, volume: parseFloat($('#setVol')?.value ?? 1), fade: parseFloat($('#setFade')?.value ?? 0), on_busy: $('#setAudioRule')?.value || 'attendi' };
    imp.orologio = { ...(imp.orologio || {}), format: $('#setClkFmt')?.value || '24', show_date: $('#setClkDate')?.checked !== false, size: parseInt($('#setClkSize')?.value || 120, 10), position: $('#setClkPos')?.value || 'center' };
    imp.gobbo = { ...(imp.gobbo || {}), speed: parseFloat($('#setGobSpeed')?.value || 40), font_size: parseInt($('#setGobFont')?.value || 42, 10), color: $('#setGobColor')?.value || '#fff', background: $('#setGobBg')?.value || 'rgba(0,0,0,.55)' };
    imp.notifiche = { ...(imp.notifiche || {}), durata_sec: Math.max(1, Math.min(60, Number($('#setToastDuration')?.value) || 5)) };
    imp.salvaschermo = { ...(imp.salvaschermo || {}), default_file: $('#setSsFile')?.value || null };
    imp.regole = { ...(imp.regole || {}), validita_sec: $('#setValidita')?.value === '' ? null : parseFloat($('#setValidita').value), ripresa: $('#setRipresa')?.value || 'esegui', oscura_gobbo: !!$('#setBlackGob')?.checked };
    return imp;
}
async function setSave() {
    $('#setNome').value = $('#setNome').value.trim();
    const invalid = $('.settings-grid :invalid');
    if (invalid) {
        $('#settingsSearch').value = '';
        $('#settingsSearch').oninput();
        invalid.reportValidity();
        return;
    }
    const imp = collectImpostazioni();
    const r = await api('/api/cueflow/project/update', { id: CF.projectId, nome: $('#setNome').value, descrizione: $('#setDesc').value, impostazioni: imp });
    if (r.ok) {
        $('#settingsState').textContent = 'Salvato · riapri le uscite per aggiornare le impostazioni';
        $('.app-header h1').textContent = $('#setNome').value;
        window._setImp = imp; CF.notificationSeconds = imp.notifiche.durata_sec; }
    toast(r.ok ? 'Salvato' : (r.error || 'Errore'), !r.ok);
}
async function setDelete() {
    if (!await cueDialog({ title: 'Conferma', message: 'Eliminare definitivamente il progetto?', danger: true, confirmLabel: 'Conferma' })) return;
    await api('/api/cueflow/project/delete', { id: CF.projectId });
    location.href = '/projects';
}

/* =================== REGIA =================== */
let REG = null, REG_TIMER = null;
const SIM = new URLSearchParams(location.search).get('sim') === '1';

async function initRegia() {
    const page = $('#page');
    page.innerHTML = `
    ${SIM ? '<div class="card" style="border-color:var(--yellow);margin-bottom:12px;color:var(--yellow)">' + icon('alert',16) + ' MODALITÀ SIMULAZIONE — la Scaletta scorre senza inviare nulla alle uscite reali</div>' : ''}
    <div class="reg-layout">
        <div class="reg-left">
            <div class="card reg-scenes" style="padding:10px;overflow:auto"><h3 style="font-size:14px;margin-bottom:8px;font-weight:700">Scene</h3><div id="regScenes"></div></div>
            <div class="card reg-notes" style="padding:10px"><h3 style="font-size:14px;margin-bottom:8px;font-weight:700">Note</h3><div id="regNotes" aria-live="polite" style="font-size:13px"></div></div>
        </div>
        <div class="reg-center">
            <div id="regScreens" class="reg-screens"></div>
            <div class="reg-timeline-row"><div class="card reg-timeline"><div class="reg-timeline-head"><h3>Timeline</h3><span id="regPos" class="reg-position"></span><div id="regGobboControls" class="reg-gobbo-controls"></div><span><button class="small" onclick="regTimelineZoom(0.5)" title="Riduci zoom" aria-label="Riduci zoom">${icon('minus')}</button> <button class="small" onclick="regTimelineZoom(2)" title="Aumenta zoom" aria-label="Aumenta zoom">${icon('plus')}</button></span></div><div id="regTimeline" class="reg-timeline-scroll"></div></div><div id="regMixer" class="reg-mixer"></div></div>
        </div>
        <div class="card reg-log" style="padding:10px;display:flex;flex-direction:column;min-height:0">
            <h3 style="font-size:14px;margin-bottom:8px;font-weight:700">Log ed errori</h3>
            <div id="regLogLive" style="flex:1;overflow:auto;font-size:12px"></div>
            <div style="font-size:11px;color:var(--muted);margin-top:6px"><a href="/project?id=${CF.projectId}&page=log">Registro completo</a></div>
        </div>
    </div>`;
    const headerControls = $('#regHeaderControls');
    if (headerControls) headerControls.innerHTML = `
        <button id="btnStart" class="primary" onclick="regStart()" title="${SIM ? 'Avvia simulazione' : 'Avvia'}" aria-label="${SIM ? 'Avvia simulazione' : 'Avvia'}">${icon('play')} ${SIM ? 'Avvia simulazione' : 'Avvia'}</button>
        <button id="btnPause" style="background:var(--orange);border-color:var(--orange);color:#1a1000;font-weight:700" onclick="regCmd('pause')" title="Pausa" aria-label="Pausa">${icon('pause')} Pausa</button>
        <button id="btnResume" class="hidden" style="background:var(--orange);border-color:var(--orange);color:#1a1000;font-weight:700" onclick="regCmd('resume')" title="Riprendi" aria-label="Riprendi">${icon('play')} Riprendi</button>
        <button id="btnProsegui" class="hidden" style="background:var(--green);border-color:var(--green);color:#0a1f05;font-weight:700" onclick="regCmd('prosegui')" title="Prosegui" aria-label="Prosegui">${icon('skip')} Prosegui</button>
        <button id="btnBlack" style="background:#232a3f;border-color:#3a4568;color:#dfe5f2;font-weight:600" onclick="regCmd('black_screen',{on:!REG?.state?.black_screen})" title="Black Screen" aria-label="Black Screen">${icon('blackscreen')} Black Screen</button>
        <button id="btnStop" class="danger" onclick="regStop()" title="Stop" aria-label="Stop">${icon('stop')} Stop</button>
    `;
    REG = { tab: 'notes', timelineItems: [] };
    try {
        const scaletta = await api(`/api/cueflow/scaletta?project_id=${CF.projectId}`);
        REG.timelineItems = scaletta.data || [];
        if (REG.timelineItems.some(i => !i.config?.sequenza)) page.insertAdjacentHTML('afterbegin', `<div class="sequence-legacy">Timeline attiva. Le scene possono sovrapporsi. <a href="/project?id=${CF.projectId}&page=scaletta">Modifica gli orari</a>.</div>`);
    } catch (e) { toast('Impossibile caricare la timeline', true); }
    await regPoll();
    REG_TIMER = setInterval(regPoll, 800);
}

async function regStart() {
    await regCmd(SIM ? 'simulation_start' : 'start');
}
async function regCmd(cmd, extra) {
    const r = await api('/api/cueflow/execution', { project_id: CF.projectId, command: cmd, ...(extra || {}) });
    if (!r.ok) toast(r.error || 'Errore', true);
    regPoll();
    return r;
}
async function regStop() {
    if (!await cueDialog({ title: 'Conferma', message: 'Stop: interrompere tutto e riportare il progetto allo stato iniziale?', danger: true, confirmLabel: 'Conferma' })) return;
    regCmd('stop');
}
async function regPoll() {
    if (CF.page !== 'regia') { clearInterval(REG_TIMER); return; }
    const st = await api(`/api/cueflow/execution/state?project_id=${CF.projectId}`);
    if (!st.ok) return;
    REG.state = st;
    renderRegia(st);
    updateStatusBar(st);
}
function renderRegia(st) {
    $('#regPos').textContent = 'Posizione ' + fmtT(st.posizione_sec || 0);
    $('#btnPause').style.display = st.scaletta_stato === 'esecuzione' ? '' : 'none';
    $('#btnResume').classList.toggle('hidden', st.scaletta_stato !== 'pausa');
    $('#btnStart').disabled = st.scaletta_stato !== 'ferma';
    const hold = st.sequence && st.runs.find(r => r.indefinite && r.scaletta_item_id);
    const next = $('#btnProsegui');
    next.classList.toggle('hidden', !st.waiting_manual_pause && !hold);
    next.disabled = !!st.global_paused;
    next.title = hold ? 'Termina ' + hold.label + ' e prosegui' : 'Prosegui';
    next.lastChild.textContent = hold ? ' Prosegui · ∞ ' + fmtT(hold.elapsed_sec) : ' Prosegui';
    // scene buttons
    const runningScenes = (st.runs || []).filter(r => r.kind === 'scene').map(r => r.scene_id);
    const scenesHtml = CF.scenes.map(s => {
        const active = runningScenes.includes(s.id);
        const items = s.items || [];
        const screenIds = new Set();
        for (const item of items) {
            if (item.screen_id && ['video', 'image'].includes(item.tipo)) screenIds.add(Number(item.screen_id));
            if (['clock', 'screensaver'].includes(item.tipo)) for (const id of item.config?.screen_ids || (item.screen_id ? [item.screen_id] : [])) screenIds.add(Number(id));
            if (item.tipo === 'gobbo' && item.config?.mode === 'fullscreen' && (item.config.screen_id || item.screen_id)) screenIds.add(Number(item.config.screen_id || item.screen_id));
        }
        const screensUsed = [...screenIds].map(id => CF.screens.find(x => x.id == id)?.nome || '#' + id);
        const hasAudio = items.some(i => i.tipo === 'audio' || (i.tipo === 'video' && i.config?.use_embedded_audio));
        const hasGobbo = items.some(i => i.tipo === 'gobbo');
        const bg = sceneColor(s, CF.scenes);
        const notes = items.filter(i => i.tipo === 'note').length;
        const cover = items.find(i => ['image','video','screensaver'].includes(i.tipo) && previewPath(i));
        const source = cover && esc(mediaUrl(previewPath(cover)));
        const thumb = !cover ? icon('blackscreen',22) : cover.tipo === 'video' || /\.(mp4|webm|mov)$/i.test(previewPath(cover))
            ? `<video muted playsinline preload="metadata" src="${previewVideoUrl(cover)}"></video>` : `<img alt="" src="${source}">`;
        return `<article class="scene-tile" style="--scene:${bg}" data-active="${active}">
            <button class="show-preview" onclick="previewScene(${s.id})" aria-label="Anteprima ${esc(s.nome)}">
                <span class="scene-thumb">${thumb}</span>
                <span><strong>${esc(s.nome)}</strong><small>${active ? 'In onda' : 'Anteprima'} · ${s.indefinite ? '∞' : fmtTShort(s.durata)}</small></span>
            </button>
            <div class="scene-info">${esc(screensUsed.join(' · '))} ${hasAudio ? icon('audio') : ''} ${hasGobbo ? icon('gobbo') : ''}
                ${notes ? `<button onclick="previewScene(${s.id})">${icon('message')} ${notes} ${notes === 1 ? 'nota' : 'note'}</button>` : ''}
            </div>
            <button class="small regscene" data-scene-id="${s.id}" aria-pressed="${active}" onclick="regSceneStart(${s.id})" aria-label="${active ? 'Interrompi' : 'Avvia'} ${esc(s.nome)}">
            ${active ? icon('stop') + ' Interrompi scena' : icon('play') + ' Avvia manualmente'}</button></article>`;
    }).join('');
    if (REG.scenesHtml !== scenesHtml) {
        $('#regScenes').innerHTML = scenesHtml;
        REG.scenesHtml = scenesHtml;
    }
    const screensHtml = (st.screens || []).map(sc => {
        const occ = sc.occupant;
        let preview = '<div class="reg-preview-empty">Nessun contenuto</div>';
        if (occ && occ.file_path) {
            const isImg = /\.(png|jpe?g|gif|webp|svg)$/i.test(occ.file_path);
            const isVid = /\.(mp4|webm|mov|mkv|avi)$/i.test(occ.file_path);
            if (isImg) preview = `<img src="${esc(mediaUrl(occ.file_path))}" >`;
            else if (isVid) preview = `<video src="${esc(mediaUrl(occ.file_path))}" muted autoplay loop ></video>`;
            else preview = `<div class="reg-preview-empty">${esc(occ.item_tipo || occ.kind)}</div>`;
        } else if (occ) {
            preview = `<div class="reg-preview-empty">${esc(occ.text || occ.label || occ.item_tipo || '')}</div>`;
        }
        const bs = (sc.blackout || (st.black_screen && sc.include_black_screen)) && (occ?.item_tipo !== 'gobbo' || CF.blackGobbo) ? '<div style="position:absolute;inset:0;background:#000;border-radius:6px"></div>' : '';
        const susp = occ?.state === 'suspended' ? ' <span class="badge warn">sospeso</span>' : '';
        return `<div class="card reg-screen" data-screen-id="${sc.id}">
            <div class="reg-screen-head"><b>${esc(sc.nome)}</b>
            <span style="display:flex;gap:4px">
                ${occ?.kind === 'message'
                    ? `<button class="small" onclick="regCmd('message_hide',{screen_id:${sc.id}})">Rimuovi avviso</button>`
                    : `<button class="small" onclick="regScreenMsg(${sc.id})" aria-label="Messaggio di testo su ${esc(sc.nome)}" title="Messaggio di testo">${icon('message')}</button>`}
                <button class="small" onclick="regScreenBlack(${sc.id},${sc.blackout ? 0 : 1})" aria-label="${sc.blackout ? 'Ripristina' : 'Oscura'} ${esc(sc.nome)}" title="${sc.blackout ? 'Ripristina' : 'Oscura'}">${icon(sc.blackout ? 'contrast' : 'blackscreen')}</button>
            </span></div>
            <div class="reg-preview">${preview}${bs}</div>
            <div class="reg-screen-meta">${occ ? esc(occ.label || occ.item_tipo || '') + susp : '<span style="color:var(--muted)">Nessun contenuto</span>'}
                <a href="/project/output?project_id=${CF.projectId}&screen_id=${sc.id}" target="_blank" style="font-size:10px;margin-left:6px">apri uscita ${icon('external',10)}</a></div>
            ${sc.queue?.length ? `<div style="font-size:11px;color:var(--yellow);margin-top:2px">In attesa: ${sc.queue.map(q => esc(q.label)).join(', ')}</div>` : ''}
            ${sc.suspended ? `<div style="font-size:11px;color:var(--yellow)">Sospeso: ${esc(sc.suspended.label || '')}</div>` : ''}
        </div>`;
    }).join('');
    if (REG.screensHtml !== screensHtml) {
        $('#regScreens').innerHTML = screensHtml;
        REG.screensHtml = screensHtml;
    }
    for (const screen of st.screens || []) {
        const video = $(`[data-screen-id="${screen.id}"] video`);
        if (!video) continue;
        const pos = Number(screen.occupant.pos) || 0;
        const target = video.duration ? pos % video.duration : pos;
        if (video.readyState && Math.abs(video.currentTime - target) > 0.6) video.currentTime = target;
        if (st.global_paused || st.waiting_manual_pause) video.pause();
        else if (video.paused) video.play().catch(() => {});
    }
    // pannello info
    renderRegPanel(st);
    // timeline
    renderRegTimeline(st);
    // audio contestuale
    renderRegGobboControls(st);
    renderRegMixer(st);
}
function mediaUrl(path) {
    if (!path) return '';
    if (/^https?:/.test(path)) return path;
    return '/api/cueflow/media?path=' + encodeURIComponent(path);
}
async function regSceneStart(id) {
    const scene = CF.scenes.find(s => s.id == id);
    if (!scene) return;
    const active = (REG?.state?.runs || []).some(r => r.kind === 'scene' && r.scene_id == id);
    if (active) {
        if (await cueDialog({ title: 'Interrompi scena', message: `«${scene.nome}» è in esecuzione. Vuoi interromperla?`, danger: true, confirmLabel: 'Interrompi' })) await regCmd('scene_stop', { scene_id: id });
        return;
    }
    if (REG?.state?.scaletta_stato !== 'esecuzione') {
        toast('Avvia prima la scaletta dalla regia.', true);
        return;
    }
    if (REG.timelineItems.length && REG.timelineItems.every(i => i.config?.sequenza) && (REG.state.runs || []).some(r => r.kind === 'scene')) {
        toast('Una scena è già in esecuzione. Interrompila prima di avviarne un’altra.', true);
        return;
    }
    const delay = await cueDialog({ title: 'Avvia scena', message: `Avvia manualmente «${scene.nome}» durante lo spettacolo. Inserisci un ritardo in secondi, oppure 0 per avviarla subito.`, value: 0, type: 'number', confirmLabel: 'Avvia scena' });
    if (delay === null) return;
    if (!Number.isFinite(Number(delay)) || Number(delay) < 0) return toast('Inserisci un ritardo valido.', true);
    await regCmd('scene_start', { scene_id: id, delay: Number(delay) });
}
async function regScreenMsg(id) {
    const text = await cueDialog({ title: 'Messaggio sullo schermo', message: 'Inserisci il testo da mostrare.', value: '', confirmLabel: 'Continua' });
    if (!text?.trim()) return;
    const stile = await cueDialog({ title: 'Stile del messaggio', choices: [['info','Base'],['warning','Generale'],['error','Urgente']], confirmLabel: 'Mostra' });
    if (stile === null) return;
    await regCmd('message', { screen_id: id, text: text.trim(), stile });
}
function regScreenBlack(id, on) { regCmd('screen_blackout', { screen_id: id, on: !!on }); }

async function renderRegPanel(st) {
    const notes = (st.notifications || []).filter(n => n.kind === 'note');
    const confirms = (st.notifications || []).filter(n => n.kind === 'confirm');
    const pn = $('#regNotes');
    const notices = notes.concat(confirms);
    const signature = JSON.stringify(notices);
    if (pn && signature !== REG.notesSignature) {
        REG.notesSignature = signature;
        pn.innerHTML = notices.map(n => `<article class="live-note">
            <strong>${esc(n.scene_label || 'Regia')}${n.require_confirm ? ' · Conferma richiesta' : ''}</strong>
            <p>${esc(n.text)}</p><button class="small" data-notice="${esc(n.id)}">Letto</button></article>`).join('')
            || '<span style="color:var(--muted)">Le note appariranno al momento previsto. Puoi leggerle prima in Anteprima.</span>';
        pn.querySelectorAll('button').forEach(btn => btn.onclick = () => noteRead(btn.dataset.notice));
    }
    const pl = $('#regLogLive');
    if (pl) {
        const warns = [];
        (st.scaletta_stato === 'ferma' ? [] : (st.screens || [])).forEach(sc => { if (sc.queue?.length) warns.push(`${sc.nome}: in attesa — ${sc.queue.map(q => q.label).join(', ')}`); });
        const whtml = warns.map(w => `<div style="padding:6px 8px;border-left:3px solid var(--yellow);margin-bottom:6px;color:var(--yellow)">${esc(w)}</div>`).join('');
        if (!REG._logCache) REG._logCache = { ts: 0, html: '' };
        if (Date.now() - REG._logCache.ts > 3000) {
            REG._logCache.ts = Date.now();
            api(`/api/cueflow/log?project_id=${CF.projectId}&performance=1`).then(r => {
                const events = r.data || [];
                const newest = Math.max(0, ...events.map(e => Number(e.id)));
                if (REG._lastEventId != null) {
                    const alert = events.find(e => Number(e.id) > REG._lastEventId && ['errore', 'conflitto', 'avviso'].includes(e.tipo));
                    if (alert) toast(alert.descrizione, true, false);
                }
                REG._lastEventId = Math.max(REG._lastEventId || 0, newest);
                const important = events.filter(e => ['avvio', 'fine', 'avviso', 'conflitto', 'errore'].includes(e.tipo) || (e.tipo === 'comando' && /Avvio Scaletta|Stop:|Pausa globale|Ripresa dopo|Prosegui|Pausa tra scene|Black Screen/.test(e.descrizione || '')));
                REG._logCache.html = important.slice(0, 8).map(e => `<div style="padding:3px 0;border-bottom:1px solid var(--border)"><span style="color:var(--muted);font-variant-numeric:tabular-nums">${esc((e.ts || '').slice(11, 19))}</span> <span class="badge ${e.tipo === 'errore' ? 'err' : e.tipo === 'conflitto' || e.tipo === 'avviso' ? 'warn' : 'info'}" style="font-size:9px">${esc(e.tipo)}</span> ${esc(e.descrizione)}</div>`).join('');
                const pl2 = $('#regLogLive'); if (pl2) pl2.innerHTML = whtml + REG._logCache.html || '<div style="color:var(--muted)">Nessun evento</div>';
            });
        }
        pl.innerHTML = whtml + REG._logCache.html || '<div style="color:var(--muted)">Nessun evento</div>';
    }
}
async function noteRead(id) { await api('/api/cueflow/notifications/read', { project_id: CF.projectId, id }); regPoll(); }
function renderRegTimeline(st) {
    const tl = $('#regTimeline'); if (!tl) return;
    const items = REG.timelineItems || [];
    const lanes = [...(CF.screens || []).map(sc => ({ id: 'screen:' + sc.id, label: sc.nome })), { id: 'gobbo', label: 'Gobbo' }, { id: 'audio', label: 'Traccia audio' }];
    const blocks = [];
    const sequenceMode = items.length > 0 && items.every(i => i.config?.sequenza);
    let estimatedStart = 0;
    let estimateUnavailable = false;
    let nextStart;
    const add = (id, start, duration, name, color) => {
        if (nextStart != null && start >= nextStart) return;
        const span = nextStart == null ? duration : Math.min(duration ?? Infinity, nextStart - start);
        blocks.push({ id, start: Math.max(0, start), duration: span, name, color });
    };
    for (const [index, it] of items.entries()) {
        nextStart = st.sequence?.starts?.[items[index + 1]?.id];
        let start = scEffectiveStart(it, items);
        if (sequenceMode) {
            const actual = st.sequence?.starts?.[it.id];
            if (actual != null) {
                estimatedStart = Number(actual);
                estimateUnavailable = false;
            }
            if (estimateUnavailable) continue;
            start = estimatedStart;
            if (it.tipo === 'scene') {
                const scheduled = CF.scenes.find(s => s.id == it.scene_id);
                if (scheduled?.indefinite) estimateUnavailable = true;
                else estimatedStart += Number(scheduled?.durata || 0);
            } else if (it.tipo === 'delay') estimatedStart += Number(it.durata_sec || 0);
            else if (it.tipo === 'manual_pause') estimateUnavailable = true;
        }
        if (it.tipo === 'scene') {
            const scene = CF.scenes.find(s => s.id == it.scene_id);
            if (!scene) continue;
            const elements = scene.items || [];
            for (const element of elements) {
                if (element.tipo === 'note' || element.tipo === 'delay') continue;
                let offset = Number(element.inizio_sec || 0);
                for (const delay of elements) {
                    if (delay.tipo === 'delay' && (delay.config?.scope || 'global') === 'global' && Number(delay.inizio_sec || 0) <= Number(element.inizio_sec || 0)) offset += Number(delay.durata_sec || 0);
                }
                const duration = element.durata_sec == null ? null : Number(element.durata_sec);
                const cfg = element.config || {};
                const name = element.file_path ? scene.nome + ' · ' + element.file_path.split('/').pop() : scene.nome;
                const color = sceneColor(scene, CF.scenes);
                if (['video', 'image'].includes(element.tipo) && element.screen_id) add('screen:' + element.screen_id, start + offset, duration, name, color);
                if (element.tipo === 'audio' || (element.tipo === 'video' && cfg.use_embedded_audio)) add('audio', start + offset, duration, name, color);
                if (element.tipo === 'gobbo') {
                    add('gobbo', start + offset, duration, name, color);
                    const sid = cfg.screen_id || element.screen_id;
                    if (cfg.mode === 'fullscreen' && sid) add('screen:' + sid, start + offset, duration, name, color);
                }
                if (['clock', 'screensaver'].includes(element.tipo)) {
                    for (const sid of cfg.screen_ids || (element.screen_id ? [element.screen_id] : [])) add('screen:' + sid, start + offset, duration, name, color);
                }
            }
        } else if (['gobbo', 'clock', 'screensaver'].includes(it.tipo)) {
            const cfg = it.config || {}, duration = it.durata_sec == null ? null : Number(it.durata_sec);
            if (it.tipo === 'gobbo') {
                add('gobbo', start, duration, 'Gobbo', '#72c9e6');
                if (cfg.mode === 'fullscreen' && cfg.screen_id) add('screen:' + cfg.screen_id, start, duration, 'Gobbo', '#72c9e6');
            } else {
                for (const sid of cfg.screen_ids || []) add('screen:' + sid, start, duration, it.tipo === 'clock' ? 'Orologio' : 'Salvaschermo', '#72c9e6');
            }
        }
    }
    REG.autoScale = Math.max(2, Math.min(20, (tl.clientWidth - 110) / 60));
    const scale = REG.timelineScale || REG.autoScale;
    const end = Math.max(60, Number(st.posizione_sec || 0) + 10, ...blocks.map(b => b.start + Math.max(b.duration || 0, 10)));
    const width = Math.max(tl.clientWidth - 110, Math.ceil(end * scale));
    const tickStep = scale >= 4 ? 10 : scale >= 2 ? 30 : 60;
    const prevScroll = tl.scrollLeft;
    let html = `<div class="reg-timeline-grid" style="width:${width + 110}px"><div class="reg-ruler"><div class="reg-lane-name">Tempo</div><div class="reg-track">`;
    for (let t = 0; t <= end; t += tickStep) html += `<span class="reg-tick" style="left:${t * scale}px">${fmtTShort(t)}</span>`;
    html += '</div></div>';
    for (const lane of lanes) {
        html += `<div class="reg-lane"><div class="reg-lane-name" title="${esc(lane.label)}">${esc(lane.label)}</div><div class="reg-track">`;
        for (const block of blocks.filter(b => b.id === lane.id)) {
            const durationLabel = block.duration == null ? 'durata infinita' : fmtT(block.duration);
            html += `<div class="reg-block${block.duration == null ? ' indefinite' : ''}" style="left:${block.start * scale}px;width:${Math.max(2, (block.duration ?? (end - block.start)) * scale)}px;background:${block.color}" title="${esc(block.name)} · ${durationLabel}">${block.duration == null ? '∞ ' : ''}${esc(block.name)}</div>`;
        }
        html += '</div></div>';
    }
    html += `<div class="reg-playhead" style="left:${110 + Math.max(0, Number(st.posizione_sec || 0)) * scale}px"></div></div>${estimateUnavailable ? '<p class="sequence-help" style="padding:6px 10px">Le voci successive a una durata infinita non sono rappresentabili in anticipo.</p>' : ''}`;
    tl.innerHTML = html;
    const cursor = 110 + Number(st.posizione_sec || 0) * scale;
    tl.scrollLeft = cursor > prevScroll + tl.clientWidth ? cursor - tl.clientWidth * 0.6 : prevScroll;
}
function regTimelineZoom(factor) {
    REG.timelineScale = Math.max(0.5, Math.min(48, (REG.timelineScale || REG.autoScale || 2) * factor));
    renderRegTimeline(REG.state || {});
}
function renderRegMixer(st) {
    const mixer = $('#regMixer'); if (!mixer || document.activeElement?.classList.contains('reg-volume-slider')) return;
    const ctrl = st.audio_ctrl || { volume: 1, muted: false };
    const volume = Math.round(Math.max(0, Math.min(1, Number(ctrl.volume ?? 1))) * 100);
    const level = ctrl.muted ? 0 : volume;
    const aud = st.audio?.occupant;
    mixer.innerHTML = `<span class="reg-mixer-title">Volume</span>
        <div class="reg-mixer-body" title="Volume impostato, non livello del segnale">
            <div class="reg-meter" aria-hidden="true"><div class="reg-meter-fill" style="--level:${level}%"></div></div>
            <div class="reg-meter" aria-hidden="true"><div class="reg-meter-fill" style="--level:${level}%"></div></div>
            <input class="reg-volume-slider" type="range" min="0" max="100" step="5" value="${volume}" aria-label="Volume generale" aria-valuetext="${volume}%" title="Volume generale" oninput="this.setAttribute('aria-valuetext', this.value + '%'); this.closest('.reg-mixer').querySelector('.reg-mixer-value').textContent = this.value + '%'; this.closest('.reg-mixer').querySelectorAll('.reg-meter-fill').forEach(el => el.style.setProperty('--level', this.value + '%'))" onchange="regAudioVol(this.value / 100)">
        </div>
        <span class="reg-mixer-value">${ctrl.muted ? 'Muto' : volume + '%'}</span>
        <div class="reg-mixer-actions"><button class="small" onclick="regAudioMute()" title="${ctrl.muted ? 'Riattiva audio' : 'Disattiva audio'}" aria-label="${ctrl.muted ? 'Riattiva audio' : 'Disattiva audio'}">${icon(ctrl.muted ? 'mute' : 'volume')}</button>${aud ? `<button class="small" onclick="regAudioStop()" title="Ferma audio" aria-label="Ferma audio">${icon('stop')}</button>` : ''}</div>`;
}
function renderRegGobboControls(st) {
    const container = $('#regGobboControls'); if (!container) return;
    const gob = st.gobbo?.occupant;
    container.innerHTML = gob ? `
        <button class="small" onclick="regGobbo('up')" title="Gobbo: scorri su" aria-label="Gobbo: scorri su">${icon('up')}</button>
        <button class="small" onclick="regGobbo('down')" title="Gobbo: scorri giù" aria-label="Gobbo: scorri giù">${icon('down')}</button>
        <button class="small" onclick="regGobbo('pause')" title="${gob.scroll_paused ? 'Gobbo: riprendi' : 'Gobbo: pausa'}" aria-label="${gob.scroll_paused ? 'Gobbo: riprendi' : 'Gobbo: pausa'}">${icon(gob.scroll_paused ? 'play' : 'pause')}</button>
        <button class="small" onclick="regGobbo('reset')" title="Gobbo: riavvolgi" aria-label="Gobbo: riavvolgi">${icon('skipback')}</button>
        <button class="small" onclick="regGobbo('speed',-10)" title="Gobbo: riduci velocità" aria-label="Gobbo: riduci velocità">${icon('minus')}</button>
        <button class="small" onclick="regGobbo('speed',+10)" title="Gobbo: aumenta velocità" aria-label="Gobbo: aumenta velocità">${icon('plus')}</button>` : '';
}
async function regAudioStop() { await regCmd('audio_stop'); }
async function regAudioVol(v) { await regCmd('audio_set', { volume: parseFloat(v) }); }
async function regAudioMute() {
    const cur = REG?.state?.audio_ctrl || {};
    await regCmd('audio_set', { muted: !(cur.muted) });
}
async function regGobbo(action, delta) {
    if (action === 'speed') {
        const cur = REG?.state?.gobbo?.occupant?.scroll_speed || 40;
        await regCmd('gobbo', { action: 'speed', value: Math.max(5, cur + delta) });
    } else {
        await regCmd('gobbo', { action });
    }
}

/* ---------- avvio ---------- */
boot();
