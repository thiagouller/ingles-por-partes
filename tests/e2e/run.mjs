// Teste de ponta a ponta: carrega a extensão num Chromium de verdade, com as traduções simuladas.
// Uso:  npm run test:e2e            (só testa)
//       npm run screenshots         (testa e atualiza as imagens de docs/)
import { chromium } from 'playwright';
import http from 'node:http';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EXT = path.join(root, 'extension');
const DOCS = path.join(root, 'docs');
const SHOTS = process.argv.includes('--screenshots');

const LESSON = `<!doctype html><html><head><meta charset="utf-8"><title>Lesson</title>
<style>body{font:18px/1.6 Georgia,serif;max-width:720px;margin:48px auto;padding:0 24px;color:#222}h1{font-size:34px}</style></head>
<body><h1>Prompt engineering basics</h1>
<p id="p1">The question or instruction you give to ChatGPT is often called a prompt.</p>
<p>In this course, you will learn how to write better prompts for large language models.</p>
<p>Good prompts are clear, specific and give the model enough context to do the task well.</p></body></html>`;

// Respostas simuladas do Google Tradutor e do dicionário (o service worker usa estas no lugar da rede).
function mockNetwork() {
  const T = {
    'The question': 'A pergunta', 'or instruction': 'ou instrução', 'you give': 'você dá', 'to ChatGPT': 'para o ChatGPT',
    'is often called': 'é frequentemente chamado', 'a prompt': 'um prompt',
    'The question or instruction you give to ChatGPT is often called a prompt.': 'A pergunta ou instrução que você dá ao ChatGPT é frequentemente chamada de prompt.',
  };
  const DICT = {
    question: ['pergunta', ['pergunta', 'questão', 'dúvida']], instruction: ['instrução', ['instrução', 'ordem']],
    give: ['dar', ['dar', 'entregar', 'conceder']], often: ['frequentemente', ['frequentemente', 'muitas vezes']],
    called: ['chamado', ['chamado', 'denominado']], prompt: ['incitar', ['pronto', 'imediato', 'incitar']],
  };
  const IPA = { question: '/ˈkwɛs.t͡ʃən/', instruction: '/ɪnˈstɹʌk.ʃən/', give: '/ɡɪv/', often: '/ˈɔf.ən/', call: '/kɔl/', prompt: '/pɹɑmpt/' };
  self.fetch = async (url) => {
    url = String(url);
    const json = o => new Response(JSON.stringify(o), { status: 200 });
    if (url.includes('translate.googleapis.com')) {
      const q = new URL(url).searchParams.get('q');
      if (url.includes('dt=bd')) { const d = DICT[q] || [q, []]; return json([[[d[0], q]], [['substantivo', d[1]]]]); }
      const lines = q.split('\n');
      return json([lines.map((l, i) => [(T[l] || l) + (i < lines.length - 1 ? '\n' : ''), l])]);
    }
    if (url.includes('dictionaryapi.dev')) {
      const w = decodeURIComponent(url.split('/').pop());
      if (!IPA[w]) return new Response('[]', { status: 404 });
      return json([{ phonetic: IPA[w], phonetics: [{ text: IPA[w], audio: `https://api.dictionaryapi.dev/media/pronunciations/en/${w}-us.mp3` }] }]);
    }
    return new Response('', { status: 500 });
  };
}

