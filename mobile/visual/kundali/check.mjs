import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';

const output = path.resolve('visual-output/kundali');
await fs.mkdir(output, { recursive: true });
const server = spawn('node', ['visual/kundali/node_modules/vite/bin/vite.js', '--config', 'visual/kundali/vite.config.mjs'], { stdio: 'inherit' });
const base = 'http://127.0.0.1:4173/visual/kundali/index.html';
for (let i = 0; i < 100; i++) {
  try { if ((await fetch(base)).ok) break; } catch {}
  if (i === 99) throw Error('Preview server did not start');
  await new Promise(resolve => setTimeout(resolve, 300));
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const results = [];
async function checkGlance(page, overlay) {
  const section = page.getByTestId('kundali-glance');
  const birth = section.locator('[data-testid^="kundali-glance-birth-"]');
  const transit = section.locator('[data-testid^="kundali-glance-transit-"]');
  assert.equal(await birth.count(), 9);
  assert.equal(await transit.count(), overlay ? 9 : 0);
  const problems = await section.evaluate(root => [...root.querySelectorAll('*')].flatMap(node => {
    const r = node.getBoundingClientRect();
    const button = ['button', 'tab'].includes(node.getAttribute('role'));
    return r.left < -1 || r.right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 2 ||
      (button && (r.width < 43.9 || r.height < 43.9)) ? [node.outerHTML.slice(0, 180)] : [];
  }));
  assert.deepEqual(problems, [], 'Clipping or undersized tap targets: ' + JSON.stringify(problems));
}
async function checkHouseGrid(page, overlay) {
  const grid = page.getByTestId('kundali-house-grid');
  const cards = grid.getByRole('button');
  assert.equal(await cards.count(), 12);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every(img => img.complete && img.naturalWidth > 0));
  assert.equal(await grid.locator('img').count(), 9, 'All natal grahas must stay illustrated');
  const boxes = await cards.evaluateAll(nodes => nodes.map(card => {
    const { x, y, width, height } = card.getBoundingClientRect();
    // The decorative seal extends past its number. Check actual text against
    // the card, which is the clipping boundary for both the seal and lotus.
    const clipped = [];
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      for (const r of range.getClientRects()) {
        if (r.left < x || r.right > x + width || r.top < y || r.bottom > y + height) {
          clipped.push(walker.currentNode.textContent);
        }
      }
    }
    return { x, y, width, height, clipped, id: card.dataset.testid, text: card.innerText };
  }));
  const columns = boxes[1].y === boxes[0].y ? 2 : 1;
  const viewport = page.viewportSize().width;
  boxes.forEach(({ x, y, width, height, clipped, id }, i) => {
    assert.equal(id, 'kundali-house-topic-' + (i + 1));
    assert.ok(x >= 0 && x + width <= viewport + 1 && width >= 44 && height >= 44);
    assert.deepEqual(clipped, [], 'Clipped grid text in ' + id + ' at ' + page.url() + ' ' + viewport + ': ' + clipped);
    if (i % columns) {
      assert.equal(y, boxes[i - 1].y);
      assert.ok(x >= boxes[i - 1].x + boxes[i - 1].width);
    }
    if (i >= columns) assert.ok(y >= boxes[i - columns].y + boxes[i - columns].height);
  });
  assert.equal(boxes.some(box => box.text.includes('+ ')), overlay);
  return columns;
}

