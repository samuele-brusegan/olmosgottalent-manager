<?php
/** CueFlow — shell di progetto: barra superiore, barra laterale, area di lavoro. */
$project = $project ?? null;
$page = $page ?? 'scaletta';
$sceneId = $sceneId ?? 0;
if (!$project) { return; }
$PAGES = [
    'regia' => 'Regia', 'scaletta' => 'Scaletta', 'scene' => 'Scene', 'library' => 'Libreria',
    'screens' => 'Schermi e gobbo',
    'verify' => 'Verifica e prova', 'log' => 'Registro eventi', 'settings' => 'Impostazioni',
];
?>
<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= htmlspecialchars($project['nome']) ?> — CueFlow</title>
<style>
:root{--bg:#0a1024;--panel:#111a38;--panel2:#1a2447;--border:rgba(130,160,225,.28);--text:#eef1f8;--muted:#8f9ab8;--accent:#3aa9cf;--cyan:#2f9dc4;--navy:#0d1330;--orange:#ff9e2c;--green:#46d42c;--red:#e63c3c;--yellow:#e8c53a;--purple:#7b61c9;--mint:#3ed6a5}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--text);font:14px/1.5 system-ui,sans-serif;height:100vh;display:flex;flex-direction:column;overflow:hidden}
.app-header{display:flex;align-items:center;gap:14px;padding:10px 20px;background:var(--panel);border-bottom:1px solid var(--accent);flex:none;color:var(--text);min-width:0}
.app-header .brand{display:flex;align-items:center;gap:7px;font-weight:800;color:var(--text);letter-spacing:-.3px;font-size:16px;flex:none}
.app-header .brand svg{width:22px;height:22px}
.app-header h1{font-size:17px;font-weight:800;text-transform:uppercase;letter-spacing:.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text);min-width:0}
#execBadge{padding:3px 10px;border-radius:10px;font-size:11px;background:var(--panel2);border:1px solid var(--border);color:var(--text);font-weight:600;white-space:nowrap}
#execBadge.on{color:#a7efa1;border-color:#409d4a;background:rgba(70,212,44,.14)}
#execBadge.pause{color:#ffd091;border-color:#a66b2b;background:rgba(255,158,44,.14)}
#saveState{color:var(--muted);font-size:12px}
.spacer{flex:1}
a{color:var(--accent);text-decoration:none}
button{background:var(--panel2);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:7px 12px;font:inherit;cursor:pointer;font-size:13px}
button:hover{border-color:var(--accent)}
button.primary{background:var(--cyan);border-color:var(--cyan);color:#fff;font-weight:600}
button.danger{background:var(--red);border-color:var(--red);color:#fff}
button.small{padding:3px 8px;font-size:12px}
button:disabled{opacity:.45;cursor:not-allowed}
input,select,textarea{background:var(--panel2);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:7px 9px;font:inherit;font-size:13px}
.layout{flex:1;display:flex;min-height:0}
aside{width:68px;background:#0c1430;border-right:1px solid var(--border);padding:12px 8px;flex:none;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;align-items:stretch;gap:4px;transition:width .18s ease}
aside.expanded{width:220px}aside .sidebar-toggle{width:48px;height:44px;display:grid;place-items:center;padding:0;flex:none;margin-bottom:8px}aside.expanded .sidebar-toggle{align-self:flex-end}
aside a{display:flex;align-items:center;gap:14px;min-height:44px;padding:0 14px;border-radius:10px;color:var(--muted);white-space:nowrap}aside a svg{width:20px;height:20px;flex:none}aside a:hover{background:var(--panel2);color:var(--text)}aside a.active{background:var(--cyan);color:#fff}aside a[href$='page=regia']:not(.active){box-shadow:inset 0 0 0 1px var(--cyan);color:var(--cyan)}aside a.sidebar-settings{margin-top:auto}aside a .tip{display:none}aside.expanded a .tip{display:inline}
main{flex:1;overflow:auto;padding:18px;min-width:0}
.reg-layout{display:grid;grid-template-columns:minmax(200px,270px) minmax(0,1fr) minmax(150px,200px);gap:12px;align-items:stretch}
.reg-left{grid-column:1;grid-row:1 / 3;display:flex;flex-direction:column;gap:12px;min-width:0}.reg-scenes{flex:1;min-height:250px}.reg-notes{flex:1;min-height:240px;max-height:440px;overflow:auto}
.reg-center{display:contents}.reg-screens{grid-column:2;grid-row:1;min-width:0;align-content:start;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.card.reg-screen{padding:0;overflow:hidden}.reg-screen-head{display:flex;align-items:center;justify-content:space-between;padding:4px 8px;gap:4px;border-bottom:1px solid var(--border)}.reg-preview{position:relative;aspect-ratio:16/9;background:#080e1a;overflow:hidden}.reg-preview img,.reg-preview video{width:100%;height:100%;object-fit:contain;background:#000}.reg-preview-empty{height:100%;display:flex;align-items:center;justify-content:center;text-align:center;padding:10px;color:var(--muted)}.reg-screen-meta{padding:5px 8px;font-size:12px}
.card.reg-timeline{margin-top:12px;padding:0;overflow:hidden}.reg-timeline-head{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border);padding-right:6px}.reg-timeline h3{padding:6px 10px;font-size:14px}.reg-timeline-head button{padding:2px 4px}.reg-timeline-scroll{overflow:auto;max-height:240px}.reg-timeline-grid{position:relative;min-width:100%;font-size:11px}.reg-ruler,.reg-lane{display:flex;min-height:29px;border-bottom:1px solid var(--border)}.reg-lane-name{position:sticky;left:0;z-index:3;flex:0 0 110px;padding:6px;background:var(--panel);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--accent)}.reg-track{position:relative;flex:1;background-image:repeating-linear-gradient(to right,transparent 0,transparent 59px,rgba(130,160,225,.2) 60px)}.reg-tick{position:absolute;color:var(--muted);padding:5px 3px;white-space:nowrap}.reg-block{position:absolute;top:4px;height:20px;line-height:20px;border-radius:4px;padding:0 5px;color:#0b1528;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.reg-playhead{position:absolute;top:0;bottom:0;width:2px;background:#ffb34e;z-index:2;pointer-events:none}
.reg-log{grid-column:3;grid-row:1;align-self:stretch;height:100%;overflow:hidden}.reg-timeline-row{grid-column:2 / 4;grid-row:2;min-width:0;display:flex;align-items:stretch;gap:8px;margin-top:12px}.reg-timeline-row .reg-timeline{margin-top:0;flex:1;min-width:0}.reg-mixer{width:84px;flex:none;background:#171e2a;border:1px solid var(--border);border-radius:8px;padding:5px;display:flex;flex-direction:column;align-items:center;gap:4px}.reg-mixer-title{font-size:10px;color:var(--text);font-weight:700}.reg-mixer-body{display:flex;gap:5px;align-items:stretch;justify-content:center;flex:1;min-height:130px}.reg-meter{height:130px;width:10px;position:relative;background:#090e13;border:1px solid #29313a;border-radius:2px;overflow:hidden}.reg-meter-fill{position:absolute;inset:auto 0 0;height:var(--level);background:linear-gradient(to top,#22ce36 0%,#51d62c 60%,#f0df20 78%,#e82d28 96%)}.reg-volume-slider{writing-mode:vertical-lr;direction:rtl;width:18px;height:130px;accent-color:#e9edf4;cursor:pointer;margin:0;padding:0}.reg-mixer-actions{display:flex;gap:3px}.reg-mixer-actions button{padding:3px}.reg-mixer-value{font-size:10px;color:var(--muted);font-variant-numeric:tabular-nums}
@media(max-width:900px){.reg-layout{grid-template-columns:minmax(150px,220px) minmax(0,1fr)}.reg-left{grid-row:1 / 4}.reg-log{grid-column:2;grid-row:2;height:200px}.reg-timeline-row{grid-column:2;grid-row:3}}@media(max-width:600px){.reg-layout{grid-template-columns:1fr}.reg-left,.reg-screens,.reg-log,.reg-timeline-row{grid-column:auto;grid-row:auto}.reg-screens{grid-template-columns:1fr}}
.statusbar{flex:none;display:flex;gap:18px;padding:6px 20px;background:#0c1430;border-top:1px solid var(--border);font-size:12px;color:var(--muted)}
.card{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:14px}
.grid{display:grid;gap:14px}
.toast{position:fixed;bottom:56px;right:20px;background:var(--panel2);border:1px solid var(--border);border-radius:8px;padding:10px 16px;display:none;z-index:70;max-width:420px}
.toast.err{border-color:var(--red)}
table{border-collapse:collapse;width:100%}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);font-size:13px}
th{color:var(--muted);font-weight:600;font-size:12px}
.badge{display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;background:var(--panel2);border:1px solid var(--border)}
.badge.ok{color:var(--green);border-color:var(--green)}
.badge.warn{color:var(--yellow);border-color:var(--yellow)}
.badge.err{color:var(--red);border-color:var(--red)}
.badge.info{color:var(--accent);border-color:var(--accent)}
.modal-bg{position:fixed;inset:0;background:rgba(4,8,20,.65);display:none;align-items:center;justify-content:center;z-index:80}
.modal-bg.open{display:flex}
.modal{background:var(--panel);border:1px solid var(--border);border-radius:14px;padding:22px;width:480px;max-width:94vw;max-height:88vh;overflow:auto}
.modal h2{margin-bottom:14px;font-size:16px}
.modal label{display:block;margin:10px 0 3px;color:var(--muted);font-size:12px}
.modal .row{display:flex;gap:8px;margin-top:18px;justify-content:flex-end}
.hidden{display:none!important}
.settings-page{max-width:1180px;margin:0 auto}.settings-head{margin-bottom:20px}.settings-head h2{font-size:23px;letter-spacing:-.3px}.settings-head p{color:var(--muted);margin-top:4px}.settings-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}.settings-card{padding:0;overflow:hidden}.settings-card header{background:none;color:var(--text);border-bottom:1px solid var(--border);padding:14px 18px;display:block}.settings-card header h3{font-size:15px}.settings-card header p{color:var(--muted);font-size:12px;margin-top:3px}.settings-body{padding:16px 18px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.settings-field{display:flex;flex-direction:column;gap:6px;min-width:0}.settings-field.full{grid-column:1/-1}.settings-field label{font-size:12px;color:#c3cbe0;font-weight:600}.settings-field input:not([type=checkbox]):not([type=color]),.settings-field select,.settings-field textarea{width:100%;min-height:38px}.settings-field input[type=color]{height:38px;width:62px;padding:3px}.settings-check{display:flex;align-items:center;gap:9px;min-height:38px}.settings-actions{display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-bottom:18px}.settings-danger{border-color:rgba(230,60,60,.55)}.settings-help{font-size:12px;color:var(--muted)}@media(max-width:760px){.settings-grid{grid-template-columns:1fr}}@media(max-width:480px){.settings-body{grid-template-columns:1fr}.settings-field.full{grid-column:auto}}
.scene-card{background:var(--scene-color);border-color:transparent;color:var(--scene-text)}.scene-card .meta{color:inherit!important;opacity:.8}.scene-card button:not(.danger){background:rgba(0,0,0,.2);color:inherit;border-color:transparent}.reg-block.indefinite{border-right:2px dashed #fff}
.reg-gobbo-controls{display:flex;flex-wrap:wrap;gap:3px;margin-left:auto;margin-right:8px}.reg-gobbo-controls:empty{display:none}.settings-card input:focus,.settings-card textarea:focus,.settings-card select:focus{outline:2px solid #52b6d6;outline-offset:1px}
.outputs-page{max-width:1200px;margin:auto}.outputs-heading,.outputs-section-head{display:flex;align-items:center;gap:12px}.outputs-heading{margin-bottom:20px}.outputs-heading h2{font-size:20px}.outputs-heading p,.outputs-section-head p{color:var(--muted);font-size:12px;margin-top:3px}.outputs-section-head{margin:24px 0 12px}.outputs-section-head h3{font-size:15px}.outputs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}.output-card{min-height:145px}.output-card-header{display:flex;align-items:center;gap:9px}.output-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:rgba(58,169,207,.16);color:#64c8e7}.output-card p{color:var(--muted);font-size:12px;margin-top:10px}.output-actions{display:flex;gap:6px;margin-top:12px}.output-gobbo{border-color:rgba(62,214,165,.45)}.output-gobbo .output-icon{background:rgba(62,214,165,.14);color:#65dfb8}.regscene .scene-title{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700}.regscene .scene-details{display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 8px;margin-top:7px;font-size:11px;line-height:1.35}.regscene .scene-details dt{opacity:.72;font-weight:600}.regscene .scene-details dd{margin:0;overflow-wrap:anywhere}.regscene .scene-state{margin-left:auto;font-size:10px;background:rgba(0,0,0,.2);padding:2px 6px;border-radius:6px}
.reg-header-controls{display:flex;gap:6px;align-items:center;min-width:0;overflow-x:auto;scrollbar-width:thin}.reg-header-controls:empty{display:none}.reg-header-controls button{display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;flex:none}.reg-position{color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap;margin-right:auto}.reg-timeline-head{gap:8px}.reg-timeline-head h3{flex:none}.reg-timeline-head>span:last-child{white-space:nowrap;flex:none}@media(max-width:850px){.app-header{flex-wrap:wrap;gap:8px}.app-header .spacer{display:none}.reg-header-controls:not(:empty){width:100%;order:5}.reg-timeline-head{flex-wrap:wrap}.reg-position{margin-right:auto}}
.cue-dialog-layer{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,8,20,.72)}.cue-dialog{width:min(440px,100%);padding:22px;border:1px solid var(--border);border-radius:14px;background:var(--panel);color:var(--text);box-shadow:0 20px 60px rgba(0,0,0,.35)}.cue-dialog h2{font-size:17px;margin:0 0 8px}.cue-dialog p{color:var(--muted);font-size:13px;margin:0 0 14px;white-space:pre-wrap}.cue-dialog-input input,.cue-dialog-input select{width:100%;margin-bottom:8px}.cue-dialog-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}
.sequence-page{max-width:1000px;margin:auto}.sequence-heading{display:flex;align-items:flex-start;gap:12px;margin-bottom:20px}.sequence-heading h2{font-size:21px}.sequence-heading p,.sequence-help{color:var(--muted);font-size:13px;margin-top:5px}.sequence-tools{display:flex;align-items:center;gap:8px;margin-bottom:14px;flex-wrap:wrap}.sequence-tools select{min-width:220px}.sequence-list{display:grid;gap:8px}.sequence-item{display:flex;align-items:center;gap:12px;border-left:5px solid var(--seq-color)}.sequence-number{color:var(--muted);font-variant-numeric:tabular-nums}.sequence-name{flex:1;min-width:0}.sequence-name b,.sequence-name small{display:block}.sequence-name small{color:var(--muted);margin-top:3px}.sequence-actions{display:flex;gap:5px}.sequence-duration{font-size:12px;color:var(--muted)}.sequence-duration input{width:75px}.sequence-legacy{border:1px solid var(--yellow);padding:10px;border-radius:8px;color:var(--yellow);margin-bottom:14px;font-size:13px}.sequence-empty{color:var(--muted)}@media(max-width:600px){.sequence-item{flex-wrap:wrap}.sequence-actions{margin-left:auto}}
.sidebar-tooltip{position:fixed;z-index:150;background:var(--panel2);border:1px solid var(--border);color:var(--text);padding:5px 9px;border-radius:6px;white-space:nowrap;pointer-events:none;font-size:12px;box-shadow:0 6px 20px rgba(0,0,0,.25)}.sidebar-tooltip[hidden]{display:none}
.regscene .scene-action{display:block;margin-top:8px;padding-top:6px;border-top:1px solid currentColor;font-size:11px;font-weight:700;opacity:.85}
@media(min-width:901px){.reg-log{height:calc(100% + 24px)}}
.ed-menu-anchor{position:relative}.ed-add-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:30;width:190px;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:6px;box-shadow:0 12px 30px rgba(0,0,0,.35)}.ed-add-menu button{display:block;width:100%;text-align:left;background:transparent;border:0;padding:7px 10px}.ed-add-menu button:hover{background:var(--panel2)}.ed-menu-label{padding:7px 10px 3px;color:var(--muted);font-size:11px}.ed-scene-meta{display:grid;grid-template-columns:1fr 2fr;gap:12px;margin-bottom:12px}.ed-scene-meta label,.ed-properties label{display:block;font-size:12px;color:var(--muted);margin:0 0 5px}.ed-scene-meta input:not([type=color]),.ed-properties input:not([type=checkbox]),.ed-properties select{width:100%;min-width:0}.ed-scene-meta input[type=color]{height:36px;width:62px;padding:3px}.ed-properties-head{display:flex;justify-content:space-between;margin-bottom:14px}.ed-properties-head h3{display:inline-block;font-size:15px;margin-right:8px}.ed-properties-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}.ed-properties-grid>div{min-width:0}.ed-field-wide{grid-column:1/-1}.ed-field small,.ed-apply-help{font-size:11px;color:var(--muted)}.ed-file-status{display:inline-flex;align-items:center;gap:4px;color:#ff9b9b;font-size:12px}.ed-file-ok{color:var(--mint)}.ed-apply-help{align-self:center}.ed-item:focus-visible{outline:2px solid white;outline-offset:2px}.sequence-item.sequence-scene{background:var(--seq-color);color:var(--seq-text);border-color:transparent}.sequence-scene .sequence-number,.sequence-scene .sequence-name small{color:inherit;opacity:.8}.sequence-scene .sequence-actions button:not(.danger){background:rgba(0,0,0,.25);color:#fff;border-color:transparent}@media(max-width:600px){.ed-scene-meta{grid-template-columns:1fr}.ed-field-wide{grid-column:auto}}
.ed-timeline-help{color:var(--muted);font-size:12px;margin:0 0 7px}.ed-lane{transition:background .12s}.ed-lane.ed-lane-target{background:rgba(58,169,207,.24);outline:1px solid var(--cyan);outline-offset:-1px}.ed-item{touch-action:none}
#scTimeline{background:var(--panel);border:1px solid var(--border);padding:14px;border-radius:12px;margin-bottom:16px}
.sc-track{display:grid;grid-template-columns:minmax(90px,25%) 1fr;gap:12px;font-size:12px;line-height:30px}
.sc-track span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sc-track div{position:relative;background:repeating-linear-gradient(90deg,var(--border) 0 1px,transparent 1px 10%)}
.sc-track i{position:absolute;top:5px;height:20px;min-width:4px;border-radius:4px}
.sequence-scene .sequence-duration{color:inherit}
</style>
<link rel="stylesheet" href="/cueflow/workspace.css?v=<?= filemtime(__DIR__ . '/../../../public/cueflow/workspace.css') ?>">
</head>
<body class="<?= $page === 'regia' ? 'live-desk' : '' ?>">
<header class="app-header">
    <a class="brand" href="/projects" title="Tutti i progetti"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3C10.6 3 3 10.6 3 20s7.6 17 17 17c5.9 0 11.2-3 14.2-7.6l-5.5-3.2c-1.9 3-5.1 4.8-8.7 4.8-6 0-10.9-4.9-10.9-11S14 9.1 20 9.1c3.6 0 6.8 1.8 8.7 4.8l5.5-3.2C31.2 6 25.9 3 20 3z" fill="#eef1f8"/><path d="M18.5 14.5v11l9.5-5.5z" fill="#52c4ef"/></svg>CueFlow</a>
    <h1><?= htmlspecialchars($project['nome']) ?></h1>
    <span id="execBadge">…</span>
    <span id="saveState"></span>
    <div class="spacer"></div>
    <div id="regHeaderControls" class="reg-header-controls"></div>
    <span id="hdrStatus"></span>
</header>
<div class="layout">
    <aside id="sidebar">
        <button type="button" class="sidebar-toggle" id="sidebarToggle" title="Espandi sidebar" aria-label="Espandi sidebar" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>
        <?php
        $ICONS = [
            'scaletta' => '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
            'scene'    => '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 8h20" stroke-width="2"/><path d="m6 4 3 4M11 4l3 4M16 4l3 4"/>',
            'library'  => '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
            'screens'  => '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
            'gobbo'    => '<circle cx="17.5" cy="5" r="2"/><path d="M19 11c-2-1-3-3-6-3-4 0-7 3-7 7v2h5l2 4M8 17l-2 4M14 12l2 4h3"/>',
            'regia'    => '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
            'verify'   => '<path d="M9 2h6M10 2v7l-6.5 9.5A2.2 2.2 0 0 0 5.3 22h13.4a2.2 2.2 0 0 0 1.8-3.5L14 9V2M7 16h10"/><circle cx="10" cy="18" r=".7"/>',
            'log'      => '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
            'settings' => '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
        ];
        foreach ($PAGES as $k => $label): ?>
        <a href="/project?id=<?= (int)$project['id'] ?>&page=<?= $k ?>" title="<?= htmlspecialchars($label) ?>" aria-label="<?= htmlspecialchars($label) ?>" class="<?= $k === 'settings' ? 'sidebar-settings ' : '' ?><?= ($k === $page || ($k === 'screens' && $page === 'gobbo')) ? 'active' : '' ?>">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><?= $ICONS[$k] ?? '' ?></svg>
            <span class="tip"><?= $label ?></span>
        </a>
        <?php endforeach; ?>
    </aside>
    <main id="page" data-page="<?= htmlspecialchars($page) ?>" data-project="<?= (int)$project['id'] ?>" data-scene="<?= (int)$sceneId ?>"></main>
</div>
<div class="statusbar" id="statusbar"></div>
<div id="toast" class="toast" role="status" aria-live="polite"></div><div id="sidebarTooltip" class="sidebar-tooltip" role="tooltip" hidden></div>
<div id="modalRoot"></div>
<script src="/cueflow/dialogs.js?v=<?= (int)filemtime(__DIR__ . '/../../../public/cueflow/dialogs.js') ?>"></script>
<script>
window.CF = {
    projectId: <?= (int)$project['id'] ?>,
    blackGobbo: <?= !empty($project['impostazioni']['regole']['oscura_gobbo']) ? 'true' : 'false' ?>,
    notificationSeconds: <?= (float)($project['impostazioni']['notifiche']['durata_sec'] ?? 5) ?>,
    projectName: <?= json_encode($project['nome'], JSON_UNESCAPED_UNICODE) ?>,
    page: <?= json_encode($page) ?>,
    sceneId: <?= (int)$sceneId ?>,
    screens: <?= json_encode(array_map(fn($s)=>['id'=>(int)$s['id'],'nome'=>$s['nome'],'include_black_screen'=>(int)$s['include_black_screen']], $project['screens'] ?? []), JSON_UNESCAPED_UNICODE) ?>,
    scenes: <?= json_encode(array_map(fn($s)=>['id'=>(int)$s['id'],'nome'=>$s['nome'],'descrizione'=>$s['descrizione'] ?? '', 'colore'=>$s['colore'] ?? null,'durata'=>$s['durata'] ?? null,'indefinite'=>$s['indefinite'],'items'=>array_map(fn($i)=>['tipo'=>$i['tipo'],'screen_id'=>$i['screen_id']? (int)$i['screen_id']:null,'inizio_sec'=>(float)($i['inizio_sec'] ?? 0),'durata_sec'=>$i['durata_sec'] ?? null,'file_path'=>$i['file_path'] ?? null,'config'=>$i['config'] ?? []], $s['items'] ?? [])], $project['scenes'] ?? []), JSON_UNESCAPED_UNICODE) ?>,
    fileNames: <?= json_encode(array_column($project['library'] ?? [], 'file_name', 'file_path'), JSON_HEX_TAG) ?>,
    screensaver: <?= json_encode($project['impostazioni']['salvaschermo']['default_file'] ?? '') ?>,
    gobboTexts: <?= json_encode(array_map(fn($g)=>['id'=>(int)$g['id'],'nome'=>$g['nome'],'testo'=>$g['testo'] ?? ''], $project['gobbo_texts'] ?? []), JSON_UNESCAPED_UNICODE) ?>,
};
</script>
<script>
(() => {
    const sidebar = document.getElementById('sidebar');
    const toggle = document.getElementById('sidebarToggle');
    const tooltip = document.getElementById('sidebarTooltip');
    sidebar.querySelectorAll('a, button').forEach(element => {
        element.removeAttribute('title');
        const show = () => { const rect = element.getBoundingClientRect(); tooltip.textContent = element.getAttribute('aria-label'); tooltip.style.left = (rect.right + 10) + 'px'; tooltip.style.top = Math.max(4, Math.min(window.innerHeight - 36, rect.top + rect.height / 2 - 14)) + 'px'; tooltip.hidden = false; };
        const hide = () => { tooltip.hidden = true; };
        element.addEventListener('mouseenter', show); element.addEventListener('mouseleave', hide);
        element.addEventListener('focus', show); element.addEventListener('blur', hide);
    });
    function apply(expanded) {
        sidebar.classList.toggle('expanded', expanded);
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.setAttribute('aria-label', expanded ? 'Comprimi sidebar' : 'Espandi sidebar');
    }
    try { apply(localStorage.getItem('cueflowSidebarExpanded') === '1'); } catch (_) { apply(false); }
    toggle.addEventListener('click', () => {
        const expanded = !sidebar.classList.contains('expanded');
        apply(expanded);
        try { localStorage.setItem('cueflowSidebarExpanded', expanded ? '1' : '0'); } catch (_) {}
    });
})();
</script>
<script src="/cueflow/app.js?v=<?= (int)filemtime(__DIR__ . '/../../../public/cueflow/app.js') ?>"></script>
</body>
</html>
