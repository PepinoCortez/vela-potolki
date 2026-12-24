"""Приём заявок с сайта VELA (Yandex Cloud Functions, Python 3.12, только стандартная библиотека).

Точка входа: index.handler
Переменные окружения: SMTP_HOST (по умолчанию smtp.timeweb.ru), SMTP_USER, SMTP_PASSWORD, MAIL_TO,
RELAY_URL (адрес Cloudflare Worker, который пересылает заявку в Telegram) и RELAY_SECRET (общий секрет с Worker'ом).
Необязательная: EXTRA_ORIGINS (доп. адреса сайта через запятую).
Токен бота и chat id здесь не хранятся: они лежат только в секретах Worker'а (api.telegram.org из РФ недоступен).

Проверка связи с релеем (вкладка «Тестирование», тело события): {"relay_check": true}
"""
import base64
import json
import os
import re
import smtplib
import ssl
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

# Сайты, которым разрешено отправлять заявки (CORS).
# ВАЖНО: замените ВАШ_ЛОГИН на свой логин GitHub (или задайте EXTRA_ORIGINS в переменных окружения).
ALLOWED_ORIGINS = {
    'https://vela-potolki.ru',
    'https://www.vela-potolki.ru',
    'https://ВАШ_ЛОГИН.github.io',
}
ALLOWED_ORIGINS |= {o.strip().rstrip('/') for o in os.environ.get('EXTRA_ORIGINS', '').split(',') if o.strip()}

CONTACTS = ('Звонок', 'WhatsApp', 'Telegram', 'MAX')
TELEGRAM_TIMEOUT = 10      # секунд на одну попытку отправки в релей
TELEGRAM_RETRY_DELAY = 1   # пауза перед повторной попыткой, секунд
TELEGRAM_BUDGET = 14       # секунд на весь Telegram-канал (обе попытки и пауза): общий таймаут функции — 15
UA = 'vela-form/1.0'
MSK = timezone(timedelta(hours=3))


def _clean(value, limit):
    value = value if isinstance(value, str) else ''
    value = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', value)
    return re.sub(r'\s+', ' ', value).strip()[:limit]


def _response(status, body, origin=None):
    headers = {'Content-Type': 'application/json; charset=utf-8', 'Vary': 'Origin'}
    if origin:
        headers.update({
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '86400',
        })
    return {'statusCode': status, 'headers': headers, 'body': json.dumps(body, ensure_ascii=False)}


def _send_mail(text, name):
    host = os.environ.get('SMTP_HOST', 'smtp.timeweb.ru')
    user = os.environ['SMTP_USER']
    password = os.environ['SMTP_PASSWORD']
    msg = EmailMessage()
    msg['Subject'] = f'Заявка с сайта: {name}'
    msg['From'] = user
    msg['To'] = os.environ['MAIL_TO']
    msg.set_content(text)
    with smtplib.SMTP_SSL(host, 465, context=ssl.create_default_context(), timeout=15) as smtp:
        smtp.login(user, password)
        smtp.send_message(msg)


def _safe(message):
    """Убирает секреты из текста перед записью в лог."""
    for key in ('RELAY_SECRET', 'SMTP_PASSWORD'):
        value = os.environ.get(key)
        if value:
            message = message.replace(value, '***')
    return message


def _describe(exc):
    """Короткая причина ошибки для лога: код ответа и description, без секретов."""
    if isinstance(exc, urllib.error.HTTPError):
        try:
            body = json.loads(exc.read().decode('utf-8', 'replace'))
            detail = body.get('description') or body.get('error') or ''
            if body.get('status'):
                detail = f"Telegram {body['status']}: {detail}"
        except Exception:
            detail = ''
        return _safe(f'HTTP {exc.code} {exc.reason} {detail}'.strip())
    return _safe(f'{type(exc).__name__}: {exc}')


def _relay_request(method, payload=None, timeout=TELEGRAM_TIMEOUT):
    url = os.environ['RELAY_URL']
    headers = {'X-Relay-Secret': os.environ['RELAY_SECRET'], 'User-Agent': UA}
    data = None
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        headers['Content-Type'] = 'application/json; charset=utf-8'
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode('utf-8'))


def _send_telegram(text):
    """Telegram через релей (Cloudflare Worker): прямой api.telegram.org из РФ недоступен.
    Две попытки: при ошибке или таймауте — пауза 1 с и ещё одна. Вторая попытка не выходит за TELEGRAM_BUDGET,
    чтобы вся функция укладывалась в 15 с. Причина каждой неудачи пишется в лог."""
    started = time.time()
    last = None
    for attempt in (1, 2):
        if attempt == 2:
            time.sleep(TELEGRAM_RETRY_DELAY)
        timeout = min(TELEGRAM_TIMEOUT, TELEGRAM_BUDGET - (time.time() - started))
        if timeout < 1:
            print(f'Telegram: попытка {attempt} пропущена — не осталось времени в бюджете {TELEGRAM_BUDGET} с')
            break
        t0 = time.time()
        try:
            if _relay_request('POST', {'text': text}, timeout=timeout).get('ok'):
                if attempt == 2:
                    print('Telegram: отправлено со второй попытки')
                return
            last = RuntimeError('релей вернул ok=false')
        except Exception as exc:
            last = exc
        print(f'Telegram: попытка {attempt} не удалась за {round((time.time() - t0) * 1000)} мс: {_describe(last)}')
    raise last if last else RuntimeError('Telegram: не удалось отправить')


