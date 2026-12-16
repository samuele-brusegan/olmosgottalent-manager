/* CueFlow — uscita schermo fullscreen: rendering del contenuto in onda.
 * Polling dello stato di esecuzione (~2.5 Hz) e disegno di video/immagini,
 * messaggi, gobbo (sovrapposto e fullscreen), salvaschermo e orologio.
 */
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const api = async (url, data) => {
    const opt = data !== undefined ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : undefined;
    const r = await fetch(url, opt);
    return r.json();
};
const mediaUrl = p => !p ? '' : (/^https?:/.test(p) ? p : '/api/cueflow/media?path=' + encodeURIComponent(p));

const PID = CFOUT.projectId, SID = CFOUT.screenId;
let PROJECT = null, GOBBO_TEXTS = {}, STATE = null, LAST_SIG = null, FADE = null;

async function boot() {
    const [p, g] = await Promise.all([
        api(`/api/cueflow/project?id=${PID}`),
        api(`/api/cueflow/gobbo?project_id=${PID}`),
    ]);
    PROJECT = p.data || {};
    (g.data || []).forEach(t => GOBBO_TEXTS[t.id] = t);

    poll();
}
const settings = () => PROJECT?.impostazioni || {};
const screenMeta = () => (PROJECT?.screens || []).find(s => +s.id === SID) || {};

async function poll() {
    try {
        const st = await api(`/api/cueflow/execution/state?project_id=${PID}`);
        if (!st.ok) return;
        STATE = st;
        $('#simBanner').style.display = st.simulazione ? 'block' : 'none';
        render();
    } catch (e) {
        console.warn('Stato uscita non disponibile', e);
    } finally {
        setTimeout(poll, 400);
    }
}

/* ---------- rendering ---------- */

function occupantFor(st) {
    const sc = (st.screens || []).find(s => +s.id === SID);
    return sc || null;
}

function isMediaPath(p) {
    return /\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(p || '');
}
function isImagePath(p) {
    return /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(p || '');
}
function isAudioPath(p) {
    return /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(p || '');
}

function contentHtml(occ) {
    if (!occ) return { html: '<div id="neutral">Nessun contenuto</div>', media: null };
    const tipo = occ.item_tipo || occ.kind || '';
    const cfg = occ.config || {};
    const path = occ.file_path || cfg.file_path || (tipo === 'screensaver' && settings().salvaschermo?.default_file) || '';
    switch (tipo) {
        case 'video':
            if (isMediaPath(path)) return { html: `<video id="mainMedia" src="${esc(mediaUrl(path))}" muted></video>`, media: 'video' };
            if (isImagePath(path)) return { html: `<img id="mainMedia" src="${esc(mediaUrl(path))}">`, media: 'image' };
            return { html: `<div id="neutral">${esc(path || occ.label || 'video')}</div>`, media: null };
        case 'image':
            if (isImagePath(path) || isMediaPath(path)) return { html: `<img id="mainMedia" src="${esc(mediaUrl(path))}">`, media: 'image' };
            return { html: `<div id="neutral">${esc(path || 'immagine')}</div>`, media: null };
        case 'message':
            return { html: `<div id="msg" class="${esc(occ.stile || 'info')}">${esc(occ.text || '')}</div>`, media: null };
        case 'screensaver':
            if (isMediaPath(path)) return { html: `<video id="mainMedia" src="${esc(mediaUrl(path))}" autoplay loop muted></video>`, media: 'video' };
            if (isImagePath(path)) return { html: `<img id="mainMedia" src="${esc(mediaUrl(path))}">`, media: 'image' };
            return { html: '<div id="neutral">Salvaschermo non configurato</div>', media: null };
        case 'clock':
            return { html: clockHtml(), media: 'clock' };
        case 'gobbo':
            return { html: gobboHtml(occ), media: 'gobbo' };
        default:
            if (path && isMediaPath(path)) return { html: `<video id="mainMedia" src="${esc(mediaUrl(path))}" muted></video>`, media: 'video' };
            if (path && isImagePath(path)) return { html: `<img id="mainMedia" src="${esc(mediaUrl(path))}">`, media: 'image' };
            return { html: `<div id="neutral">${esc(occ.label || tipo || 'contenuto')}</div>`, media: null };
    }
}

