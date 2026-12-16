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
const browser = await chromium.launch();
const results = [];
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
    page.on('pageerror', error => { errors.push(error.message); console.error(lang, size, width, error); });
    for (const view of ['grahas', 'chart']) {
      await page.goto(`${base}?lang=${lang}&size=${size}&view=${view}`);
      await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => [...document.images].every(img => img.complete && img.naturalWidth > 0));
      assert.equal(errors.length, 0, errors.join('\n'));
      const usedFonts = await page.evaluate(() => [...document.fonts].filter(face => face.status === 'loaded').map(face => face.family));
      assert.ok(usedFonts.length > 0, 'No app fonts loaded');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal page overflow');
      const doneLabel = {
        gu: 'કુંડળીનું વિવરણ પૂરું કરો', kn: 'ಜಾತಕದ ವಿವರಣೆ ಮುಗಿಸಿ',
        mr: 'कुंडलीचं स्पष्टीकरण पूर्ण करा', te: 'జాతక వివరణ పూర్తి చేయండి',
      }[lang] ?? 'Done with Kundali explanation';
      if (view === 'grahas') {
        const columns = [];
        for (let row = 1; row <= 3; row++) {
          const group = page.getByTestId(`kundali-graha-row-${row}`);
          const boxes = await group.getByRole('button').evaluateAll(elements => elements.map(element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width }; }));
          assert.equal(boxes.length, 3); assert.ok(boxes.every(box => Math.abs(box.y - boxes[0].y) < 1));
          assert.ok(boxes[0].x < boxes[1].x && boxes[1].x < boxes[2].x); columns.push(boxes);
        }
        await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-grahas.png`), fullPage: true });
        await page.getByTestId('kundali-graha-saturn').click();
        await page.getByRole('button', { name: doneLabel, exact: true }).waitFor();
        // Modal is mounted before its slide-in finishes. Measure the settled sheet.
        await page.waitForFunction(label => {
          const button = document.querySelector(`[aria-label="${label}"]`);
          if (!button) return false;
          const box = button.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && box.x >= 0 && box.y >= 0 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
        }, doneLabel).catch(async error => {
          await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-sheet-failure.png`), fullPage: false });
          await fs.writeFile(path.join(output, `${lang}-${size}-${width}-failure.html`), await page.content());
          throw error;
        });
        await page.evaluate(() => document.fonts.ready);
        const saturn = {
          gu: ['રોજિંદાં કામ', 'પંચમ અને ષષ્ઠ', 'સહનશક્તિ છે'],
          kn: ['ದಿನನಿತ್ಯದ ಕೆಲಸ', 'ಪಂಚಮ ಮತ್ತು ಷಷ್ಠ', 'ಸಹಿಸಿಕೊಳ್ಳುವ ಶಕ್ತಿ'],
          mr: ['रोजचं काम', 'पंचम आणि षष्ठ', 'सहनशक्ती आहे'],
          te: ['రోజువారీ పని', 'పంచమ మరియు షష్ఠ', 'ఓర్పు ఉందని'],
        }[lang];
        if (saturn) {
          const reading = await page.getByTestId('kundali-reading-saturn').innerText();
          for (const phrase of saturn) assert.ok(reading.includes(phrase), `${lang} missing Saturn reading text: ${phrase}`);
        }
        const done = await page.getByRole('button', { name: doneLabel, exact: true }).boundingBox();
        assert.ok(done && done.x >= 0 && done.y >= 0 && done.x + done.width <= width + 1 && done.y + done.height <= height + 1, 'Sheet Done button is outside the viewport');
        await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-sheet.png`), fullPage: false });
        const whyPhrases = {
          gu: ['પોતાની રાશિમાં', 'કઠોર ગ્રહ ષષ્ઠ ભાવમાં', 'પંચમ ભાવનો સ્વામી'],
          kn: ['ಸ್ವರಾಶಿಯಲ್ಲಿ', 'ಕಠೋರ ಗ್ರಹ ಷಷ್ಠ ಭಾವದಲ್ಲಿ', 'ಪಂಚಮ ಭಾವದ ಅಧಿಪತಿ'],
          mr: ['स्वतःच्या राशीत', 'कठोर ग्रह षष्ठ भावात', 'पंचम भावाचा स्वामी'],
          te: ['స్వరాశిలో', 'క్రూరగ్రహం షష్ఠ భావంలో', 'పంచమ భావాధిపతి'],
        }[lang];
        if (whyPhrases) {
          const why = page.getByTestId('kundali-why-saturn');
          await why.click();
          const reason = page.getByTestId('kundali-reading-saturn').getByText(whyPhrases[0], { exact: false });
          await reason.waitFor();
          const expanded = await page.getByTestId('kundali-reading-saturn').innerText();
          for (const phrase of whyPhrases) assert.ok(expanded.includes(phrase), `${lang} missing Saturn explanation: ${phrase}`);
          // The toggle may already be visible while the reasons sit below the fold.
          await reason.evaluate(element => element.scrollIntoView({ block: 'center' }));
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-why.png`) });
          await why.click();
        }
        const close = page.getByRole('button', { name: doneLabel, exact: true });
        await close.click();
        const placements = {
          gu: {
            mercury: ['ત્રીજા ભાવમાં બુધ', 'એક વિચારને અંત સુધી'],
            jupiter: ['નવમા ભાવમાં છે', 'જવાબ ન મળે'],
            venus: ['પાંચમા ભાવમાં શુક્ર', 'હુનરને પણ અભ્યાસથી'],
            mars: ['અગિયારમા ભાવમાં છે', 'અહંકારનો પ્રશ્ન'],
            moon: ['સાતમા ભાવમાં ચંદ્ર', 'છૂટા પડવાનો સંકેત'],
            sun: ['ત્રીજા ભાવમાં સૂર્ય', 'ભાઈબહેનોની ગતિ'],
            rahu: ['સાતમા ભાવમાં રાહુ', 'એ વ્યક્તિને પણ ઓળખો'],
            ketu: ['પહેલા ભાવમાં કેતુ', 'દુનિયા સાથેનો નાતો'],
          },
          kn: {
            mercury: ['ಮೂರನೇ ಭಾವದಲ್ಲಿ ಬುಧ', 'ಒಂದು ಆಲೋಚನೆಯನ್ನು ಕೊನೆಯವರೆಗೂ'],
            jupiter: ['ಒಂಬತ್ತನೇ ಭಾವದಲ್ಲಿದ್ದಾನೆ', 'ಉತ್ತರ ಸಿಗದ'],
            venus: ['ಐದನೇ ಭಾವದಲ್ಲಿ ಶುಕ್ರ', 'ಕೌಶಲವನ್ನೂ ಅಭ್ಯಾಸದಿಂದ'],
            mars: ['ಹನ್ನೊಂದನೇ ಭಾವದಲ್ಲಿದ್ದಾನೆ', 'ಅಹಂಕಾರದ ವಿಷಯ'],
            moon: ['ಏಳನೇ ಭಾವದಲ್ಲಿ ಚಂದ್ರ', 'ಬೇರೆಯಾಗುವ ಸೂಚನೆ'],
            sun: ['ಮೂರನೇ ಭಾವದಲ್ಲಿ ಸೂರ್ಯ', 'ಒಡಹುಟ್ಟಿದವರ ಗತಿ'],
            rahu: ['ಏಳನೇ ಭಾವದಲ್ಲಿ ರಾಹು', 'ವ್ಯಕ್ತಿಯನ್ನೂ ಅರಿತುಕೊಳ್ಳಿ'],
            ketu: ['ಮೊದಲ ಭಾವದಲ್ಲಿ ಕೇತು', 'ಜಗತ್ತಿನ ನಂಟು'],
          },
          mr: {
            mercury: ['तिसऱ्या भावात बुध', 'एक कल्पना शेवटपर्यंत'],
            jupiter: ['नवव्या भावात आहे', 'उत्तरं मिळत नसतानाही'],
            venus: ['पाचव्या भावात शुक्र', 'कौशल्यही सरावाने'],
            mars: ['अकराव्या भावात आहे', 'अहंकाराचा मुद्दा'],
            moon: ['सातव्या भावात चंद्र', 'वेगळं होण्याचा संकेत'],
            sun: ['तिसऱ्या भावात सूर्य', 'भावंडांच्या गतीचंही'],
            rahu: ['सातव्या भावात राहू', 'तिलाही समजून घ्या'],
            ketu: ['पहिल्या भावात केतू', 'जगाशीही नातं'],
          },
          te: {
            mercury: ['మూడో భావంలో బుధుడు', 'ఒక ఆలోచనను చివరిదాకా'],
            jupiter: ['తొమ్మిదో భావంలో ఉన్నాడు', 'సమాధానాలు దొరకని'],
            venus: ['ఐదో భావంలో శుక్రుడు', 'నైపుణ్యానికీ సాధనతో'],
            mars: ['పదకొండో భావంలో ఉన్నాడు', 'అహంకార సమస్యగా'],
            moon: ['ఏడో భావంలో చంద్రుడు', 'విడిపోవడానికి సంకేతమని'],
            sun: ['మూడో భావంలో సూర్యుడు', 'తోబుట్టువుల వేగాన్ని'],
            rahu: ['ఏడో భావంలో రాహువు', 'వ్యక్తిని కూడా అర్థం'],
            ketu: ['మొదటి భావంలో కేతువు', 'ప్రపంచంతో అనుబంధం'],
          },
        }[lang];
        if (placements && width === 390) {
          for (const [graha, phrases] of Object.entries(placements)) {
            await close.waitFor({ state: 'hidden' });
            await page.getByTestId(`kundali-graha-${graha}`).click();
            const block = page.getByTestId(`kundali-reading-${graha}`);
            await block.waitFor();
            const reading = await block.innerText();
            for (const phrase of phrases) assert.ok(reading.includes(phrase), `${lang} missing ${graha}: ${phrase}`);
            await block.scrollIntoViewIfNeeded();
            await page.screenshot({ path: path.join(output, `${lang}-${size}-${width}-${graha}.png`) });
            await close.click();
          }
        }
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
        const topic = {
          gu: ['સાહસ અને મહેનત', 'પોતાની વાત રજૂ કરવાની કળા'],
          kn: ['ಸಾಹಸ ಮತ್ತು ಪರಿಶ್ರಮ', 'ನಿಮ್ಮ ಮಾತು ಹೇಳುವ ಕೌಶಲ'],
          mr: ['धैर्य आणि मेहनत', 'आपलं म्हणणं मांडण्याचं कौशल्य'],
          te: ['ధైర్యం, కృషి', 'మీ మాట చెప్పే నేర్పు'],
        }[lang];
        if (topic && width === 390) {
          const help = {
            gu: ['જીવનનું એક ક્ષેત્ર', 'કન્યા રાશિનો પરંપરાગત અંક 6', 'રાશિના સ્વામીના સ્થાન પરથી'],
            kn: ['ಬದುಕಿನ ಒಂದು ಕ್ಷೇತ್ರ', 'ಕನ್ಯಾ ರಾಶಿಯ ಸಾಂಪ್ರದಾಯಿಕ ಸಂಖ್ಯೆ 6', 'ರಾಶಿಯ ಅಧಿಪತಿಯ ಸ್ಥಾನದಿಂದ'],
            mr: ['आयुष्याचं एक क्षेत्र', 'कन्या राशीचा पारंपरिक अंक 6', 'राशीचा स्वामी कुठे आहे'],
            te: ['జీవితంలోని ఒక అంశం', 'కన్యా రాశి సంఖ్య 6', 'రాశి అధిపతి స్థానాన్ని బట్టి'],
          }[lang];
          await page.getByTestId('kundali-chart-help').click();
          for (const phrase of help) await page.getByText(phrase, { exact: false }).first().waitFor();
          await page.screenshot({ animations: 'disabled', path: path.join(output, `${lang}-${size}-${width}-guide.png`) });
          await page.getByRole('button', { name: doneLabel, exact: true }).click();
          await page.getByTestId('kundali-view-topics').click();
          const item = page.getByTestId('kundali-house-topic-3');
          assert.ok((await item.innerText()).includes(topic[0]), `${lang} house 3 topic`);
          await item.click();
          await page.getByText(topic[1], { exact: false }).waitFor({ state: 'visible' });
          await page.screenshot({ animations: 'disabled', path: path.join(output, `${lang}-${size}-${width}-house.png`) });
        }
        results.push({ width, height, lang, size, view, chartAbbreviations: true, paintedLabels, fonts: usedFonts });
      }
    }
    await page.close();
  }
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
  console.log(`PASS: ${results.length} actual-component browser cases; 3×3 grid, short forms, fonts and wrapping`);
} finally { await browser.close(); server.kill(); }
