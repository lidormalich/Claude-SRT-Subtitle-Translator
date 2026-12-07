# Contributing

Issues and pull requests are welcome. If a provider rejects a request, open an issue with the message it printed (without your key).

1. Fork, then create a branch.
2. `npm test` must pass. It needs no network and no API keys.
3. Add a test for what you change. The pipeline tests in `test/pipeline.test.js` use fake models that misbehave on purpose (drop a line, leave one untranslated, refuse, truncate, fail with a server error); a new failure mode belongs there.
4. Keep the project dependency-free: Node.js built-ins only.
5. Keep the docs true: a new option goes in `--help` (in `src/cli.js`) and in the README, and a change people will notice goes under `[Unreleased]` in `CHANGELOG.md`.

See the layout table at the end of the README for where things live.

## The browser page

- Every text on the page lives in `web/i18n.js`, in all six page languages (English, Hebrew, Russian, Arabic, Spanish, French). Add a new text to every language, with the same `{placeholders}`; `test/i18n.test.js` fails otherwise. If you cannot write a language, copy the English and say so in the pull request.
- Hebrew and Arabic are laid out right to left: use `margin-inline-*` and `padding-inline-*` rather than left and right.
- The server listens on 127.0.0.1 only and answers only its own page (the Host and Origin checks in `src/server.js`). Keep it that way: it can read subtitle folders and use the keys on the machine.

## Screenshots

The pictures in `docs/screenshots/` show the page in English only, translating into English, so they read the same for everyone. Take them from a neutral folder: no user name or private path may show.

## Adding a provider

- OpenAI-compatible: one line in `src/providers/registry.js`.
- Anything else: a function in `src/providers/llm.js` (chat) or `src/providers/mt.js` (lines in, lines out), plus its registry entry. If its model list is not at the usual `/models` address, teach `fetchList` in `src/models.js`.
- Optional: where to get a key (`KEY_URLS` in the registry), its name in the public lists (`MODELS_DEV` for models.dev and, for a first-party provider, `VENDOR` for OpenRouter, both in `src/models.js`), a line in `.env.example`.
- If its label has a note in brackets the page does not translate yet, such as "(free tier)", add it to `LABEL_NOTES` in `web/index.html` and its text to `web/i18n.js`.
- Add it to the engine lists in the README and update the count of LLM services at the top of the README and in `package.json`.

Never log or print API keys, and keep them out of URLs.