async function run(colorScheme, userAgent) {
  const server = http.createServer((req, res) => {
    if (req.url !== '/') { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(LESSON);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const site = `http://127.0.0.1:${server.address().port}/`;
  const profile = mkdtempSync(path.join(tmpdir(), 'ipp-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true, colorScheme, ...(userAgent ? { userAgent } : {}), viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const errors = [];
  try {
    const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
    const extId = sw.url().split('/')[2];
    await sw.evaluate(mockNetwork);

    // 1. Seleciona a frase no site e clica no botão "Estudar"
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(site);
    assert.equal(await page.locator('.ipp-panel').isVisible().catch(() => false), false, 'painel fechado antes do clique');
    await page.evaluate(() => {
      const p = document.getElementById('p1');
      const r = document.createRange(); r.selectNodeContents(p);
      getSelection().removeAllRanges(); getSelection().addRange(r);
      p.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, composed: true, button: 0 }));
    });
    await page.locator('.ipp-bubble button').click();
    await page.locator('.ipp-tbl tbody tr').first().waitFor();
    assert.equal(await page.locator('.ipp-tbl tbody tr').count(), 6);
    assert.match(await page.locator('.ipp-pt').textContent(), /frequentemente chamada de prompt/);
    assert.equal(await page.locator('.ipp-words li').count(), 6);
    await page.locator('.ipp-panel [data-act=speed][data-i="1"]').click();
    if (SHOTS) await page.screenshot({ path: path.join(DOCS, colorScheme === 'dark' ? 'painel-escuro.png' : 'painel.png') });

    // 2. Salva no caderno e abre a página de estudo
    await page.locator('.ipp-head [data-act=save]').click();
    await page.waitForTimeout(200);
    const study = await ctx.newPage();
    study.on('pageerror', e => errors.push('study: ' + e.message));
    await study.goto(`chrome-extension://${extId}/study.html`);
    await study.locator('#res .ipp-tbl tbody tr').first().waitFor();
    assert.equal(await study.locator('#list li').count(), 1, 'frase salva aparece no caderno');
    assert.equal(await study.locator('#res [data-act=speed][aria-pressed=true]').textContent(), 'Devagar', 'velocidade lembrada');
    assert.equal(await study.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'sem rolagem lateral');
    // Prática de fala: disponível no Chrome; no Opera o botão some e aparece uma explicação
    assert.equal(await study.locator('#mic').isVisible(), !userAgent, 'botão do microfone');
    if (userAgent) assert.match(await study.locator('#micHelp').textContent(), /Opera não oferece/);
    if (SHOTS && colorScheme === 'light') {
      await study.screenshot({ path: path.join(DOCS, 'pagina-de-estudo.png'), fullPage: true });
    }

    // 3. Palavra acesa enquanto a voz fala (voz simulada: aqui não há som)
    await study.evaluate(() => {
      window.__u = [];
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
      const fake = { cancel() { window.__u = []; }, speak(u) { window.__u.push(u); }, getVoices: () => [], addEventListener() {} };
      Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
    });
    const lit = async () => study.evaluate(() => ({
      word: [...document.querySelectorAll('#res .ipp-phrase .ipp-w.on')].map(x => x.textContent).join(' '),
      table: [...document.querySelectorAll('#res .ipp-tbl .ipp-w.on')].map(x => x.textContent).join(' '),
      chunk: [...document.querySelectorAll('#res .ipp-ch.on')].map(x => x.dataset.i).join(),
      row: [...document.querySelectorAll('#res .ipp-row.on')].map(x => x.dataset.i).join(),
      stop: !document.querySelector('#res [data-act=stop]').hidden,
    }));
    const text = 'The question or instruction you give to ChatGPT is often called a prompt.';
    await study.locator('#res .ipp-ctrl [data-act=play]').click();
    assert.deepEqual(await study.evaluate(() => __u.map(u => u.text)), [text]);
    await study.evaluate(() => __u[0].onstart());
    assert.deepEqual(await lit(), { word: 'The', table: 'The', chunk: '0', row: '0', stop: true });
    // voz que informa a palavra (Edge, Windows)
    await study.evaluate(i => __u[0].onboundary({ name: 'word', charIndex: i }), text.indexOf('instruction'));
    assert.deepEqual(await lit(), { word: 'instruction', table: 'instruction', chunk: '1', row: '1', stop: true });
    await study.evaluate(i => __u[0].onboundary({ name: 'word', charIndex: i }), text.indexOf('prompt'));
    assert.equal((await lit()).word, 'prompt');
    await study.evaluate(() => __u[0].onend({ type: 'end' }));
    assert.deepEqual(await lit(), { word: '', table: '', chunk: '', row: '', stop: false });
    // voz que não informa (Google no Chrome): a palavra avança pela estimativa de tempo
    await study.locator('#res .ipp-ctrl [data-act=play]').click();
    await study.evaluate(() => __u[0].onstart());
    await study.waitForTimeout(900);
    const moved = await lit();
    assert.notEqual(moved.word, 'The', 'a estimativa avançou');
    assert.notEqual(moved.word, '', 'alguma palavra acesa');
    await study.evaluate(() => __u[0].onend({ type: 'end' }));
    const cal = await study.evaluate(async () => (await chrome.storage.local.get('voiceCal')).voiceCal);
    assert.equal(Object.keys(cal || {}).length, 1, 'velocidade da voz aprendida');
    // ouvir por partes: cada parte é uma fala, e a primeira palavra da parte acende
    await study.locator('#res [data-act=parts]').click();
    assert.equal(await study.evaluate(() => __u.length), 6);
    await study.evaluate(() => __u[3].onstart());
    assert.deepEqual(await lit(), { word: 'to', table: 'to', chunk: '3', row: '3', stop: true });
    await study.locator('#res [data-act=stop]').click();
    assert.deepEqual(await lit(), { word: '', table: '', chunk: '', row: '', stop: false });

    // 4. Erro do tradutor aparece com mensagem clara
    await sw.evaluate(() => { self.fetch = async () => new Response('', { status: 429 }); });
    await study.locator('#q').fill('Another sentence to test errors.');
    await study.locator('#f button[type=submit]').click();
    await study.locator('.ipp-err').waitFor();
    assert.match(await study.locator('.ipp-err').textContent(), /limitou as consultas/);

    assert.deepEqual(errors, [], 'nenhum erro de JavaScript');
    console.log(`ok - ${colorScheme}${userAgent ? ' (simulando o Opera)' : ''}`);
  } finally {
    await ctx.close();
    server.close();
    rmSync(profile, { recursive: true, force: true });
  }
}

await run('light');
await run('dark', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 OPR/124.0.0.0');
