'use strict';

// Every translation engine the tool knows. `kind`:
//   mt      classic machine translation (line in, line out; no prompt, no context)
//   openai  any OpenAI-compatible chat-completions endpoint
//   anthropic / gemini   native APIs
// `model: null` means there is no safe default: pass --model.
// Default model ids change often; override with --model or "model" in config.json.

const oa = (label, endpoint, model, env, extra = {}) => ({kind: 'openai', label, endpoint, model, env, ...extra});

const PROVIDERS = {
  // ---- free, no key, no setup -------------------------------------------
  gtx: {kind: 'mt', label: 'Google Translate (free, no key)', free: true, fallback: 'edge'},
  edge: {kind: 'mt', label: 'Microsoft Edge Translate (free, no key)', free: true, fallback: 'gtx'},

  // ---- classic MT with a key ---------------------------------------------------
  google: {kind: 'mt', label: 'Google Cloud Translation', env: 'GOOGLE_TRANSLATE_API_KEY'},
  deepl: {kind: 'mt', label: 'DeepL', env: 'DEEPL_API_KEY'},
  azure: {kind: 'mt', label: 'Azure Translator', env: 'AZURE_TRANSLATOR_KEY'},
  'qwen-mt': {kind: 'mt', label: 'Qwen-MT (Alibaba)', env: 'DASHSCOPE_API_KEY', model: 'qwen-mt-flash', endpoint: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions'},

  // ---- LLMs: native APIs ---------------------------------------------------
  anthropic: {kind: 'anthropic', label: 'Claude (Anthropic)', env: 'ANTHROPIC_API_KEY', model: 'claude-sonnet-5-5',
    models: ['claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-opus-5-5', 'claude-fable-5-2']},
  gemini: {kind: 'gemini', label: 'Gemini (Google)', env: 'GEMINI_API_KEY', model: 'gemini-4-hydrogen',
    models: ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon', 'gemini-3.5-flash-lite']},

  // ---- LLMs: OpenAI-compatible --------------------------------------------
  openai: oa('OpenAI (ChatGPT)', 'https://api.openai.com/v1/chat/completions', 'gpt-6-luna', 'OPENAI_API_KEY',
    {models: ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol', 'gpt-6.2-astra']}),
  deepseek: oa('DeepSeek', 'https://api.deepseek.com/chat/completions', 'deepseek-flash', 'DEEPSEEK_API_KEY', {models: ['deepseek-flash', 'deepseek-v4-pro']}),
  mistral: oa('Mistral', 'https://api.mistral.ai/v1/chat/completions', 'mistral-small-latest', 'MISTRAL_API_KEY'),
  grok: oa('Grok (xAI)', 'https://api.x.ai/v1/chat/completions', 'grok-4.7', 'XAI_API_KEY'),
  cohere: oa('Cohere', 'https://api.cohere.ai/compatibility/v1/chat/completions', 'command-a-plus-05-2026', 'COHERE_API_KEY'),
  perplexity: oa('Perplexity', 'https://api.perplexity.ai/chat/completions', null, 'PERPLEXITY_API_KEY'),
  qwen: oa('Qwen (Alibaba)', 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions', 'qwen3.8-flash', 'DASHSCOPE_API_KEY'),
  moonshot: oa('Kimi (Moonshot)', 'https://api.moonshot.cn/v1/chat/completions', 'kimi-k3.1-pro', 'MOONSHOT_API_KEY'),
  doubao: oa('Doubao (Volcengine)', 'https://ark.cn-beijing.volces.com/api/v3/chat/completions', 'doubao-seed-2-1-turbo-260628', 'ARK_API_KEY'),
  mimo: oa('Xiaomi MiMo', 'https://api.xiaomimimo.com/v1/chat/completions', 'mimo-v2.6-flash', 'MIMO_API_KEY'),
  zhipu: oa('Zhipu GLM', 'https://open.bigmodel.cn/api/paas/v4/chat/completions', 'glm-5.3-flash', 'ZHIPU_API_KEY'),
  minimax: oa('MiniMax', 'https://api.minimax.cn/v1/chat/completions', 'MiniMax-M3.1-Flash', 'MINIMAX_API_KEY'),
  stepfun: oa('StepFun', 'https://api.stepfun.com/v1/chat/completions', 'step-3.5-flash', 'STEPFUN_API_KEY'),
  qianfan: oa('Baidu ERNIE (Qianfan)', 'https://qianfan.baidubce.com/v2/chat/completions', 'ernie-5.1', 'QIANFAN_API_KEY'),
  hunyuan: oa('Tencent Hunyuan (TokenHub)', 'https://tokenhub.tencentmaas.com/v1/chat/completions', 'hy4-flash', 'TOKENHUB_API_KEY'),
  yandex: oa('YandexGPT', 'https://llm.api.cloud.yandex.net/v1/chat/completions', 'yandexgpt-5.1', 'YANDEX_API_KEY', {folderEnv: 'YANDEX_FOLDER_ID'}),

  // ---- gateways: one key, many models ---------------------------------------
  openrouter: oa('OpenRouter (has free models)', 'https://openrouter.ai/api/v1/chat/completions', 'nvidia/nemotron-3.5-lightning:free', 'OPENROUTER_API_KEY', {freeTier: true}),
  groq: oa('Groq (free tier)', 'https://api.groq.com/openai/v1/chat/completions', 'openai/gpt-oss-20b', 'GROQ_API_KEY', {freeTier: true}),
  cerebras: oa('Cerebras (free tier)', 'https://api.cerebras.ai/v1/chat/completions', 'gpt-oss-120b', 'CEREBRAS_API_KEY', {freeTier: true}),
  nvidia: oa('Nvidia NIM (free endpoints)', 'https://integrate.api.nvidia.com/v1/chat/completions', 'nvidia/nemotron-3.5-lightning-30b-a3b', 'NVIDIA_API_KEY', {freeTier: true}),
  github: oa('GitHub Models (free tier)', 'https://models.github.ai/inference/chat/completions', null, 'GITHUB_MODELS_TOKEN', {freeTier: true}),
  siliconflow: oa('SiliconFlow', 'https://api.siliconflow.cn/v1/chat/completions', 'deepseek-ai/DeepSeek-V4-Flash', 'SILICONFLOW_API_KEY'),
  opencode: oa('OpenCode Zen', 'https://opencode.ai/zen/v1/chat/completions', 'deepseek-v4.1-flash', 'OPENCODE_API_KEY'),
  atlascloud: oa('Atlas Cloud', 'https://api.atlascloud.ai/v1/chat/completions', null, 'ATLASCLOUD_API_KEY'),
  together: oa('Together AI', 'https://api.together.xyz/v1/chat/completions', null, 'TOGETHER_API_KEY'),
  fireworks: oa('Fireworks AI', 'https://api.fireworks.ai/inference/v1/chat/completions', null, 'FIREWORKS_API_KEY'),
  azureopenai: oa('Azure OpenAI', null, null, 'AZURE_OPENAI_API_KEY', {urlEnv: 'AZURE_OPENAI_URL', needsUrl: true, authHeader: 'api-key'}),

};

// Where to create a key.
const KEY_URLS = {
  anthropic: 'https://console.anthropic.com/settings/keys', openai: 'https://platform.openai.com/api-keys', gemini: 'https://aistudio.google.com/apikey',
  deepseek: 'https://platform.deepseek.com/api_keys', mistral: 'https://console.mistral.ai/api-keys', grok: 'https://console.x.ai',
  openrouter: 'https://openrouter.ai/keys', groq: 'https://console.groq.com/keys', cerebras: 'https://cloud.cerebras.ai', nvidia: 'https://build.nvidia.com',
  github: 'https://github.com/settings/tokens', deepl: 'https://www.deepl.com/your-account/keys',
};
for (const [id, url] of Object.entries(KEY_URLS)) PROVIDERS[id].keyUrl = url;

const ALIASES = {
  claude: 'anthropic', chatgpt: 'openai', gpt: 'openai', google_free: 'gtx', gtxfreeapi: 'gtx', googlefree: 'gtx',
  edgefreeapi: 'edge', bing: 'edge', microsoft: 'azure', xai: 'grok', kimi: 'moonshot',
  glm: 'zhipu', ernie: 'qianfan', tokenhub: 'hunyuan', qwenmt: 'qwen-mt',
};

function resolveId(id) {
  const k = String(id || '').toLowerCase();
  return PROVIDERS[k] ? k : ALIASES[k] || null;
}

module.exports = {PROVIDERS, resolveId};
