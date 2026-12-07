# 🎬 Subtitle Translator

Translate subtitles with Claude, ChatGPT, Gemini, 30+ other LLM APIs, or a free engine that needs no key. Built with Hebrew in mind, works for any language pair.

- **Formats:** `.srt`, `.vtt`, `.ass`/`.ssa`, `.lrc`
- **Timing is never touched:** only dialogue text is sent to the engine; numbering, timestamps, styles and headers stay on your machine and are put back afterwards
- **Zero dependencies:** Node.js 20.3+ and nothing else

![The browser page, first step: choosing the engine that translates](docs/screenshots/engine.png)

## Start

1. Install [Node.js](https://nodejs.org) 20.3 or newer.
2. Download this repository: the green **Code** button, then **Download ZIP** (and unzip it), or `git clone https://github.com/lidormalich/Claude-SRT-Subtitle-Translator.git`.
3. Start it:

| System | How to start |
|---|---|
| Windows | Double-click `start.bat` |
| macOS | Double-click `start.command`. If macOS blocks it, open Terminal in the folder and run `sh start.sh` |
| Linux | `./start.sh` |
| Any system, from a terminal | `npm start` |

It asks whether to work in the browser or here in the terminal, then guides you through the same steps either way. `npm run ui` opens the browser page directly and `npm run cli` stays in the terminal, without asking.

From a terminal you can also skip the questions:

```bash
node bin/srt-translate.js movie.srt --to he                 # free, no key, a few seconds
node bin/srt-translate.js movie.srt --to he -p anthropic    # Claude
node bin/srt-translate.js "D:\Shows\My Show" --to he        # every subtitle in a folder
```

Output lands next to the input as `movie.he.srt`, the naming Plex, Jellyfin, Kodi and VLC pick up automatically. Run `npm link` once if you prefer typing `srt-translate` from anywhere.

## Two ways to work: browser or terminal

Run the tool with no files and it asks first:

```text
How would you like to work? The steps are the same in both.
  1. In the browser (recommended: a page that opens on this computer, easier to use)
  2. Here in the terminal
```

Both take you through the same steps, in the same order, and give the same result:

1. **Engine:** a free one, or an AI model.
2. **API key:** only if the engine needs one and none is set yet.
3. **Model:** the provider's current models with their prices (AI engines only).
4. **Languages:** one or more to translate into.
5. **Files:** a subtitle file or a whole folder.
6. **About the title:** content type, a line about the characters, and where to keep the series notes (AI engines only).
7. **Output:** format, bilingual, right-to-left punctuation fix.
8. **Translate:** progress for every file, then where each translation was saved.

The browser page adds what a terminal cannot: engine cards with their key status, a searchable model list with an estimated cost per film, a folder browser, a preview of each translated file, and a button that opens the folder. It works in light and dark mode, on a narrow window, and with the keyboard alone.

<p>
  <img src="docs/screenshots/model.png" width="49%" alt="Model step: the provider's live model list with the price per million tokens and an estimated cost per film">
  <img src="docs/screenshots/about.png" width="49%" alt="About the title: content type, a line about the characters, and where to keep the series notes">
</p>
<p>
  <img src="docs/screenshots/preview.png" width="49%" alt="Done: three episodes translated to Hebrew and saved next to the originals, with a preview of the first">
  <img src="docs/screenshots/review-dark.png" width="49%" alt="The last step in dark mode: every choice with a link to change it, then Translate">
</p>

On the page you can also drop files instead of choosing a folder; the translations are then downloaded rather than saved next to the originals.

The page is in English, Hebrew, Russian, Arabic, Spanish or French. It opens in your browser's language; the 🌐 menu at the top switches and remembers the choice. Hebrew and Arabic are laid out right to left. The terminal steps are in English.

<img src="docs/screenshots/hebrew.png" width="49%" alt="The first step of the page in Hebrew, laid out right to left, with the language menu at the top">


The page runs on your own computer (`http://localhost:3210`, or the next free port): keep the terminal window open while you use it, and press Ctrl+C there to stop. It answers only its own page, so other websites cannot reach it, because it can read your subtitle folders and use the API keys on your machine. Keys typed on the page can be remembered in that browser; keys in `.env` work for both.

`srt-translate ui` opens the page directly and `srt-translate cli` goes straight to the terminal steps. With `ui`, add `--no-open` to start the page without opening a browser, and `--port <n>` to choose the port. `-y` or a script run with no terminal never asks anything.

## Choosing an engine

| You want | Use | Needs |
|---|---|---|
| Free and instant | `-p gtx` (Google) or `-p edge` (Microsoft). Each is the other's automatic fallback | nothing |
| The most natural dialogue | `-p anthropic`, `-p openai`, `-p gemini` | that provider's API key |
| Good and cheap, whole seasons | `-p deepseek`, or `-p anthropic -m claude-haiku-5-5` | API key |
| One key for many models, some free | `-p openrouter`, `-p groq`, `-p cerebras`, `-p nvidia`, `-p github` | a key from a free account |

`srt-translate --list-providers` prints all of them with the environment variable each key is read from and the default model:

- **Free, no key:** `gtx`, `edge`
- **Machine translation:** `google`, `deepl`, `azure`, `qwen-mt`
- **LLMs:** `anthropic`, `openai`, `gemini`, `deepseek`, `mistral`, `grok`, `cohere`, `perplexity`, `qwen`, `moonshot`, `doubao`, `mimo`, `zhipu`, `minimax`, `stepfun`, `qianfan`, `hunyuan`, `yandex`
- **Gateways:** `openrouter`, `groq`, `cerebras`, `nvidia`, `github`, `siliconflow`, `opencode`, `atlascloud`, `together`, `fireworks`, `azureopenai`

Machine translation is fast and free or cheap but reads flat. An LLM costs per token and understands the scene: who is speaking, to whom, and in what tone. That matters most in languages that mark gender, such as Hebrew.

**Grok and Groq are two different services.** `-p grok` is xAI's Grok: paid, with no standing free API tier at the time of writing (December 2026). `-p groq` is Groq, a fast host for open models with a free tier that needs no credit card and is capped by rate limits. If you are after a free LLM, use `groq`, `openrouter` (pick a model ending in `:free`), `cerebras`, `nvidia`, or a free-tier Gemini key.

Default model names go stale as providers release new ones, so you are asked which model to use (see [Choosing a model](#choosing-a-model)).

### API keys: you have to add one

Only `gtx` and `edge` work with no key. **Every other engine needs its own API key, including the ones with a free tier**: the free tier is free of charge, but you still sign up and create a key. Without it the tool stops and tells you which variable to set and where to get the key.

1. Create a key at the provider:

   | Provider | Variable | Get a key |
   |---|---|---|
   | Claude | `ANTHROPIC_API_KEY` | https://console.anthropic.com/settings/keys |
   | OpenAI (ChatGPT) | `OPENAI_API_KEY` | https://platform.openai.com/api-keys |
   | Gemini | `GEMINI_API_KEY` | https://aistudio.google.com/apikey |
   | DeepSeek | `DEEPSEEK_API_KEY` | https://platform.deepseek.com/api_keys |
   | Grok (xAI) | `XAI_API_KEY` | https://console.x.ai |
   | Groq | `GROQ_API_KEY` | https://console.groq.com/keys |
   | OpenRouter | `OPENROUTER_API_KEY` | https://openrouter.ai/keys |

   `srt-translate --list-providers` shows the variable for every other engine and marks the ones that still need a key.

2. Copy `.env.example` to `.env` (in the folder you run from, or next to the tool) and fill in what you use:

   ```ini
   ANTHROPIC_API_KEY=sk-ant-...
   OPENAI_API_KEY=sk-...
   ```

Keys are read from the environment, then `.env`, then `config.json`. Several keys separated by commas rotate automatically when one runs out of quota. `--api-key` works for a one-off, and the interactive menu and the web page ask for the key when it is missing. `config.json` and `.env` are in `.gitignore`.

For Claude you can also sign in with the Anthropic CLI instead of creating a key: `ant auth login`, then `export ANTHROPIC_AUTH_TOKEN=$(ant auth print-credentials --access-token)`.

### When an engine fails or refuses

```bash
srt-translate movie.srt --to he -p gemini --fallback openrouter,gtx
```

Each batch goes to the first engine; if it errors out, refuses the content, or returns unusable lines, only those lines go to the next one. A wrong key or model name stops the run immediately with the provider's message, and a run in which nothing was translated writes no file.

### Choosing a model

You do not have to know model names. Run with `-p <provider>` and no `-m`, and the tool asks the provider which models it offers right now and lets you pick one, with the price of each:

```text
Which OpenAI (ChatGPT) model?
   1. gpt-6-luna     ~$0.1 in / $0.5 out per 1M tokens  (default)
   2. gpt-6.1-terra  ~$1 in / $5 out per 1M tokens
   ...
Model [1] (a number, or text to search):
```

It then offers to remember the choice for that provider (saved under `"models"` in `config.json`). `--choose-model` asks again, `--list-models -p <provider>` only prints the list, and `-m <name>` skips the question. The web page fills its model box the same way.

The live list needs the provider's key, because that is how a provider says which models your account can use. Without a key you see a short built-in list and a reminder to add one. OpenRouter's list is public and needs no key.

## What makes the LLM translation good

1. **Reads the whole title first.** One request learns the plot, the characters and their gender, and recurring names and terms. That brief goes into every later request, so names are spelled the same from start to finish and verbs agree with the speaker. Skip it with `--no-analyze`.
2. **Translates scene by scene.** Batches are cut where the dialogue pauses, and each one is sent with the lines before it (with their translation) and after it.
3. **Cannot go out of sync.** Every line travels with an id. A line that comes back missing, merged, empty, still in the source language, or in the wrong alphabet is asked for again on its own; the rest of the batch is kept.
4. **Tells you what it could not do.** Lines that stay untranslated or look suspect are listed by number, and the exit code is non-zero.

Help it with what you know:

```bash
srt-translate s01/ --to he -p anthropic --genre series \
  --description "Police drama. Detective Sam Carter is a woman; her partner Riley is a man."
```

### Series notes: one file per series, in its own folder

What the tool learns about a title (character names and their gender, fixed terms, the tone) is kept in `subtitle-glossary.json` inside the folder the subtitles are in. Each series therefore has its own notes, for any target language, and every later episode or run reads them first, so names stay the same across the whole series.

- The first time you translate in a folder you are asked where to keep the notes: this folder, the parent folder (one file shared by all season folders of a show), another folder, or nowhere.
- When notes already exist, in the folder or its parent, you are asked whether to use them, start over, or ignore them for this run.
- The file is plain JSON. Edit it to fix a name once for the whole series; your entries always win over what the model suggests.
- `--glossary <folder or file>` points at notes kept elsewhere, `--no-glossary` turns them off, and `-y` answers every question with its default. When not run in a terminal nothing is asked: existing notes are used, and a folder with several episodes gets its notes file automatically.

## Output options

```bash
srt-translate movie.srt --to he,ru              # several languages in one run
srt-translate movie.srt --to he --bilingual     # movie.he.bilingual.ass, translation + original, styled
srt-translate movie.srt --to he --bilingual --bilingual-format srt
srt-translate movie.vtt --to he --format srt    # convert while translating
srt-translate movie.srt --to he --rtl-marks     # fixes misplaced punctuation on players with weak RTL support
srt-translate movie.srt --extract               # dialogue as plain text, no translation
```

Long lines are re-wrapped to two balanced lines of at most 42 characters (`--max-line-length`, `--no-wrap`). Position tags such as `{\an8}`, italics, dialogue dashes and ♪ are preserved.

## Cost, resuming, checking

```bash
srt-translate season1/ --to he -p anthropic --dry-run    # counts and estimated cost; calls nothing
```

Token use and cost are printed after every file. Prices are looked up automatically, in USD per million tokens:

- **Claude:** built in.
- **Other first-party providers (OpenAI, Gemini, DeepSeek, Mistral, Grok, ...) and OpenRouter:** taken from OpenRouter's public model list, refreshed once a day, no key needed. These are shown with a `~` because they are estimates: OpenRouter's figure is usually the provider's list price, but a provider can bill differently (DeepSeek, for one, charges more at peak hours). Set `SRT_TRANSLATE_OFFLINE=1` to never fetch the list.
- **Other gateways (Groq, Cerebras, Together, ...):** they set their own rates, so cost shows as unknown rather than a guess.

To override any of them, add the real price under `"pricing"` in `config.json`. The token counts are always the provider's own numbers; your provider's dashboard is the final word on what you were billed. On Claude the shared instructions are cached between requests, and reasoning effort defaults to `low`, which is plenty for translation.

Every translated line is saved as it arrives. After Ctrl-C, a rate limit, or a crash, run the same command again and it continues where it stopped. Files whose output already exists, or that are already in the target language, are skipped unless you pass `--force`.

Check or repair any translated file, including ones made by other tools:

```bash
srt-translate validate movie.srt movie.he.srt --to he          # timing drift, missing or untranslated lines, wrong script
srt-translate validate movie.srt movie.he.srt --to he --fix -p anthropic   # re-translate only the bad lines
```

## config.json

```json
{
  "ANTHROPIC_API_KEY": "sk-ant-...",
  "provider": "anthropic",
  "model": "claude-sonnet-5-5",
  "models": {"openai": "gpt-6-luna"},
  "to": "he",
  "genre": "movie",
  "fallback": ["gtx"],
  "pricing": {"my-model": [0.5, 1.5]}
}
```

## Use as a library

```js
const {translateFile, createProvider, loadConfig} = require('./src');

const {env} = loadConfig();
const chain = [createProvider('openai', {env}), createProvider('gtx')];
const result = await translateFile('movie.srt', {to: ['he'], chain, genre: 'movie'});
console.log(result.written, result.reports);
```

`node translator.js` and its `translateFile(apiKey, path, context)` / `translateFolder(...)` exports still work as in v3 (Claude, to Hebrew).

## Upgrading from v3

- Output is `movie.he.srt` instead of `movie.HEBREW.srt`. Old outputs are still recognised and not re-translated.
- The standard / optimized / AUTO modes are gone: choose the model directly with `-p` and `-m`.
- `translator-optimized.js` was removed. It called a model that does not exist and dropped short and repeated subtitles from the output.
- Node.js 20.3 or newer is required.

## Development

```bash
npm test     # 43 tests, no network
```

The tests cover the parsers, encodings, validation, the pipeline against misbehaving fake models, price lookup, series notes, the browser-or-terminal question, and the real command line and browser page's server run end to end against a fake provider on localhost.

### What has been checked against real services

| Checked live (December 2026) | Not checked |
|---|---|
| `gtx` and `edge` translating to Hebrew, Russian and Arabic | Real translations through Claude, OpenAI, Gemini or any other keyed provider: they are tested against a fake server only |
| SRT, VTT, ASS and LRC round trips, bilingual output, conversion, `validate --fix`, Windows-1255 input | The page opening your browser by itself: checked with `--no-open` only |
| OpenRouter's public model and price list | |
| The browser page in Edge: every step, a wrong key flagged on the model step, a real run that saved two episodes, light and dark mode, phone width | |
| Every provider's endpoint answers and rejects an invalid key, except `github`, whose reply to an invalid key was not conclusive | The keyed machine-translation services (DeepL, Google Cloud, Azure) |

If a provider rejects a request, the run stops with the provider's own message; please open an issue with it.

Layout: `src/formats.js` (parse/write), `src/encoding.js`, `src/providers/` (registry and engines), `src/pipeline.js` (batching, context, retries, fallback), `src/validate.js`, `src/translate.js` (files), `src/models.js` (live model lists and prices), `src/series.js` (series notes), `src/cli.js`, `src/server.js` + `web/` (the page, and `web/i18n.js` with its texts in every page language; `test/i18n.test.js` checks that each language has every text with the same placeholders).

To add an OpenAI-compatible provider, add one line to `src/providers/registry.js`.

## Credits and license

The free engines' protocols and much of the provider list were learned from [rockbenben/subtitle-translator](https://github.com/rockbenben/subtitle-translator) (MIT). This project is MIT licensed.
