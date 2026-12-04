/* serttech.ru — поведение: reveal, мобильное меню, плавный скролл, квиз, формы.
   Философия: контент видим без JS; всё скрытое — только под html.js. */

(function () {
  'use strict';
  var STATIC = new URLSearchParams(location.search).has('static');
  var rm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- reveal ---------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add('vis');
      io.unobserve(en.target);
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.reveal, .reveal-scale, .kin').forEach(function (el) {
    if (STATIC) el.classList.add('vis'); else io.observe(el);
  });

  /* ---------- плавный скролл: lerp, только колесо, уважая reduced motion ---------- */
  if (!rm.matches && !STATIC) {
    var target = 0, current = -1, raf = 0;
    addEventListener('wheel', function (e) {
      if (e.ctrlKey) return;
      if (current < 0) { current = scrollY; target = scrollY; }
      e.preventDefault();
      target = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, target + e.deltaY));
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: false });
    var step = function () {
      current += (target - current) * 0.11;
      if (Math.abs(target - current) < 0.6) { current = target; raf = 0; }
      else raf = requestAnimationFrame(step);
      scrollTo(0, Math.round(current));
    };
  }

  /* ---------- мобильное меню ---------- */
  var mnav = document.querySelector('[data-mnav]');
  var burger = document.querySelector('[data-mnav-open]');
  function closeMnav() { mnav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }
  if (mnav && burger) {
    burger.addEventListener('click', function () {
      mnav.classList.add('open');
      burger.setAttribute('aria-expanded', 'true');
      mnav.querySelector('a').focus();
    });
    mnav.querySelector('[data-mnav-close]').addEventListener('click', closeMnav);
    mnav.addEventListener('click', function (e) { if (e.target.matches('a')) closeMnav(); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMnav(); });
  }

  /* ---------- аналитика: цели (счётчик подключает боевая сборка) ---------- */
  function goal(name) {
    var id = window.METRIKA_ID;
    if (id && window.ym) { try { window.ym(id, 'reachGoal', name); } catch (e) {} }
  }

  /* ---------- формы: валидация, деградация без бэкенда ---------- */
  function bindForm(form) {
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var phone = form.querySelector('[name=phone]');
      var consent = form.querySelector('[name=consent]');
      if (!phone || !/[\d\s()+-]{10,}/.test(phone.value)) {
        phone && phone.focus();
        return;
      }
      if (consent && !consent.checked) { consent.focus(); return; }
      goal('lead');
      var scope = form.closest('[data-quiz-form]') || form.parentElement;
      var ok = scope.querySelector('.form-ok') || scope.querySelector('[data-quiz-done]');
      if (ok) {
        ok.hidden = false;
        /* без бэкенда: копируем заявку и открываем Telegram с текстом */
        function fv(n) { var el = form.querySelector('[name=' + n + ']'); return el && el.value ? el.value.trim() : ''; }
        var parts = [];
        if (fv('name')) parts.push('Имя: ' + fv('name'));
        parts.push('Телефон: ' + phone.value.trim());
        if (fv('product')) parts.push('Товар: ' + fv('product'));
        if (fv('msg')) parts.push('Задача: ' + fv('msg'));
        var payload = 'Заявка с сайта serttech.ru — ' + parts.join('; ');
        if (navigator.clipboard) navigator.clipboard.writeText(payload).catch(function () {});
        var tg = ok.querySelector('[data-tg]') || ok.querySelector('a');
        if (tg) tg.href = 'https://t.me/' + (window.LEAD_TG || 'fedorovna_yu') + '?text=' + encodeURIComponent(payload);
        form.hidden = true;
      }
    });
  }
  document.querySelectorAll('[data-leadform]').forEach(bindForm);

  /* ---------- квиз ---------- */
  var QUIZ = {
    steps: [
      {
        q: 'Что требуется оформить?',
        why: 'От типа документа зависит регламент: сроки, испытания и орган, который его выдаёт.',
        opts: [
          ['Сертификат или декларация ТР ТС / ЕАЭС', 'тр тс'],
          ['Сертификат или декларация ГОСТ Р', 'гост р'],
          ['СГР / свидетельство о госрегистрации', 'сгр'],
          ['Пожарный сертификат', 'пожарный'],
          ['Добровольный сертификат для маркетплейсов', 'добровольный'],
          ['ISO, ТУ, техдокументация или другое', 'прочее']
        ]
      },
      {
        q: 'Какая у вас продукция?',
        why: 'Под конкретную продукцию подбираем схему подтверждения и код ТН ВЭД.',
        opts: [
          ['Оборудование и станки', 'оборудование'],
          ['Одежда, обувь, текстиль', 'одежда'],
          ['Детские товары', 'детские'],
          ['Продукты питания, БАДы', 'пищевые'],
          ['Косметика и бытовая химия', 'косметика'],
          ['Электроника и техника', 'электроника'],
          ['Другое или не знаю', 'прочее']
        ]
      },
      {
        q: 'Зачем нужен документ?',
        why: 'Требования таможни, тендера и маркетплейса различаются: готовим документ под вашу задачу.',
        opts: [
          ['Таможенное оформление', 'таможня'],
          ['Тендер или госзакупки', 'тендер'],
          ['Продажи на маркетплейсе', 'маркетплейс'],
          ['Поставка в торговую сеть или производство', 'сеть'],
          ['Пока оцениваю требования', 'оценка']
        ]
      },
      {
        q: 'Есть ли техническая документация?',
        why: 'Документация — главный фактор срока. Если её нет, мы разработаем её сами.',
        opts: [
          ['Есть: ТУ, паспорт, спецификация', 'есть'],
          ['Частично: сертификаты производителя', 'частично'],
          ['Нет, нужна разработка', 'нет'],
          ['Не знаю, что требуется', 'незнаю']
        ]
      },
      {
        q: 'Когда нужен документ?',
        why: 'Зная срок, выстроим процесс так, чтобы вы получили документ к дедлайну, а не после него.',
        opts: [
          ['Срочно, в ближайшие дни', 'срочно'],
          ['В течение 2–3 недель', 'недели'],
          ['Срок гибкий', 'гибко'],
          ['Сравниваю предложения', 'сравниваю']
        ]
      }
    ],
    channels: ['Телефон', 'Telegram', 'WhatsApp']
  };

  var quiz = document.querySelector('[data-quiz]');
  if (!quiz) return;
  var state = { step: 0, answers: [], phone: '', channel: 'Телефон' };
  var els = {
    progress: quiz.querySelector('[data-quiz-progress]'),
    q: quiz.querySelector('[data-quiz-q]'),
    why: quiz.querySelector('[data-quiz-why]'),
    opts: quiz.querySelector('[data-quiz-opts]'),
    aside: quiz.querySelector('[data-quiz-aside]'),
    summary: quiz.querySelector('[data-quiz-summary]'),
    back: quiz.querySelector('[data-quiz-back]'),
    label: quiz.querySelector('[data-quiz-label]'),
    nav: quiz.querySelector('[data-quiz-nav]'),
    done: quiz.querySelector('[data-quiz-done]')
  };

  function renderProgress() {
    els.progress.innerHTML = QUIZ.steps.map(function (_, i) {
      var cls = i < state.step ? 'done' : (i === state.step ? 'cur' : '');
      return '<i class="' + cls + '"></i>';
    }).join('') + '<i class="' + (state.step >= QUIZ.steps.length ? 'done' : '') + '"></i>';
    var c = quiz.querySelector('[data-quiz-counter]');
    if (c) c.textContent = state.step < QUIZ.steps.length
      ? 'Вопрос ' + (state.step + 1) + ' из ' + QUIZ.steps.length
      : 'Последний шаг: контакты';
  }

  function renderStep() {
    renderProgress();
    var s = QUIZ.steps[state.step];
    els.q.textContent = s.q;
    els.why.textContent = s.why;
    els.opts.innerHTML = '';
    s.opts.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'quiz__opt';
      b.textContent = o[0];
      b.addEventListener('click', function () {
        state.answers[state.step] = o;
        goal('quiz_step' + (state.step + 1));
        state.step += 1;
        state.step <= QUIZ.steps.length - 1 ? renderStep() : renderContact();
      });
      els.opts.appendChild(b);
    });
    els.nav.hidden = state.step === 0;
    els.back.disabled = state.step === 0;
    if (els.label) if (els.label) els.label.textContent = '';
    if (els.summary) els.summary.hidden = true;
    if (els.done) els.done.hidden = true;
    if (els.aside) els.aside.hidden = true;
  }

  function renderContact() {
    renderProgress();
    els.q.textContent = 'Остался последний шаг';
    els.why.textContent = 'Пришлём смету, перечень документов и ответ эксперта по вашей задаче.';
    els.opts.innerHTML = '';
    els.nav.hidden = true;
    if (els.label) if (els.label) els.label.textContent = '';
    if (els.aside) els.aside.hidden = false;
    var fw = quiz.querySelector('[data-quiz-form]');
    if (fw) fw.hidden = false;
    if (els.summary) {
      els.summary.hidden = false;
      els.summary.innerHTML = QUIZ.steps.map(function (s, i) {
        return '<div><span>' + s.q + '</span> <b>' + (state.answers[i] ? e(state.answers[i][0]) : '') + '</b></div>';
      }).join('') + '<div><span>Способ связи:</span> <b>' + e(state.channel) + '</b></div>';
    }
    bindForm(quiz.querySelector('[data-leadform]'));
  }

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  var e = esc;

  if (els.back) els.back.addEventListener('click', function () {
    if (state.step === 0) return;
    state.step -= 1;
    renderStep();
  });

  document.querySelectorAll('[data-quiz-channel]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.channel = b.textContent.trim();
      document.querySelectorAll('[data-quiz-channel]').forEach(function (x) { x.classList.remove('sel'); });
      b.classList.add('sel');
    });
  });

  renderStep();
})();
