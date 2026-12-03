(async () => {
  const $ = s => document.querySelector(s);
  const esc = IPP.esc;
  const style = document.createElement('style');
  style.textContent = IPP.CSS;
  document.head.prepend(style);
  await IPP.loadSettings();

  const EXAMPLE = 'The question or instruction you give to ChatGPT is often called a prompt.';
  const resEl = $('#res');
  let current = null, lastText = '';

  // ---------- Estudar uma frase ----------
  const renderOpts = {
    save: true,
    onSave: async (res, btn) => {
      await IPP.notebook.add(res);
      btn.textContent = 'Salvo no caderno ✓';
    },
  };

  async function study(text) {
    text = String(text || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    $('#q').value = text;
    lastText = text;
    current = null;
    setPractice(text);
    IPP.renderLoading(resEl, text);
    try {
      const res = await IPP.analyze(text);
      if (lastText !== text) return;
      showResult(res);
    } catch (e) {
      if (lastText !== text) return;
      IPP.renderError(resEl, text, e.message, () => study(text));
    }
  }

  async function showResult(res) {
    current = res;
    lastText = res.text;
    $('#q').value = res.text;
    IPP.render(resEl, res, renderOpts);
    if (await IPP.notebook.has(res.text)) {
      const b = resEl.querySelector('[data-act=save]');
      if (b) b.textContent = 'Salvo no caderno ✓';
    }
  }

  $('#f').addEventListener('submit', e => { e.preventDefault(); study($('#q').value); });
  $('#q').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); study($('#q').value); } });

  // ---------- Praticar a fala ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, target = [], said = '', micReady = false;
  const norm = w => w.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9']/g, '');
  const toks = s => (s.match(/[A-Za-z0-9’']+/g) || []).map(norm).filter(Boolean);

  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const near = (a, b) => a === b || (a.length > 3 && b.length > 3 && lev(a, b) <= 1);

  // Quais palavras da frase foram reconhecidas, na ordem (maior subsequência comum).
  function match(text) {
    const T = target.map(norm);
    const S = toks(text);
    const Tset = new Set(T);
    for (let j = 0; j < S.length - 1; j++) {
      const m = S[j] + S[j + 1];
      if (Tset.has(m) && !Tset.has(S[j])) S.splice(j, 2, m);
    }
    const n = T.length, m = S.length;
    const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
      L[i][j] = near(T[i], S[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const hits = new Set();
    for (let i = 0, j = 0; i < n && j < m;) {
      if (near(T[i], S[j])) { hits.add(i); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) i++;
      else j++;
    }
    return hits;
  }

  function renderTarget(hits, done) {
    $('#target').innerHTML = target.map((w, i) => `<span data-i="${i}" class="${hits ? (hits.has(i) ? 'hit' : done ? 'miss' : '') : ''}">${esc(w)}</span>`).join(' ');
  }

  function setPractice(text) {
    stopMic();
    target = text.match(/[A-Za-z0-9’']+/g) || [];
    said = '';
    renderTarget(null, false);
    $('#heard').textContent = '';
    $('#score').textContent = '';
  }

  function finish() {
    if (!said) return;
    const hits = match(said);
    renderTarget(hits, true);
    const n = hits.size, t = target.length, pct = t ? Math.round((n / t) * 100) : 0;
    $('#score').textContent = pct >= 90 ? `Excelente! Você acertou ${n} de ${t} palavras.`
      : pct >= 70 ? `Muito bom: ${n} de ${t} palavras. Clique nas palavras em vermelho para ouvir e tente de novo.`
      : `${n} de ${t} palavras. Ouça em “Devagar”, repita junto e tente outra vez.`;
  }

  function stopMic() { if (rec) { try { rec.stop(); } catch (_) {} } }

  const MIC_ERR = {
    'not-allowed': 'O navegador bloqueou o microfone. Clique no ícone do microfone na barra de endereço, escolha Permitir e tente de novo.',
    'service-not-allowed': 'O navegador bloqueou o reconhecimento de voz nesta página.',
    'no-speech': 'Não ouvi nada. Aperte “Falar a frase” e leia em voz alta.',
    'audio-capture': 'Nenhum microfone encontrado.',
    'network': 'O reconhecimento de voz não respondeu. Ele precisa de internet e funciona no Google Chrome e no Microsoft Edge.',
  };

  // Opera e Brave têm o objeto de reconhecimento de voz, mas o serviço não funciona neles.
  const BROWSER = IPP.browser();
  const NO_SPEECH = { opera: 'Opera', brave: 'Brave' };
  if (!SR || NO_SPEECH[BROWSER]) {
    $('#mic').hidden = true;
    $('#micHelp').textContent = `A prática de fala usa o reconhecimento de voz do navegador, que o ${NO_SPEECH[BROWSER] || 'seu navegador'} não oferece. Ela funciona no Google Chrome e no Microsoft Edge. Você ainda pode ouvir a frase e clicar nas palavras abaixo.`;
  }

  $('#mic').addEventListener('click', async () => {
    if (rec) return stopMic();
    if (!target.length) return;
    IPP.stop();
    if (!micReady) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach(t => t.stop());
        micReady = true;
      } catch (_) {
        $('#score').textContent = MIC_ERR['not-allowed'];
        return;
      }
    }
    said = '';
    $('#score').textContent = '';
    $('#heard').textContent = 'Ouvindo…';
    renderTarget(new Set(), false);
    rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 3;
    rec.onresult = e => {
      let fin = '', interim = '';
      for (let k = 0; k < e.results.length; k++) {
        const r = e.results[k];
        if (r.isFinal) {
          let bestAlt = r[0].transcript, bestN = -1;
          for (let a = 0; a < r.length; a++) { const n = match(fin + ' ' + r[a].transcript).size; if (n > bestN) { bestN = n; bestAlt = r[a].transcript; } }
          fin += ' ' + bestAlt;
        } else interim += ' ' + r[0].transcript;
      }
      said = (fin + interim).replace(/\s+/g, ' ').trim();
      $('#heard').textContent = said ? `Você disse: “${said}”` : 'Ouvindo…';
      const hits = match(said);
      renderTarget(hits, false);
      if (hits.size === target.length) stopMic();
    };
    rec.onerror = e => { $('#score').textContent = MIC_ERR[e.error] || `O reconhecimento de voz falhou (${e.error}).`; };
    rec.onend = () => {
      rec = null;
      $('#mic').classList.remove('on');
      $('#mic').textContent = 'Falar a frase';
      if (!said && $('#heard').textContent === 'Ouvindo…') $('#heard').textContent = '';
      finish();
    };
    try {
      rec.start();
      $('#mic').classList.add('on');
      $('#mic').textContent = 'Parar';
    } catch (_) { rec = null; }
  });

  $('#target').addEventListener('click', e => {
    const s = e.target.closest('span[data-i]');
    if (s) IPP.speak([{ text: target[+s.dataset.i] }]);
  });

  // ---------- Caderno ----------
  let deck = [], pos = 0;

  async function renderBook() {
    const all = await IPP.notebook.all();
    const q = $('#search').value.trim().toLowerCase();
    const items = q ? all.filter(x => (x.text + ' ' + x.translation).toLowerCase().includes(q)) : all;
    $('#count').textContent = all.length ? `(${all.length})` : '';
    $('#empty').hidden = all.length > 0;
    $('#search').hidden = all.length < 4;
    $('#review').hidden = all.length === 0;
    $('#list').innerHTML = items.map(x => `<li data-id="${esc(x.id)}"><div><div class="en">${esc(x.text)}</div><div class="pt">${esc(x.translation)}</div></div>
<div class="btns"><button data-b="play" type="button">Ouvir</button><button data-b="study" type="button">Estudar</button><button data-b="del" type="button">Remover</button></div></li>`).join('');
  }

  $('#search').addEventListener('input', renderBook);
  $('#list').addEventListener('click', async e => {
    const b = e.target.closest('button[data-b]');
    if (!b) return;
    const id = b.closest('li').dataset.id;
    const item = (await IPP.notebook.all()).find(x => x.id === id);
    if (!item) return;
    if (b.dataset.b === 'play') IPP.speak([{ text: item.text }]);
    else if (b.dataset.b === 'study') openItem(item);
    else if (b.dataset.b === 'del') {
      if (b.dataset.confirm) { await IPP.notebook.remove(id); return; }
      b.dataset.confirm = '1';
      b.textContent = 'Confirmar';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.confirm; b.textContent = 'Remover'; } }, 3000);
    }
  });

  function openItem(item) {
    setPractice(item.text);
    showResult(item.result);
    scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showCard() {
    const x = deck[pos];
    $('#card').hidden = false;
    $('#cardN').textContent = `Frase ${pos + 1} de ${deck.length}`;
    $('#cardEn').textContent = x.text;
    $('#cardPt').textContent = x.translation;
    $('#cardPt').hidden = true;
    $('#cardShow').hidden = false;
    IPP.speak([{ text: x.text }]);
  }
  $('#review').addEventListener('click', async () => {
    deck = (await IPP.notebook.all()).slice();
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    if (!deck.length) return;
    pos = 0;
    showCard();
  });
  $('#cardPlay').addEventListener('click', () => IPP.speak([{ text: deck[pos].text }]));
  $('#cardShow').addEventListener('click', () => { $('#cardPt').hidden = false; $('#cardShow').hidden = true; });
  $('#cardNext').addEventListener('click', () => { pos = (pos + 1) % deck.length; showCard(); });
  $('#cardStudy').addEventListener('click', () => openItem(deck[pos]));
  $('#cardClose').addEventListener('click', () => { IPP.stop(); $('#card').hidden = true; });

  // ---------- Configurações ----------
  function fillVoices() {
    const vs = IPP.englishVoices(), cur = IPP.voice();
    $('#voice').innerHTML = vs.length
      ? vs.map(v => `<option value="${esc(v.name)}"${cur && v.name === cur.name ? ' selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')
      : '<option value="">Voz padrão do sistema</option>';
  }
  fillVoices();
  if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', fillVoices);
  $('#voice').addEventListener('change', e => IPP.saveSettings({ voiceName: e.target.value }));
  $('#testVoice').addEventListener('click', () => IPP.speak([{ text: EXAMPLE }]));

  $('#bubble').checked = !!IPP.settings.bubble;
  $('#bubble').addEventListener('change', e => IPP.saveSettings({ bubble: e.target.checked }));

  const radios = [...document.querySelectorAll('input[name=engine]')];
  const syncEngine = () => { $('#claudeOpts').hidden = IPP.settings.engine !== 'claude'; };
  radios.forEach(r => {
    r.checked = r.value === IPP.settings.engine;
    r.addEventListener('change', async () => { await IPP.saveSettings({ engine: r.value }); syncEngine(); if (lastText) study(lastText); });
  });
  syncEngine();
  $('#key').value = IPP.settings.apiKey || '';
  $('#key').addEventListener('change', async e => { await IPP.saveSettings({ apiKey: e.target.value.trim() }); if (lastText) study(lastText); });
  $('#model').value = IPP.settings.model || 'claude-opus-5-5';
  $('#model').addEventListener('change', async e => { await IPP.saveSettings({ model: e.target.value }); if (lastText) study(lastText); });
  const SHORTCUTS = { edge: 'edge://extensions/shortcuts', opera: 'opera://extensions/shortcuts' };
  $('#shortcuts').addEventListener('click', async () => {
    try { await chrome.tabs.create({ url: SHORTCUTS[BROWSER] || 'chrome://extensions/shortcuts' }); }
    catch (_) { $('#shortcutHelp').hidden = false; }
  });

  chrome.storage.onChanged.addListener(c => {
    if (c.notebook) renderBook();
    if (c.settings) Object.assign(IPP.settings, c.settings.newValue || {});
  });

  // ---------- Início ----------
  const fromHash = () => { const m = location.hash.match(/^#q=(.*)$/); return m ? decodeURIComponent(m[1]) : ''; };
  addEventListener('hashchange', () => { const t = fromHash(); if (t) study(t); });
  renderBook();
  study(fromHash() || EXAMPLE);
})();