const viewports = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 844, height: 390 },
];
try {
  for (const { width, height } of viewports) for (const lang of ['hi', 'en', 'gu', 'kn', 'mr', 'te']) for (const size of ['M', 'L']) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error(error); });
    for (const view of ['grahas', 'chart', 'comparison']) {
      await page.goto(`${base}?lang=${lang}&size=${size}&view=${view}`);
      await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => [...document.images].every(img => img.complete && img.naturalWidth > 0));
      assert.equal(errors.length, 0, errors.join('\n'));
      const usedFonts = await page.evaluate(() => [...document.fonts].filter(face => face.status === 'loaded').map(face => face.family));
      assert.ok(usedFonts.length > 0, 'No app fonts loaded');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal page overflow');
      if (view === 'comparison') {
        await checkGlance(page, false);
        await page.getByTestId('kundali-glance-houses').click();
        await checkGlance(page, false);
        await page.getByTestId('kundali-origin-moon').click();
        await page.getByTestId('kundali-gochar-overlay').click();
        for (const layout of ['north', 'south']) {
          if (layout === 'south') await page.getByTestId('kundali-view-south').click();
          await checkGlance(page, true);
          const figure = page.getByTestId(`${layout}-indian-chart`);
          await figure.waitFor();
          assert.equal(await figure.getByRole('button').count(), 12);
          const labels = await figure.locator('svg text').allTextContents();
          assert.ok(labels.some(label => label.startsWith('+ ')), 'Transit labels are missing');
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-${layout}.png`), fullPage: true });
          results.push({ width, height, lang, size, view, layout, labels, fonts: usedFonts });
        }
        await page.getByTestId('kundali-origin-sun').click();
        await page.getByTestId('kundali-glance-signals').click();
        await page.getByTestId('kundali-view-topics').click();
        await checkGlance(page, true);
        await checkHouseGrid(page, true);
        await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-grid-gochar.png`), fullPage: true });
        await page.getByTestId('kundali-gochar-overlay').click();
        const columns = await checkHouseGrid(page, false);
        results.push({ width, height, lang, size, view, layout: 'grid', columns });
        await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-grid.png`), fullPage: true });
      } else if (view === 'grahas') {
        const columns = [];
        for (let row = 1; row <= 3; row++) {
          const group = page.getByTestId(`kundali-graha-row-${row}`);
          const boxes = await group.getByRole('button').evaluateAll(elements => elements.map(element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width }; }));
          assert.equal(boxes.length, 3); assert.ok(boxes.every(box => Math.abs(box.y - boxes[0].y) < 1));
          assert.ok(boxes[0].x < boxes[1].x && boxes[1].x < boxes[2].x); columns.push(boxes);
        }
        await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-grahas.png`), fullPage: true });
        await page.getByTestId('kundali-graha-saturn').click();
        await page.getByRole('button', { name: 'Done with Kundali explanation', exact: true }).waitFor();
        // React Native Web first mounts an invisible modal at its final position,
        // then starts the slide from below the screen. Reject both transient states.
        await page.waitForFunction(() => {
          const button = document.querySelector('[aria-label="Done with Kundali explanation"]');
          if (!button) return false;
          for (let node = button; node; node = node.parentElement) {
            if (getComputedStyle(node).opacity === '0') return false;
            if (node.getAnimations().some(animation => animation.pending || animation.playState === 'running')) return false;
          }
          const box = button.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && box.x >= 0 && box.y >= 0 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
        }).catch(async error => {
          await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-sheet-failure.png`), fullPage: false });
          await fs.writeFile(path.join(output, `${lang}-${size}-${width}-failure.html`), await page.content());
          throw error;
        });
        await page.evaluate(() => document.fonts.ready);
        const done = await page.getByRole('button', { name: 'Done with Kundali explanation', exact: true }).boundingBox();
        assert.ok(done && done.x >= 0 && done.y >= 0 && done.x + done.width <= width + 1 && done.y + done.height <= height + 1, 'Sheet Done button is outside the viewport');
        await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-sheet.png`), fullPage: false });
        await page.getByRole('button', { name: 'Done with Kundali explanation', exact: true }).click();
        results.push({ width, height, lang, size, view, columns: 3, rows: 3, fonts: usedFonts });
      } else {
        const labels = await page.locator('svg text').allTextContents();
        const paintedLabels = await page.locator('svg text').evaluateAll(elements => elements.map(element => {
          const box = element.getBBox();
          const style = getComputedStyle(element);
          return { text: element.textContent, width: box.width, height: box.height, fontSize: style.fontSize, display: style.display, visibility: style.visibility, outerHTML: element.outerHTML };
        }));
        await fs.writeFile(path.join(output, `${lang}-${size}-${width}-chart-labels.json`), JSON.stringify(paintedLabels, null, 2));
        await fs.writeFile(path.join(output, `${lang}-${size}-${width}-chart.html`), await page.content());
        await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-chart.png`), fullPage: true });
        assert.equal(paintedLabels.length, 36, 'Every house needs house, sign and graha labels');
        assert.ok(paintedLabels.every(label => label.width > 0 && label.height > 0 && parseFloat(label.fontSize) > 0), `Chart text exists but is not painted: ${JSON.stringify(paintedLabels.filter(label => !label.width || !label.height || !parseFloat(label.fontSize)))}`);
        if (lang === 'en') { assert.ok(labels.some(label => label.trim() === 'Su Me')); assert.ok(labels.some(label => label.trim() === 'Mo Ra')); }
        assert.ok(!labels.some(label => /\d+ grahas/.test(label)), 'Count replaced graha abbreviations');
        await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-chart.png`), fullPage: true });
        results.push({ width, height, lang, size, view, chartAbbreviations: true, paintedLabels, fonts: usedFonts });
      }
    }
    await page.close();
  }
  for (const sample of ['signals', 'houses']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await page.goto(base + '?view=comparison&lang=hi&sample=' + sample);
    await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
    await page.getByTestId('kundali-glance-' + sample).click();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth > 0));
    await checkGlance(page, false);
    await page.screenshot({ path: path.join(output, 'approved-' + sample + '.png'), fullPage: true });
    if (sample === 'houses') {
      await page.getByTestId('kundali-origin-sun').click();
      await page.getByTestId('kundali-view-topics').click();
      assert.equal(await checkHouseGrid(page, false), 2);
      await page.screenshot({ path: path.join(output, 'approved-grid.png'), fullPage: true });
      await page.getByTestId('kundali-gochar-overlay').click();
      await checkHouseGrid(page, true);
      await page.screenshot({ path: path.join(output, 'approved-grid-gochar.png'), fullPage: true });
    }
    await page.close();
  }
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
  console.log(`PASS: ${results.length} actual-component browser cases; house cards, 3×3 grid, short forms, fonts, wrapping and transit comparisons`);
} finally { await browser.close(); server.kill(); }
