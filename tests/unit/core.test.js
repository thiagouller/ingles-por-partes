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

// ---------- Palavra por palavra ----------
const words = s => IPP.tokens(s).map(t => t.w);

test('separa as palavras e guarda a posição de cada uma', () => {
  const text = "Don't stop, GPT-4 is 3.5x faster.";
  assert.deepEqual(words(text), ["don't", 'stop', 'gpt-4', 'is', '3.5x', 'faster']);
  const t = IPP.tokens(text);
  assert.equal(text.slice(t[2].s, t[2].e), 'GPT-4');
  assert.deepEqual(words('It’s fine'), ["it's", 'fine']);
});

test('divide o texto em frases', () => {
  assert.deepEqual(IPP.sentences('When you ask a question, the model answers. It generates text! Done?'),
    ['When you ask a question, the model answers.', 'It generates text!', 'Done?']);
  assert.deepEqual(IPP.sentences('It costs 3.5 dollars. Ok'), ['It costs 3.5 dollars.', 'Ok']);
  assert.deepEqual(IPP.sentences('He said "stop." Then left.'), ['He said "stop."', 'Then left.']);
  assert.deepEqual(IPP.sentences('  '), []);
});

test('sabe a parte de cada palavra', () => {
  const L = IPP.layout([{ en: 'The question' }, { en: 'or instruction' }, { en: 'you give' }]);
  assert.deepEqual(L.start, [0, 2, 4]);
  assert.deepEqual(L.of, [0, 0, 1, 1, 2, 2]);
  assert.deepEqual(L.words, ['the', 'question', 'or', 'instruction', 'you', 'give']);
});

test('liga a palavra falada à palavra das partes, mesmo com diferenças', () => {
  const parts = ['when', 'you', 'ask', 'a', 'question', 'the', 'model'];
  assert.deepEqual(IPP.align(parts, parts), [0, 1, 2, 3, 4, 5, 6]);
  // uma palavra a mais na fala e uma que falta nas partes
  assert.deepEqual(IPP.align(['when', 'you', 'really', 'ask', 'question', 'the', 'model'], parts), [0, 1, null, 2, 4, 5, 6]);
  assert.deepEqual(IPP.align(['x', 'y'], []), [null, null]);
});

test('estima quando cada palavra começa, com pausa na pontuação', () => {
  const plan = (s, cps = 10) => IPP.schedule(s, IPP.tokens(s), cps);
  const a = plan('one two three');
  assert.deepEqual(a.at, [0, 400, 800]);        // "one " = 4 letras = 0,4 s a 10 letras/s
  assert.equal(a.total, 14);
  assert.ok(plan('one, two').at[1] > plan('one two').at[1], 'vírgula faz pausa');
  assert.ok(plan('one. Two').at[1] > plan('one, two').at[1], 'ponto faz pausa maior');
  assert.equal(plan('one two', 20).at[1], 200, 'voz mais rápida, palavras mais cedo');
});

test('aprende a velocidade da voz', () => {
  IPP.cal = {};
  IPP.learn('Google US English|1', 60, 4000);   // 60 letras em 4 s = 15 letras/s
  assert.equal(IPP.cal['Google US English|1'], 15);
  IPP.learn('Google US English|1', 100, 5000);  // 20 letras/s: média ponderada
  assert.equal(IPP.cal['Google US English|1'], 17);
  IPP.learn('x|1', 50, 100);                    // fala curta demais: não conta
  assert.equal(IPP.cal['x|1'], undefined);
  IPP.learn('y|1', 500, 1000);                  // valor absurdo: limitado
  assert.equal(IPP.cal['y|1'], 40);
});
