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
      try { const { settings } = await chrome.storage.local.get('settings'); Object.assign(IPP.settings, DEFAULTS, settings || {}); } catch (_) {}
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
    // lines: [{text, id}] — onMark(id) avisa qual parte está tocando (null no fim)
    speak(lines, onMark) {
      if (!('speechSynthesis' in globalThis)) return;
      const g = ++gen;
      speechSynthesis.cancel();
      const v = IPP.voice(), rate = RATES[IPP.settings.speed] || 1;
      const mark = id => { if (g === gen && onMark) onMark(id); };
      lines.forEach((l, i) => {
        const u = new SpeechSynthesisUtterance(l.text);
        u.lang = v ? v.lang : 'en-US';
        if (v) u.voice = v;
        u.rate = rate;
        u.onstart = () => mark(l.id);
        if (i === lines.length - 1) u.onend = u.onerror = () => mark(null);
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
      root.innerHTML = `<p class="ipp-phrase"><span class="ipp-ch k0" data-act="play">${esc(text)}</span></p>
<p class="ipp-pt"><span class="ipp-wait"></span>Traduzindo…</p>${controls()}`;
      IPP.wire(root, { text, chunks: [{ en: text }], words: [] }, opts);
    },
    renderError(root, text, msg, retry) {
      root.innerHTML = `<p class="ipp-phrase"><span class="ipp-ch k0" data-act="play">${esc(text)}</span></p>
<div class="ipp-err">${esc(msg)}</div>${controls()}<p><button data-act="retry">Tentar de novo</button></p>`;
      IPP.wire(root, { text, chunks: [{ en: text }], words: [] }, { retry });
    },
    render(root, res, opts = {}) {
      const claude = res.engine === 'claude';
      root.innerHTML = `
<p class="ipp-phrase">${res.chunks.map((c, i) => `<span class="ipp-ch k${i % 5}" data-act="chunk" data-i="${i}" title="${esc(c.pt)}">${esc(c.en)}</span>`).join(' ')}</p>
<p class="ipp-pt">${esc(res.translation)}</p>
${controls(opts)}
<h3>Explicação por partes</h3>
<div class="ipp-scroll"><table class="ipp-tbl"><thead><tr><th>Inglês</th><th>Significado</th>${claude ? '<th>Como soa</th>' : ''}<th><span class="ipp-sr">Ouvir</span></th></tr></thead><tbody>
${res.chunks.map((c, i) => `<tr class="ipp-row k${i % 5}" data-i="${i}"><td class="en">${esc(c.en)}</td><td>${esc(c.pt)}</td>${claude ? `<td class="snd">${esc(c.sound)}</td>` : ''}<td class="act"><button class="ipp-say" data-act="chunk" data-i="${i}" aria-label="Ouvir ${esc(c.en)}">${SPK}</button></td></tr>`).join('')}
</tbody></table></div>
${res.words && res.words.length ? `<h3>Palavras para treinar</h3><ul class="ipp-words">${res.words.map((w, i) => `<li data-w="${i}"><button class="ipp-say" data-act="word" data-i="${i}" aria-label="Ouvir ${esc(w.word)}">${SPK}</button><div><b>${esc(w.word)}</b>${w.ipa ? `<span class="ipa">${esc(w.ipa)}</span>` : ''}${w.base ? `<span class="ipp-mut"> (pronúncia de “${esc(w.base)}”)</span>` : ''}${w.sound ? `<span class="ipp-mut"> · soa “${esc(w.sound)}”</span>` : ''}<div class="ipp-mut">${esc(w.pt)}${w.tip ? ' · ' + esc(w.tip) : ''}</div></div></li>`).join('')}</ul>` : ''}
${res.tip ? `<div class="ipp-tip"><b>Dica:</b> ${esc(res.tip)}</div>` : ''}
<p class="ipp-foot">Tradução: ${claude ? 'Claude' : 'Google Tradutor'} · <a href="${esc(gtLink(res.text))}" target="_blank" rel="noopener">Abrir no Google Tradutor</a></p>`;
      IPP.wire(root, res, opts);
    },

    wire(root, res, opts = {}) {
      const stopBtn = () => root.querySelector('[data-act=stop]');
      const mark = id => {
        root.querySelectorAll('.on').forEach(x => x.classList.remove('on'));
        if (id === 'all') root.querySelector('.ipp-phrase')?.classList.add('on');
        else if (id && id[0] === 'c') root.querySelectorAll(`.ipp-ch[data-i="${id.slice(1)}"],.ipp-row[data-i="${id.slice(1)}"]`).forEach(x => x.classList.add('on'));
        const s = stopBtn(); if (s) s.hidden = id === null;
      };
      root.onclick = e => {
        const b = e.target.closest('[data-act]');
        if (!b || !root.contains(b)) return;
        const act = b.dataset.act, i = +b.dataset.i;
        if (act === 'play') IPP.speak([{ text: res.text, id: 'all' }], mark);
        else if (act === 'parts') IPP.speak(res.chunks.map((c, k) => ({ text: c.en, id: 'c' + k })), mark);
        else if (act === 'chunk') IPP.speak([{ text: res.chunks[i].en, id: 'c' + i }], mark);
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
