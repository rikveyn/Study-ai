/**
 * Каталог провайдеров (порядок = приоритет переключения).
 * Новый провайдер добавляется одной записью здесь (или вызовом ai.register({...}) из любого кода) —
 * остальной код и экран настроек подхватят его автоматически.
 * catalog:true  — провайдер есть в awesome-free-llm-apis; false — добавлен по запросу, проверьте сами.
 * Пустой models[] — список модели подгружаются из GET /models при первой проверке.
 */
window.SYSTEM_PROMPT = 'Ты — точный учебный помощник. Не придумывай факты. Если не уверен — честно сообщи об этом. При вычислениях обязательно перепроверяй результат. Отвечай максимально понятно, последовательно и достоверно.';

window.PROVIDERS = [
  { id: 'groq', name: 'Groq', catalog: true, baseUrl: 'https://api.groq.com/openai/v1',
    keyUrl: 'https://console.groq.com/keys', models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'llama-3.3-70b-versatile'] },
  { id: 'gemini', name: 'Google Gemini', catalog: true, baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyUrl: 'https://aistudio.google.com/app/apikey', models: ['gemini-3.8-flash', 'gemini-3.7-flash'] },
  { id: 'nvidia', name: 'NVIDIA NIM', catalog: true, baseUrl: 'https://integrate.api.nvidia.com/v1',
    keyUrl: 'https://build.nvidia.com/settings/api-keys', models: ['z-ai/glm-5.3-flash', 'moonshotai/kimi-k3.1-pro', 'poolside/laguna-xs-2.1'] },
  { id: 'cloudflare', name: 'Cloudflare Workers AI', catalog: true, baseUrl: 'https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1',
    keyUrl: 'https://dash.cloudflare.com/profile/api-tokens', models: ['@cf/zai-org/glm-5.3', '@cf/deepseek-ai/deepseek-v4.1-flash-1017'] },
  { id: 'cerebras', name: 'Cerebras', catalog: false, baseUrl: 'https://api.cerebras.ai/v1', keyUrl: 'https://cloud.cerebras.ai', models: [] },
  { id: 'deepinfra', name: 'DeepInfra', catalog: false, baseUrl: 'https://api.deepinfra.com/v1/openai', keyUrl: 'https://deepinfra.com/dash/api_keys', models: [] },
  { id: 'sambanova', name: 'SambaNova', catalog: false, baseUrl: 'https://api.sambanova.ai/v1', keyUrl: 'https://cloud.sambanova.ai/apis', models: [] },
  { id: 'llm7', name: 'LLM7.io', catalog: true, keyOptional: true, baseUrl: 'https://api.llm7.io/v1',
    keyUrl: 'https://token.llm7.io', models: ['glm-5.3-flash', 'deepseek-v4-pro'] }
];
