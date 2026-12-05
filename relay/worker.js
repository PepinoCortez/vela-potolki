// Релей заявок в Telegram (Cloudflare Worker).
// Зачем: из российского дата-центра (Yandex Cloud) api.telegram.org недоступен, а Cloudflare — доступен.
// Функция Yandex Cloud шлёт сюда POST {"text": "..."} с заголовком X-Relay-Secret; Worker пересылает текст в Telegram.
//
// Секреты (только в Cloudflare, в репозитории их нет):
//   RELAY_SECRET     — общий секрет с функцией Yandex Cloud
//   TELEGRAM_TOKEN   — токен бота от @BotFather
//   TELEGRAM_CHAT_ID — id чата, куда слать заявки
// Задаются командой: npx wrangler secret put <ИМЯ>

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

// сравнение секретов за постоянное время (через хэши одинаковой длины)
async function sameSecret(given, expected) {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(given)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

export default {
  async fetch(request, env) {
    // без верного секрета — 403, ничего не раскрываем
    const given = request.headers.get('X-Relay-Secret') || '';
    if (!env.RELAY_SECRET || !(await sameSecret(given, env.RELAY_SECRET))) {
      return json({ ok: false }, 403);
    }

    // проверка связи: GET с верным секретом
    if (request.method === 'GET') return json({ ok: true, relay: 'up' });
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);

    let text = '';
    try {
      const body = await request.json();
      text = typeof body.text === 'string' ? body.text.trim().slice(0, 3900) : '';
    } catch (_) {
      return json({ ok: false, error: 'bad json' }, 400);
    }
    if (!text) return json({ ok: false, error: 'empty text' }, 400);

    if (!env.TELEGRAM_TOKEN || !env.TELEGRAM_CHAT_ID) {
      return json({ ok: false, error: 'telegram secrets are not set' }, 500);
    }

    let tg, data = {};
    try {
      tg = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
      });
      data = await tg.json().catch(() => ({}));
    } catch (e) {
      return json({ ok: false, error: 'telegram unreachable' }, 502);
    }
    if (!tg.ok || !data.ok) {
      // код и description Telegram — для лога функции; токена здесь нет
      return json({ ok: false, status: tg.status, description: data.description || 'telegram error' }, 502);
    }
    return json({ ok: true });
  },
};
