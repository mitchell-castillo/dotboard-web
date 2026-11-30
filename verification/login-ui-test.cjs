const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const { LOCAL_API_BASE } = await import('../frontend-auth/internal-session-transport.mjs');
  const browser = await chromium.launch();
  const origin = 'http://127.0.0.1:5179';
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    let finishLogin;
    const pendingLogin = new Promise(resolve => { finishLogin = resolve; });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === origin && url.pathname === '/dotboard-config.json') {
        return route.fulfill({ json: { provider: 'internal', apiBaseUrl: LOCAL_API_BASE } });
      }
      if (url.href === LOCAL_API_BASE + '/auth/login') {
        await pendingLogin;
        return route.fulfill({ status: 401, json: {}, headers: { 'access-control-allow-origin': origin } });
      }
      return url.origin === origin ? route.continue() : route.abort();
    });

    await page.goto(origin + '/app.html');
    const user = page.getByLabel('Usuario', { exact: true });
    const password = page.getByLabel('Contraseña', { exact: true });
    const submit = page.getByRole('button', { name: 'Entrar', exact: true });
    await submit.waitFor();
    assert.ok(await page.locator('.db-login-art').isVisible());
    await user.fill('usuario-de-prueba');
    await password.fill('solo-prueba-local');
    await page.getByRole('button', { name: 'Mostrar contraseña' }).click();
    assert.equal(await password.getAttribute('type'), 'text');
    await page.getByRole('button', { name: 'Ocultar contraseña' }).press('Enter');
    assert.equal(await password.getAttribute('type'), 'password');

    await password.press('Enter');
    const busy = page.getByRole('button', { name: 'Iniciando sesión…' });
    await busy.waitFor();
    assert.ok(await busy.isDisabled());
    finishLogin();
    await page.getByRole('alert').waitFor();
    await page.waitForFunction(() => document.activeElement?.id === 'login-password');
    assert.equal(await user.inputValue(), 'usuario-de-prueba');
    assert.equal(await password.inputValue(), '');

    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 780 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.equal(await page.locator('.db-login-art').isVisible(), width > 700);
      const bounds = await submit.boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.height >= 44);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
