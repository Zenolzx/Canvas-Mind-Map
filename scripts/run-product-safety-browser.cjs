const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { requireTooling, launchOptions } = require('./lib/browser.cjs');
const { chromium } = requireTooling('Product safety browser');
(async () => {
 const browser = await chromium.launch(launchOptions());
 try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7000);
  await page.goto(pathToFileURL(path.resolve('tmp/composer-browser/index.html')).href);
  await page.waitForFunction(() => window.ready);
  await page.evaluate(() => {
   const v = window.composerTest.view;
   const node = (id, title, children = []) => ({ id, title, children, body: '', type: 'heading', collapsed: false, metadata: {} });
   v.draft.root.children = [node('parent', 'Parent', [node('child', 'Child')])];
   v.draft.selection = 'child'; v.draft.selections = ['child']; v.render(); v.fit(); v.remember();
  });
  await page.locator('[data-node-id="parent"] .cmm-organic-toggle').click();
  assert.equal(await page.evaluate(() => window.composerTest.view.draft.selection), 'parent');
  await page.locator('.cmm-composer-stage').focus(); await page.keyboard.press('Enter');
  await page.locator('.cmm-composer-title-input').fill('Persisted sibling'); await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => window.composerTest.view.editingActive), false);
  await page.keyboard.press('Control+z');
  assert.equal(await page.evaluate(() => window.composerTest.view.draft.root.children.length), 1);
  await page.keyboard.press('Control+Shift+z');
  await page.evaluate(() => window.composerTest.view.onClose());
  assert.equal(await page.evaluate(() => window.composerTest.getDisk()[window.composerTest.view.draft.draftId].root.children[1].title), 'Persisted sibling');
  // Reopen from the saved store, not the previous view's in-memory state.
  await page.evaluate(async () => { const v = window.composerTest.view; v.closed = false; await v.onOpen(); await v.setState({ draftId: v.draft.draftId }, { history: false }); });
  assert.equal(await page.evaluate(() => window.composerTest.view.draft.root.children[1].title), 'Persisted sibling');
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Map / outline', exact: true }).click();
  assert.equal(await page.locator('.cmm-ordered-outline').isVisible(), true);
  assert.equal(await page.locator('.cmm-composer-stage > svg').isVisible(), false);
  await page.locator('.cmm-ordered-outline').getByRole('button', { name: 'Persisted sibling', exact: true }).click();
  assert.equal(await page.evaluate(() => window.composerTest.view.node().title), 'Persisted sibling');
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Map / outline', exact: true }).click();
  assert.equal(await page.locator('.cmm-composer-stage > svg').isVisible(), true);
  await page.getByRole('button', { name: 'Writing', exact: true }).click();
  await page.setViewportSize({ width: 480, height: 900 });
  await page.waitForFunction(() => window.composerTest.view.stage.clientHeight < 500);
  assert.equal(await page.locator('.cmm-composer-stage').isVisible(), true);
  const back = page.getByRole('button', { name: 'Back to map', exact: true });
  const point = await back.boundingBox();
  assert.ok(await back.evaluate((el, p) => el.contains(el.ownerDocument.elementFromPoint(p.x + p.width / 2, p.y + p.height / 2)), point));
  await back.click(); assert.equal(await page.locator('.cmm-composer-stage').isVisible(), true);
  assert.equal(await page.evaluate(() => window.composerTest.view.stage.inert), false);
  console.log('PASS product safety: fold/Enter, single undo/redo, close/reopen persistence and narrow writing return path');
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
