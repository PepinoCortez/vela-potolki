/* =========================================================
   VELA — скрипты сайта. Без зависимостей.
   ========================================================= */

/* ---------- АДРЕС ОБЛАЧНОЙ ФУНКЦИИ ----------
   Сюда уходят заявки. Вставьте адрес из консоли Yandex Cloud (поле «Ссылка для вызова»). */
const FORM_ENDPOINT = 'https://functions.yandexcloud.net/d4eoslhr7b17fgsm3c7k';

/* ---------- ЦЕНЫ КАЛЬКУЛЯТОРА ----------
   Все суммы — в рублях. Везде, где у позиции два класса, цена задаётся парой
   { standard: …, premium: … }. Помощник pair(стандарт) считает Премиум как Стандарт × (1 + PREMIUM_MARKUP);
   pair(стандарт, премиум) — когда у Премиума своя, отдельная цена.
   null — «цена пока неизвестна»: позиция не прибавляется к сумме и в разбивке идёт с пометкой «уточним на замере».
   Итог — «от N ₽», округлённый вверх до 100 ₽.
   Периметр комнаты (нужен для монтажа в плитку) = 4 × √площадь, округлённый вверх. */

/* Наценка Премиума к Стандарту: 0.20 = +20 % (Премиум = Стандарт × 1,2) */
const PREMIUM_MARKUP = 0.20;
const pair = (standard, premium) => ({
  standard,
  premium: premium !== undefined ? premium : (standard == null ? null : Math.round(standard * (1 + PREMIUM_MARKUP) * 100) / 100)
});

const PRICES = {
  // ВИД ПОТОЛКА, ₽ за м² под ключ (цена включает матовое полотно)
  ceilingPrices: {
    classic:  pair(1200),         // Классический: Стандарт 1200, Премиум = +наценка
    shadow:   pair(1200, 1600),   // Теневой: Стандарт 1200, Премиум 1600 (своя цена)
    floating: pair(2000)          // Парящий: Стандарт 2000, Премиум = +наценка
  },

  // ПОЛОТНО: доплата к цене вида потолка, ₽ за м² (одинаковая для обоих классов, без наценки)
  canvasSurcharge: {
    matte:  0,      // Матовое — входит в цену вида
    glossy: 0,      // Глянцевое — без доплаты
    color:  500,    // Цветное — любой оттенок под заказ
    fabric: 1500    // Тканевое
  },

  // СВЕТ
  spotLight:         pair(350, 550),    // светильник обычный, ₽ за шт.: Стандарт 350, Премиум 550
  spotLightRecessed: pair(1400, 1400),  // светильник со втяжкой, ₽ за шт.: 1400 в любом классе
  wiringPerPoint: null,                 // протяжка электрики, ₽ за точку (отдельно не считаем)
  lightLinesPerMeter: pair(3500),       // световая линия, ₽ за пог. м (поклейка ленты входит; лента и блок питания — нет)
  lineCornerL: pair(950),               // Г-соединение световых линий, ₽ за шт.
  lineCornerT: pair(1900),              // Т-соединение световых линий, ₽ за шт.
  tracksPerMeter: pair(3500, 4200),     // трек (шинопровод), ₽ за пог. м: Стандарт 3500, Премиум 4200

  // КОНСТРУКЦИЯ
  // дополнительный угол сверх четырёх, ₽ за шт. — зависит от вида потолка
  extraCorner: {
    classic:  pair(350, 950),   // Классический: Стандарт 350, Премиум 950
    shadow:   pair(350, 950),   // Теневой: Стандарт 350, Премиум 950
    floating: pair(950)         // Парящий: Стандарт 950, Премиум = +наценка
  },
  // обход трубы, ₽ за шт. — зависит от вида потолка (Премиум = +наценка)
  pipeBypass: {
    classic:  pair(750),
    shadow:   pair(750),
    floating: pair(1100)
  },
  // скрытый карниз, ₽ за пог. м (Премиум = +наценка)
  curtainPerMeter: {
    single: pair(1950),   // однорядный
    double: pair(6000)    // двухрядный
  },
  curtainLightPerMeter: pair(100),   // подсветка в карнизе (только двухрядный), ₽ за пог. м карниза

  // УСЛОВИЯ НА ОБЪЕКТЕ (Премиум = +наценка)
  tilePerMeter: pair(500),   // монтаж по плитке / керамограниту, ₽ за пог. м периметра
  highCeiling: pair(450),    // высота потолка больше 3 м, надбавка ₽ за м² площади
  dismantling: pair(700),    // демонтаж старого потолка, ₽ за м² площади
  acInterference: pair(1500) // кондиционер мешает монтажу, ₽ разово
};

/* Названия и подсказки (текст, не цены): можно менять свободно */
const CEILING_KINDS = {
  classic:  { label: 'Классический',         hint: 'Аккуратный стык со стеной, проверенное решение' },
  shadow:   { label: 'Теневой',              hint: 'Потолок отступает от стены тонкой тенью' },
  floating: { label: 'Парящий', hint: 'Подсветка лентой по периметру' }
};
const CANVAS_TYPES = {
  matte:  { label: 'Матовое',    hint: 'Как идеально ровная побелка' },
  glossy: { label: 'Глянцевое',  hint: 'Отражает свет, визуально выше потолок' },
  color:  { label: 'Цветное',    hint: 'Любой оттенок под заказ' },
  fabric: { label: 'Тканевое',   hint: 'Фактура ткани, дышащий материал' }
};
const LIGHT_TYPES = {
  normal:   { label: 'Обычные' },
  recessed: { label: 'Со втяжкой' }
};
const CURTAIN_ROWS = {
  single: { label: 'Однорядный' },
  double: { label: 'Двухрядный' }
};
const CEILING_CLASSES = {
  standard: { label: 'Стандарт', tagline: 'Надёжные материалы по рыночной цене' },
  premium:  { label: 'Премиум',  tagline: 'Профиль и комплектующие премиум-класса' }
};

document.documentElement.classList.add('js');

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = n => Math.round(n).toLocaleString('ru-RU');

/* ---------- Яндекс Метрика: цели (счётчик подключён в <head>). Без счётчика или с блокировщиком ничего не происходит ---------- */
const METRIKA_ID = 115840454;
const goal = name => { try { if (typeof ym === 'function') ym(METRIKA_ID, 'reachGoal', name); } catch (_) {} };
// цель по источнику формы (поле source): окно замера, финальная форма, окно заявки из портфолио
const LEAD_GOALS = { 'Окно замера': 'lead_zamer', 'Финальная форма': 'lead_final', 'Портфолио': 'lead_portfolio', 'Калькулятор': 'lead_portfolio' };
const leadGoal = source => { if (LEAD_GOALS[source]) goal(LEAD_GOALS[source]); goal('lead_any'); };

// клики: телефон, мессенджеры, переходы к калькулятору (одним обработчиком на всю страницу)
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a');
  if (!a) return;
  const href = a.getAttribute('href') || '';
  const label = (a.getAttribute('aria-label') || a.textContent || '').trim();
  if (href.startsWith('tel:')) goal('click_phone');
  else if (href.includes('wa.me') || href.includes('whatsapp')) goal('click_whatsapp');
  else if (href.includes('t.me')) goal('click_telegram');
  else if (href.includes('max.ru') || href.includes('MAX_LINK') || label === 'MAX') goal('click_max');
  else if (href === '#calculator') goal('calc_open');
}, true);