function gobboStyle(occ) {
    const cfg = occ.config || {};
    const txt = gobboText(occ);
    const st = txt?.stile || {};
    const gs = settings().gobbo || {};
    const o = settings().orologio || {};
    return {
        fontSize: (cfg.font_size || st.font_size || gs.font_size || 42) + 'px',
        color: cfg.color || st.color || gs.color || '#fff',
        background: cfg.background || st.background || gs.background || 'rgba(0,0,0,.55)',
        align: cfg.align || st.align || gs.align || 'center',
    };
}

function gobboText(occ) {
    const cfg = occ.config || {};
    if (cfg.testo) return { testo: cfg.testo, stile: null };
    const id = cfg.text_id || cfg.gobbo_text_id;
    return id ? (GOBBO_TEXTS[id] || null) : null;
}

function gobboHtml(occ) {
    const t = gobboText(occ);
    const testo = t?.testo || '(gobbo senza testo)';
    const st = gobboStyle(occ);
    const scroll = (occ.scroll_pos ?? 0);
    const paused = occ.scroll_paused ? '[pausa] ' : '';
    return `<div id="gobbo" style="background:${st.background}">
        <div class="gtext" id="gobboText" style="font-size:${st.fontSize};color:${st.color};text-align:${st.align};transform:translateY(${-scroll}px)">${esc(testo)}</div>
        <div style="position:absolute;bottom:6px;right:10px;color:#888;font-size:11px">${paused}gobbo</div>
    </div>`;
}

function clockHtml() {
    const o = settings().orologio || {};
    const pos = ['top', 'bottom'].includes(o.position) ? o.position : 'center';
    const date = o.show_date === false ? '' : '<div id="clockDate"></div>';
    return `<div class="clock-face ${pos}" style="font-size:min(${Number(o.size) || 120}px,22vh,14vw)">${date}<div id="clock"></div></div>`;
}

function render() {
    const st = STATE;
    const sc = occupantFor(st);
    if (!sc || st.simulazione) {
        setStage(st.simulazione ? '<div id="black"></div>' : '<div class="signal-error">Nessun segnale in ingresso</div>', 'offline');
        $('#gobboOverlay')?.remove();
        stopAudio();
        return;
    }
    const occ = sc.occupant;
    const hideGobbo = !!(settings().regole || {}).oscura_gobbo;
    const globalBlack = st.black_screen && sc.include_black_screen !== false && (!isGobboOcc(occ) || hideGobbo);

    const hideForBlack = globalBlack || (sc.blackout && (!isGobboOcc(occ) || hideGobbo));
    $('#stage').style.visibility = hideForBlack ? 'hidden' : 'visible';
    // Il nero nasconde il quadro, ma lascia avanzare video e audio.
    const sig = occ ? JSON.stringify([occ.run, occ.item_idx, occ.item_tipo, occ.file_path, occ.text, occ.scroll_paused ? 1 : 0]) : 'none';
    if (sig !== LAST_SIG) {
        const outMs = !occ || !$('#stage').querySelector('#mainMedia') ? 0 : transitionOutMs(occ);
        const { html } = contentHtml(occ);
        swapStage(html, sig, outMs);
    }
    updateDynamic(occ);
    renderOverlayGobbo(st);
    applyAudio(st, occ, sc);
}

function isGobboOcc(occ) {
    return occ && (occ.item_tipo === 'gobbo');
}

function transitionOutMs(occ) {
    const cfg = occ?.config || {};
    return Math.round(((cfg.transizione_out ?? cfg.transizione ?? 0.4)) * 1000);
}
function transitionInMs(occ) {
    const cfg = occ?.config || {};
    return Math.round(((cfg.transizione_in ?? cfg.transizione ?? 0.4)) * 1000);
}

