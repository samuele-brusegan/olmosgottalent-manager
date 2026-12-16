<?php
/** CueFlow — homepage "I miei progetti" (par. 15) */
$projects = $projects ?? [];
?>
<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CueFlow — I miei progetti</title>
<style>
:root{--bg:#ffffff;--panel:#ffffff;--panel2:#f2f3f5;--border:#e2e4e8;--text:#10152e;--muted:#8a8f9c;--accent:#0057ff;--cyan:#2f9dc4;--navy:#0d1330;--thumb:#d9d9d9;--green:#3fbf3f;--red:#e0492f;--yellow:#c9a227}
body.dark{--bg:#0a1024;--panel:#111a38;--panel2:#1a2447;--border:rgba(130,160,225,.28);--text:#eef1f8;--muted:#8f9ab8;--thumb:#0b1128}
body.cards-sm .grid{grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px}
body.cards-sm .card .thumb{height:96px}
body.cards-lg .grid{grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:26px}
body.cards-lg .card .thumb{height:170px}
body.cards-lg .recents{grid-template-columns:repeat(2,1fr)}
.set-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:4px}
.set-field{min-width:0}.set-field.full{grid-column:1/-1}
.set-field label{display:block;margin:0 0 4px}
.set-check{display:flex;align-items:center;gap:8px;min-height:36px}
.set-check input{width:auto}
@media(max-width:560px){.set-grid{grid-template-columns:1fr}}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--text);font:14px/1.5 system-ui,sans-serif;height:100vh;display:flex;flex-direction:column}
header{display:flex;align-items:center;gap:16px;padding:18px 32px;background:var(--panel)}
.brand{display:flex;align-items:center;gap:10px;font-size:26px;font-weight:800;letter-spacing:-.5px}
.brand .cue{color:var(--text)}
.brand .flow{color:var(--accent)}
.brand .mark{width:34px;height:34px;flex:none}
.spacer{flex:1}
input,select,textarea{background:var(--panel2);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:8px 12px;font:inherit}
button{background:var(--panel2);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:8px 14px;font:inherit;cursor:pointer}
button:hover{border-color:var(--accent)}
button.primary{background:var(--cyan);border-color:var(--cyan);color:#fff;border-radius:10px;font-weight:600}
button.danger{background:var(--red);border-color:var(--red);color:#fff}
.iconbtn{width:42px;height:42px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;font-size:20px;padding:0}
main{flex:1;overflow:auto;padding:8px 32px 32px}
h2.section{font-size:20px;font-weight:800;margin:26px 0 14px;letter-spacing:-.3px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:20px}
.card{background:var(--panel);border:1px solid var(--border);border-radius:12px;cursor:pointer;position:relative;overflow:hidden;box-shadow:0 1px 2px rgba(16,21,46,.05)}
.card:hover{border-color:var(--accent)}
.card .thumb{height:130px;background:var(--thumb)}
.card .body{padding:10px 14px 12px;display:flex;align-items:flex-start;gap:8px}
.card .body .txt{flex:1;min-width:0}
.card h3{font-size:14px;font-weight:700;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card .meta{color:var(--muted);font-size:11px}
.card .badges{margin-top:6px}
.badge{display:inline-block;padding:1px 8px;border-radius:10px;font-size:10px;background:var(--panel2);border:1px solid var(--border);margin-right:4px;color:var(--muted)}
.badge.ok{color:var(--green);border-color:var(--green)}
.badge.warn{color:var(--yellow);border-color:var(--yellow)}
.card .menu{flex:none}
.card .menu{position:relative}
.card .menu .kebab{border:none;background:transparent;padding:2px 4px;color:var(--muted);display:flex}
.card .menu .kebab:hover{color:var(--text)}
.card .menu .drop{position:absolute;right:0;top:100%;background:var(--panel);border:1px solid var(--border);border-radius:10px;box-shadow:0 8px 24px rgba(13,19,48,.14);padding:4px;min-width:130px;display:none;z-index:30}
.card .menu .drop.open{display:block}
.card .menu .drop div{padding:7px 12px;border-radius:6px;font-size:13px;cursor:pointer}
.card .menu .drop div:hover{background:var(--panel2)}
button svg{vertical-align:-2px}
.recents{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.recents .card .thumb{height:110px}
.modal-bg{position:fixed;inset:0;background:rgba(13,19,48,.45);display:none;align-items:center;justify-content:center;z-index:50}
.modal-bg.open{display:flex}
.modal{background:var(--panel);border:1px solid var(--border);border-radius:14px;padding:24px;width:420px;max-width:92vw;box-shadow:0 12px 40px rgba(13,19,48,.18)}
.modal h2{margin-bottom:16px;font-size:16px}
.modal label{display:block;margin:12px 0 4px;color:var(--muted);font-size:12px}
.modal .row{display:flex;gap:8px;margin-top:20px;justify-content:flex-end}
.empty{color:var(--muted);text-align:center;padding:60px 0}
.toast{position:fixed;bottom:20px;right:20px;background:var(--navy);color:#fff;border-radius:10px;padding:10px 16px;display:none;z-index:60}
@media(max-width:900px){.recents{grid-template-columns:1fr}}
.drop button{display:inline-flex;align-items:center;justify-content:center;padding:8px;background:transparent;color:var(--text);border:0;cursor:pointer}.drop button:hover{background:var(--panel2)}
.cue-dialog-layer{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,8,20,.72)}.cue-dialog{width:min(440px,100%);padding:22px;border:1px solid var(--border);border-radius:14px;background:var(--panel);color:var(--text);box-shadow:0 20px 60px rgba(0,0,0,.35)}.cue-dialog h2{font-size:17px;margin:0 0 8px}.cue-dialog p{color:var(--muted);font-size:13px;margin:0 0 14px;white-space:pre-wrap}.cue-dialog-input input,.cue-dialog-input select{width:100%;margin-bottom:8px}.cue-dialog-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}
</style>
</head>
<body>
<header>
    <span class="brand">
        <svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3C10.6 3 3 10.6 3 20s7.6 17 17 17c5.9 0 11.2-3 14.2-7.6l-5.5-3.2c-1.9 3-5.1 4.8-8.7 4.8-6 0-10.9-4.9-10.9-11S14 9.1 20 9.1c3.6 0 6.8 1.8 8.7 4.8l5.5-3.2C31.2 6 25.9 3 20 3z" style="fill:var(--text)"/><path d="M18.5 14.5v11l9.5-5.5z" style="fill:var(--accent)"/></svg>
        <span><span class="cue">Cue</span><span class="flow">Flow</span></span>
    </span>
    <div class="spacer"></div>
    <input id="search" placeholder="Cerca progetto…" oninput="render()">
    <button class="primary iconbtn" onclick="openCreate()" title="Nuovo progetto"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button>
    <button class="iconbtn" onclick="importProject()" title="Importa progetto"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>
    <button class="iconbtn" onclick="openSettings()" title="Impostazioni" aria-label="Impostazioni"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>
</header>
<main>
    <div id="recentsWrap" style="display:none">
        <div id="recents" class="recents"></div>
    </div>
    <h2 class="section">I tuoi progetti</h2>
    <div id="grid" class="grid"></div>
    <div id="empty" class="empty" style="display:none">Nessun progetto. Creane uno nuovo con il pulsante +.</div>
</main>

<div id="modal" class="modal-bg"><div class="modal">
    <h2 id="modalTitle">Nuovo progetto</h2>
    <label>Nome *</label><input id="fNome" style="width:100%">
    <label>Descrizione</label><textarea id="fDesc" rows="2" style="width:100%"></textarea>
    <label>Schermi iniziali (uno per riga)</label>
    <textarea id="fScreens" rows="3" style="width:100%" placeholder="Schermo 1&#10;Schermo 2"></textarea>
    <div class="row">
        <button onclick="closeModal()">Annulla</button>
        <button class="primary" onclick="saveProject()">Crea</button>
    </div>
</div></div>
<div id="setModal" class="modal-bg"><div class="modal" style="width:480px">
    <h2>Impostazioni home</h2>
    <div class="set-grid">
        <div class="set-field">
            <label for="setTema">Tema</label>
            <select id="setTema" style="width:100%">
                <option value="chiaro">Chiaro</option>
                <option value="scuro">Scuro</option>
            </select>
        </div>
        <div class="set-field">
            <label for="setAccent">Colore accento</label>
            <input id="setAccent" type="color" style="width:100%;height:38px">
        </div>
        <div class="set-field">
            <label for="setCard">Dimensione card</label>
            <select id="setCard" style="width:100%">
                <option value="compatta">Compatta</option>
                <option value="normale">Normale</option>
                <option value="grande">Grande</option>
            </select>
        </div>
        <div class="set-field">
            <label for="setOrdine">Ordine progetti</label>
            <select id="setOrdine" style="width:100%">
                <option value="recenti">Più recenti</option>
                <option value="alfabeto">Alfabetico</option>
            </select>
        </div>
        <div class="set-field">
            <label for="setRecCount">Numero recenti</label>
            <select id="setRecCount" style="width:100%">
                <option value="1">1</option><option value="2">2</option><option value="3">3</option>
                <option value="4">4</option><option value="5">5</option><option value="6">6</option>
            </select>
        </div>
        <div class="set-field">
            <label for="setShowRec">Recenti</label>
            <div class="set-check"><input id="setShowRec" type="checkbox"><label for="setShowRec" style="margin:0">Mostra sezione recenti</label></div>
        </div>
        <div class="set-field">
            <label for="setShowArch">Archiviati</label>
            <div class="set-check"><input id="setShowArch" type="checkbox"><label for="setShowArch" style="margin:0">Mostra progetti archiviati</label></div>
        </div>
    </div>
    <div class="row">
        <button onclick="closeSettings()">Annulla</button>
        <button class="primary" onclick="saveSettings()">Salva</button>
    </div>
</div></div>
<div id="toast" class="toast"></div>

<script src="/cueflow/dialogs.js?v=<?= (int)filemtime(__DIR__ . '/../../../public/cueflow/dialogs.js') ?>"></script>
<script>
let PROJECTS = <?= json_encode(array_map(function($p){
    return [
        'id'=>(int)$p['id'],'nome'=>$p['nome'],'descrizione'=>$p['descrizione'],
        'stato'=>$p['stato'],'archived'=>(int)$p['archived'],
        'updated_at'=>$p['updated_at'],'scene_count'=>(int)($p['scene_count']??0),
    ];}, $projects), JSON_UNESCAPED_UNICODE) ?>;
const $=s=>document.querySelector(s);
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',2500)}
async function api(url,opt){const r=await fetch(url,opt?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(opt)}:undefined);return r.json()}
const DEF_SETTINGS={tema:'chiaro',accent:'#0057ff',card:'normale',ordine:'recenti',recents:true,recCount:3,archiviati:true};
let SETTINGS={...DEF_SETTINGS};
try{SETTINGS={...DEF_SETTINGS,...JSON.parse(localStorage.getItem('cueflow.home')||'{}')}}catch(e){}
function applySettings(){
    document.body.classList.toggle('dark',SETTINGS.tema==='scuro');
    document.body.classList.toggle('cards-sm',SETTINGS.card==='compatta');
    document.body.classList.toggle('cards-lg',SETTINGS.card==='grande');
    document.documentElement.style.setProperty('--accent',SETTINGS.accent);
}
function openSettings(){
    $('#setTema').value=SETTINGS.tema;
    $('#setAccent').value=SETTINGS.accent;
    $('#setCard').value=SETTINGS.card;
    $('#setOrdine').value=SETTINGS.ordine;
    $('#setRecCount').value=String(SETTINGS.recCount);
    $('#setShowRec').checked=!!SETTINGS.recents;
    $('#setShowArch').checked=!!SETTINGS.archiviati;
    $('#setModal').classList.add('open');
}
function closeSettings(){$('#setModal').classList.remove('open')}
function saveSettings(){
    SETTINGS={
        tema:['chiaro','scuro'].includes($('#setTema').value)?$('#setTema').value:'chiaro',
        accent:$('#setAccent').value||DEF_SETTINGS.accent,
        card:['compatta','normale','grande'].includes($('#setCard').value)?$('#setCard').value:'normale',
        ordine:$('#setOrdine').value==='alfabeto'?'alfabeto':'recenti',
        recCount:Math.min(6,Math.max(1,parseInt($('#setRecCount').value,10)||3)),
        recents:$('#setShowRec').checked,
        archiviati:$('#setShowArch').checked,
    };
    localStorage.setItem('cueflow.home',JSON.stringify(SETTINGS));
    applySettings();render();closeSettings();toast('Impostazioni salvate');
}
function cardHtml(p){
    const badges=[];
    if(p.archived)badges.push('<span class="badge">archiviato</span>');
    else badges.push(`<span class="badge">${esc(p.stato)}</span>`);
    badges.push(`<span class="badge">${p.scene_count} scene</span>`);
    return `<div class="card" onclick="if(!event.target.closest('.menu'))location.href='/project?id=${p.id}&page=scaletta'">
        <div class="thumb"></div>
        <div class="body">
            <div class="txt">
                <h3>${esc(p.nome)}</h3>
                <div class="meta">${esc(p.descrizione||'varie informazioni')} • ${esc((p.updated_at||'').slice(0,10))}</div>
                <div class="badges">${badges.join('')}</div>
            </div>
            <div class="menu"><button class="kebab" onclick="toggleMenu(event,${p.id})" title="Azioni progetto" aria-label="Azioni progetto"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></button>
                <div class="drop" id="drop-${p.id}">
                    <button onclick="projectAction(${p.id},'open')" title="Apri" aria-label="Apri"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h6l2 3h8v12H4z"/></svg></button>
                    <button onclick="projectAction(${p.id},'rename')" title="Rinomina" aria-label="Rinomina"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/></svg></button>
                    <button onclick="projectAction(${p.id},'duplicate')" title="Duplica" aria-label="Duplica"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button>
                    <button onclick="projectAction(${p.id},'archive')" title="${p.archived?'Ripristina':'Archivia'}" aria-label="${p.archived?'Ripristina':'Archivia'}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 4h18v4H3zM5 8v12h14V8M9 12h6"/></svg></button>
                    <button onclick="projectAction(${p.id},'delete')" title="Elimina" aria-label="Elimina"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M5 6l1 14h12l1-14M9 6V3h6v3M10 10v6M14 10v6"/></svg></button>
                </div></div>
        </div></div>`;
}
function render(){
    const q=($('#search').value||'').toLowerCase();
    let list=PROJECTS.filter(p=>(SETTINGS.archiviati||!p.archived)&&p.nome.toLowerCase().includes(q));
    if(SETTINGS.ordine==='alfabeto')list=[...list].sort((a,b)=>a.nome.localeCompare(b.nome,'it'));
    $('#empty').style.display=list.length?'none':'block';
    $('#grid').innerHTML=list.map(cardHtml).join('');
    const rec=[...PROJECTS].filter(p=>!p.archived&&(SETTINGS.archiviati||!p.archived)).sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))).slice(0,SETTINGS.recCount||3);
    $('#recentsWrap').style.display=(!q&&SETTINGS.recents&&rec.length)?'block':'none';
    $('#recents').innerHTML=rec.map(cardHtml).join('');
}
function toggleMenu(e,id){
    e.stopPropagation();
    document.querySelectorAll('.drop.open').forEach(d=>{if(d.id!=='drop-'+id)d.classList.remove('open')});
    const d=document.getElementById('drop-'+id);if(d)d.classList.toggle('open');
}
document.addEventListener('click',()=>document.querySelectorAll('.drop.open').forEach(d=>d.classList.remove('open')));
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function openCreate(){$('#modalTitle').textContent='Nuovo progetto';$('#fNome').value='';$('#fDesc').value='';$('#fScreens').value='Schermo 1';$('#modal').classList.add('open')}
function closeModal(){$('#modal').classList.remove('open')}
async function saveProject(){
    const nome=$('#fNome').value.trim();if(!nome)return toast('Nome obbligatorio');
    const screens=$('#fScreens').value.split('\n').map(s=>s.trim()).filter(Boolean);
    const r=await api('/api/cueflow/projects',{nome,descrizione:$('#fDesc').value,screens});
    if(r.ok){location.href='/project?id='+r.id+'&page=scaletta'}else toast(r.error||'Errore');
}
async function projectAction(id,act){
    const p=PROJECTS.find(x=>x.id===id);if(!p||!act)return;
    if(act==='open')location.href='/project?id='+id+'&page=scaletta';
    else if(act==='rename'){const n=await cueDialog({title:'Rinomina progetto',value:p.nome,confirmLabel:'Salva'});if(n){await api('/api/cueflow/project/update',{id,nome:n});p.nome=n;render()}}
    else if(act==='duplicate'){const r=await api('/api/cueflow/project/duplicate',{id});if(r.ok){toast('Progetto duplicato');location.reload()}else toast(r.error||'Errore')}
    else if(act==='archive'){await api('/api/cueflow/project/update',{id,archived:p.archived?0:1});p.archived=p.archived?0:1;render()}
    else if(act==='delete'){if(await cueDialog({title:'Elimina progetto',message:'Eliminare «'+p.nome+'»? L’operazione non è reversibile.',danger:true,confirmLabel:'Elimina'})){await api('/api/cueflow/project/delete',{id});PROJECTS=PROJECTS.filter(x=>x.id!==id);render()}}
}
function importProject(){toast('Importazione progetti: in arrivo (fase 3)')}
applySettings();
render();
</script>
</body>
</html>
