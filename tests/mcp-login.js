async (page) => {
  const port = '8731';
  await page.route('**/*', async route => {
    const u = new URL(route.request().url());
    if (u.hostname === 'study.test') {
      if (u.pathname.startsWith('/api/')) {
        const r = await route.fetch({ url: 'http://127.0.0.1:' + port + u.pathname + u.search });
        await route.fulfill({ response: r });
      } else {
        const rel = u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname.slice(1));
        await route.fulfill({ path: 'E:/GitHub/study-atlas/web/' + rel });
      }
    } else {
      await route.abort();
    }
  });
  await page.goto('https://study.test/');
  await page.evaluate(() => { window.confirm = () => true; });
  const pass = page.locator('#pass');
  if (await pass.count()) {
    await pass.fill('sy1_' + '0'.repeat(64));
    await page.locator('#connect button').click();
  }
  await page.locator('nav').first().waitFor();
  return 'study-atlas logged in';
}