function setStage(html, sig) {
    clearTimeout(FADE);
    $('#stage').style.visibility = 'visible';
    $('#stage').innerHTML = html;
    LAST_SIG = sig;
    const el = $('#stage').firstElementChild;
    if (el) { el.style.transition = 'opacity .4s'; el.style.opacity = '1'; }
}

function swapStage(html, sig, outMs) {
    const stage = $('#stage');
    clearTimeout(FADE);
    LAST_SIG = sig;
    const prev = stage.firstElementChild;
    const doSwap = () => {
        FADE = null;
        stage.innerHTML = html;
        const el = stage.firstElementChild;
        if (el) {
            const inMs = transitionInMs(currentOcc());
            el.style.transition = `opacity ${inMs / 1000}s`;
            el.style.opacity = '0';
            requestAnimationFrame(() => requestAnimationFrame(() => el.style.opacity = '1'));
        }
        LAST_SIG = sig;
        afterMount();
    };
    if (prev && outMs > 0) {
        prev.style.transition = `opacity ${outMs / 1000}s`;
        prev.style.opacity = '0';
        FADE = setTimeout(doSwap, outMs);
    } else {
        doSwap();
    }
}

function currentOcc() {
    const sc = occupantFor(STATE); return sc ? sc.occupant : null;
}

function afterMount() {
    const v = $('#mainMedia');
    if (v) {
        v.addEventListener('error', () => {
            if (v.isConnected && v === $('#mainMedia')) {
                setStage('<div class="signal-error">Nessun ingresso video</div>', LAST_SIG);
            }
        }, { once: true });
        if (v.tagName === 'VIDEO') syncPlayback(v, currentOcc());
    }
    updateDynamic(currentOcc());
    tickClock();
}

function applyAudioCtrl(mediaEl) {
    const ctrl = STATE?.audio_ctrl || {};
    if (!mediaEl) return;
    mediaEl.volume = ctrl.muted ? 0 : (ctrl.volume ?? 1);
    mediaEl.muted = !!ctrl.muted;
}

function stopAudio() {
    $('#enableAudio').hidden = true;
    const audio = $('#cfAudio');
    if (audio) { audio.pause(); audio.remove(); }
}

function syncPlayback(media, occ) {
    if (!occ) return;
    media.loop = occ.durata_sec == null || occ.item_tipo === 'screensaver';
    if (media.tagName === 'AUDIO') applyAudioCtrl(media);
    else media.muted = true;
    const elapsed = Number(occ.pos) || 0;
    const pos = media.loop && media.duration ? elapsed % media.duration : elapsed;
    if (media.readyState && Math.abs(media.currentTime - pos) > 0.6) media.currentTime = pos;
    if (STATE.global_paused || STATE.waiting_manual_pause || occ.state === 'suspended') {
        media.pause();
    } else if (media.paused && !media.ended) {
        media.play().then(() => {
            if (media.id === 'cfAudio') $('#enableAudio').hidden = true;
        }).catch(error => {
            if (media.isConnected && error.name === 'NotAllowedError') $('#enableAudio').hidden = false;
        });
    }
}

function applyAudio(st, occ) {
    const aud = st.audio?.occupant;
    // Un solo schermo riproduce la risorsa audio, anche per la traccia di un video.
    const selected = st.screens.find(sc => Number(sc.id) === Number(settings().audio?.screen_id));
    const master = Number((selected || st.screens[0])?.id) === SID;
    if (master && aud && (isAudioPath(aud.file_path) || isMediaPath(aud.file_path))) {
        let a = $('#cfAudio');
        if (!a) {
            a = document.createElement('audio');
            a.id = 'cfAudio';
            document.body.appendChild(a);
        }
        const src = mediaUrl(aud.file_path);
        if (a.dataset.src !== src) { a.src = src; a.dataset.src = src; }
        syncPlayback(a, aud);
    } else {
        stopAudio();
    }
    const video = $('video#mainMedia');
    if (video && !FADE) syncPlayback(video, occ);
}

