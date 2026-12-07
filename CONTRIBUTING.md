# Contributing

Issues and pull requests are welcome.

1. Fork, then create a branch.
2. `npm test` must pass. It needs no network and no API keys.
3. Add a test for what you change. The pipeline tests in `test/pipeline.test.js` use fake models that misbehave on purpose (skip a line, merge two, refuse, truncate); a new failure mode belongs there.
4. Keep the project dependency-free: Node.js built-ins only.

## Adding a provider

- OpenAI-compatible: one line in `src/providers/registry.js`.
- Anything else: a function in `src/providers/llm.js` (chat) or `src/providers/mt.js` (lines in, lines out), plus its registry entry.

Never log or print API keys, and keep them out of URLs.
