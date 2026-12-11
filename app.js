/** Study AI — интерфейс: чат, голос, камера, OCR, история, настройки. Логика ИИ — в ai-manager.js. */
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const I = {
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', ocr: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5',
  history: 'M12 7v5l3 2M3 12a9 9 0 1 0 3-6.7M3 4v4h4', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  send: 'M5 12h14M13 6l6 6-6 6', stop: 'M7 7h10v10H7z', plus: 'M12 5v14M5 12h14', down: 'M12 4v11M7 11l5 5 5-5M5 20h14', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'
};
const DEV = `<a class="dev" href="https://t.me/rikveyn" target="_blank" rel="noopener">${ic('M21.5 4.5 2.8 11.7l5.4 2 2 5.6 3.2-3.9 4.9 3.6z')}Разработчик Rikveyn</a>`;
const MODES = [
  ['Объяснить простыми словами', 'Объясни простыми словами, с аналогиями:'], ['Короткий ответ', 'Ответь кратко, в 1–3 предложениях:'],
  ['Подробный ответ', 'Дай подробный ответ с пошаговым объяснением:'], ['Для школы', 'Объясни на уровне школьника, понятно и с примерами:'],
  ['Для университета', 'Ответь на университетском уровне, с терминами и обоснованием:'], ['Решить задачу', 'Реши задачу пошагово и перепроверь результат:'],
  ['Перевести', 'Переведи на русский (если текст уже русский — на английский):'], ['Переписать', 'Перепиши текст яснее и грамотнее, сохранив смысл:'],
  ['Сделать конспект', 'Сделай структурированный конспект:'], ['Подготовить презентацию', 'Подготовь структуру презентации: слайды, заголовки и тезисы к каждому:']
];

