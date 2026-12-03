// Testes da lógica de análise (sem navegador). Rode com: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const a = require('../../extension/analyze.js');

const words = s => (s.match(/[A-Za-z0-9']+/g) || []).join(' ');

test('divide a frase em partes como um professor faria', () => {
  const parts = a.chunkify('The question or instruction you give to ChatGPT is often called a prompt.').map(c => c.en);
  assert.deepEqual(parts, ['The question', 'or instruction', 'you give', 'to ChatGPT', 'is often called', 'a prompt']);
});

test('as partes cobrem todas as palavras, na ordem', () => {
  for (const s of [
    'In this course, you will learn how to write better prompts for large language models.',
    "Don't worry if it doesn't work the first time; just try again with a clearer instruction.",
    'I think that the model can help you summarize long documents in a few seconds.',
  ]) {
    const parts = a.chunkify(s);
    assert.equal(words(parts.map(c => c.en).join(' ')), words(s));
    assert.ok(parts.every(c => c.en.split(' ').length <= 4), 'nenhuma parte passa de 4 palavras');
  }
});

test('escolhe palavras úteis e ignora artigos, preposições e nomes próprios', () => {
  assert.deepEqual(
    a.pickWords('The question or instruction you give to ChatGPT is often called a prompt.'),
    ['question', 'instruction', 'give', 'often', 'called', 'prompt'],
  );
  assert.ok(a.pickWords('a b c d e f g h i j k l m n o p q r s t u v w x y z alpha bravo charlie delta echo foxtrot golf hotel').length <= 6);
});

test('encontra a forma base para buscar a pronúncia', () => {
  assert.deepEqual(a.lemmas('called'), ['call', 'calle']);
  assert.deepEqual(a.lemmas('studies'), ['study']);
  assert.deepEqual(a.lemmas('writing'), ['writ', 'write']);
  assert.deepEqual(a.lemmas('class'), []);
});

test('lê a resposta do Google Tradutor com várias linhas', () => {
  const d = [[['A pergunta\n', 'The question\n'], ['ou instrução', 'or instruction']], null, 'en'];
  assert.equal(a.gtText(d), 'A pergunta\nou instrução');
  assert.equal(a.gtText(null), '');
});

test('modo Google: monta o resultado completo', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    url = String(url);
    const json = o => new Response(JSON.stringify(o), { status: 200 });
    if (url.includes('translate.googleapis.com')) {
      const q = new URL(url).searchParams.get('q');
      if (url.includes('dt=bd')) return json([[['tradução', q]], [['verbo', ['sentido 1', 'sentido 2']]]]);
      const lines = q.split('\n');
      return json([lines.map((l, i) => ['[' + l + ']' + (i < lines.length - 1 ? '\n' : ''), l])]);
    }
    if (url.includes('dictionaryapi.dev')) return json([{ phonetic: '/test/', phonetics: [{ text: '/test/', audio: 'https://x.test/w-us.mp3' }] }]);
    return new Response('', { status: 500 });
  });
  const r = await a.analyze('Practice makes perfect.', { engine: 'google' });
  assert.equal(r.engine, 'google');
  assert.equal(r.translation, '[Practice makes perfect.]');
  assert.deepEqual(r.chunks.map(c => c.pt), ['[Practice makes perfect]']);
  assert.equal(r.words[0].word, 'practice');
  assert.equal(r.words[0].pt, 'tradução, sentido 1, sentido 2');
  assert.equal(r.words[0].ipa, '/test/');
});

test('modo Google: avisa quando o Google limita as consultas', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 429 }));
  await assert.rejects(a.analyze('Rate limited sentence.', {}), /limitou as consultas/);
});

test('modo Claude: pede JSON estruturado e lê a resposta', async (t) => {
  let sent;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    sent = { url: String(url), headers: init.headers, body: JSON.parse(init.body) };
    const out = { translation: 'Olá', chunks: [{ en: 'Hello', pt: 'Olá', sound: 'rê-LOU' }], words: [], tip: 'Dica' };
    return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(out) }] }), { status: 200 });
  });
  const r = await a.analyze('Hello', { engine: 'claude', apiKey: 'sk-test', model: 'claude-opus-5-5' });
  assert.equal(sent.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(sent.body.output_config.format.type, 'json_schema');
  assert.equal(sent.headers['x-api-key'], 'sk-test');
  assert.equal(r.engine, 'claude');
  assert.equal(r.chunks[0].sound, 'rê-LOU');
});

test('modo Claude: mensagem clara para chave inválida', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ error: { message: 'invalid x-api-key' } }), { status: 401 }));
  await assert.rejects(a.analyze('Bad key sentence', { engine: 'claude', apiKey: 'x' }), /chave da API do Claude é inválida/);
});
