
/* Цели Яндекс Метрики. Счётчик для serttech.ru ещё не создан (METRIKA_ID = null) — тогда
   просто ничего не делаем. События: lead (заявка), phone (звонок), telegram. */
const METRIKA_ID = null;
const metrikaGoal = (name) => {
  if (typeof window.ym !== 'function') return;
  try { window.ym(METRIKA_ID, 'reachGoal', name); } catch (e) { /* счётчик ещё не загрузился */ }
};
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="tel:"], a[href*="t.me"], a[href*="wa.me"]');
  if (!link) return;
  metrikaGoal(link.getAttribute('href').startsWith('tel:') ? 'phone' : 'telegram');
});
/* Общий скрипт всех вариантов: класс js, reveal по скроллу, «тихий» скролл
   на точном указателе и единая функция прогресса для скролл-механик.
   Здесь нет ничего, что варианты не могут менять: механика у каждого своя. */

document.documentElement.classList.add('js');

/* Прогресс скролл-механик. Параметр ?t= замораживает кадр — без него
   скролл-механику невозможно снять на скриншот и проверить. */
const FROZEN = new URLSearchParams(location.search).get('t');
const progress = (p) => (FROZEN === null ? p : Math.min(1, Math.max(0, +FROZEN)));

/* Reveal on scroll: строго по элементам, никогда на section целиком. */
const STATIC = new URLSearchParams(location.search).has('static');
const targets = [...document.querySelectorAll('.reveal, .reveal-scale')];

if (STATIC || !('IntersectionObserver' in window)) {
  targets.forEach((el) => el.classList.add('vis'));
} else {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('vis');
      io.unobserve(e.target);
    }
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

  const inGroup = new Set();
  document.querySelectorAll('[data-xscroll]').forEach((group) => {
    const kids = [...group.querySelectorAll('.reveal, .reveal-scale')];
    kids.forEach((k) => inGroup.add(k));
    const gio = new IntersectionObserver((es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        kids.forEach((k) => k.classList.add('vis'));
        gio.disconnect();
      }
    }, { threshold: 0.05, rootMargin: '0px 0px -10% 0px' });
    gio.observe(group);
  });

  targets.forEach((el) => { if (!inGroup.has(el)) io.observe(el); });
}

/* Колесо, тач и клавиатура остаются нативными: браузер прокручивает страницу
   сам. Раньше здесь был свой lerp на колесе — на Windows он давал «торможение»,
   потому что каждое колесо перехватывалось и догонялось кадром. Плавно двигаемся
   только по якорям: это единственный случай, где нужен контроль. */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  if (a.hasAttribute('data-quick-lead')) return; /* это кнопка окна, не якорь */
  a.addEventListener('click', (e) => {
    const el = document.querySelector(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', a.getAttribute('href'));
    el.querySelector('input, button, a')?.focus({ preventScroll: true });
  });
});

/* Маска телефона: поле с data-mask="tel" принимает только цифры и само
   расставляет разделители — так номер приходит в заявку целиком, без
   «плюс семь скобка» в разных написаниях. Восьмёрку в начале переводим в +7. */
const telDigits = (value) => {
  let d = value.replace(/\D/g, '');
  if (d.startsWith('8')) d = '7' + d.slice(1);
  if (d && !d.startsWith('7')) d = '7' + d;
  return d.slice(0, 11);
};
const telFormat = (d) => {
  if (!d) return '';
  let out = '+7';
  if (d.length > 1) out += ' (' + d.slice(1, 4);
  if (d.length >= 5) out += ') ' + d.slice(4, 7);
  if (d.length >= 8) out += '-' + d.slice(7, 9);
  if (d.length >= 10) out += '-' + d.slice(9, 11);
  return out;
};
const bindTel = (input) => {
  input.addEventListener('input', () => { input.value = telFormat(telDigits(input.value)); });
  input.addEventListener('blur', () => {
    if (input.value && input.value.replace(/\D/g, '').length < 11) return;
    input.value = telFormat(telDigits(input.value));
  });
};
document.querySelectorAll('[data-mask="tel"]').forEach(bindTel);

/* Форма: сначала пробуем отправить на настроенный адрес, при неудаче честно
   показываем запасной путь — заявку можно скопировать и отправить вручную. */