/* ---------- Кольцо фокуса только при управлении с клавиатуры ----------
   Класс is-kbd на <html> включается при Tab/стрелках/пробеле и снимается при клике мышью или касании. */
(() => {
  const root = document.documentElement;
  addEventListener('keydown', e => {
    if (['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) root.classList.add('is-kbd');
  }, true);
  addEventListener('pointerdown', () => root.classList.remove('is-kbd'), true);
})();

/* ---------- Переходы по якорям без «#…» в адресе ----------
   Раньше после клика по «Цены» в адресе оставалось #calculator, и обновление страницы
   снова бросало к калькулятору. Теперь прокручиваем сами, а адрес остаётся чистым. */
(() => {
  const clean = () => history.replaceState(null, '', location.pathname + location.search);
  if (location.hash) clean();
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const id = decodeURIComponent(a.getAttribute('href').slice(1));
    if (!id) return;
    const target = document.getElementById(id);
    if (!target && id !== 'top') return;
    e.preventDefault();
    if (target) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });
})();

/* ---------- Безопасная работа с localStorage ---------- */
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* приватный режим */ } }
};

/* ---------- 1. Шапка: фон при прокрутке, кнопка «Бесплатный замер» после первого экрана ---------- */
(() => {
  const header = $('#header');
  const hero = $('.hero');
  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    const heroEnd = hero ? hero.offsetHeight - header.offsetHeight : 0;
    header.classList.toggle('is-past-hero', y > heroEnd);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
})();

/* ---------- Мобильное меню ---------- */
(() => {
  const burger = $('.burger');
  const menu = $('#mobile-menu');
  const header = $('#header');
  let open = false;

  const set = state => {
    open = state;
    burger.setAttribute('aria-expanded', String(state));
    burger.setAttribute('aria-label', state ? 'Закрыть меню' : 'Открыть меню');
    // если под меню уже открылось модальное окно (например, «Бесплатный замер» из пункта меню),
    // не снимаем блокировку прокрутки раньше времени — её снимет закрытие самого окна
    document.body.classList.toggle('is-locked', state || $$('dialog.modal').some(d => d.open));
    header.classList.toggle('is-menu', state);
    if (state) {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('is-open'));
    } else {
      menu.classList.remove('is-open');
      setTimeout(() => { if (!open) menu.hidden = true; }, 500);
    }
  };

  burger.addEventListener('click', () => set(!open));
  menu.addEventListener('click', e => { if (e.target.closest('a, [data-open-zamer]')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) set(false); });
  window.matchMedia('(min-width: 1024px)').addEventListener('change', e => { if (e.matches && open) set(false); });
})();

/* ---------- Появление при прокрутке ---------- */
(() => {
  const items = $$('.reveal');
  if (!('IntersectionObserver' in window) || reduceMotion) {
    items.forEach(el => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach(el => io.observe(el));
})();

/* ---------- Модальные окна (нативный <dialog>) ---------- */
const modal = {
  open(dlg) {
    if (!dlg.open) dlg.showModal();
    document.body.classList.add('is-locked');
  },
  close(dlg) {
    if (dlg.open) dlg.close();
  }
};
$$('dialog.modal').forEach(dlg => {
  dlg.addEventListener('close', () => {
    if (!$$('dialog.modal').some(d => d.open)) document.body.classList.remove('is-locked');
  });
  // Закрытие: крестик и «Закрыть» (любой [data-close], в том числе добавленный скриптом позже — форма подставляется
  // в окно после этого кода, поэтому делегирование, а не обработчик на каждую кнопку) и клик по затемнённому фону.
  dlg.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { e.preventDefault(); modal.close(dlg); return; }
    // фон: клик вне прямоугольника окна (поле padding внутри окна — не фон)
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close(dlg);
  });
  // при любом закрытии (кнопка, крестик, Esc, фон) окно возвращается к чистой форме
  dlg.addEventListener('close', () => {
    $$('form', dlg).forEach(form => {
      if (form.classList.contains('is-sent')) form.reset();
      form.classList.remove('is-sent');
      const st = $('.form__status', form);
      if (st) st.textContent = '';
      $$('.is-invalid', form).forEach(el => el.classList.remove('is-invalid'));
    });
  });
});

/* ---------- Общая форма заявки ----------
   Один шаблон (#lead-form-template) подставляется в окно «Бесплатный замер»
   и в финальную секцию. */
(() => {
  const tpl = $('#lead-form-template');
  if (!tpl) return;
  $$('[data-lead-mount]').forEach(mount => {
    const form = tpl.content.firstElementChild.cloneNode(true);
    $('input[name="source"]', form).value = mount.dataset.source || '';
    // окно заявки из калькулятора: после телефона добавляется поле адреса, кнопка называется иначе
    if ('address' in mount.dataset) {
      form.classList.add('form--request');
      const phoneField = $('input[name="phone"]', form).closest('.input');
      const err = document.createElement('span');
      err.className = 'input__error';
      err.textContent = 'Проверьте номер телефона';
      phoneField.appendChild(err);
      const addr = document.createElement('label');
      addr.className = 'input';
      addr.innerHTML = '<span class="input__label">Адрес</span><input type="text" name="address" autocomplete="street-address" placeholder="Улица, дом или район">';
      phoneField.after(addr);
      form.dataset.successMessage = 'Спасибо! Заявка отправлена, мы свяжемся с вами';
    }
    if (mount.dataset.submit) $('button[type="submit"]', form).textContent = mount.dataset.submit;
    if (mount.classList.contains('lead-panel')) mount.appendChild(form);
    else mount.replaceWith(form);
  });
})();

/* ---------- Окно «Бесплатный замер» ---------- */
(() => {
  const dlg = $('#zamer-modal');
  if (!dlg) return;
  const form = $('form', dlg);
  const status = $('.form__status', dlg);
  const details = $('input[name="details"]', dlg);
  $$('[data-open-zamer]').forEach(btn => btn.addEventListener('click', () => {
    form.classList.remove('is-sent');
    status.textContent = '';
    details.value = '';
    modal.open(dlg);
    dlg.focus(); // фокус на само окно, а не на крестик — без кольца фокуса вокруг кнопки
  }));
})();

/* ---------- Окно заявки из портфолио («Обсудить ваш проект») ---------- */
(() => {
  const dlg = $('#request-modal');
  if (!dlg) return;
  const form = $('form', dlg);
  const status = $('.form__status', dlg);
  const details = $('input[name="details"]', dlg);
  $$('[data-open-request]').forEach(btn => btn.addEventListener('click', e => {
    e.preventDefault();
    form.classList.remove('is-sent');
    status.textContent = '';
    $$('.is-invalid', form).forEach(el => el.classList.remove('is-invalid'));
    details.value = '';
    $('input[name="source"]', form).value = 'Портфолио';
    modal.open(dlg);
    dlg.focus();
  }));
})();

