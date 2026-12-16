import { test, expect, APIRequestContext } from '@playwright/test';

function cueflowApi(request: APIRequestContext) {
    return async (path: string, data: object) => {
        const response = await request.post('/api/cueflow/' + path, { data });
        const result = await response.json();
        expect(result.ok, JSON.stringify(result)).toBeTruthy();
        return result;
    };
}

test('regia e uscita reale separano simulazione, orologio, nero e avviso', async ({ page, request, context }) => {
    const post = cueflowApi(request);
    const { id } = await post('projects', { nome: 'Test uscita temporaneo', screens: ['Palco'] });
    const command = (command: string, extra = {}) => post('execution', { project_id: id, command, ...extra });
    const errors: string[] = [];
    context.on('weberror', error => errors.push(error.error().message));
    try {
        const screens = await (await request.get('/api/cueflow/screens?project_id=' + id)).json();
        const screen_id = screens.data[0].id;
        const scene = await post('scenes/save', { project_id: id, nome: 'Apertura' });
        await post('scene-items/save', { scene_id: scene.id, items: [
            { tipo: 'clock', screen_id, durata_sec: 90, config: { screen_ids: [screen_id] } }
        ] });
        await post('scaletta/items-save', { project_id: id, items: [
            { tipo: 'scene', scene_id: scene.id, ordine: 0, config: { sequenza: true } }
        ] });
        await page.goto('/project/output?project_id=' + id + '&screen_id=' + screen_id);
        await command('simulation_start');
        await expect(page.locator('#black')).toBeVisible();
        await expect(page.locator('#clock')).toHaveCount(0);
        await command('stop');
        await command('start');
        await expect(page.locator('#clockDate strong')).toHaveText(/\d+/);
        await command('black_screen', { on: true });
        await expect(page.locator('#clock')).toBeHidden();
        await command('black_screen', { on: false });
        await expect(page.locator('#clock')).toBeVisible();
        const desk = await context.newPage();
        await desk.goto('/project?id=' + id + '&page=regia');
        await command('message', { screen_id, text: 'Cambio palco', stile: 'error' });
        await expect(page.locator('#msg.error')).toHaveText('Cambio palco');
        await desk.getByRole('button', { name: 'Rimuovi avviso' }).click({ timeout: 5000 });
        await expect(page.locator('#clock')).toBeVisible();
        expect(errors).toEqual([]);
    } finally {
        await command('stop');
        await post('project/delete', { id });
    }
});

test('timeline salvata avvia due scene sovrapposte su schermi diversi', async ({ page, request }) => {
    const post = cueflowApi(request);
    const { id } = await post('projects', { nome: 'Test timeline temporaneo', screens: ['A', 'B'] });
    try {
        const screens = await (await request.get('/api/cueflow/screens?project_id=' + id)).json();
        const ids = [];
        for (const screen of screens.data) {
            const scene = await post('scenes/save', { project_id: id, nome: 'Scena ' + screen.nome });
            ids.push(scene.id);
            await post('scene-items/save', { scene_id: scene.id, items: [
                { tipo: 'clock', screen_id: screen.id, durata_sec: 30 }
            ] });
        }
        await page.goto('/project?id=' + id + '&page=scaletta');
        await page.locator('#scMode').selectOption('timeline');
        for (const scene of ids) {
            await page.locator('#scSceneChoice').selectOption(String(scene));
            await page.getByLabel('Aggiungi scena', { exact: true }).click();
        }
        await page.getByLabel('Inizio (s)').last().fill('0.5');
        const saved = page.waitForResponse(r => r.url().includes('scaletta/items-save'));
        await page.getByLabel('Salva scaletta').click();
        expect((await saved).ok()).toBeTruthy();
        await page.reload();
        await expect(page.locator('.sc-track')).toHaveCount(2);
        await expect(page.getByLabel('Inizio (s)').last()).toHaveValue('0.5');
        await post('execution', { project_id: id, command: 'simulation_start' });
        await expect.poll(async () => {
            const state = await (await request.get('/api/cueflow/execution/state?project_id=' + id)).json();
            return state.screens.filter(s => s.occupant?.item_tipo === 'clock').length;
        }).toBe(2);
    } finally {
        await post('execution', { project_id: id, command: 'stop' });
        await post('project/delete', { id });
    }
});