const bindLeadForm = (form) => {
  const status = form.querySelector('[data-status]');
  const fallback = form.querySelector('[data-fallback]');
  const out = form.querySelector('[data-fallback-text]');

  const compose = () => {
    const d = new FormData(form);
    const names = {
      phone: 'Телефон', email: 'E-mail', name: 'Имя', contact: 'Связь',
      item: 'Продукция', product: 'Продукция', comment: 'Комментарий',
      service: 'Услуга', source: 'Источник',
    };
    const lines = ['Заявка с сайта центра сертификации'];
    d.forEach((value, key) => {
      if (key === 'consent') return;
      const text = String(value).trim();
      if (!text) return;
      lines.push((names[key] || key) + ': ' + text);
    });
    lines.push('Политика: ' + location.pathname);
    return lines.join('\n');
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const endpoint = form.dataset.leadForm;
    const tel = form.querySelector('[data-mask="tel"]');
    if (tel && tel.value && tel.value.replace(/\D/g, '').length < 11) {
      status.textContent = 'Проверьте телефон: нужен номер целиком, 11 цифр.';
      tel.focus();
      return;
    }
    /* Согласие проверяем сами: у формы стоит novalidate, встроенная проверка
       браузера выключена, а согласие — условие приёма заявки. */
    const consent = form.querySelector('input[name="consent"]');
    if (consent && !consent.checked) {
      status.textContent = 'Поставьте галочку согласия на обработку персональных данных.';
      consent.focus();
      return;
    }
    status.textContent = 'Отправляем…';
    if (endpoint) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        if (!res.ok) throw new Error(String(res.status));
        status.textContent = 'Заявка отправлена. Специалист свяжется с вами.';
        form.reset();
        form.dispatchEvent(new Event('lead-sent'));
        metrikaGoal('lead');
        return;
      } catch (err) {
        status.textContent = '';
      }
    }
    /* Запасной путь: адрес приёма не настроен или запрос не прошёл. Говорим
       прямо, что делать, — «Отправляем…» навсегда выглядит как поломка. */
    status.textContent = 'Заявка готова — отправьте её в удобный канал.';
    out.value = compose();
    fallback.hidden = false;
    fallback.querySelector('textarea')?.focus();
  });

  form.querySelector('[data-copy]')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(out.value);
      status.textContent = 'Заявка скопирована — отправьте её в удобный канал.';
    } catch (err) {
      out.select();
      status.textContent = 'Скопируйте текст из поля вручную.';
    }
  });
};

document.querySelectorAll('[data-lead-form]').forEach(bindLeadForm);

/* ── Быстрая заявка по кнопке «Задать вопрос» ─────────────────────────────
   Кнопка не уводит к большой форме на первом экране: у человека с вопросом нет
   ни времени, ни желания заполнять три поля. Открывается окно с одним полем —
   телефоном. Окно нативное <dialog>: держит фокус, закрывается по Esc и по
   клику мимо. Без JS кнопка остаётся обычной ссылкой на форму. */
let quickDialog = null;

const buildQuick = () => {
  const d = document.createElement('dialog');
  d.className = 'quick';
  d.setAttribute('aria-labelledby', 'quick-title');
  d.innerHTML = `
    <div class="quick__box">
      <button class="quick__close" type="button" data-quick-close aria-label="Закрыть окно">✕</button>
      <p class="quick__eyebrow">Быстрая заявка</p>
      <h2 id="quick-title">Оставьте телефон — перезвоним</h2>
      <p class="quick__sub">Ответим на вопрос и скажем, какой документ нужен вашему товару.</p>
      <form data-lead-form="" novalidate>
        <input type="hidden" name="source" value="Кнопка «Задать вопрос»">
        <label class="sr-only" for="quick-phone">Телефон</label>
        <input id="quick-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__" data-mask="tel" required>
        <button class="btn btn--primary" type="submit">Жду звонка</button>
        <span data-status role="status" aria-live="polite"></span>
        <p class="quick__note">Нажимая кнопку, вы соглашаетесь с <a href="../legal/privacy.html">политикой конфиденциальности</a>. Свяжемся за 15 минут в рабочее время.</p>
        <div data-fallback hidden>
          <p class="quick__note">Отправьте номер в удобный канал: <a href="tel:+79856689000">+7 985 668-90-00</a> или <a href="https://t.me/nikolay_hml">@nikolay_hml</a>.</p>
          <textarea data-fallback-text readonly aria-label="Текст заявки"></textarea>
          <button class="btn btn--ghost" type="button" data-copy>Скопировать</button>
        </div>
      </form>
    </div>`;
  document.body.append(d);

  bindTel(d.querySelector('input[data-mask="tel"]'));
  const form = d.querySelector('form');
  bindLeadForm(form);
  /* Успешная отправка: показываем подтверждение и закрываем окно сами —
     второй раз нажимать «Жду звонка» человек не должен. */
  form.addEventListener('lead-sent', () => setTimeout(() => d.close(), 1800));
  d.querySelector('[data-quick-close]').addEventListener('click', () => d.close());
  /* Затемнение — это сам <dialog>: содержимое лежит внутри .quick__box. */
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => document.documentElement.classList.remove('quick-open'));
  return d;
};

const openQuick = () => {
  quickDialog = quickDialog || buildQuick();
  document.documentElement.classList.add('quick-open');
  if (typeof quickDialog.showModal === 'function') quickDialog.showModal();
  else quickDialog.setAttribute('open', '');
  requestAnimationFrame(() => quickDialog.querySelector('input[data-mask="tel"]').focus({ preventScroll: true }));
};

/* Кнопка «Задать вопрос» помечена data-quick-lead. Без атрибута ссылка ведёт
   к форме, как раньше: поведение менять не обязательно всем страницам сразу. */
document.querySelectorAll('[data-quick-lead]').forEach((el) => {
  el.addEventListener('click', (e) => { e.preventDefault(); openQuick(); });
});

export { progress };
