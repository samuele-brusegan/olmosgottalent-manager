#!/usr/bin/env node
// JSON on stdout, including errors. No external runtime dependencies on Node 18+.
const base = (process.env.CUEFLOW_URL || 'http://localhost:31415').replace(/\/$/, '');
const [action = 'help', rawId, command, payload = '{}'] = process.argv.slice(2);
const id = Number(rawId);
const commands = {
    simulation_start: [], start: [], pause: [], resume: [], prosegui: [], stop: [],
    black_screen: ['on'], scene_start: ['scene_id'], scene_stop: ['scene_id'],
    message: ['screen_id', 'text'], message_hide: ['screen_id'], screen_blackout: ['screen_id', 'on'],
    audio_set: [], audio_stop: [], gobbo: ['action']
};
async function api(path, body) {
    const response = await fetch(base + '/api/cueflow/' + path, {
        signal: AbortSignal.timeout(10000),
        ...(body && {method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)})
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw Error(data.error || data.message || response.statusText);
    return data;
}
async function run() {
    if (action === 'help') return {
        ok:true, usage:'node scripts/cueflow.mjs <action> [project_id] [command] [JSON]',
        actions:['projects','project','state','verify','log','command'],
        required_fields:commands, optional_fields:{audio_set:['volume','muted'],gobbo:['value'],message:['stile'],scene_start:['delay']},
        timing:'durata_sec=null indica una risorsa infinita. In sequenza usa prosegui, in timeline scene_stop con scene_id. Attendi lo stato aggiornato prima di inviare un altro comando.'
    };
    if (action === 'projects') return api('projects');
    if (!Number.isSafeInteger(id) || id < 1) throw Error('project_id richiesto');
    if (action === 'project') return api('project?id=' + id);
    if (action === 'state') return api('execution/state?project_id=' + id);
    if (action === 'log') return api('log?project_id=' + id);
    if (action === 'verify') {
        const {data} = await api('verify?project_id=' + id);
        const project = (await api('project?id=' + id)).data;
        const resources = [];
        for (const media of project.library) {
            const response = await fetch(base + '/api/cueflow/media?path=' + encodeURIComponent(media.file_path),
                {headers:{Range:'bytes=0-63'}, signal:AbortSignal.timeout(8000)});
            const size = (await response.arrayBuffer()).byteLength;
            resources.push({id:media.id, name:media.file_name, mime:response.headers.get('content-type'),
                ok:response.status === 206 && size > 0});
        }
        return {ok:!data.critici.length && !data.errori.length && resources.every(r => r.ok), data, resources};
    }
    if (action !== 'command' || !Object.hasOwn(commands,command)) throw Error('Azione sconosciuta. Usa help');
    const data = JSON.parse(payload);
    if (!data || Array.isArray(data) || typeof data !== 'object') throw Error('Atteso un oggetto JSON');
    for (const key of commands[command]) if (data[key] == null) throw Error('Campo richiesto: ' + key);
    if ('on' in data && typeof data.on !== 'boolean') throw Error('on richiede true o false');
    return api('execution', {...data,project_id:id,command});
}
try {
    const result = await run();
    console.log(JSON.stringify(result));
    if (!result.ok) process.exitCode = 1;
} catch (error) {
    console.log(JSON.stringify({ok:false,error:error.message}));
    process.exitCode = 1;
}