/* ---------- Markdown (код, таблицы, списки, заголовки, выделение) ---------- */
function md(src) {
  const blocks = [];
  const s = esc(src).replace(/```[\w-]*\n?([\s\S]*?)```/g, (_, c) => `\0${blocks.push(`<pre><code>${c}</code></pre>`) - 1}\0`);
  const inl = t => t.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
  const row = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  const isRow = l => /^\|.*\|$/.test((l || '').trim()), ul = /^\s*[-*]\s+/, ol = /^\s*\d+[.)]\s+/;
  const L = s.split('\n'), out = [];
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; let m;
    if (isRow(l) && /^\|?[\s:|-]+\|[\s:|-]*$/.test(L[i + 1] || '')) {
      let t = '<table><thead><tr>' + row(l).map(c => `<th>${inl(c)}</th>`).join('') + '</tr></thead><tbody>';
      for (i += 2; isRow(L[i]); i++) t += '<tr>' + row(L[i]).map(c => `<td>${inl(c)}</td>`).join('') + '</tr>';
      i--; out.push(t + '</tbody></table>');
    } else if ((m = l.match(/^(#{1,4})\s+(.*)/))) out.push(`<h${m[1].length + 2}>${inl(m[2])}</h${m[1].length + 2}>`);
    else if (ul.test(l) || ol.test(l)) {
      const re = ul.test(l) ? ul : ol, tag = re === ul ? 'ul' : 'ol'; let li = '';
      for (; re.test(L[i] || ''); i++) li += `<li>${inl(L[i].replace(re, ''))}</li>`;
      i--; out.push(`<${tag}>${li}</${tag}>`);
    } else if (/^\0\d+\0$/.test(l.trim())) out.push(l.trim());
    else if (l.trim()) out.push(`<p>${inl(l)}</p>`);
  }
  return out.join('').replace(/\0(\d+)\0/g, (_, i) => blocks[i]);
}

/* ---------- Состояние ---------- */
const LS = k => JSON.parse(localStorage.getItem(k) || 'null');
const S = { chats: LS('sai.chats') || [], cur: null, mode: null, view: 'chat' };
const ai = new AIManager({ system: SYSTEM_PROMPT }).registerAll(PROVIDERS);
const save = () => localStorage.setItem('sai.chats', JSON.stringify(S.chats.filter(c => c.msgs.length)));
const chat = () => {
  let c = S.chats.find(x => x.id === S.cur);
  if (!c) { c = { id: String(Date.now()), title: 'Новый чат', msgs: [] }; S.chats.unshift(c); S.cur = c.id; }
  return c;
};
let busy = false, ctl, stream, rec;

/* ---------- Запрос к ИИ ---------- */
/** Добавляет сообщение пользователя и запрашивает ответ. out — элемент для показа ответа вне чата. */
async function ask(content, { label, out } = {}) {
  if (busy) return;
  const c = chat();
  c.msgs.push({ role: 'user', content, label });
  if (c.title === 'Новый чат') c.title = (label || content).slice(0, 40);
  return gen(out);
}
async function gen(out) {
  busy = true; ctl = new AbortController();
  const c = chat(), m = { role: 'assistant', content: '' }; c.msgs.push(m);
  if (S.view === 'chat' && !out) drawMsgs();
  syncBtn();
  const show = fin => {
    if (out) out.innerHTML = md(m.content || '…');
    else if (S.view === 'chat') { const b = $('#msgs')?.lastElementChild; if (b) { paint(b, m, true, fin); b.scrollIntoView({ block: 'end' }); } }
  };
  try {
    const hist = c.msgs.slice(0, -1).slice(-20).map(({ role, content }) => ({ role, content }));
    for await (const ev of ai.stream(hist, ctl.signal)) { if (ev.reset) m.content = ''; else m.content += ev.text; show(false); }
  } catch (e) {
    if (e.name !== 'AbortError') { m.content = (m.content ? m.content + '\n\n' : '') + '⚠️ ' + e.message; }
  }
  if (!m.content) c.msgs.pop();
  busy = false; save(); syncBtn(); show(true);
}
const syncBtn = () => { const b = $('#snd'); if (b) b.innerHTML = ic(busy ? I.stop : I.send); };

/* ---------- Чат ---------- */
function paint(d, m, last, fin = true) {
  const acts = m.role === 'assistant' && m.content && fin
    ? `<div class="acts"><button data-a="copy">Копировать</button>${last ? '<button data-a="redo">Повторить</button>' : ''}</div>` : '';
  d.innerHTML = `<div class="body ${m.role === 'assistant' ? 'md' : ''}">${m.role === 'user' ? esc(m.label || m.content).replace(/\n/g, '<br>') : md(m.content || '…')}</div>` + acts;
}
function drawMsgs() {
  const box = $('#msgs'); if (!box) return;
  const ms = chat().msgs;
  if (!ms.length) { box.innerHTML = '<p class="empty">Задайте вопрос, сфотографируйте задачу или продиктуйте её голосом.</p>'; return; }
  box.replaceChildren(...ms.map((m, i) => { const d = document.createElement('div'); d.className = 'msg ' + m.role; paint(d, m, i === ms.length - 1); return d; }));
  box.scrollTop = box.scrollHeight;
}
function submit() {
  if (busy) { ctl.abort(); return; }
  const v = $('#inp').value.trim(); if (!v) return;
  const m = S.mode != null ? MODES[S.mode] : null;
  $('#inp').value = ''; S.mode = null; $$('.chip.on').forEach(c => c.classList.remove('on'));
  ask(m ? `${m[1]}\n\n${v}` : v, { label: m ? `${m[0]}: ${v}` : undefined });
}
function exportChat(c) {
  const t = c.msgs.map(m => `## ${m.role === 'user' ? 'Вы' : 'Study AI'}\n\n${m.label || m.content}`).join('\n\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`# ${c.title}\n\n${t}`], { type: 'text/markdown' }));
  a.download = c.title.replace(/[^\wа-яё -]/gi, '_') + '.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- OCR (Tesseract.js подгружается при первом использовании) ---------- */
let tessReady;
const loadTess = () => tessReady ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  s.onload = ok; s.onerror = () => { tessReady = null; no(new Error('не удалось загрузить OCR-модуль (нужен интернет)')); }; document.head.append(s);
});
async function ocr(src, status) {
  status('Загружаю OCR…'); await loadTess();
  const r = await Tesseract.recognize(src, 'rus+eng', { logger: m => m.progress != null && status(`Распознаю… ${Math.round(m.progress * 100)}%`) });
  return r.data.text.trim();
}
const ocrPrompt = t => `Ниже текст, распознанный с фото (OCR, возможны ошибки). Если это задание или вопрос — реши/ответь; если конспект или статья — кратко объясни суть.\n\n${t}`;
async function ocrAndAsk(src, st, out) {
  try {
    const t = await ocr(src, x => st.textContent = x);
    if (!t) { st.textContent = 'Текст не найден — попробуйте снять ближе и при хорошем свете.'; return; }
    st.textContent = 'Распознано: ' + t.slice(0, 100) + (t.length > 100 ? '…' : '');
    ask(ocrPrompt(t), { label: '📷 ' + t.slice(0, 120), out });
  } catch (e) { st.textContent = '⚠️ ' + e.message; }
}

/* ---------- Голос: вопрос → сразу ИИ; ответ только текстом, без озвучивания ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const QW = /^(кто|что|как|почему|зачем|где|куда|откуда|когда|сколько|какой|какая|какое|какие|каков|чей|чем|чему|разве|неужели|можно|объясни|расскажи|скажи|реши|посчитай|вычисли|переведи|найди|what|why|how|who|when|where|which|is|are|can|does|do)(\s|$)/i;
const isQuestion = t => /\?\s*$/.test(t) || QW.test(t.trim()) || /(^|\s)ли(\s|$|[?,])/i.test(t);

/* ---------- Экраны ---------- */
const VIEWS = {
  chat: { t: 'Чат', draw(el) {
    el.innerHTML = `<header><div class="ttl"><h1>Study AI</h1>${DEV}</div><div><button class="ghost" id="exp">${ic(I.down)}</button><button class="ghost" id="new">${ic(I.plus)}</button></div></header>
      <div class="msgs" id="msgs"></div>
      <div class="chips">${MODES.map((m, i) => `<button class="chip${S.mode === i ? ' on' : ''}" data-i="${i}">${m[0]}</button>`).join('')}</div>
      <div class="bar"><textarea id="inp" rows="1" placeholder="Задайте вопрос…"></textarea><button class="send" id="snd"></button></div>`;
    drawMsgs(); syncBtn();
    $('#snd').onclick = submit;
    $('#inp').oninput = e => { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; };
    $('#inp').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(hover:hover)').matches) { e.preventDefault(); submit(); } };
    $('#new').onclick = () => { S.cur = null; go('chat'); };
    $('#exp').onclick = () => { const c = chat(); c.msgs.length && exportChat(c); };
    $('.chips', el).onclick = e => {
      const b = e.target.closest('.chip'); if (!b) return;
      S.mode = S.mode == b.dataset.i ? null : +b.dataset.i;
      $$('.chip', el).forEach(x => x.classList.toggle('on', +x.dataset.i === S.mode));
      if (S.mode != null && $('#inp').value.trim()) submit();
    };
    $('#msgs').onclick = e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const c = chat(), i = [...$('#msgs').children].indexOf(b.closest('.msg')), m = c.msgs[i];
      if (b.dataset.a === 'copy') { navigator.clipboard?.writeText(m.content); b.textContent = 'Скопировано'; }
      else if (!busy) { c.msgs.splice(i); gen(); }
    };
  } },
  voice: { t: 'Голос', draw(el) {
    el.innerHTML = `<header><h1>Голос</h1></header><div class="center"><button class="mic" id="mic">${ic(I.mic)}</button>
      <p class="mu" id="vst">Нажмите и задайте вопрос</p><div class="glass answer" id="vtx" style="min-height:0"></div><div id="vact"></div><div class="glass answer md" id="vout"></div></div>`;
    const st = t => $('#vst').textContent = t;
    if (!SR) { st('Распознавание речи не поддерживается этим браузером. Откройте приложение в Chrome или Safari.'); return; }
    const r = rec = new SR(); r.lang = 'ru-RU'; r.interimResults = true; let on = false;
    $('#mic').onclick = () => { if (on) r.stop(); else { $('#vtx').textContent = $('#vout').innerHTML = $('#vact').innerHTML = ''; r.start(); } };
    r.onstart = () => { on = true; $('#mic').classList.add('on'); st('Слушаю…'); };
    r.onresult = e => { $('#vtx').textContent = [...e.results].map(x => x[0].transcript).join(' '); };
    r.onerror = e => st(e.error === 'not-allowed' ? 'Нет доступа к микрофону' : 'Ошибка распознавания: ' + e.error);
    r.onend = () => {
      on = false; $('#mic').classList.remove('on');
      const t = $('#vtx').textContent.trim(); if (!t) return;
      const go = () => { $('#vact').innerHTML = ''; st('Думаю…'); ask(t, { out: $('#vout') }).then(() => st('Готово. Нажмите, чтобы спросить ещё')); };
      if (isQuestion(t)) go();
      else { st('Это утверждение — отправить ИИ?'); $('#vact').innerHTML = '<button class="btn">Отправить</button>'; $('#vact .btn').onclick = go; }
    };
  } },
  camera: { t: 'Камера', draw(el) {
    el.innerHTML = `<header><h1>Камера</h1></header><div class="cam glass"><video id="vid" autoplay playsinline muted></video></div>
      <div class="center"><button class="mic" id="shot" style="width:72px;height:72px">${ic(I.camera)}</button><p class="mu" id="cst">Наведите на текст и нажмите кнопку</p><div class="glass answer md" id="cout"></div></div>`;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: { ideal: 'environment' } } })
      .then(s => { stream = s; $('#vid').srcObject = s; }).catch(e => $('#cst').textContent = 'Нет доступа к камере: ' + e.message);
    $('#shot').onclick = () => {
      const v = $('#vid'); if (!v.videoWidth || busy) return;
      const cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext('2d').drawImage(v, 0, 0);
      ocrAndAsk(cv, $('#cst'), $('#cout'));
    };
  } },
  ocr: { t: 'OCR', draw(el) {
    el.innerHTML = `<header><h1>Распознавание текста</h1></header>
      <div class="row" style="margin-bottom:10px"><label class="btn">Сделать фото<input type="file" accept="image/*" capture="environment" hidden></label>
      <label class="btn">Из галереи<input type="file" accept="image/*" hidden></label></div>
      <img id="pv" alt="" style="max-width:100%;max-height:30vh;border-radius:14px;display:none;margin-bottom:10px;align-self:flex-start">
      <p class="mu" id="ost">Выберите изображение с текстом</p>
      <textarea id="otx" rows="6" placeholder="Здесь появится распознанный текст — его можно поправить"></textarea>
      <div class="row" style="margin:10px 0"><button class="btn" id="osend">Отправить ИИ</button></div><div class="glass answer md" id="oout"></div>`;
    $$('input[type=file]', el).forEach(i => i.onchange = async () => {
      const f = i.files[0]; if (!f) return;
      $('#pv').src = URL.createObjectURL(f); $('#pv').style.display = 'block';
      try { const t = await ocr(f, x => $('#ost').textContent = x); $('#otx').value = t; $('#ost').textContent = t ? 'Готово — проверьте текст и отправьте' : 'Текст не найден'; }
      catch (e) { $('#ost').textContent = '⚠️ ' + e.message; }
    });
    $('#osend').onclick = () => { const t = $('#otx').value.trim(); if (t) ask(ocrPrompt(t), { label: '📷 ' + t.slice(0, 120), out: $('#oout') }); };
  } },
  history: { t: 'История', draw(el) {
    el.innerHTML = `<header><h1>История</h1></header><input class="field" id="q" type="search" placeholder="Поиск по всем чатам"><div id="list"></div>`;
    const draw = () => {
      const q = $('#q').value.toLowerCase();
      const items = S.chats.filter(c => c.msgs.length && (!q || c.title.toLowerCase().includes(q) || c.msgs.some(m => m.content.toLowerCase().includes(q))));
      $('#list').innerHTML = items.length ? items.map(c => `<div class="glass item" data-id="${c.id}"><div class="grow"><b>${esc(c.title)}</b><small>${new Date(+c.id).toLocaleString('ru')} · ${c.msgs.length} сообщ.</small></div>
        <button class="ghost" data-x="exp">${ic(I.down)}</button><button class="ghost" data-x="del">${ic(I.trash)}</button></div>`).join('') : '<p class="empty">Ничего не найдено</p>';
    };
    draw(); $('#q').oninput = draw;
    $('#list').onclick = e => {
      const it = e.target.closest('.item'); if (!it) return;
      const c = S.chats.find(x => x.id === it.dataset.id), x = e.target.closest('[data-x]')?.dataset.x;
      if (x === 'exp') exportChat(c);
      else if (x === 'del') { S.chats = S.chats.filter(y => y !== c); if (S.cur === c.id) S.cur = null; save(); draw(); }
      else { S.cur = c.id; go('chat'); }
    };
  } },
  settings: { t: 'Настройки', draw(el) {
    const opts = p => p.models.map(m => `<option value="${esc(m)}">`).join('');
    el.innerHTML = `<header><h1>Настройки</h1></header><p class="mu" style="margin-bottom:12px">Ключи хранятся только на этом устройстве. Порядок карточек — приоритет: при сбое приложение само переходит к следующему.</p>` +
      ai.providers.map(p => `<div class="glass card" data-id="${p.id}"><div class="row"><b>${esc(p.name)}</b>${p.catalog ? '' : '<span class="tag">вне каталога</span>'}
        <label class="sw"><input type="checkbox" data-f="enabled" ${p.enabled ? 'checked' : ''}><i></i></label></div>
        <label>API Key<input type="password" data-f="key" value="${esc(p.key)}" autocomplete="off" placeholder="${p.keyOptional ? 'необязательно' : 'вставьте ключ'}"></label>
        <label>Base URL<input data-f="baseUrl" value="${esc(p.baseUrl)}" autocapitalize="off"></label>
        <label>Модель<input data-f="model" list="m-${p.id}" value="${esc(p.model || '')}" placeholder="${p.models[0] || 'загрузится при проверке'}" autocapitalize="off"><datalist id="m-${p.id}">${opts(p)}</datalist></label>
        <div class="row"><button class="btn" data-check>Проверить</button><span class="st"></span><a href="${p.keyUrl}" target="_blank" rel="noopener">Получить ключ</a></div></div>`).join('') + `<div style="margin:4px 0 14px">${DEV}</div>`;
    el.onchange = e => {
      const f = e.target.dataset.f; if (!f) return;
      ai.get(e.target.closest('[data-id]').dataset.id)[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim(); ai.save();
    };
    el.onclick = async e => {
      const b = e.target.closest('[data-check]'); if (!b) return;
      const card = b.closest('[data-id]'), st = $('.st', card), p = ai.get(card.dataset.id);
      st.className = 'st'; st.textContent = 'Проверяю…'; b.disabled = true;
      const r = await ai.check(p.id); b.disabled = false;
      st.textContent = r.ok ? `✓ работает, ${r.ms} мс` : '✗ ' + r.error; st.className = 'st ' + (r.ok ? 'ok' : 'bad');
      $('datalist', card).innerHTML = opts(p); $('[data-f=model]', card).value = p.model || '';
    };
  } }
};

/* ---------- Навигация ---------- */
function go(v) {
  stream?.getTracks().forEach(t => t.stop()); stream = null; try { rec?.abort(); } catch { } rec = null;
  S.view = v;
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  const el = $('#app'); el.innerHTML = '<section class="view"></section>';
  VIEWS[v].draw($('.view', el));
}
$('#nav').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button data-v="${k}">${ic(I[k])}${v.t}</button>`).join('');
$('#nav').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
go('chat');

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
