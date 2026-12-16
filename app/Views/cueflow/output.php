<?php
/** CueFlow — uscita schermo a tutto schermo (proiezione). */
$project = $project ?? null;
$screenId = $screenId ?? 0;
if (!$project) { return; }
?>
<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= htmlspecialchars($project['nome']) ?> — Uscita</title>
<style>
*{box-sizing:border-box;margin:0}
html,body{height:100%;background:#000;overflow:hidden;font-family:system-ui,sans-serif}
#stage{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}
#stage > *{max-width:100%;max-height:100%}
video,img{width:100%;height:100%;object-fit:contain}
#neutral{color:#333;font-size:2vw;letter-spacing:.2em;text-transform:uppercase}
#msg,.signal-error,.clock-face{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:800}
#msg{flex-direction:column;background:white;color:black;padding:16vh 5vw;font-size:min(5.5vw,9vh);line-height:1.15;text-transform:uppercase;white-space:pre-wrap;overflow-wrap:anywhere}
#msg::before{content:"Avviso";font-size:1.7em;font-weight:1000;margin-bottom:4vh}
#msg.warning{align-items:flex-start;text-align:left;padding-right:25vw;background:linear-gradient(117deg,white 74%,black 74% 84%,white 84% 87%,black 87%)}
#msg.error{background:#ffd540}
#msg.error::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(120deg,black 0 2vw,transparent 2vw 3vw);clip-path:polygon(0 0,100% 0,100% 15%,0 15%,0 85%,100% 85%,100% 100%,0 100%)}
.signal-error{background:#ad5353;color:white;flex-direction:column;text-transform:uppercase;font-size:4vw}
.signal-error::before{content:"!";border:.65vw solid;border-radius:38%;font-size:16vw;line-height:1.35;width:22vw;margin-bottom:9vh}
.clock-face{background:#454545;color:white;gap:12vw;line-height:.95;padding:4vh 0;font-weight:900}
.clock-face.top{align-items:flex-start}
.clock-face.bottom{align-items:flex-end}
#clock{white-space:pre-line;font-variant-numeric:tabular-nums}
#clockDate{text-transform:uppercase;font-size:.32em}
#clockDate strong{display:block;font-size:4em;line-height:.98}
#black{position:absolute;inset:0;background:#000}
#simBanner{position:absolute;top:0;left:0;right:0;background:#c9a227;color:#000;text-align:center;font-weight:700;font-size:14px;padding:4px;z-index:6;display:none}
#gobbo{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:4}
#gobbo .gtext{position:absolute;left:0;right:0;top:0;text-align:center;font-weight:700;line-height:1.25;padding:0 4vw;white-space:pre-wrap;will-change:transform}
</style>
</head>
<body>
<button id="enableAudio" hidden style="position:fixed;bottom:5vh;left:5vw;z-index:8;padding:1em">Attiva audio</button>
<div id="simBanner"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> SIMULAZIONE — nessun segnale reale in uscita</div>
<div id="stage"><div id="neutral">Nessun contenuto</div></div>
<div id="gobbo"></div>
<script>
window.CFOUT = {
    projectId: <?= (int)$project['id'] ?>,
    screenId: <?= (int)$screenId ?>,
};
</script>
<script src="/cueflow/output.js?v=<?= (int)filemtime(__DIR__ . '/../../../public/cueflow/output.js') ?>"></script>
</body>
</html>