function updateDynamic(occ) {
    // orologio: aggiornamento continuo
    if (occ && (occ.item_tipo === 'clock')) tickClock();
    // gobbo fullscreen: posizione di scroll
    if (occ && isGobboOcc(occ)) {
        const t = $('#gobboText');
        if (t) t.style.transform = `translateY(${-((occ.scroll_pos ?? 0))}px)`;
    }
}

function tickClock() {
    const c = $('#clock'); if (!c) return;
    const o = settings().orologio || {};
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    c.textContent = (o.format === '12' ? `${((now.getHours() + 11) % 12) + 1}:${mm} ${now.getHours() >= 12 ? 'PM' : 'AM'}` : `${hh}\n${mm}`);
    const d = $('#clockDate');
    if (d && o.show_date !== false) {
        const day = now.toLocaleDateString('it-IT', { weekday: 'long' });
        const month = now.toLocaleDateString('it-IT', { month: 'long' });
        d.innerHTML = `${day}<strong>${now.getDate()}</strong>${month}`;
    }
}
setInterval(tickClock, 500);

/* ---------- gobbo sovrapposto ---------- */

function renderOverlayGobbo(st) {
    const g = st.gobbo?.occupant;
    let box = $('#gobboOverlay');
    const mode = g?.config?.mode || 'overlay';
    const sc = occupantFor(st);
    const hideGobbo = !!(settings().regole || {}).oscura_gobbo;
    const blacked = !!sc && (sc.blackout || (st.black_screen && sc.include_black_screen !== false));
    const active = g && mode !== 'fullscreen' && !g.hidden && !(hideGobbo && blacked);
    if (!active) { if (box) box.remove(); return; }
    if (!box) {
        box = document.createElement('div');
        box.id = 'gobboOverlay';
        box.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:4';
        document.body.appendChild(box);
    }
    const fakeOcc = { ...g, item_tipo: 'gobbo' };
    const stl = gobboStyle(fakeOcc);
    const scroll = g.scroll_pos ?? 0;
    const txt = gobboText(fakeOcc);
    box.innerHTML = `<div style="position:absolute;inset:0;background:${stl.background};display:flex;align-items:flex-start;justify-content:center">
        <div style="font-size:${stl.fontSize};color:${stl.color};text-align:${stl.align};line-height:1.25;padding:2vh 4vw;transform:translateY(${-scroll}px);white-space:pre-wrap">${esc(txt?.testo || '(gobbo)')}</div>
    </div>`;
}

/* ---------- comandi da tastiera (par. 8.4) ---------- */

document.addEventListener('keydown', e => {
    if (STATE?.simulazione) return;
    const gobboActive = STATE?.gobbo?.occupant || (STATE?.screens || []).some(s => s.occupant?.item_tipo === 'gobbo');
    if (!gobboActive) return;
    const cmd = { ArrowUp: ['gobbo', { action: 'up' }], ArrowDown: ['gobbo', { action: 'down' }],
        ' ': ['gobbo', { action: 'pause' }], '+': ['gobbo', { action: 'speed', value: speedNow() + 10 }],
        '-': ['gobbo', { action: 'speed', value: Math.max(5, speedNow() - 10) }] }[e.key];
    if (cmd) { e.preventDefault(); api('/api/cueflow/execution', { project_id: PID, command: cmd[0], ...(cmd[1] || {}) }); }
});
function speedNow() {
    const g = STATE?.gobbo?.occupant;
    return g?.scroll_speed || settings().gobbo?.speed || 40;
}

$('#enableAudio').addEventListener('click', () => {
    if (STATE && !STATE.simulazione) applyAudio(STATE, currentOcc());
});

boot();