/* ---------- Лайтбокс: видео портфолио крупно (закрытие: клик, крестик, Esc; видео при этом останавливается) ---------- */
(() => {
  const dlg = $('#lightbox');
  if (!dlg) return;
  const img = $('.lightbox__img', dlg), vid = $('.lightbox__video', dlg), cap = $('.lightbox__cap', dlg);
  const open = media => {
    const card = media.closest('.work-card');
    cap.textContent = [$('.work-card__title', card), $('.work-card__sub', card)].map(el => el?.textContent).filter(Boolean).join(' · ');
    if (media.dataset.video) {
      img.hidden = true; img.removeAttribute('src');
      vid.hidden = false;
      vid.poster = media.dataset.poster || '';
      vid.src = media.dataset.video;
      dlg.showModal();
      const p = vid.play(); if (p) p.catch(() => {});   // со звуком: запуск по нажатию пользователя разрешён
    } else {
      const src = $('img', media);
      vid.hidden = true;
      img.hidden = false;
      img.src = src.currentSrc || src.src;
      img.alt = src.alt;
      dlg.showModal();
    }
    document.body.classList.add('is-locked');
  };
  $$('[data-lightbox]').forEach(media => {
    media.addEventListener('click', () => open(media));
    media.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(media); } });
  });
  dlg.addEventListener('click', e => { if (e.target.closest('.lightbox__video')) return; dlg.close(); });   // клик по плееру не закрывает; в любом другом месте (и по крестику) — закрывает
  dlg.addEventListener('close', () => {
    img.src = '';
    vid.pause();
    vid.removeAttribute('src');
    vid.load();
    if (!$$('dialog.modal').some(d => d.open)) document.body.classList.remove('is-locked');
    // мышь/касание: видимый фокус на карточку не возвращаем; клавиатура: браузер вернул фокус — оставляем
    const ae = document.activeElement;
    if (ae && ae.matches('[data-lightbox]') && !document.documentElement.classList.contains('is-kbd')) ae.blur();
  });
})();

/* ---------- «Почему VELA»: фото + «▶»; по нажатию поверх фото появляется видео со звуком, по окончании возвращается фото ---------- */
(() => {
  const box = $('[data-why-video]');
  if (!box) return;
  const phone = window.matchMedia('(max-width: 768px)');
  const ICON_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z M15 8.5a5 5 0 0 1 0 7 M17.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z M16 9.5l5 5 M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  let stage = null, vid = null, snd = null;

  const close = () => {
    if (!stage) return;
    const s = stage;
    box.classList.remove('is-playing', 'is-paused');
    stage = vid = snd = null;
    setTimeout(() => s.remove(), reduceMotion ? 0 : 750);   // после плавного скрытия видео убирается со страницы
  };
  const start = () => {
    stage = document.createElement('div');
    stage.className = 'why-video__stage';
    vid = document.createElement('video');
    vid.className = 'why-video__player';
    vid.playsInline = true;
    vid.setAttribute('playsinline', '');
    vid.preload = 'auto';
    vid.src = (phone.matches && box.dataset.srcMobile) || box.dataset.src;
    snd = document.createElement('button');
    snd.type = 'button';
    snd.className = 'why-video__sound';
    const syncSound = () => { snd.innerHTML = vid.muted ? ICON_OFF : ICON_ON; snd.setAttribute('aria-label', vid.muted ? 'Включить звук' : 'Выключить звук'); };
    syncSound();
    snd.addEventListener('click', e => { e.stopPropagation(); vid.muted = !vid.muted; syncSound(); });
    stage.append(vid, snd);
    box.append(stage);
    const v = vid;
    v.addEventListener('playing', () => { if (v === vid) { box.classList.add('is-playing'); box.classList.remove('is-paused'); } });
    v.addEventListener('pause', () => { if (v === vid && !v.ended) box.classList.add('is-paused'); });
    v.addEventListener('play', () => { if (v === vid) box.classList.remove('is-paused'); });
    v.addEventListener('ended', close);
    const p = v.play();
    if (p) p.catch(() => { v.muted = true; syncSound(); const q = v.play(); if (q) q.catch(() => close()); });   // если браузер не дал запустить со звуком — запуск без звука
  };

  box.addEventListener('click', e => {
    if (e.target.closest('.why-video__sound')) return;
    if (!vid) { start(); return; }
    if (vid.paused) vid.play(); else vid.pause();   // клик по видео — пауза / воспроизведение
  });
})();

/* ---------- «Наши работы», десктоп: стрелки «‹ ›» у горизонтальной ленты ---------- */
(() => {
  const strip = $('.works-strip');
  if (!strip) return;
  const grid = $('.works-grid', strip), prev = $('.works-arrow--prev', strip), next = $('.works-arrow--next', strip);
  const step = () => { const c = grid.children[0], gap = parseFloat(getComputedStyle(grid).columnGap) || 0; return c.getBoundingClientRect().width + gap; };
  const upd = () => {
    document.documentElement.style.setProperty('--sbw', Math.max(0, window.innerWidth - document.documentElement.clientWidth) + 'px');   // полоса прокрутки страницы
    prev.disabled = grid.scrollLeft <= 2;
    next.disabled = grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 2;
    const media = $('.work-card__media', grid);
    if (media) strip.style.setProperty('--arrow-top', media.offsetHeight / 2 + 'px');   // стрелки — по центру картинки, а не подписи
  };
  prev.addEventListener('click', () => grid.scrollBy({ left: -step(), behavior: reduceMotion ? 'auto' : 'smooth' }));
  next.addEventListener('click', () => grid.scrollBy({ left: step(), behavior: reduceMotion ? 'auto' : 'smooth' }));
  grid.addEventListener('scroll', upd, { passive: true });
  window.addEventListener('resize', upd);
  upd();
})();

/* ---------- Решения: список услуг + большое фото справа ----------
   Активная строка раскрывает описание, фото справа плавно меняется.
   Десктоп: наведение мыши, телефон: нажатие. Первая строка активна по умолчанию. */
(() => {
  const items = $$('.svc__item');
  const photos = $$('.svc__photo');
  if (!items.length) return;
  const hoverable = window.matchMedia('(hover: hover) and (pointer: fine)');
  const mobile = window.matchMedia('(max-width: 768px) and (min-height: 501px), (max-width: 768px) and (orientation: portrait)');   // landscape: фото слева, как на десктопе

  const activate = index => {
    items.forEach((item, i) => {
      const on = i === index;
      item.classList.toggle('is-active', on);
      $('.svc__btn', item).setAttribute('aria-expanded', String(on));
    });
    photos.forEach((p, i) => p.classList.toggle('is-active', i === index));
    placeMedia();
  };

  // телефон: картинка стоит прямо над заголовком выбранного пункта; на десктопе — на своём месте слева
  const media = $('.svc__media');
  const home = media ? { parent: media.parentNode, next: media.nextSibling } : null;
  const placeMedia = () => {
    if (!media) return;
    if (mobile.matches) {
      const active = items.find(it => it.classList.contains('is-active'));
      if (active && media.parentNode !== active) active.insertBefore(media, $('.svc__btn', active));
    } else if (media.parentNode !== home.parent) {
      home.parent.insertBefore(media, home.next);
    }
  };
  mobile.addEventListener('change', placeMedia);

  items.forEach((item, i) => {
    const btn = $('.svc__btn', item);
    item.addEventListener('mouseenter', () => { if (hoverable.matches) activate(i); });
    btn.addEventListener('focus', () => activate(i));
    btn.addEventListener('click', () => {
      activate(i);
      if (!mobile.matches) return;
      // телефон: после схлопывания прежнего пункта плавно прокручиваем так, чтобы верх картинки оказался сразу под шапкой
      // (картинка и заголовок выбранного пункта видны вместе)
      if (!media) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => {
        const headerH = $('.header')?.offsetHeight || 72;
        const top = media.getBoundingClientRect().top - headerH;
        if (Math.abs(top) < 4) return;
        window.scrollTo({ top: window.scrollY + top, behavior: reduce ? 'auto' : 'smooth' });
      }, reduce ? 0 : 520);
    });
  });
  activate(0);
})();

