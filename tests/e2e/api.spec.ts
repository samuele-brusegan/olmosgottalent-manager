import { test, expect } from '@playwright/test';

for (const endpoint of ['talenti', 'screens', 'media', 'notes']) {
    test(`GET /api/${endpoint} restituisce una lista utilizzabile`, async ({ request }) => {
        const response = await request.get('/api/' + endpoint);
        expect(response.ok()).toBeTruthy();
        const body = await response.json();
        expect(body.status).toBe('ok');
        expect(Array.isArray(body.data)).toBe(true);
        for (const row of body.data) expect(Number(row.id)).toBeGreaterThan(0);
    });
}
