// Código compartilhado entre o painel (content.js) e a página de estudo (study.js).
(() => {
  if (globalThis.IPP) return;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RATES = [1, 0.75, 0.55];
  const SPEEDS = ['Normal', 'Devagar', 'Bem devagar'];
  const DEFAULTS = { voiceName: '', speed: 0, bubble: true, engine: 'google', apiKey: '', model: 'claude-opus-5-5' };
  const SPK = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4zm12.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15l13-7.5z"/></svg>';
  const hash = s => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.codePointAt(0)) >>> 0; return 'p' + h.toString(36); };
  const gtLink = t => 'https://translate.google.com/?sl=en&tl=pt&op=translate&text=' + encodeURIComponent(t);
  let gen = 0;
  // Última vez que a pessoa rolou a tela (roda do mouse, dedo, teclas). Rolagens feitas pelo código não contam.
  let userScroll = 0;
  if (typeof addEventListener === 'function') {
    const mark = () => { userScroll = performance.now(); };
    addEventListener('wheel', mark, { passive: true, capture: true });
    addEventListener('touchmove', mark, { passive: true, capture: true });
    addEventListener('keydown', e => {
      if (/^(PageUp|PageDown|ArrowUp|ArrowDown|Home|End| )$/.test(e.key) && !e.composedPath().some(x => x.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(x.tagName))) mark();
    }, { capture: true });
  }

  const CSS = `
.ipp{--bg:#fff;--ink:#171923;--mut:#5c6374;--line:#e3e5ed;--soft:#f3f4f9;--brand:#2343e8;--brand-ink:#fff;--ok:#0a8a55;--bad:#d1334d;
--k0:#2f5bff;--t0:#e6ecff;--k1:#d92f69;--t1:#ffe5ee;--k2:#b26a00;--t2:#fff0d2;--k3:#00845a;--t3:#daf4e8;--k4:#6a3ef0;--t4:#ede7ff;
color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;text-align:left}
@media (prefers-color-scheme:dark){.ipp{--bg:#15171e;--ink:#eceef5;--mut:#a3a9b9;--line:#2b2f3b;--soft:#1d2029;--brand:#8097ff;--brand-ink:#0c0f1f;--ok:#43d394;--bad:#ff7088;
--k0:#8fa6ff;--t0:#1e2648;--k1:#ff80a8;--t1:#3b1a28;--k2:#ffbd55;--t2:#3a2a10;--k3:#4fd8a0;--t3:#10301f;--k4:#baa1ff;--t4:#281d47}}
.ipp *{box-sizing:border-box}
.ipp[hidden],.ipp [hidden]{display:none!important}
.ipp .k0{--k:var(--k0);--t:var(--t0)}.ipp .k1{--k:var(--k1);--t:var(--t1)}.ipp .k2{--k:var(--k2);--t:var(--t2)}.ipp .k3{--k:var(--k3);--t:var(--t3)}.ipp .k4{--k:var(--k4);--t:var(--t4)}
.ipp button{font:inherit;font-size:14px;line-height:1.2;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:999px;padding:7px 13px;cursor:pointer;min-height:34px;display:inline-flex;align-items:center;gap:6px;margin:0}
.ipp button:hover{border-color:var(--brand)}
.ipp button:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.ipp .ipp-primary{background:var(--brand);color:var(--brand-ink);border-color:var(--brand);font-weight:600}
.ipp-phrase{font-size:21px;line-height:1.85;font-weight:600;margin:0 0 4px;letter-spacing:-.01em}
.ipp-ch{display:inline-block;max-width:100%;line-height:1.35;margin:2px 0;padding:3px 6px;border-radius:6px;background:var(--t,var(--soft));box-shadow:inset 0 -2px 0 var(--k,var(--line));cursor:pointer}
.ipp-ch:hover,.ipp-ch.on{background:var(--k);color:var(--bg)}
.ipp-phrase.on .ipp-ch{background:var(--k);color:var(--bg)}
.ipp-w{border-radius:3px}
.ipp-w.on{background:var(--ink);color:var(--bg);box-shadow:0 0 0 2px var(--ink)}
.ipp-ch.on .ipp-w.on{background:var(--bg);color:var(--k);box-shadow:0 0 0 2px var(--bg)}
.ipp-row.on .ipp-w.on{background:var(--k);color:var(--bg);box-shadow:0 0 0 2px var(--k)}
.ipp-pt{color:var(--mut);font-size:16px;margin:4px 0 14px}
.ipp-ctrl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 4px}
.ipp-seg{display:inline-flex;border:1px solid var(--line);border-radius:999px;overflow:hidden}
.ipp-seg button{border:0;border-radius:0;min-height:32px;padding:6px 11px}
.ipp-seg button+button{border-left:1px solid var(--line)}
.ipp-seg button[aria-pressed=true]{background:var(--soft);color:var(--brand);font-weight:700}
.ipp h3{font-size:14px;font-weight:700;margin:18px 0 6px;color:var(--ink)}
.ipp-scroll{overflow-x:auto}
.ipp-tbl{width:100%;border-collapse:collapse;font-size:14.5px}
.ipp-tbl th{font-size:12.5px;font-weight:600;color:var(--mut);text-align:left;padding:4px 8px}
.ipp-tbl td{padding:7px 8px;border-top:1px solid var(--line);vertical-align:middle}
.ipp-tbl td.en{font-weight:650;box-shadow:inset 3px 0 0 var(--k);padding-left:12px;min-width:7.5em}
.ipp-tbl td.snd{color:var(--mut);font-style:italic}
.ipp-tbl td.act{width:40px;text-align:right}
.ipp-row.on td{background:var(--t)}
.ipp .ipp-say{width:32px;height:32px;min-height:32px;padding:0;justify-content:center;border-radius:50%;flex:none}
.ipp-words{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.ipp-words li{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--line)}
.ipp-words li.on b{color:var(--brand)}
.ipp-words .ipa{font-family:"Segoe UI","Noto Sans","DejaVu Sans",system-ui,sans-serif;color:var(--brand);margin-left:4px}
.ipp-mut{color:var(--mut);font-size:13.5px}
.ipp-tip{background:var(--soft);border-radius:10px;padding:10px 12px;margin-top:14px;font-size:14px}
.ipp-foot{font-size:13px;color:var(--mut);margin:14px 0 0}
.ipp-foot a{color:var(--brand)}
.ipp-wait{display:inline-block;width:14px;height:14px;border:2px solid var(--line);border-top-color:var(--brand);border-radius:50%;animation:ipp-spin .8s linear infinite;vertical-align:-2px;margin-right:6px}
@keyframes ipp-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.ipp-wait{animation:none}}
.ipp-err{background:var(--t1);border-radius:10px;padding:10px 12px;margin:8px 0}
.ipp-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
`;

  // Texto com cada palavra num <span data-w="n">, para acender a palavra que está sendo falada.
  const wrapWords = (text, from = 0) => {
    let html = '', last = 0, n = from;
    for (const t of IPP.tokens(text)) {
      html += esc(text.slice(last, t.s)) + `<span class="ipp-w" data-w="${n++}">${esc(text.slice(t.s, t.e))}</span>`;
      last = t.e;
    }
    return html + esc(text.slice(last));
  };

  const controls = (opts = {}) => `
<div class="ipp-ctrl">
  <button class="ipp-primary" data-act="play">${PLAY} Ouvir</button>
  <button data-act="parts">Ouvir por partes</button>
  <span class="ipp-seg" role="group" aria-label="Velocidade">${SPEEDS.map((l, i) => `<button data-act="speed" data-i="${i}" aria-pressed="${i === IPP.settings.speed}">${l}</button>`).join('')}</span>
  <button data-act="stop" hidden>Parar</button>
  ${opts.save ? '<button data-act="save">Salvar no caderno</button>' : ''}
</div>`;

  const IPP = {
    esc, SPEEDS, SPK, PLAY, CSS, hash, gtLink,
    settings: { ...DEFAULTS },

    async loadSettings() {
      try {
        const { settings, voiceCal } = await chrome.storage.local.get(['settings', 'voiceCal']);
        Object.assign(IPP.settings, DEFAULTS, settings || {});
        IPP.cal = voiceCal || {};
      } catch (_) {}
      return IPP.settings;
    },
    async saveSettings(patch) {
      Object.assign(IPP.settings, patch);
      try { await chrome.storage.local.set({ settings: IPP.settings }); } catch (_) {}
    },

    async analyze(text) {
      let r;
      try { r = await chrome.runtime.sendMessage({ type: 'analyze', text }); }
      catch (_) { throw new Error('A extensão foi atualizada. Recarregue esta página (F5) e tente de novo.'); }
      if (!r) throw new Error('A extensão não respondeu. Tente de novo.');
      if (r.error) throw new Error(r.error);
      return r.result;
    },

    // ---------- Voz ----------
    // 'chrome' | 'edge' | 'opera' | 'brave' — todos usam a mesma extensão (Chromium)
    browser(ua = (globalThis.navigator && navigator.userAgent) || '', nav = globalThis.navigator || {}) {
      if (/\bOPR\//.test(ua) || (nav.userAgentData && (nav.userAgentData.brands || []).some(b => /Opera/i.test(b.brand)))) return 'opera';
      if (/\bEdg\//.test(ua)) return 'edge';
      if (nav.brave) return 'brave';
      return 'chrome';
    },
    englishVoices() {
      try { return speechSynthesis.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang)); } catch (_) { return []; }
    },
    // Ordem: a voz escolhida nas configurações; as vozes "Natural" do Edge; a voz do Google no Chrome;
    // qualquer voz americana; qualquer voz em inglês.
    pickVoice(voices, saved) {
      const en = (voices || []).filter(v => /^en([-_]|$)/i.test(v.lang));
      const us = v => /en[-_]US/i.test(v.lang);
      return en.find(v => saved && v.name === saved) || en.find(v => us(v) && /Natural/i.test(v.name))
        || en.find(v => v.name === 'Google US English') || en.find(us) || en[0] || null;
    },
    voice() {
      try { return IPP.pickVoice(speechSynthesis.getVoices(), IPP.settings.voiceName); } catch (_) { return null; }
    },
    // ---------- Palavra por palavra ----------
    // Palavras de um texto, com a posição de cada uma.
    tokens(text) {
      const out = [];
      for (const m of String(text).matchAll(/[\p{L}\p{N}]+(?:['’.\-][\p{L}\p{N}]+)*/gu)) {
        out.push({ s: m.index, e: m.index + m[0].length, w: m[0].toLowerCase().replace(/’/g, "'") });
      }
      return out;
    },
    // Frases de um texto. Cada frase vira uma fala separada, e o destaque se acerta no começo de cada uma.
    sentences(text) {
      return String(text).split(/(?<=[.!?…]["'”’)\]]*)\s+/).filter(s => /[\p{L}\p{N}]/u.test(s));
    },
    // Posição de cada parte na lista de palavras: start[i] = primeira palavra da parte i, of[k] = parte da palavra k.
    layout(chunks) {
      const start = [], of = [], words = [];
      chunks.forEach((c, i) => { start.push(words.length); for (const t of IPP.tokens(c.en)) { words.push(t.w); of.push(i); } });
      return { start, of, words };
    },
    // Liga cada palavra falada à mesma palavra nas partes, em ordem, tolerando palavras que faltem num dos lados.
    align(said, words) {
      const map = [];
      let j = 0;
      for (const w of said) {
        let k = -1;
        for (let d = 0; d < 4 && j + d < words.length; d++) if (words[j + d] === w) { k = j + d; break; }
        if (k >= 0) { map.push(k); j = k + 1; } else map.push(null);
      }
      return map;
    },
    // Quando a voz não diz qual palavra está falando (as vozes do Google no Chrome não dizem), estima o momento
    // em que cada palavra começa: tamanho da palavra mais as pausas da vírgula e do ponto. cps = letras por segundo.
    schedule(text, toks, cps) {
      const at = [];
      let acc = 0;
      toks.forEach((t, i) => {
        at.push(acc / cps * 1000);
        const gap = text.slice(t.e, toks[i + 1] ? toks[i + 1].s : text.length);
        acc += (t.e - t.s) + 1 + (/[.!?…;:]/.test(gap) ? 6 : /[,()—–]/.test(gap) ? 3 : 0);
      });
      return { at, total: acc };
    },
    // Aprende a velocidade real de cada voz (medindo quanto cada fala demorou) para a estimativa acertar mais.
    cal: {},
    learn(key, total, ms) {
      if (ms < 400 || total < 8) return;
      const cps = Math.min(40, Math.max(5, total / (ms / 1000)));
      IPP.cal[key] = IPP.cal[key] ? IPP.cal[key] * 0.6 + cps * 0.4 : cps;
      try { chrome.storage.local.set({ voiceCal: IPP.cal }); } catch (_) {}
    },

    // lines: [{text, id, map?}]. onMark(id) avisa qual parte está tocando (null no fim).
    // onWord(k) avisa qual palavra está sendo falada: k = map[posição da palavra no texto], ou a própria posição.
    speak(lines, onMark, onWord) {
      if (!('speechSynthesis' in globalThis)) return;
      const g = ++gen;
      speechSynthesis.cancel();
      const v = IPP.voice(), rate = RATES[IPP.settings.speed] || 1;
      const key = (v ? v.name : '') + '|' + rate;
      const live = () => g === gen;
      const mark = id => { if (live() && onMark) onMark(id); };
      lines.forEach((l, i) => {
        const u = new SpeechSynthesisUtterance(l.text);
        u.lang = v ? v.lang : 'en-US';
        if (v) u.voice = v;
        u.rate = rate;
        const toks = onWord ? IPP.tokens(l.text) : [];
        const word = k => { const w = l.map ? l.map[k] : k; if (live() && w != null) onWord(w); };
        let timer = 0, t0 = 0, told = false, plan = null;
        u.onstart = () => {
          mark(l.id);
          t0 = performance.now();
          if (!toks.length) return;
          word(0);
          plan = IPP.schedule(l.text, toks, IPP.cal[key] || 15 * rate);
          let k = 1;
          const next = () => {
            if (k >= toks.length) return;
            timer = setTimeout(() => { if (!live() || told) return; word(k++); next(); }, Math.max(0, plan.at[k] - (performance.now() - t0)));
          };
          next();
        };
        // A voz informou a palavra: usa a informação dela e desliga a estimativa.
        u.onboundary = e => {
          if (!toks.length || (e.name && e.name !== 'word')) return;
          told = true;
          clearTimeout(timer);
          let k = 0;
          while (k + 1 < toks.length && toks[k + 1].s <= e.charIndex) k++;
          word(k);
        };
        u.onend = u.onerror = e => {
          clearTimeout(timer);
          if (plan && !told && live() && !(e && e.type === 'error')) IPP.learn(key, plan.total, performance.now() - t0);
          if (i === lines.length - 1) mark(null);
        };
        speechSynthesis.speak(u);
      });
    },
    stop() { gen++; try { speechSynthesis.cancel(); } catch (_) {} },
    // Palavra: usa a gravação do dicionário (velocidade normal) e cai na voz do navegador se falhar.
    playWord(w, onMark) {
      if (w.audio && IPP.settings.speed === 0) {
        IPP.stop();
        const g = gen;
        const a = new Audio(w.audio);
        onMark && onMark('w');
        a.onended = () => { if (g === gen && onMark) onMark(null); };
        a.play().catch(() => IPP.speak([{ text: w.word, id: 'w' }], onMark));
      } else IPP.speak([{ text: w.word, id: 'w' }], onMark);
    },

    // ---------- Caderno ----------
    notebook: {
      async all() { try { const { notebook } = await chrome.storage.local.get('notebook'); return notebook || []; } catch (_) { return []; } },
      async has(text) { const id = hash(text); return (await IPP.notebook.all()).some(x => x.id === id); },
      async add(res) {
        const list = await IPP.notebook.all();
        const id = hash(res.text);
        const i = list.findIndex(x => x.id === id);
        if (i >= 0) list.splice(i, 1);
        list.unshift({ id, text: res.text, translation: res.translation, result: res, at: Date.now() });
        await chrome.storage.local.set({ notebook: list });
      },
      async remove(id) {
        const list = (await IPP.notebook.all()).filter(x => x.id !== id);
        await chrome.storage.local.set({ notebook: list });
      },
    },

    // ---------- Telas ----------
    renderLoading(root, text, opts = {}) {
      root.innerHTML = `<p class="ipp-phrase"><span class="ipp-ch k0" data-act="play" data-i="0">${wrapWords(text)}</span></p>
<p class="ipp-pt"><span class="ipp-wait"></span>Traduzindo…</p>${controls()}`;
      IPP.wire(root, { text, chunks: [{ en: text }], words: [] }, opts);
    },
    renderError(root, text, msg, retry) {
      root.innerHTML = `<p class="ipp-phrase"><span class="ipp-ch k0" data-act="play" data-i="0">${wrapWords(text)}</span></p>
<div class="ipp-err">${esc(msg)}</div>${controls()}<p><button data-act="retry">Tentar de novo</button></p>`;
      IPP.wire(root, { text, chunks: [{ en: text }], words: [] }, { retry });
    },
    render(root, res, opts = {}) {
      const claude = res.engine === 'claude';
      const { start } = IPP.layout(res.chunks);
      root.innerHTML = `
<p class="ipp-phrase">${res.chunks.map((c, i) => `<span class="ipp-ch k${i % 5}" data-act="chunk" data-i="${i}" title="${esc(c.pt)}">${wrapWords(c.en, start[i])}</span>`).join(' ')}</p>
<p class="ipp-pt">${esc(res.translation)}</p>
${controls(opts)}
<h3>Explicação por partes</h3>
<div class="ipp-scroll"><table class="ipp-tbl"><thead><tr><th>Inglês</th><th>Significado</th>${claude ? '<th>Como soa</th>' : ''}<th><span class="ipp-sr">Ouvir</span></th></tr></thead><tbody>
${res.chunks.map((c, i) => `<tr class="ipp-row k${i % 5}" data-i="${i}"><td class="en">${wrapWords(c.en, start[i])}</td><td>${esc(c.pt)}</td>${claude ? `<td class="snd">${esc(c.sound)}</td>` : ''}<td class="act"><button class="ipp-say" data-act="chunk" data-i="${i}" aria-label="Ouvir ${esc(c.en)}">${SPK}</button></td></tr>`).join('')}
</tbody></table></div>
${res.words && res.words.length ? `<h3>Palavras para treinar</h3><ul class="ipp-words">${res.words.map((w, i) => `<li data-w="${i}"><button class="ipp-say" data-act="word" data-i="${i}" aria-label="Ouvir ${esc(w.word)}">${SPK}</button><div><b>${esc(w.word)}</b>${w.ipa ? `<span class="ipa">${esc(w.ipa)}</span>` : ''}${w.base ? `<span class="ipp-mut"> (pronúncia de “${esc(w.base)}”)</span>` : ''}${w.sound ? `<span class="ipp-mut"> · soa “${esc(w.sound)}”</span>` : ''}<div class="ipp-mut">${esc(w.pt)}${w.tip ? ' · ' + esc(w.tip) : ''}</div></div></li>`).join('')}</ul>` : ''}
${res.tip ? `<div class="ipp-tip"><b>Dica:</b> ${esc(res.tip)}</div>` : ''}
<p class="ipp-foot">Tradução: ${claude ? 'Claude' : 'Google Tradutor'} · <a href="${esc(gtLink(res.text))}" target="_blank" rel="noopener">Abrir no Google Tradutor</a></p>`;
      IPP.wire(root, res, opts);
    },

    wire(root, res, opts = {}) {
      const L = IPP.layout(res.chunks);
      const stopBtn = () => root.querySelector('[data-act=stop]');
      const on = sel => root.querySelectorAll(sel).forEach(x => x.classList.add('on'));
      const off = sel => root.querySelectorAll(sel).forEach(x => x.classList.remove('on'));
      let lit = null, phraseLit = false;
      const chunk = i => {
        if (i === lit) return;
        off('.ipp-ch.on,.ipp-row.on');
        lit = i;
        if (i != null) on(`.ipp-ch[data-i="${i}"],.ipp-row[data-i="${i}"]`);
      };
      const mark = id => {
        if (id === null) { off('.on'); lit = null; prev = null; }
        else if (id === 'all' && phraseLit) root.querySelector('.ipp-phrase')?.classList.add('on');
        else if (id[0] === 'c') chunk(+id.slice(1));
        const s = stopBtn(); if (s) s.hidden = id === null;
      };

      // Acompanha a palavra na tela: se ela sair da área visível, rola até ela. Se a pessoa rolou para
      // outro lugar enquanto ouvia, deixa a tela onde ela pôs.
      let follow = false, prev = null, mine = 0, since = 0;
      const scroller = el => {
        for (let p = el.parentElement; p; p = p.parentElement) {
          const o = getComputedStyle(p).overflowY;
          if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p;
        }
        return null;
      };
      const box = sc => sc ? sc.getBoundingClientRect() : { top: 0, bottom: innerHeight };
      const inView = (el, sc) => { const r = el.getBoundingClientRect(), b = box(sc); return r.top >= b.top && r.bottom <= b.bottom; };
      const smooth = () => (globalThis.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth';
      const word = k => {
        off('.ipp-w.on');
        on(`.ipp-w[data-w="${k}"]`);
        chunk(L.of[k]);
        const el = root.querySelector(`.ipp-phrase .ipp-w[data-w="${k}"]`);
        if (!el) return;
        const sc = scroller(el);
        // (durante a rolagem que o próprio painel fez, a palavra anterior ainda pode estar fora da tela)
        if (userScroll > since || (prev && performance.now() > mine && !inView(prev, sc))) follow = false;
        if (follow && !inView(el, sc)) {
          const r = el.getBoundingClientRect(), b = box(sc);
          const top = r.top - b.top - (b.bottom - b.top) / 3;
          (sc || globalThis).scrollBy({ top, behavior: smooth() });
          mine = performance.now() + 1000;
        }
        prev = el;
      };
      // Frase inteira: fala frase por frase e liga cada palavra falada à palavra correspondente nas partes.
      const playAll = () => {
        const sents = IPP.sentences(res.text);
        const toks = sents.map(s => IPP.tokens(s));
        const map = IPP.align(toks.flat().map(t => t.w), L.words);
        phraseLit = !map.some(x => x != null);
        let p = 0;
        IPP.speak(sents.map((s, i) => ({ text: s, id: 'all', map: map.slice(p, p += toks[i].length) })), mark, word);
      };
      const speakChunks = idx => IPP.speak(idx.map(i => ({
        text: res.chunks[i].en, id: 'c' + i, map: IPP.tokens(res.chunks[i].en).map((_, k) => L.start[i] + k),
      })), mark, word);

      root.onclick = e => {
        const b = e.target.closest('[data-act]');
        if (!b || !root.contains(b)) return;
        const act = b.dataset.act, i = +b.dataset.i;
        if (act === 'play' || act === 'parts' || act === 'chunk') { mark(null); follow = act !== 'chunk'; since = performance.now(); }
        if (act === 'play') playAll();
        else if (act === 'parts') speakChunks(res.chunks.map((_, k) => k));
        else if (act === 'chunk') speakChunks([i]);
        else if (act === 'word') {
          const li = root.querySelector(`li[data-w="${i}"]`);
          IPP.playWord(res.words[i], id => { mark(id ? 'w' : null); if (id && li) li.classList.add('on'); });
        }
        else if (act === 'stop') { IPP.stop(); mark(null); }
        else if (act === 'speed') {
          IPP.saveSettings({ speed: i });
          root.querySelectorAll('[data-act=speed]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.i === i)));
        }
        else if (act === 'retry' && opts.retry) opts.retry();
        else if (act === 'save' && opts.onSave) opts.onSave(res, b);
      };
    },
  };

  globalThis.IPP = IPP;
})();