/* ---------- 6. Калькулятор: вид потолка и класс ---------- */
const calc = (() => {
  const roomsBox = $('#calc-rooms');
  const tpl = $('#room-template');
  const totalEl = $('#calc-total');
  // сумма: на телефоне число плавно «докручивается» до нового значения (0,35 с); на десктопе — мгновенно
  const phoneMQ = window.matchMedia('(max-width: 768px), (orientation: landscape) and (max-height: 500px) and (max-width: 960px)');
  // в карточке — «от X ₽», X округлён вверх до 1 000 ₽; на телефоне число плавно «докручивается» (0,35 с)
  let shownTotal = 0, totalRaf = 0;
  const showTotal = n => {
    cancelAnimationFrame(totalRaf);
    if (!phoneMQ.matches || reduceMotion || n === shownTotal) { shownTotal = n; totalEl.textContent = fmt(n); return; }
    const from = shownTotal, t0 = performance.now(), dur = 350;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      shownTotal = p < 1 ? Math.round(from + (n - from) * e) : n;
      totalEl.textContent = fmt(shownTotal);
      if (p < 1) totalRaf = requestAnimationFrame(step);
    };
    totalRaf = requestAnimationFrame(step);
  };
  const bdBox = $('[data-breakdown]'), bdList = $('.calc__bd-list', bdBox), bdMore = $('.calc__more', bdBox);
  bdMore.addEventListener('click', () => {   // на телефоне разбивка свёрнута под ссылкой
    const open = !bdBox.classList.contains('is-open');
    bdBox.classList.toggle('is-open', open);
    bdMore.setAttribute('aria-expanded', String(open));
  });
  const AREA_MIN = 1, AREA_MAX = 150;
  const DEFAULT_KIND = 'classic', DEFAULT_CLASS = 'standard', DEFAULT_CANVAS = 'matte';
  let uid = 0, total = 0;
  // Ничего из калькулятора не сохраняется (ни localStorage, ни cookie): при каждой загрузке — значения по умолчанию.

  // склонение: plural(3, ['комната', 'комнаты', 'комнат'])
  const plural = (n, f) => {
    const a = Math.abs(n) % 100, b = a % 10;
    return f[a > 10 && a < 20 ? 2 : b === 1 ? 0 : b >= 2 && b <= 4 ? 1 : 2];
  };
  const num = n => (Math.round(n * 10) / 10).toLocaleString('ru-RU');
  const clamp = (v, mn, mx) => Math.min(mx, Math.max(mn, v));
  const field = (room, f) => $(`[data-f="${f}"]`, room);
  const rooms = () => $$('.room', roomsBox);

  const readRoom = room => {
    const st = f => +$('.stepper__value', field(room, f)).value || 0;
    const area = clamp(Math.round(+field(room, 'area').value) || AREA_MIN, AREA_MIN, AREA_MAX);
    return {
      area,
      perimeter: Math.ceil(4 * Math.sqrt(area)),     // периметр, округлённый вверх
      kind: $('[data-f="kind"]:checked', room).value,
      cls: $('[data-f="cls"]:checked', room).value,
      canvas: $('[data-f="canvas"]:checked', room).value,
      lights: st('lights'),
      lines: st('lines'),
      lightType: $('[data-f="lightType"]:checked', room).value,
      jointsL: st('lines') > 0 ? st('jointsL') : 0,   // соединения считаются только при световых линиях
      jointsT: st('lines') > 0 ? st('jointsT') : 0,
      tracks: st('tracks'),
      corners: st('corners'),
      pipes: st('pipes'),
      curtain: st('curtain'),
      rows: $('[data-f="rows"]:checked', room).value,
      curtainLight: field(room, 'curtainLight').checked,
      ac: field(room, 'ac').checked,
      tile: field(room, 'tile').checked,
      high: field(room, 'high').checked,
      dismantle: field(room, 'dismantle').checked
    };
  };

  // Все позиции расчёта. qty — сколько выбрал пользователь (0 — позиция не выбрана),
  // base — на что умножается цена (шт., п.м, м²),
  // text — как показать в сводке выбранного.
  const items = d => {
    const lightsText = `${d.lights}\u00A0${plural(d.lights, ['светильник', 'светильника', 'светильников'])}${d.lightType === 'recessed' ? ' со\u00A0втяжкой' : ''}`;   // число и слово не разрываются
    const cls = d.cls;
    const dbl = d.rows === 'double' && d.curtain > 0;   // подсветка в карнизе — только при двухрядном
    const canvasExtra = PRICES.canvasSurcharge[d.canvas];
    const ceilingBase = PRICES.ceilingPrices[d.kind][cls];
    return [
      { price: ceilingBase == null ? null : ceilingBase + canvasExtra, qty: 1, base: d.area,
        name: `${CEILING_KINDS[d.kind].label} потолок, ${CEILING_CLASSES[cls].label}, ${CANVAS_TYPES[d.canvas].label.toLowerCase()}`, unit: 'м²' },
      { price: (d.lightType === 'recessed' ? PRICES.spotLightRecessed : PRICES.spotLight)[cls], qty: d.lights, base: d.lights,
        text: lightsText, name: d.lightType === 'recessed' ? 'Светильники со втяжкой' : 'Светильники', unit: 'шт' },
      { price: PRICES.wiringPerPoint,  qty: d.lights,      base: d.lights, name: 'Протяжка электрики', unit: 'точек', priceOnly: true },
      { price: PRICES.lightLinesPerMeter[cls], qty: d.lines, base: d.lines,
        text: `световые линии ${num(d.lines)}\u00A0п.м`, name: 'Световые линии', unit: 'м' },
      { price: PRICES.lineCornerL[cls], qty: d.jointsL, base: d.jointsL,
        text: `${d.jointsL}\u00A0${plural(d.jointsL, ['Г-соединение', 'Г-соединения', 'Г-соединений'])}`, name: 'Г-соединения линий', unit: 'шт' },
      { price: PRICES.lineCornerT[cls], qty: d.jointsT, base: d.jointsT,
        text: `${d.jointsT}\u00A0${plural(d.jointsT, ['Т-соединение', 'Т-соединения', 'Т-соединений'])}`, name: 'Т-соединения линий', unit: 'шт' },
      { price: PRICES.tracksPerMeter[cls],  qty: d.tracks,      base: d.tracks,
        text: `треки ${num(d.tracks)}\u00A0п.м`, name: 'Треки', unit: 'м' },
      { price: PRICES.extraCorner[d.kind][cls], qty: d.corners, base: d.corners,
        text: `${d.corners}\u00A0доп.\u00A0${plural(d.corners, ['угол', 'угла', 'углов'])}`, name: 'Дополнительные углы', unit: 'шт' },
      { price: PRICES.pipeBypass[d.kind][cls],      qty: d.pipes,       base: d.pipes,
        text: `${d.pipes}\u00A0${plural(d.pipes, ['обход трубы', 'обхода труб', 'обходов труб'])}`, name: 'Обход труб', unit: 'шт' },
      { price: PRICES.curtainPerMeter[d.rows][cls], qty: d.curtain, base: d.curtain,
        text: `скрытый карниз ${num(d.curtain)}\u00A0п.м, ${CURTAIN_ROWS[d.rows].label.toLowerCase()}`, name: `Скрытый карниз, ${CURTAIN_ROWS[d.rows].label.toLowerCase()}`, unit: 'м' },
      { price: PRICES.curtainLightPerMeter[cls], qty: dbl && d.curtainLight ? 1 : 0, base: d.curtain,
        text: 'подсветка в карнизе', name: 'Подсветка в карнизе', unit: 'м', toggle: true },
      { price: PRICES.tilePerMeter[cls],    qty: d.tile ? 1 : 0,      base: d.perimeter,
        text: 'монтаж по плитке или керамограниту', name: 'Монтаж по плитке или керамограниту', unit: 'м по периметру', toggle: true },
      { price: PRICES.highCeiling[cls],     qty: d.high ? 1 : 0,      base: d.area,
        text: 'высота потолка больше 3 м', name: 'Высота потолка больше 3 м', unit: 'м²', flag: true, toggle: true },
      { price: PRICES.dismantling[cls],     qty: d.dismantle ? 1 : 0, base: d.area,
        text: 'демонтаж старого потолка', name: 'Демонтаж старого потолка', unit: 'м²', flag: true, toggle: true },
      { price: PRICES.acInterference[cls],  qty: d.ac ? 1 : 0,        base: 1,
        text: 'кондиционер мешает монтажу', name: 'Кондиционер мешает монтажу', unit: '', flag: true, fixed: true, toggle: true }
    ];
  };

  // Сумма известных цен; позиции с ценой null не прибавляются
  const priceRoom = d => {
    let sum = 0;
    items(d).forEach(it => { if (it.qty && it.price != null) sum += it.price * it.base; });
    return sum;
  };

  // Разбивка: «Название · количество × цена = сумма» — только позиции с количеством > 0 и известной ценой
  // Разбивка по всем выбранным позициям (счётчик > 0, тумблер включён):
  // цена есть — «Название · количество × цена = сумма»; цены нет (null) — «Название · количество — уточним на замере».
  // Первая строка — всегда сам потолок. Протяжка электрики без цены не показывается: это не отдельный выбор пользователя.
  const breakdown = d => items(d)
    .filter(it => it.name && it.qty && !(it.priceOnly && it.price == null))
    .map(it => {
      // короткая строка для карточки цены, без цен и сумм: «Название — количество», у тумблеров только название
      const short = it.toggle ? it.name : `${it.name} — ${num(it.base)}\u00A0${it.unit}`;
      const qty = it.fixed || (it.flag && it.price == null) ? '' : `${num(it.base)}\u00A0${it.unit}`;   // у тумблера без цены количества нет
      if (it.price != null) {
        const calc = it.fixed ? `${fmt(it.price)}\u00A0₽` : `${qty} × ${fmt(it.price)}\u00A0₽ = ${fmt(it.price * it.base)}\u00A0₽`;   // разовая сумма — без «× количество»
        return { name: it.name, short, qty: calc, tail: '', text: `${it.name} · ${calc}` };
      }
      return { name: it.name, short, qty, tail: ' — уточним на замере', text: `${it.name}${qty ? ' · ' + qty : ''} — уточним на замере` };
    });

  // Сводка выбранного (идёт в текст заявки)
  const describe = d => {
    const parts = [`${num(d.area)}\u00A0м²`, CEILING_KINDS[d.kind].label, CEILING_CLASSES[d.cls].label, CANVAS_TYPES[d.canvas].label];
    items(d).forEach(it => { if (it.text && it.qty) parts.push(it.text); });
    return parts.join(' · ');
  };

  // подсказка под переключателем — только для выбранного вида; при смене плавно меняется
  // плавная смена текста подсказки: text() считается в момент подстановки
  const fadeHint = (hint, key, text) => {
    if (hint.dataset.key === key) return;
    const first = !hint.dataset.key;
    hint.dataset.key = key;
    const set = () => { hint.textContent = text(); hint.classList.remove('is-changing'); };
    if (first || reduceMotion) { set(); return; }
    hint.classList.add('is-changing');
    setTimeout(set, 180);
  };
  const lower = t => t.charAt(0).toLowerCase() + t.slice(1);
  const checked = (room, f) => $(`[data-f="${f}"]:checked`, room).value;

  // у каждого переключателя своя подсказка под ним: «Теневой — …» и «Премиум — …»
  const updateKindHint = room => {
    const hint = $('[data-kind-hint]', room);
    fadeHint(hint, checked(room, 'kind'), () => {
      const k = CEILING_KINDS[hint.dataset.key];
      return `${k.label} — ${lower(k.hint)}`;
    });
  };
  const updateClassHint = room => {
    const hint = $('[data-class-hint]', room);
    fadeHint(hint, checked(room, 'cls'), () => {
      const c = CEILING_CLASSES[hint.dataset.key];
      return `${c.label} — ${lower(c.tagline)}`;
    });
  };
  const updateCanvasHint = room => {
    const hint = $('[data-canvas-hint]', room);
    const key = checked(room, 'canvas');
    fadeHint(hint, key, () => { const c = CANVAS_TYPES[hint.dataset.key]; return `${c.label} — ${lower(c.hint)}`; });
  };

  const compute = () => {
    const room = rooms()[0];
    updateKindHint(room);
    updateClassHint(room);
    updateCanvasHint(room);
    const d = readRoom(room);
    $('[data-light-type]', room).hidden = d.lights <= 0;       // «Обычные / Со втяжкой» — только когда светильники выбраны
    $('[data-line-joints]', room).hidden = d.lines <= 0;       // Г- и Т-соединения — только когда есть световые линии
    $('[data-curtain-light]', room).hidden = !(d.curtain > 0 && d.rows === 'double');   // «Подсветка в карнизе» — только у двухрядного
    $('[data-curtain-rows]', room).hidden = d.curtain <= 0;   // однорядный / двухрядный — только когда карниз выбран
    // примерная цена «от … ₽» — сумма известных цен (пока цены не заданы, это «от 0 ₽»)
    const exact = priceRoom(d);
    total = Math.ceil(exact / 100) * 100;     // для заявки: «от N ₽», округление вверх до 100 ₽
    showTotal(Math.ceil(exact / 1000) * 1000);   // для карточки: вверх до 1 000 ₽

    const rows = breakdown(d);
    bdBox.hidden = !rows.length;
    bdList.replaceChildren(...rows.map(r => {
      const li = document.createElement('li');
      const ok = document.createElement('span'); ok.className = 'calc__bd-ok'; ok.setAttribute('aria-hidden', 'true'); ok.textContent = '✓';
      li.append(ok, ' ' + r.short);
      return li;
    }));
    const ar = d.area;   // «−» и «+» у площади блокируются на границах
    $$('[data-area-step]', room).forEach(b => { b.disabled = +b.dataset.areaStep < 0 ? ar <= AREA_MIN : ar >= AREA_MAX; });
    const r = field(room, 'areaRange');
    r.style.setProperty('--fill', `${((r.value - r.min) / (r.max - r.min)) * 100}%`);
  };

  const setOpen = (room, open) => {
    room.classList.toggle('is-open', open);
    $('.room__toggle', room).setAttribute('aria-expanded', String(open));
    $('#calc-form').classList.toggle('is-extras-open', open);   // карточка с ценой следует за страницей только при открытых уточнениях
  };

  const syncStepper = st => {
    const v = +$('.stepper__value', st).value || 0;
    const [minus, plus] = $$('.stepper__btn', st);
    minus.disabled = v <= +st.dataset.min;
    plus.disabled = v >= +st.dataset.max;
  };

  // карточки вида потолка и класса строятся из данных выше
  const buildChoices = (room, id) => {
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const radio = (name, value, f, checked) => {
      const i = document.createElement('input');
      Object.assign(i, { type: 'radio', name, value, checked });
      i.dataset.f = f;
      return i;
    };

    // вид потолка — сегментированный переключатель
    const kinds = $('[data-kind-options]', room);
    Object.entries(CEILING_KINDS).forEach(([key, k]) => {
      const label = el('label', 'segmented__item');
      label.append(radio(`kind-${id}`, key, 'kind', key === DEFAULT_KIND), el('span', '', k.label));
      kinds.appendChild(label);
    });

    // полотно — такой же переключатель
    const canvases = $('[data-canvas-options]', room);
    Object.entries(CANVAS_TYPES).forEach(([key, c]) => {
      const label = el('label', 'segmented__item');
      label.append(radio(`canvas-${id}`, key, 'canvas', key === DEFAULT_CANVAS), el('span', '', c.label));
      canvases.appendChild(label);
    });

    // светильники: обычные / со втяжкой (по умолчанию обычные), виден только при светильниках больше 0
    const lightTypes = $('[data-light-type]', room);
    Object.entries(LIGHT_TYPES).forEach(([key, t]) => {
      const label = el('label', 'segmented__item');
      label.append(radio(`light-${id}`, key, 'lightType', key === 'normal'), el('span', '', t.label));
      lightTypes.appendChild(label);
    });

    // карниз: однорядный / двухрядный (по умолчанию двухрядный), виден только при карнизе больше 0
    const rows = $('[data-curtain-rows]', room);
    Object.entries(CURTAIN_ROWS).forEach(([key, r]) => {
      const label = el('label', 'segmented__item');
      label.append(radio(`rows-${id}`, key, 'rows', key === 'double'), el('span', '', r.label));
      rows.appendChild(label);
    });

    // класс — тот же переключатель, что и вид потолка
    const classes = $('[data-class-options]', room);
    Object.entries(CEILING_CLASSES).forEach(([key, c]) => {
      const label = el('label', 'segmented__item');
      label.append(radio(`cls-${id}`, key, 'cls', key === DEFAULT_CLASS), el('span', '', c.label));
      classes.appendChild(label);
    });
  };

  const addRoom = () => {
    const room = tpl.content.firstElementChild.cloneNode(true);
    buildChoices(room, ++uid);

    const area = field(room, 'area'), range = field(room, 'areaRange');
    range.addEventListener('input', () => { area.value = range.value; });
    area.addEventListener('input', () => {
      const v = Math.round(+area.value);
      if (v >= AREA_MIN) range.value = clamp(v, AREA_MIN, AREA_MAX);
    });
    // кнопки «−» и «+» у поля площади: шаг 1 м², от AREA_MIN до AREA_MAX
    $$('[data-area-step]', room).forEach(b => b.addEventListener('click', () => {
      const v = clamp((Math.round(+area.value) || AREA_MIN) + +b.dataset.areaStep, AREA_MIN, AREA_MAX);
      area.value = v; range.value = v; compute();
    }));
    area.addEventListener('change', () => {
      const v = clamp(Math.round(+area.value) || AREA_MIN, AREA_MIN, AREA_MAX);
      area.value = v; range.value = v; compute();
    });

    $$('.stepper', room).forEach(st => {
      const inp = $('.stepper__value', st);
      const mn = +st.dataset.min, mx = +st.dataset.max;
      st.addEventListener('click', e => {
        const btn = e.target.closest('[data-step]');
        if (!btn) return;
        inp.value = clamp((+inp.value || 0) + +btn.dataset.step, mn, mx);
        syncStepper(st); compute();
      });
      inp.addEventListener('change', () => { inp.value = clamp(Math.round(+inp.value) || mn, mn, mx); syncStepper(st); compute(); });
      inp.addEventListener('input', () => syncStepper(st));
      syncStepper(st);
    });

    $$('input[type="number"]', room).forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } }));
    $('.room__toggle', room).addEventListener('click', () => setOpen(room, !room.classList.contains('is-open')));

    roomsBox.appendChild(room);
    compute();
  };

  roomsBox.addEventListener('input', compute);
  roomsBox.addEventListener('change', compute);

  addRoom();

  return {
    breakdown() {
      return breakdown(readRoom(rooms()[0])).map(r => r.text.replace(/\u00A0/g, ' '));
    },
    summary() {
      // в заявку уходит обычный текст: неразрывные пробелы заменяем на обычные
      return `${describe(readRoom(rooms()[0]))} — от ${fmt(total || 0)} ₽`.replace(/\u00A0/g, ' ');
    }
  };
})();

