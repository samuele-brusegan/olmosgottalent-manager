const { chromium, expect } = require('@playwright/test');
const id = Number(process.argv[2]);
const base = 'http://localhost:31415';
(async () => {
    const browser = await chromium.launch();
    const context = await browser.newContext({baseURL:base});
    const errors = [];
    context.on('weberror', e => errors.push(e.error().message));
    const api = context.request;
    const command = async (command, extra={}) => {
        const r = await api.post('/api/cueflow/execution', {data:{project_id:id,command,...extra}});
        expect(await r.json()).toMatchObject({ok:true});
    };
    const get = async path => (await api.get('/api/cueflow/' + path)).json();
    const state = () => get('execution/state?project_id=' + id);
    let started = false;
    try {
        const project = (await get('project?id=' + id)).data;
        expect(project.nome).toBe('Laguna · Tre tempi');
        expect((await state()).scaletta_stato).toBe('ferma');
        expect(project.library).toHaveLength(4);
        for (const media of project.library) {
            const response = await api.get('/api/cueflow/media?path=' + encodeURIComponent(media.file_path), {headers:{Range:'bytes=0-63'}});
            expect(response.status()).toBe(206);
            expect((await response.body()).length).toBe(64);
        }
        const desk = await context.newPage();
        await desk.goto('/project?id='+id+'&page=regia');
        await desk.locator('#regScreens .reg-screen').first().waitFor({timeout:5000});
        for (const [width,height] of [[1920,1080],[1366,768],[1024,600],[768,1024],[390,844],[844,390],[1280,720]]) {
            await desk.setViewportSize({width,height});
            const sizes = await desk.evaluate(() => ['html','body','.app-header','#page','.reg-layout','.reg-screens','.reg-timeline-row','#statusbar'].map(selector => {
                const el = document.querySelector(selector);
                return [selector, Math.round(el.getBoundingClientRect().bottom), el.scrollHeight - el.clientHeight];
            }));
            console.log(width,height,JSON.stringify(sizes));
            expect(sizes.every(([sel,y,overflow]) => y <= height && (sel === '.reg-screens' || overflow <= 1))).toBeTruthy();
        }
        const types = project.scenes.flatMap(scene => scene.items.map(item => item.tipo));
        expect([...new Set(types)].sort()).toEqual(['audio','clock','delay','gobbo','image','note','screensaver','video']);
        await desk.getByRole('button', {name:'Anteprima 02 · Marea'}).click();
        const preview = desk.getByRole('dialog');
        await expect(preview.locator('video')).toBeVisible();
        await expect(preview.locator('audio')).toHaveJSProperty('muted', true);
        await expect(preview).toContainText('La città respira');
        await desk.keyboard.press('Escape');
        await desk.getByRole('button', {name:'Anteprima 03 · Tramonto'}).click();
        await expect(preview).toContainText('2,5 s');
        await expect(preview).toContainText('Applausi');
        await preview.getByRole('button').click();
        expect((await state()).scaletta_stato).toBe('ferma');
        const [hall,stage] = await Promise.all(project.screens.map(async screen => {
            const page = await context.newPage();
            await page.goto('/project/output?project_id='+id+'&screen_id='+screen.id);
            return page;
        }));
        await desk.locator('#btnStart').click();
        started = true;
        await expect(hall.locator('img#mainMedia')).toBeVisible();
        await expect(stage.locator('#clock')).toBeVisible();
        await expect(desk.locator('#btnProsegui')).toBeVisible();
        await command('message',{screen_id:project.screens[0].id,text:'Prova',stile:'warning'});
        await expect(hall.locator('#msg')).toHaveText('Prova');
        await command('message_hide',{screen_id:project.screens[0].id});
        await expect(hall.locator('img#mainMedia')).toBeVisible();
        await desk.locator('#btnProsegui').click();
        await expect(stage.locator('#gobboText')).toContainText('La città respira');
        await hall.waitForFunction(()=>document.querySelector('video')?.currentTime > .1,null,{timeout:5000});
        if (await hall.locator('#enableAudio').isVisible()) await hall.locator('#enableAudio').click();
        await hall.waitForFunction(()=>document.querySelector('audio')?.currentTime > .1,null,{timeout:4000});
        await expect(stage.locator('audio')).toHaveCount(0);
        await command('audio_set',{volume:.3,muted:true});
        await expect(hall.locator('audio')).toHaveJSProperty('muted',true);
        await command('audio_set',{volume:.55,muted:false});
        await command('gobbo',{action:'pause'});
        expect((await state()).gobbo.occupant.scroll_paused).toBe(true);
        await command('gobbo',{action:'pause'});
        await command('pause');
        await expect(hall.locator('video')).toHaveJSProperty('paused',true);
        await expect(hall.locator('audio')).toHaveJSProperty('paused',true);
        await command('resume');
        await expect(hall.locator('video')).toHaveJSProperty('paused',false);
        await command('black_screen',{on:true});
        await expect(hall.locator('video')).toBeHidden();
        await expect(stage.locator('#gobboText')).toBeVisible();
        await command('black_screen',{on:false});
        await expect(hall.locator('video')).toBeVisible();
        await expect.poll(async () => (await state()).black_screen,{timeout:16000,intervals:[200]}).toBe(true);
        await expect(stage.locator('img')).toBeVisible();
        await expect(hall.locator('img')).toBeVisible();
        expect((await state()).runs[0].indefinite).toBe(true);
        await expect(desk.locator('#regNotes')).toContainText('Applausi');
        await desk.locator('#regNotes .live-note').filter({hasText:'Applausi'}).getByText('Letto').click();
        await expect(desk.locator('#regNotes')).not.toContainText('Applausi');
        expect(errors).toEqual([]);
        console.log('Laguna OK');
    } finally {
        if (started) await command('stop');
        await browser.close();
    }
})().catch(err=>{console.error(err);process.exitCode=1;});
