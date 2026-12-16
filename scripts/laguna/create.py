"""Create a separate CueFlow show from generated media. Requires requests and FFmpeg."""
from pathlib import Path
import subprocess
import tempfile
import requests

base = 'http://localhost:31415/api/'
session = requests.Session()


def call(route, **data):
    if 'project_id' not in data and route != 'projects':
        data['project_id'] = pid
    r = session.post(base + 'cueflow/' + route, json=data, timeout=20).json()
    if not r.get('ok'):
        raise RuntimeError(r)
    return r.get('id')


def item(kind, screen=None, seconds=None, asset=None, start=0, **config):
    return dict(tipo=kind, screen_id=screen, durata_sec=seconds, inizio_sec=start,
                file_path=files[asset]['file_path'] if asset else None,
                media_id=files[asset]['id'] if asset else None, config=config)


def scene(name, color, *items):
    sid = call('scenes/save', nome=name, colore=color)
    call('scene-items/save', scene_id=sid, items=items)
    return dict(tipo='scene', scene_id=sid)


files = {}
with tempfile.TemporaryDirectory() as work:
    subprocess.run(['bash', str(Path(__file__).with_name('assets.sh').resolve())],
                   cwd=work, check=True, stdout=subprocess.DEVNULL)
    pid = call('projects', nome='Laguna · Tre tempi', screens=['Sala', 'Palco'],
               descrizione='Alba e Tramonto restano in scena fino a Prosegui. Marea dura 12 secondi.',
               impostazioni={'audio': {'volume': 0.55}, 'gobbo': {'speed': 16, 'font_size': 46},
                             'orologio': {'show_date': True, 'size': 148}})
    print(pid, flush=True)
    for name in ['ALBA.jpg', 'Marea.mp4', 'Laguna.mp3', 'TRAMONTO.jpg']:
        with open(Path(work) / name, 'rb') as src:
            response = session.post(base + 'media-library/upload', files={'file': src}, timeout=30)
        media = response.json()['data']
        call('library/register', file_path=media['file_path'])
        files[name] = media

screens = session.get(base + 'cueflow/screens', params={'project_id': pid}, timeout=10).json()['data']
hall, stage = [s['id'] for s in screens]
text = call('gobbo/save', nome='Voce della laguna',
            testo='\n\nLa città respira.\n\nIl vento disegna una strada\nsulla superficie del mare.\n\nLa marea sale.\nLa luce cambia.\n\nBenvenuti in laguna.')
order = [
    scene('01 · Alba', '#64d8ce', item('image', hall, asset='ALBA.jpg'),
          item('clock', stage), item('note', text='A sala pronta premi Prosegui per avviare Marea.', durata_vis=10)),
    scene('02 · Marea', '#ffa953', item('video', hall, 12, 'Marea.mp4', transizione_in=0.3),
          item('audio', None, 12, 'Laguna.mp3'),
          item('gobbo', stage, 12, mode='fullscreen', screen_id=stage, text_id=text, speed=16)),
    dict(tipo='delay', durata_sec=1.5),
    scene('03 · Tramonto', '#c4afff', item('image', hall, asset='TRAMONTO.jpg'),
          item('screensaver', stage, asset='TRAMONTO.jpg'),
          item('delay', seconds=1, start=0.5, scope='global'),
          item('note', start=1.5, text='Applausi. Premi Stop per riportare lo spettacolo all’inizio.')),
]
call('scaletta/items-save', items=[dict(row, ordine=i, config={'sequenza': True}) for i, row in enumerate(order)])