/* ---------- 9. Аккордеон ---------- */
$$('.acc').forEach(item => {
  const btn = $('.acc__q', item);
  btn.addEventListener('click', () => {
    const open = !item.classList.contains('is-open');
    // одновременно открыт только один вопрос: остальные закрываются
    if (open) $$('.acc.is-open').forEach(other => {
      if (other === item) return;
      other.classList.remove('is-open');
      $('.acc__q', other).setAttribute('aria-expanded', 'false');
    });
    item.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  });
});

/* ---------- Формы заявок: отправка в облачную функцию (FORM_ENDPOINT) ---------- */
(() => {
  const PHONE_FALLBACK = '+7 (915) 038-48-58';

  // маска телефона: +7 (___) ___-__-__
  // скобка и дефисы появляются только когда после них уже есть цифра — тогда Backspace не упирается в служебный символ
  const formatPhone = value => {
    let d = value.replace(/\D/g, '');
    if (!d) return '';
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d[0] !== '7') d = '7' + d;
    d = d.slice(0, 11);
    let out = '+7';
    if (d.length > 1) out += ' (' + d.slice(1, 4);
    if (d.length > 4) out += ') ' + d.slice(4, 7);
    if (d.length > 7) out += '-' + d.slice(7, 9);
    if (d.length > 9) out += '-' + d.slice(9, 11);
    return out;
  };

  // записывает значение с маской и ставит курсор после того же количества цифр, что было слева от него
  const setMasked = (input, raw, caretRaw) => {
    const left = raw.slice(0, caretRaw);
    let n = left.replace(/\D/g, '').length;
    if (n && !/^\D*[78]/.test(left)) n += 1;   // код страны «7» дописывается маской
    const out = formatPhone(raw);
    let pos = 0, seen = 0;
    if (n > 0) for (pos = 0; pos < out.length && seen < n; pos++) if (/\d/.test(out[pos])) seen++;
    input.value = out;
    if (document.activeElement === input) input.setSelectionRange(pos, pos);
  };

  $$('input[type="tel"]').forEach(input => {
    // Backspace / Delete на служебном символе (пробел, скобка, дефис): маска вернула бы его на место,
    // поэтому вместе с ним удаляем ближайшую цифру
    let last = input.value;
    input.addEventListener('input', e => {
      const raw = input.value, caret = input.selectionStart ?? raw.length;
      if (e.inputType === 'deleteContentBackward' && last.length > raw.length && formatPhone(raw) === last) {
        let k = caret - 1;
        while (k >= 0 && !/\d/.test(raw[k])) k--;
        k = Math.max(k, 0);
        setMasked(input, raw.slice(0, k) + raw.slice(caret), k);
      } else if (e.inputType === 'deleteContentForward' && last.length > raw.length && formatPhone(raw) === last) {
        let k = caret;
        while (k < raw.length && !/\d/.test(raw[k])) k++;
        setMasked(input, raw.slice(0, caret) + raw.slice(k + 1), caret);
      } else {
        setMasked(input, raw, caret);
      }
      last = input.value;
    });
    input.addEventListener('focus', () => { if (!input.value) input.value = '+7 ('; last = input.value; });
    input.addEventListener('blur', () => { if (input.value.replace(/\D/g, '').length <= 1) input.value = ''; });
  });

  const validate = form => {
    let ok = true;
    const name = form.elements.name, phone = form.elements.phone, consent = form.elements.consent;
    const mark = (el, bad) => { el.closest('.input, .consent').classList.toggle('is-invalid', bad); if (bad) ok = false; };
    mark(name, name.value.trim().length < 2);
    mark(phone, phone.value.replace(/\D/g, '').length !== 11);
    mark(consent, !consent.checked);
    return ok;
  };

  $$('[data-lead-form]').forEach(form => {
    const status = $('.form__status', form);
    form.addEventListener('input', e => e.target.closest('.input, .consent')?.classList.remove('is-invalid'));

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!validate(form)) {
        status.textContent = 'Проверьте имя, телефон и согласие на обработку данных.';
        form.querySelector('.is-invalid input')?.focus();
        return;
      }
      const btn = $('button[type="submit"]', form);
      btn.disabled = true;
      status.textContent = 'Отправляем…';
      const data = Object.fromEntries(new FormData(form));
      data.consent = form.elements.consent.checked;
      data.page = location.href;

      try {
        const res = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        let json = null;
        try { json = await res.json(); } catch (_) {}
        if (!res.ok || !json || !json.ok) {
          const err = new Error((json && json.error) || res.status);
          err.userMessage = json && json.error;
          throw err;
        }
        // «Спасибо» — только после успешной отправки
        leadGoal(data.source);   // цель в Метрике — только после успешной отправки
        form.classList.add('is-sent');
        status.textContent = form.dataset.successMessage || 'Спасибо! Заявка отправлена, мы свяжемся с вами';
        form.reset();
      } catch (err) {
        status.textContent = (err.userMessage ? err.userMessage + ' ' : 'Не удалось отправить заявку. ') + `Позвоните нам: ${PHONE_FALLBACK}`;
      } finally {
        btn.disabled = false;
      }
    });
  });
})();

