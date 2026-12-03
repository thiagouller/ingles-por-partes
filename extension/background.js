importScripts('analyze.js');

const MENU = 'ipp-study';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: MENU, title: 'Estudar em inglês: “%s”', contexts: ['selection'] });
});

function openStudy(text) {
  const url = chrome.runtime.getURL('study.html') + (text ? '#q=' + encodeURIComponent(text) : '');
  chrome.tabs.create({ url });
}

// Manda a mensagem para a aba; se a página ainda não tem o script (aberta antes da instalação), injeta.
async function tellTab(tab, msg) {
  if (!tab || tab.id == null) return false;
  try {
    await chrome.tabs.sendMessage(tab.id, msg);
    return true;
  } catch (_) {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['core.js', 'content.js'] });
      await chrome.tabs.sendMessage(tab.id, msg);
      return true;
    } catch (_) {
      return false;
    }
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU) return;
  const ok = await tellTab(tab, { type: 'open-panel', text: info.selectionText || '' });
  if (!ok) openStudy(info.selectionText || '');
});

chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (cmd !== 'study-selection') return;
  const ok = await tellTab(tab, { type: 'study-selection' });
  if (!ok) openStudy('');
});

chrome.action.onClicked.addListener(() => openStudy(''));

chrome.runtime.onMessage.addListener((msg, _sender, send) => {
  if (msg && msg.type === 'analyze') {
    chrome.storage.local.get('settings')
      .then(({ settings }) => analyze(msg.text, settings || {}))
      .then(result => send({ result }), e => send({ error: String((e && e.message) || e) }));
    return true;
  }
  if (msg && msg.type === 'open-study') {
    openStudy(msg.text || '');
    send({ ok: true });
  }
  return false;
});