test('caricamento in libreria e proiezione della foto dal volume media', async ({ page, request }) => {
    const post = cueflowApi(request);
    const { id } = await post('projects', { nome: 'Test foto temporaneo', screens: ['Foto'] });
    let mediaId;
    try {
        await page.goto('/project?id=' + id + '&page=library');
        const uploaded = page.waitForResponse(r => r.url().endsWith('/media-library/upload'));
        const png = await page.screenshot();
        await page.locator('#libFiles').setInputFiles({ name: 'prova-cue.png', mimeType: 'image/png', buffer: png });
        const result = await (await uploaded).json();
        expect(result.status, JSON.stringify(result)).toBe('ok');
        mediaId = result.data.id;
        await expect(page.locator('#libBody')).toContainText('Disponibile');
        const screens = await (await request.get('/api/cueflow/screens?project_id=' + id)).json();
        const screen_id = screens.data[0].id;
        const scene = await post('scenes/save', { project_id: id, nome: 'Foto' });
        await post('scene-items/save', { scene_id: scene.id, items: [
            { tipo: 'image', file_path: result.data.file_path, screen_id, durata_sec: 30 }
        ] });
        await post('scaletta/items-save', { project_id: id, items: [
            { tipo: 'scene', scene_id: scene.id, config: { sequenza: true } }
        ] });
        await post('execution', { project_id: id, command: 'start' });
        await page.goto('/project/output?project_id=' + id + '&screen_id=' + screen_id);
        await expect(page.locator('img#mainMedia')).toBeVisible();
        await expect.poll(() => page.locator('img#mainMedia').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    } finally {
        await post('execution', { project_id: id, command: 'stop' });
        if (mediaId) await request.delete('/api/media-library/delete?id=' + mediaId);
        await post('project/delete', { id });
    }
});

test('scena infinita, regia adattiva, prosegui e riavvio a fine sequenza', async ({ page, request }) => {
    const post = cueflowApi(request);
    const { id } = await post('projects', { nome: 'Test infinito', screens: ['Sala'] });
    const command = (command: string) => post('execution', { project_id: id, command });
    const state = async () => (await request.get('/api/cueflow/execution/state?project_id=' + id)).json();
    try {
        const screen = (await (await request.get('/api/cueflow/screens?project_id=' + id)).json()).data[0];
        const scene = await post('scenes/save', { project_id: id, nome: 'Attesa' });
        await post('scene-items/save', { scene_id: scene.id, items: [
            { tipo: 'clock', screen_id: screen.id, durata_sec: 1 }
        ] });
        await page.goto('/project?id=' + id + '&page=scene&scene=' + scene.id);
        await page.locator('.ed-item').first().press('Enter');
        await page.getByText('∞ Fino allo stop').click();
        const saved = page.waitForResponse(r => r.url().endsWith('/scene-items/save'));
        await page.getByLabel('Salva scena').click();
        expect((await saved).ok()).toBeTruthy();
        await post('scaletta/items-save', { project_id: id, items: [
            { tipo: 'scene', scene_id: scene.id, config: { sequenza: true } }
        ] });
        await page.goto('/project?id=' + id + '&page=regia&sim=1');
        await page.locator('#btnStart').click();
        await expect(page.locator('#btnProsegui')).toBeVisible();
        for (const [width, height] of [[1366, 768], [844, 390], [390, 844]]) {
            await page.setViewportSize({width, height});
            expect(await page.evaluate(() => {
                const main = document.querySelector('main')!;
                return document.documentElement.scrollHeight <= innerHeight &&
                    main.scrollHeight <= main.clientHeight &&
                    document.querySelector('#statusbar')!.getBoundingClientRect().bottom <= innerHeight;
            })).toBe(true);
        }
        await command('pause');
        await expect(page.locator('#btnProsegui')).toBeDisabled();
        await command('resume');
        await expect.poll(async () => (await state()).runs[0]?.elapsed_sec).toBeGreaterThan(1);
        await page.locator('#btnProsegui').click();
        await expect.poll(async () => (await state()).scaletta_stato).toBe('ferma');
        await command('simulation_start');
        expect((await state()).runs[0].indefinite).toBe(true);
    } finally {
        await command('stop');
        await post('project/delete', { id });
    }
});

test('impostazioni filtrabili, validazione e persistenza delle uscite', async ({page, request}) => {
    const post = cueflowApi(request);
    const { id } = await post('projects', { nome: 'Test preferenze', screens: ['Sala', 'Monitor'] });
    try {
        await page.goto('/project?id=' + id + '&page=settings');
        await page.getByLabel('Cerca impostazioni').fill('Volume');
        await expect(page.locator('.settings-card:visible')).toHaveCount(1);
        await page.locator('#setMaster').selectOption({label:'Monitor'});
        await page.locator('#setVol').fill('2');
        await page.getByLabel('Salva impostazioni').click();
        await expect(page.locator('#setVol:invalid')).toHaveCount(1);
        await page.locator('#setVol').fill('0.4');
        await page.getByLabel('Salva impostazioni').click();
        await expect(page.locator('#settingsState')).toContainText('Salvato');
        await page.reload();
        await expect(page.locator('#setMaster option:checked')).toHaveText('Monitor');
        await expect(page.locator('#setVol')).toHaveValue('0.4');
    } finally {
        await post('project/delete', {id});
    }
});

test('anteprima privata, note leggibili e otto colori distinti in modifica', async ({page, request}) => {
    const post = cueflowApi(request);
    const {id} = await post('projects', {nome:'Test anteprima', screens:['Sala']});
    try {
        const {id:scene} = await post('scenes/save', {project_id:id, nome:'Benvenuto'});
        const types = ['video','image','audio','clock','gobbo','note','screensaver','delay'];
        const screen = (await (await request.get('/api/cueflow/screens?project_id=' + id)).json()).data[0];
        await post('scene-items/save', {scene_id:scene, items:types.map((tipo,index) => ({
            tipo, screen_id:screen.id, inizio_sec:index * 10, durata_sec:5,
            config:tipo === 'note' ? {text:'Chiudere le porte\nAbbassare le luci'} : {}
        }))});
        await page.goto('/project?id=' + id + '&page=scene&scene=' + scene);
        await expect(page.locator('.ed-item')).toHaveCount(8);
        const colors = await page.locator('.ed-item').evaluateAll(nodes => nodes.map(n => getComputedStyle(n).backgroundColor));
        expect(new Set(colors).size).toBe(8);
        await page.locator('[data-type=clock]').press('Enter');
        await expect(page.locator('#edProps h3')).toHaveText('Orologio');
        await page.goto('/project?id=' + id + '&page=regia');
        await page.getByRole('button', {name:'Anteprima Benvenuto'}).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText('Chiudere le porte');
        await expect(dialog).toContainText('00:50');
        await page.keyboard.press('Escape');
        await expect(dialog).toHaveCount(0);
        const state = await (await request.get('/api/cueflow/execution/state?project_id=' + id)).json();
        expect(state.scaletta_stato).toBe('ferma');
        expect(state.notifications).toEqual([]);
    } finally {
        await post('project/delete', {id});
    }
});