/* ---------- Заявка прямо в карточке «Стоимость под ключ»: телефон + согласие, расчёт уходит вместе с заявкой ---------- */
(() => {
  const box = $('[data-calc-lead]');
  if (!box) return;
  const phone = $('input[name="phone"]', box), consent = $('input[name="consent"]', box), trap = $('input[name="website"]', box);
  const btn = $('[data-calc-lead-submit]', box), status = $('.form__status', box);
  const mark = (el, bad) => el.closest('.input, .consent').classList.toggle('is-invalid', bad);
  box.addEventListener('input', e => e.target.closest('.input, .consent')?.classList.remove('is-invalid'));
  phone.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } });

  btn.addEventListener('click', async () => {
    const badPhone = phone.value.replace(/\D/g, '').length !== 11, badConsent = !consent.checked;
    mark(phone, badPhone); mark(consent, badConsent);
    if (badPhone || badConsent) {
      status.textContent = 'Проверьте телефон и согласие на обработку данных.';
      if (badPhone) phone.focus();
      return;
    }
    btn.disabled = true;
    status.textContent = 'Отправляем…';
    const rows = calc.breakdown();
    const data = {
      name: 'Без имени',   // имя в этой форме не спрашиваем; сервер требует непустое поле
      phone: phone.value, contact: 'Звонок', consent: true, website: trap.value,
      source: 'Калькулятор (карточка с ценой)',
      details: `Расчёт: ${calc.summary()}${rows.length ? ' | Разбивка: ' + rows.join('; ') : ''}`.slice(0, 1000),
      page: location.href
    };
    try {
      const res = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      let json = null;
      try { json = await res.json(); } catch (_) {}
      if (!res.ok || !json || !json.ok) { const err = new Error((json && json.error) || res.status); err.userMessage = json && json.error; throw err; }
      goal('lead_calc'); goal('lead_any');   // цели в Метрике — только после успешной отправки
      box.classList.add('is-sent');
      status.textContent = 'Готово! Мастер перезвонит и уточнит детали';
    } catch (err) {
      status.textContent = (err.userMessage ? err.userMessage + ' ' : 'Не удалось отправить заявку. ') + 'Позвоните нам: +7 (915) 038-48-58';
    } finally {
      btn.disabled = false;
    }
  });
})();

