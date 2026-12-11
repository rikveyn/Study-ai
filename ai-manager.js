/**
 * AIManager — единая точка работы с несколькими OpenAI-совместимыми провайдерами.
 * Хранит провайдеров, проверяет доступность, выбирает лучший доступный и при сбое
 * (ошибка, лимит 429, таймаут 10 с без данных) молча переходит к следующему.
 */
class AIManager {
  /** @param {{system?:string,timeout?:number,cooldown?:number,storeKey?:string}} o */
  constructor(o = {}) {
    this.system = o.system || '';
    this.timeout = o.timeout || 10000;     // макс. пауза без данных, мс
    this.cooldown = o.cooldown || 60000;   // «отдых» провайдера после сбоя, мс
    this.storeKey = o.storeKey || 'sai.providers';
    this.providers = [];
    this.saved = JSON.parse(localStorage.getItem(this.storeKey) || '{}');
  }

  /** Добавляет провайдера; порядок добавления = приоритет. Сохранённые настройки применяются поверх. */
  register(def) {
    this.providers.push({ enabled: true, key: '', models: [], ...def, ...(this.saved[def.id] || {}), until: 0, error: '' });
    return this;
  }
  registerAll(list) { list.forEach(d => this.register(d)); return this; }
  get(id) { return this.providers.find(p => p.id === id); }

  /** Сохраняет ключи/URL/модели локально (localStorage). */
  save() {
    const out = {};
    this.providers.forEach(p => out[p.id] = { key: p.key, baseUrl: p.baseUrl, model: p.model, models: p.models, enabled: p.enabled });
    localStorage.setItem(this.storeKey, JSON.stringify(out));
  }

  /** Провайдер пригоден к запросам: включён, есть ключ и заполнен Base URL. */
  ready(p) { return p.enabled && !p.baseUrl.includes('{') && (p.key || p.keyOptional); }

  /** Очередь попыток: по приоритету, провайдеры «в отдыхе» — в конце. */
  order() {
    const now = Date.now(), r = this.providers.filter(p => this.ready(p));
    return [...r.filter(p => p.until <= now), ...r.filter(p => p.until > now)];
  }

  #url(p, path) { return p.baseUrl.replace(/\/+$/, '') + path; }
  #headers(p) { return { 'Content-Type': 'application/json', ...(p.key ? { Authorization: 'Bearer ' + p.key } : {}) }; }

  async #error(res) {
    let msg = '';
    try { const j = await res.json(); msg = j.error?.message || j.message || ''; } catch { /* тело не JSON */ }
    const e = new Error(`HTTP ${res.status}${msg ? ': ' + msg.slice(0, 120) : ''}`);
    const ra = parseFloat(res.headers.get('retry-after'));
    e.retry = res.status === 429 && ra ? ra * 1000 : 0;
    return e;
  }

  /** Подгружает список моделей провайдера (GET /models). Ошибки не критичны. */
  async fetchModels(p) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), this.timeout);
    try {
      const res = await fetch(this.#url(p, '/models'), { headers: this.#headers(p), signal: ctl.signal });
      if (!res.ok) return p.models;
      const j = await res.json();
      const ids = (j.data || j.models || []).map(x => String(x.id || x.name || '').replace(/^models\//, '')).filter(Boolean);
      if (ids.length) p.models = ids.slice(0, 200);
    } catch { /* оставляем прежний список */ } finally { clearTimeout(t); }
    return p.models;
  }

  /** Проверка подключения: тестовый запрос к модели. @returns {{ok:boolean,ms?:number,error?:string}} */
  async check(id) {
    const p = this.get(id), t0 = performance.now();
    if (!p.key && !p.keyOptional) return { ok: false, error: 'нет API-ключа' };
    if (p.baseUrl.includes('{')) return { ok: false, error: 'укажите account_id в Base URL' };
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), this.timeout);
    try {
      if (!p.models.length) await this.fetchModels(p);
      const model = p.model || p.models[0];
      if (!model) throw new Error('не удалось получить список моделей');
      const res = await fetch(this.#url(p, '/chat/completions'), {
        method: 'POST', headers: this.#headers(p), signal: ctl.signal,
        body: JSON.stringify({ model, max_tokens: 8, messages: [{ role: 'user', content: 'ping' }] })
      });
      if (!res.ok) throw await this.#error(res);
      p.model = model; p.until = 0; p.error = ''; this.save();
      return { ok: true, ms: Math.round(performance.now() - t0) };
    } catch (e) {
      return { ok: false, error: e.name === 'AbortError' ? 'нет ответа за 10 с' : e.message };
    } finally { clearTimeout(t); }
  }

  /**
   * Потоковый ответ с автопереключением.
   * Выдаёт {text} — фрагменты ответа; {reset:true} — сбой посреди ответа, текст нужно начать заново.
   * @param {{role:string,content:string}[]} messages
   * @param {AbortSignal} [signal] отмена пользователем
   */
  async *stream(messages, signal) {
    const queue = this.order();
    if (!queue.length) throw new Error('Нет настроенных провайдеров: добавьте API-ключ в «Настройках».');
    const body = { messages: [{ role: 'system', content: this.system }, ...messages], stream: true, temperature: 0.3 };
    let last = '';
    for (const p of queue) {
      const ctl = new AbortController();
      const stop = () => ctl.abort();
      signal?.addEventListener('abort', stop, { once: true });
      let timer, got = false;
      const arm = () => { clearTimeout(timer); timer = setTimeout(stop, this.timeout); };
      try {
        arm();
        if (!p.model && !p.models.length) await this.fetchModels(p);
        const res = await fetch(this.#url(p, '/chat/completions'), {
          method: 'POST', headers: this.#headers(p), signal: ctl.signal,
          body: JSON.stringify({ ...body, model: p.model || p.models[0] })
        });
        if (!res.ok) throw await this.#error(res);
        const reader = res.body.getReader(), dec = new TextDecoder();
        let buf = '';
        for (;;) {
          const { done, value } = await reader.read();
          arm();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split('\n'); buf = lines.pop();
          for (const l of lines) {
            if (!l.startsWith('data:')) continue;
            const d = l.slice(5).trim();
            if (!d || d === '[DONE]') continue;
            let text; try { text = JSON.parse(d).choices?.[0]?.delta?.content; } catch { continue; }
            if (text) { got = true; yield { text }; }
          }
        }
        if (!got) throw new Error('пустой ответ');
        p.until = 0; p.error = '';
        return;
      } catch (e) {
        if (signal?.aborted) throw e;                       // остановил пользователь
        last = `${p.name}: ${e.name === 'AbortError' ? 'нет ответа за 10 с' : e.message}`;
        p.error = last; p.until = Date.now() + (e.retry || this.cooldown);
        if (got) yield { reset: true };                     // сбой посреди ответа — следующий провайдер начнёт заново
      } finally { clearTimeout(timer); signal?.removeEventListener('abort', stop); }
    }
    throw new Error('Все провайдеры сейчас недоступны. Проверьте ключи и сеть в «Настройках». ' + last);
  }
}
