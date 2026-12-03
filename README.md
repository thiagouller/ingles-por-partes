# Inglês por partes

Extensão para o Google Chrome que transforma qualquer frase em inglês numa mini-aula: você seleciona o texto no site, clica em **Estudar** e vê a tradução, a frase dividida em partes com o significado de cada uma, a pronúncia das palavras mais difíceis e o áudio, inteiro, por partes ou devagar. Uma página de estudo complementa com prática de fala corrigida palavra por palavra e um caderno de frases para revisar.

![Painel da extensão aberto sobre uma página de curso](docs/painel.png)

## Por que fiz

Estudando um curso em inglês, eu copiava cada frase para o Google Tradutor para ouvir a pronúncia e depois montava, à mão, uma tabela com o significado de cada pedaço da frase. A extensão automatiza esse processo sem sair da página do curso.

## Funcionalidades

- **Botão "Estudar" ao selecionar um texto** em qualquer site. Também funciona pelo menu do botão direito ou pelo atalho `Alt+Shift+E`.
- **Explicação por partes:** a frase é dividida em blocos de sentido ("The question", "or instruction", "you give"…), cada um com cor própria e tradução.
- **Áudio:** frase inteira ou parte por parte, em três velocidades. Basta clicar em qualquer parte ou palavra para ouvi-la.
- **Palavra por palavra:** enquanto a voz fala, a parte e a palavra que estão sendo pronunciadas ficam destacadas, no texto e na tabela, e a tela acompanha a leitura em textos longos.
- **Palavras para treinar:** transcrição fonética (IPA), significados e, quando existe, a gravação de uma pessoa falando a palavra.
- **Prática de fala:** você lê a frase em voz alta, as palavras reconhecidas ficam verdes, as que faltaram ficam vermelhas e aparece uma nota.
- **Caderno:** frases salvas, busca e modo de revisão em cartões.
- **Modo Claude (opcional):** com uma chave da API Anthropic, a explicação ganha "como soa" para brasileiros (`iz ÓF-en KÓLD`) e dicas de gramática.
- Tema claro e escuro, painel arrastável e layout que funciona em telas estreitas.

| Página de estudo | Tema escuro |
|---|---|
| ![Página de estudo com a frase, a tabela, a prática de fala, o caderno e as configurações](docs/pagina-de-estudo.png) | ![Painel no tema escuro](docs/painel-escuro.png) |

## Como funciona

```mermaid
flowchart LR
  A[Site do curso] -- texto selecionado --> B["content.js<br/>botão e painel<br/>(Shadow DOM)"]
  B -- mensagem analyze --> C["background.js<br/>service worker"]
  S["study.html<br/>página de estudo"] -- mensagem analyze --> C
  C --> D["analyze.js<br/>divide e traduz"]
  D --> E[(Google Tradutor)]
  D --> F[("Dictionary API<br/>IPA e áudio")]
  D -. opcional .-> G[(API do Claude)]
  B --> V["Web Speech API<br/>voz"]
  S --> R["SpeechRecognition<br/>prática de fala"]
  B --> K[("chrome.storage<br/>caderno e configurações")]
  S --> K
```

Decisões técnicas:

- **Sem dependências e sem build:** JavaScript puro, Manifest V3. A pasta `extension/` é carregada direto no Chrome.
- **Painel isolado com Shadow DOM:** o CSS dos sites não afeta o painel, e o painel não afeta os sites.
- **Divisão em partes instantânea, sem IA:** uma heurística com listas de palavras de ligação (preposições, artigos, auxiliares, conjunções) decide onde começa cada bloco, com limite de 4 palavras.
- **Uma requisição para traduzir todas as partes:** os blocos vão juntos, um por linha, e a resposta é separada de volta pelas quebras de linha.
- **Destaque sincronizado com a voz:** quando a voz informa a palavra que está falando (evento `boundary` da Web Speech API), o destaque segue essa informação. Quando não informa, como costuma acontecer com as vozes do Google no Chrome, o tempo de cada palavra é estimado pelo tamanho dela e pelas pausas da pontuação, e a extensão aprende a velocidade real de cada voz medindo quanto cada fala demorou. O texto é falado frase por frase, para o destaque se acertar no começo de cada frase.
- **Correção da fala:** maior subsequência comum (LCS) entre a frase e o que o reconhecimento de voz entendeu, com distância de Levenshtein para tolerar pequenas diferenças ("prompts" × "prompt").
- **Modo Claude com saída estruturada:** a resposta segue um JSON Schema, o que dispensa interpretar texto livre.
- **Código compartilhado:** `core.js` renderiza o resultado, controla a voz e o caderno, e é usado tanto pelo painel quanto pela página de estudo.

## Instalação

1. Baixe este repositório (botão **Code → Download ZIP**) e descompacte.
2. No Chrome, abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta `extension`.
4. Recarregue as abas abertas, selecione uma frase em inglês e clique em **Estudar**.

Dica: em **Configurações**, na página de estudo, escolha a voz "Google US English" (Chrome) ou uma voz "Natural" (Edge).

### Outros navegadores

A mesma pasta `extension` funciona em qualquer navegador baseado no Chromium:

| Navegador | Onde carregar | Observações |
|---|---|---|
| Google Chrome | `chrome://extensions` → Carregar sem compactação | tudo funciona |
| Microsoft Edge | `edge://extensions` → Carregar descompactada | escolhe sozinho as vozes "Natural" da Microsoft, que são as mais naturais |
| Opera | `opera://extensions` → Carregar sem compactação | tudo funciona, menos a prática de fala, porque o Opera não oferece o reconhecimento de voz |
| Brave | `brave://extensions` → Carregar sem compactação | como no Opera |

## Testes

```bash
npm test                     # testes de unidade (Node, sem dependências)
npm install                  # instala o Playwright para os testes de ponta a ponta
npx playwright install chromium
npm run test:e2e             # carrega a extensão num Chromium real, com a rede simulada
npm run screenshots          # roda os testes e atualiza as imagens de docs/
```

Os testes de ponta a ponta selecionam a frase numa página de exemplo, abrem o painel, conferem a tabela, salvam no caderno, abrem a página de estudo, simulam a voz para conferir o destaque palavra por palavra (com e sem o aviso de palavra da voz) e verificam a mensagem de erro quando o tradutor falha, nos temas claro e escuro.

## Estrutura

```
extension/
  manifest.json     configuração da extensão (Manifest V3)
  background.js     service worker: menu do botão direito, atalho, mensagens
  analyze.js        divisão em partes, tradução, pronúncia, modo Claude
  core.js           renderização, voz e caderno (compartilhado)
  content.js        botão "Estudar" e painel nos sites
  study.html/.css/.js  página de estudo, prática de fala, caderno, configurações
tests/
  unit/             testes da análise, da escolha de voz, da detecção de navegador e do destaque palavra por palavra
  e2e/              teste no navegador com Playwright
docs/               capturas de tela
```

## Limitações

- Projeto de **uso pessoal**. A tradução gratuita usa o mesmo endereço do Google Tradutor que o site usa, sem ser uma API oficial. Para um produto, o certo seria usar a Cloud Translation API ou a DeepL API.
- A qualidade da voz depende das vozes instaladas no sistema e no Chrome.
- Com vozes que não informam a palavra falada, o destaque é uma estimativa e pode adiantar ou atrasar um pouco em frases longas.
- A prática de fala usa o reconhecimento de voz do navegador, que precisa de internet e da permissão do microfone, e só funciona no Chrome e no Edge.

## Licença

[MIT](LICENSE)