/* ---------- Плавающий мессенджер / кнопка «Написать» ---------- */
(() => {
  const box = $('#messenger');
  const toggle = $('.messenger__toggle', box);
  const set = open => {
    box.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', e => { e.stopPropagation(); set(!box.classList.contains('is-open')); });
  // кнопки «Написать»: на десктопе открывают плавающий список, на телефоне — шторку (см. ниже)
  $$('[data-messenger-toggle]').forEach(b => b.addEventListener('click', e => {
    if (window.matchMedia('(max-width: 899px), (orientation: landscape) and (max-height: 500px) and (max-width: 960px)').matches) return;
    e.stopPropagation();
    set(!box.classList.contains('is-open'));
  }));

  document.addEventListener('click', e => { if (!box.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
})();

/* ---------- Шторка «Написать»: открывается кнопкой в нижней панели ----------
   Закрытие: крестик, тап по фону, свайп вниз, Esc. */
(() => {
  const dlg = $('#msg-sheet');
  if (!dlg) return;
  const panel = $('.sheet__panel', dlg);
  let closing = false;

  const open = () => {
    if (dlg.open) return;
    closing = false;
    panel.style.transform = '';
    dlg.showModal();
    document.body.classList.add('is-locked');
    void panel.offsetHeight;   // фиксируем исходное положение, чтобы шторка выехала плавно
    dlg.classList.add('is-visible');
  };
  const close = () => {
    if (!dlg.open || closing) return;
    closing = true;
    panel.classList.remove('is-dragging');
    panel.style.transform = '';
    dlg.classList.remove('is-visible');
    setTimeout(() => { dlg.close(); finish(); }, reduceMotion ? 0 : 380);
  };
  const finish = () => {
    closing = false;
    dlg.classList.remove('is-visible');
    if (!$$('dialog.modal').some(d => d.open)) document.body.classList.remove('is-locked');
  };
  dlg.addEventListener('close', finish);
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });                 // Esc
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });               // тап по фону
  $('.sheet__close', dlg).addEventListener('click', close);
  $$('.sheet__link', dlg).forEach(a => a.addEventListener('click', () => setTimeout(close, 150)));
  $$('[data-messenger-toggle]').forEach(b => b.addEventListener('click', e => { if (!window.matchMedia('(max-width: 899px), (orientation: landscape) and (max-height: 500px) and (max-width: 960px)').matches) return; e.stopPropagation(); open(); }));

  // свайп вниз
  let startY = null, dy = 0, startT = 0, dragging = false;
  panel.addEventListener('pointerdown', e => { startY = e.clientY; dy = 0; startT = e.timeStamp; dragging = false; });
  panel.addEventListener('pointermove', e => {
    if (startY === null) return;
    dy = Math.max(0, e.clientY - startY);
    if (!dragging && dy > 6) { dragging = true; panel.classList.add('is-dragging'); try { panel.setPointerCapture(e.pointerId); } catch (_) {} }
    if (dragging) panel.style.transform = `translateY(${dy}px)`;
  });
  const end = e => {
    if (startY === null) return;
    const speed = dy / Math.max(1, e.timeStamp - startT);
    const was = dragging;
    startY = null; dragging = false;
    if (!was) return;
    panel.classList.remove('is-dragging');
    if (dy > 90 || speed > 0.6) close(); else panel.style.transform = '';
  };
  panel.addEventListener('pointerup', end);
  panel.addEventListener('pointercancel', end);
})();

