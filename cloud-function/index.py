"""Приём заявок с сайта VELA (Yandex Cloud Functions, Python 3.12, только стандартная библиотека).

Точка входа: index.handler
Переменные окружения: TELEGRAM_TOKEN, TELEGRAM_CHAT_ID, SMTP_HOST (по умолчанию smtp.timeweb.ru),
SMTP_USER, SMTP_PASSWORD, MAIL_TO. Необязательная: EXTRA_ORIGINS (доп. адреса сайта через запятую).
"""
import base64
import json
import os
import re
import smtplib
import ssl
import urllib.parse
import urllib.request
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


def _send_telegram(text):
    url = f"https://api.telegram.org/bot{os.environ['TELEGRAM_TOKEN']}/sendMessage"
    data = urllib.parse.urlencode({
        'chat_id': os.environ['TELEGRAM_CHAT_ID'],
        'text': text,
        'disable_web_page_preview': 'true',
    }).encode()
    with urllib.request.urlopen(urllib.request.Request(url, data=data), timeout=10) as resp:
        if not json.loads(resp.read().decode()).get('ok'):
            raise RuntimeError('Telegram вернул ok=false')


def handler(event, context):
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

    delivered = False
    for send in (lambda: _send_mail(text, name), lambda: _send_telegram(text)):
        try:
            send()
            delivered = True
        except Exception as exc:  # ошибка одного канала не должна терять заявку
            print(f'Ошибка отправки: {type(exc).__name__}: {exc}'.replace(os.environ.get('TELEGRAM_TOKEN', '\0'), '***'))

    if delivered:
        return _response(200, {'ok': True}, allowed)
    return _response(502, {'ok': False, 'error': 'Не удалось отправить заявку.'}, allowed)