def _relay_check():
    """Диагностика из «Тестирования»: доступен ли Cloudflare и отвечает ли релей. Никаких заявок не шлёт."""
    result = {}
    for label, fn in (
        ('cloudflare', lambda: urllib.request.urlopen(
            urllib.request.Request('https://www.cloudflare.com/cdn-cgi/trace', headers={'User-Agent': UA}), timeout=5).status),
        ('relay', lambda: _relay_request('GET', timeout=5)),
    ):
        started = time.time()
        try:
            result[label] = {'ok': True, 'answer': fn(), 'ms': round((time.time() - started) * 1000)}
        except Exception as exc:
            result[label] = {'ok': False, 'error': _describe(exc), 'ms': round((time.time() - started) * 1000)}
    print('relay_check:', json.dumps(result, ensure_ascii=False))
    return {'statusCode': 200, 'headers': {'Content-Type': 'application/json'}, 'body': json.dumps(result, ensure_ascii=False)}


def handler(event, context):
    # служебная проверка связи: приходит только из консоли («Тестирование»), у HTTP-вызовов всегда есть httpMethod
    if event.get('relay_check') is True and not event.get('httpMethod'):
        return _relay_check()

    headers = {k.lower(): v for k, v in (event.get('headers') or {}).items()}
    origin = headers.get('origin', '').rstrip('/')
    allowed = origin if origin in ALLOWED_ORIGINS else None
    method = (event.get('httpMethod') or '').upper()

    if method == 'OPTIONS':
        return _response(204 if allowed else 403, {} if allowed else {'ok': False}, allowed)
    if method != 'POST':
        return _response(405, {'ok': False, 'error': 'Метод не поддерживается.'}, allowed)
    if not allowed:
        return _response(403, {'ok': False, 'error': 'Доступ запрещён.'})

    try:
        raw = event.get('body') or ''
        if event.get('isBase64Encoded'):
            raw = base64.b64decode(raw).decode('utf-8')
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise ValueError
    except Exception:
        return _response(400, {'ok': False, 'error': 'Некорректный запрос.'}, allowed)

    # ловушка для ботов: человек это поле не видит; боту отвечаем «успех» и ничего не отправляем
    if _clean(data.get('website'), 100):
        return _response(200, {'ok': True}, allowed)

    name = _clean(data.get('name'), 80)
    phone = _clean(data.get('phone'), 30)
    contact = _clean(data.get('contact'), 20)
    address = _clean(data.get('address'), 200)
    calc = _clean(data.get('details'), 1000)
    source = _clean(data.get('source'), 60)
    page = _clean(data.get('page'), 300)

    if len(name) < 2:
        return _response(422, {'ok': False, 'error': 'Укажите имя.'}, allowed)
    digits = re.sub(r'\D', '', phone)
    if len(digits) != 11 or digits[0] not in '78':
        return _response(422, {'ok': False, 'error': 'Проверьте номер телефона.'}, allowed)
    if not data.get('consent'):
        return _response(422, {'ok': False, 'error': 'Нужно согласие на обработку данных.'}, allowed)
    if contact not in CONTACTS:
        contact = 'Звонок'
    if page and not re.match(r'^https?://', page, re.I):
        page = ''

    lines = ['Новая заявка с сайта VELA', '', f'Имя: {name}', f'Телефон: {phone}', f'Способ связи: {contact}']
    if address:
        lines.append(f'Адрес: {address}')
    lines.append(f'Расчёт из калькулятора: {calc or "—"}')
    if source:
        lines.append(f'Откуда: {source}')
    lines.append(f'Страница: {page or "—"}')
    lines.append(f'Время заявки: {datetime.now(MSK):%d.%m.%Y %H:%M:%S} (МСК)')
    text = '\n'.join(lines)

    # почта и Telegram — параллельно; ошибка одного канала не должна терять заявку
    def attempt(label, send):
        try:
            send()
            return True
        except Exception as exc:
            print(f'Ошибка отправки ({label}): {_describe(exc)}')
            return False

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(attempt, 'почта', lambda: _send_mail(text, name)),
                   pool.submit(attempt, 'telegram', lambda: _send_telegram(text))]
        delivered = any([f.result() for f in futures])

    if delivered:
        return _response(200, {'ok': True}, allowed)
    return _response(502, {'ok': False, 'error': 'Не удалось отправить заявку.'}, allowed)