/* ---------- Cookie-уведомление ----------
   Появляется после начала прокрутки или через 8 секунд, плавно.
   После «Ок» больше не показывается. */
(() => {
  const bar = $('#cookie');
  if (store.get('vela-cookie') === '1') return;
  let shown = false, timer;

  const show = () => {
    if (shown) return;
    shown = true;
    clearTimeout(timer);
    window.removeEventListener('scroll', onScroll);
    bar.hidden = false;
    void bar.offsetWidth;            // пересчёт стилей, чтобы сработал плавный переход
    bar.classList.add('is-visible');
  };
  const onScroll = () => { if (window.scrollY > 40) show(); };

  window.addEventListener('scroll', onScroll, { passive: true });
  timer = setTimeout(show, 8000);

  $('.cookie__btn', bar).addEventListener('click', () => {
    store.set('vela-cookie', '1');
    bar.classList.remove('is-visible');
    setTimeout(() => { bar.hidden = true; }, reduceMotion ? 0 : 700);
  });
})();

/* ---------- Год в подвале ---------- */
$$('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

/* ---------- Нижняя панель на телефоне: появляется, когда первый экран прокручен ---------- */
(() => {
  const hero = $('.hero');
  if (!hero) return;
  if (!('IntersectionObserver' in window)) { document.body.classList.add('bar-on'); return; }
  // панель показываем, когда на экране осталось меньше половины hero
  new IntersectionObserver(entries => {
    const e = entries[entries.length - 1];
    document.body.classList.toggle('bar-on', e.intersectionRatio < 0.5);
  }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] }).observe(hero);
})();

/* ---------- Нижняя панель: светлая на тёмных секциях (data-theme="dark"), тёмная на светлых и на первом экране ---------- */
(() => {
  const bar = $('.mobile-bar');
  const secs = $$('[data-theme]');
  if (!bar || !secs.length || !('IntersectionObserver' in window)) return;
  const under = new Set();
  const apply = () => {
    let top = null, best = -Infinity;
    under.forEach(el => { const t = el.getBoundingClientRect().top; if (t > best) { best = t; top = el; } });
    bar.classList.toggle('mobile-bar--light', !!top && top.dataset.theme === 'dark');
  };
  // следим за полосой у нижнего края экрана — там находится панель
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => e.isIntersecting ? under.add(e.target) : under.delete(e.target));
    apply();
  }, { rootMargin: '-92% 0px 0px 0px', threshold: 0 });
  secs.forEach(el => io.observe(el));
})();

/* ---------- Карусели (портфолио, отзывы): индикатор-точки и «Читать полностью» ---------- */
(() => {
  const phone = window.matchMedia('(max-width: 768px) and (min-height: 501px), (max-width: 768px) and (orientation: portrait)');
  const carousel = scroller => {
    const items = [...scroller.children];
    if (items.length < 2) return;
    const dots = document.createElement('div');
    dots.className = 'carousel-dots';
    dots.setAttribute('aria-hidden', 'true');
    items.forEach(() => dots.append(document.createElement('span')));
    scroller.after(dots);
    const upd = () => {
      const left = scroller.getBoundingClientRect().left + parseFloat(getComputedStyle(scroller).paddingLeft || 0);
      let best = 0, bd = Infinity;
      items.forEach((it, i) => { const d = Math.abs(it.getBoundingClientRect().left - left); if (d < bd) { bd = d; best = i; } });
      if (scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2) best = items.length - 1;
      [...dots.children].forEach((d, i) => d.classList.toggle('is-on', i === best));
    };
    scroller.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    upd();
  };
  const wg = $('.works-grid'); if (wg) carousel(wg);
  const rv = $('.reviews'); if (rv) carousel(rv);

  // отзывы: кнопка «Читать полностью» только у тех, что не влезают в 5 строк
  $$('.review').forEach(card => {
    const text = $('.review__text', card);
    if (!text) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'review__more';
    btn.textContent = 'Читать полностью';
    btn.setAttribute('aria-expanded', 'false');
    text.after(btn);
    btn.addEventListener('click', () => {
      const open = card.classList.toggle('is-open');
      btn.textContent = open ? 'Свернуть' : 'Читать полностью';
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  const measure = () => {
    $$('.review').forEach(card => {
      if (card.classList.contains('is-open')) return;
      const text = $('.review__text', card);
      card.classList.toggle('is-long', phone.matches && text.scrollHeight > text.clientHeight + 1);
    });
  };
  measure();
  window.addEventListener('resize', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
})();
