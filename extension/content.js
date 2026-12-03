// Painel que aparece em qualquer site: botão "Estudar" ao selecionar texto + explicação da frase.
(() => {
  if (window.__ippContent) return;
  window.__ippContent = true;

  const PANEL_CSS = `
:host{all:initial}
.ipp-bubble{position:fixed;z-index:2147483647;top:0;left:0}
.ipp-bubble button{background:var(--brand);color:var(--brand-ink);border-color:var(--brand);font-weight:600;box-shadow:0 4px 14px rgba(20,30,90,.28);padding:6px 12px 6px 10px;min-height:32px}
.ipp-panel{position:fixed;z-index:2147483647;top:16px;right:16px;width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 32px);display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:14px;box-shadow:0 16px 48px rgba(10,15,40,.22);overflow:hidden}
.ipp-head{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 14px;border-bottom:1px solid var(--line);cursor:move;user-select:none;background:var(--soft)}
.ipp-head b{flex:1;font-size:14px}
.ipp-head button{min-height:30px;padding:5px 10px;font-size:13px}
.ipp-head .ipp-x{width:30px;padding:0;justify-content:center;font-size:18px}
.ipp-body{overflow:auto;padding:14px 16px 16px;overscroll-behavior:contain}
`;

  let host, sh, panel, body, bubble, saveBtn;
  let pending = '', lastText = '', current = null;
  const clean = t => String(t || '').replace(/\s+/g, ' ').trim();
  const inHost = e => host && e.composedPath().includes(host);

  IPP.loadSettings();
  chrome.storage.onChanged.addListener(c => { if (c.settings) Object.assign(IPP.settings, c.settings.newValue || {}); });

  function ensure() {
    if (host) return;
    host = document.createElement('ipp-root');
    host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647';
    sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>${IPP.CSS}${PANEL_CSS}</style>
<div class="ipp ipp-bubble" hidden><button data-act="bubble" title="Estudar esta frase (Alt+Shift+E)">${IPP.SPK}<span>Estudar</span></button></div>
<section class="ipp ipp-panel" hidden role="dialog" aria-label="Inglês por partes">
  <header class="ipp-head"><b>Inglês por partes</b>
    <button data-act="save">Salvar</button>
    <button data-act="practice" title="Abrir na página de estudo para treinar a fala">Praticar</button>
    <button class="ipp-x" data-act="close" aria-label="Fechar">×</button>
  </header>
  <div class="ipp-body"></div>
</section>`;
    document.documentElement.appendChild(host);
    bubble = sh.querySelector('.ipp-bubble');
    panel = sh.querySelector('.ipp-panel');
    body = sh.querySelector('.ipp-body');
    saveBtn = sh.querySelector('[data-act=save]');

    bubble.addEventListener('mousedown', e => e.preventDefault());
    bubble.addEventListener('click', () => open(pending));

    panel.querySelector('.ipp-head').addEventListener('click', async e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.act === 'close') close();
      else if (b.dataset.act === 'practice') chrome.runtime.sendMessage({ type: 'open-study', text: lastText }).catch(() => {});
      else if (b.dataset.act === 'save' && current) {
        try { await IPP.notebook.add(current); setSaved(true); } catch (_) { saveBtn.textContent = 'Erro ao salvar'; }
      }
    });

    // arrastar o painel pelo cabeçalho
    const head = panel.querySelector('.ipp-head');
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      const r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      head.setPointerCapture(e.pointerId);
      const move = ev => {
        panel.style.left = Math.max(0, Math.min(innerWidth - 120, ev.clientX - dx)) + 'px';
        panel.style.top = Math.max(0, Math.min(innerHeight - 60, ev.clientY - dy)) + 'px';
        panel.style.right = 'auto';
      };
      const up = () => { head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up); };
      head.addEventListener('pointermove', move);
      head.addEventListener('pointerup', up);
    });
  }

  function setSaved(on) {
    saveBtn.textContent = on ? 'Salvo ✓' : 'Salvar';
    saveBtn.disabled = !current;
  }

  async function open(text) {
    text = clean(text);
    if (!text) return;
    ensure();
    hideBubble();
    panel.hidden = false;
    lastText = text;
    current = null;
    setSaved(false);
    IPP.renderLoading(body, text);
    try {
      const res = await IPP.analyze(text);
      if (lastText !== text) return;
      current = res;
      IPP.render(body, res);
      setSaved(await IPP.notebook.has(text));
    } catch (e) {
      if (lastText !== text) return;
      IPP.renderError(body, text, e.message, () => open(text));
    }
  }

  function close() {
    IPP.stop();
    if (panel) panel.hidden = true;
    lastText = '';
  }

  function hideBubble() { if (bubble) bubble.hidden = true; }

  document.addEventListener('mouseup', e => {
    if (!IPP.settings.bubble || inHost(e) || e.button !== 0) return;
    setTimeout(() => {
      const sel = getSelection();
      const t = clean(sel && sel.toString());
      if (!t || t.length > 1200 || !/[a-z]{2}/i.test(t)) return hideBubble();
      const r = sel.rangeCount ? sel.getRangeAt(sel.rangeCount - 1).getBoundingClientRect() : null;
      if (!r || (!r.width && !r.height)) return hideBubble();
      ensure();
      pending = t;
      bubble.style.left = Math.max(8, Math.min(innerWidth - 120, r.right - 50)) + 'px';
      bubble.style.top = (r.bottom + 48 > innerHeight ? Math.max(8, r.top - 42) : r.bottom + 8) + 'px';
      bubble.hidden = false;
    }, 10);
  }, true);

  document.addEventListener('mousedown', e => { if (!inHost(e)) hideBubble(); }, true);
  addEventListener('scroll', hideBubble, { passive: true, capture: true });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && panel && !panel.hidden) close();
  });

  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (msg.type === 'open-panel') open(msg.text);
    else if (msg.type === 'study-selection') {
      const t = clean(getSelection().toString());
      if (t) open(t);
      else chrome.runtime.sendMessage({ type: 'open-study', text: '' }).catch(() => {});
    }
    send({ ok: true });
  });
})();
