// Testes das funções puras do core.js (escolha de voz e detecção de navegador).
const test = require('node:test');
const assert = require('node:assert/strict');
require('../../extension/core.js');
const IPP = globalThis.IPP;

const v = (name, lang) => ({ name, lang });
const DAVID = v('Microsoft David - English (United States)', 'en-US');
const ARIA = v('Microsoft Aria Online (Natural) - English (United States)', 'en-US');
const SONIA = v('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB');
const GOOGLE = v('Google US English', 'en-US');
const UK = v('Google UK English Female', 'en-GB');
const PT = v('Google português do Brasil', 'pt-BR');

test('usa a voz escolhida nas configurações', () => {
  assert.equal(IPP.pickVoice([DAVID, ARIA, UK], UK.name), UK);
});

test('no Edge, prefere a voz americana "Natural"', () => {
  assert.equal(IPP.pickVoice([DAVID, SONIA, ARIA], ''), ARIA);
});

test('no Chrome, prefere a voz do Google', () => {
  assert.equal(IPP.pickVoice([DAVID, UK, GOOGLE], ''), GOOGLE);
});

test('sem essas, usa qualquer voz americana, depois qualquer voz em inglês', () => {
  assert.equal(IPP.pickVoice([PT, UK, DAVID], ''), DAVID);
  assert.equal(IPP.pickVoice([PT, UK], ''), UK);
  assert.equal(IPP.pickVoice([PT], ''), null);
  assert.equal(IPP.pickVoice([], ''), null);
});

test('reconhece o navegador', () => {
  const base = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  assert.equal(IPP.browser(base, {}), 'chrome');
  assert.equal(IPP.browser(base + ' Edg/131.0.0.0', {}), 'edge');
  assert.equal(IPP.browser(base + ' OPR/116.0.0.0', {}), 'opera');
  assert.equal(IPP.browser(base, { userAgentData: { brands: [{ brand: 'Opera' }] } }), 'opera');
  assert.equal(IPP.browser(base, { brave: {} }), 'brave');
});
