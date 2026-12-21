import { chromium } from '/tmp/coesa-capture/node_modules/playwright/index.mjs';
import { readFile, mkdir } from 'node:fs/promises';

const base = 'http://127.0.0.1:5050';
const id = (await readFile('tmp/coesa-guia-conversa-id', 'utf8')).trim();
const idFora = (await readFile('tmp/coesa-guia-conversa-fora-id', 'utf8')).trim();
const destino = 'tmp/coesa-guia-capturas';
await mkdir(destino, { recursive: true });
const browser = await chromium.launch({ headless: true });

for (const [perfil, email] of [
  ['piloto', 'john@acme.inc'],
  ['fora', 'outro@exemplo.test'],
]) {
  for (const largura of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width: largura, height: 850 } });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/app/login`);
      await page.getByTestId('email_input').fill(email);
      await page.getByTestId('password_input').fill('Password1!');
      await page.getByTestId('submit_button').click();
      await page.waitForURL(url => !url.pathname.startsWith('/app/login'), { timeout: 30000 });
      await page.goto(`${base}/app/accounts/1/conversations/${perfil === 'piloto' ? id : idFora}`);
      await page.locator('.conversation-details-wrap').waitFor({ timeout: 30000 });
      await page.getByText(
        perfil === 'piloto' ? 'Please rate the support' : 'Mensagem sintética para conferir a tela',
        { exact: false }
      ).last().waitFor({ timeout: 30000 });
      const guia = page.locator('[data-testid="coesa-guia"]');
      if (perfil === 'piloto') {
        await guia.waitFor({ timeout: 30000 });
        await page.waitForFunction(() => {
          const linha = document.querySelector('[data-testid="coesa-guia"]');
          return linha && linha.getBoundingClientRect().height > 0;
        }, null, { timeout: 30000 });
      } else {
        await guia.waitFor({ state: 'attached', timeout: 30000 });
        await page.waitForFunction(() => {
          const linha = document.querySelector('[data-testid="coesa-guia"]');
          return linha && linha.getBoundingClientRect().height === 0;
        }, null, { timeout: 30000 });
      }
      await page.screenshot({ path: `${destino}/${perfil}-${largura}.png`, fullPage: true });
    } catch (error) {
      await page.screenshot({ path: `${destino}/erro-${perfil}-${largura}.png`, fullPage: true });
      throw error;
    } finally {
      await context.close();
    }
  }
}
await browser.close();
