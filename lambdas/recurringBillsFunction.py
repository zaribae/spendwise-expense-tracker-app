import calendar
import json
import os
import urllib.request
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import boto3
from boto3.dynamodb.conditions import Attr, Key

WIB = timezone(timedelta(hours=7))

dynamodb = boto3.resource('dynamodb')
bills_table = dynamodb.Table('RecurringBills')
transactions_table = dynamodb.Table('Transactions')
assets_table = dynamodb.Table('Assets')
history_table = dynamodb.Table('AssetHistory')
links_table = dynamodb.Table('TelegramLinks')


class DecimalEncoder(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, Decimal):
            return float(o)
        return super().default(o)


def create_response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,Authorization,x-api-key',
            'Access-Control-Allow-Methods': 'OPTIONS,GET,POST,PUT,DELETE',
        },
        'body': json.dumps(body, cls=DecimalEncoder),
    }


def get_user_id(event):
    return event['requestContext']['authorizer']['claims']['sub']


def send_telegram_reminder(chat_id, text):
    token = os.environ.get('TELEGRAM_TOKEN')
    if not token:
        return
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    data = json.dumps({'chat_id': chat_id, 'text': text, 'parse_mode': 'Markdown'}).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
    try:
        urllib.request.urlopen(req, timeout=5)
    except Exception as exc:
        print(f"Telegram send error for {chat_id}: {exc}")


def run_scheduled_reminders():
    today_wib = datetime.now(WIB).date()
    curr_month = today_wib.strftime('%Y-%m')
    max_day = calendar.monthrange(today_wib.year, today_wib.month)[1]

    resp = bills_table.scan(FilterExpression=Attr('isActive').eq(True))
    bills = resp.get('Items', [])

    due_by_user = {}
    for b in bills:
        # shortcut: uses calendar next-due window without querying Cognito custom:payday per user; upgrade if per-user cycle overrides need custom reminder timing
        due_day_raw = max(1, min(31, int(b.get('dueDay', 1))))
        this_month_due = date(today_wib.year, today_wib.month, min(max_day, due_day_raw))
        if this_month_due >= today_wib:
            target_date = this_month_due
        else:
            next_year = today_wib.year + (1 if today_wib.month == 12 else 0)
            next_month = 1 if today_wib.month == 12 else today_wib.month + 1
            next_max_day = calendar.monthrange(next_year, next_month)[1]
            target_date = date(next_year, next_month, min(next_max_day, due_day_raw))

        target_month = target_date.strftime('%Y-%m')
        if b.get('lastPaidMonth') in (curr_month, target_month):
            continue

        days_left = (target_date - today_wib).days
        if 0 <= days_left <= 3:
            due_by_user.setdefault(b['userId'], []).append((b, days_left))

    if not due_by_user:
        return {'notified': 0}

    links_resp = links_table.scan()
    chat_by_user = {}
    for item in links_resp.get('Items', []):
        pk = item.get('pk', '')
        if pk.startswith('CHAT#') and item.get('userId'):
            chat_by_user[item['userId']] = pk.replace('CHAT#', '', 1)

    notified = 0
    for user_id, items in due_by_user.items():
        chat_id = chat_by_user.get(user_id)
        if not chat_id:
            continue
        lines = ["🔔 *Pengingat Tagihan Rutin DompetHub*", ""]
        for bill, days_left in items:
            when = "HARI INI" if days_left == 0 else f"H-{days_left}"
            amt = int(bill.get('amount', 0))
            lines.append(f"• *{bill['name']}* — Rp{amt:,} ({when}, tgl {bill['dueDay']})")
        lines.append("\nBuka web DompetHub atau balas di sini setelah membayar.")
        send_telegram_reminder(chat_id, "\n".join(lines))
        notified += 1

    return {'notified': notified}


def lambda_handler(event, context):
    if event.get('source') == 'aws.events':
        result = run_scheduled_reminders()
        return {'statusCode': 200, 'body': json.dumps(result)}

    method = event.get('httpMethod', '')
    if method == 'OPTIONS':
        return create_response(200, {'ok': True})

    try:
        user_id = get_user_id(event)
        path_params = event.get('pathParameters') or {}
        bill_id = path_params.get('billId')

        if method == 'GET':
            resp = bills_table.query(KeyConditionExpression=Key('userId').eq(user_id))
            items = sorted(resp.get('Items', []), key=lambda x: int(x.get('dueDay', 1)))
            return create_response(200, items)

        if method == 'POST':
            body = json.loads(event.get('body') or '{}')
            name = (body.get('name') or '').strip()
            amount = Decimal(str(body.get('amount') or 0))
            due_day = max(1, min(31, int(body.get('dueDay') or 1)))
            category = (body.get('category') or 'Utilities').strip()
            asset_id = body.get('assetId') or ''

            if not name or amount <= 0:
                return create_response(400, {'error': 'name and amount > 0 are required.'})

            now_iso = datetime.now(WIB).isoformat()
            item = {
                'userId': user_id,
                'billId': str(uuid.uuid4()),
                'name': name,
                'amount': amount,
                'dueDay': due_day,
                'category': category,
                'assetId': asset_id,
                'isActive': True,
                'lastPaidMonth': '',
                'createdAt': now_iso,
            }
            bills_table.put_item(Item=item)
            return create_response(201, item)

        if method == 'PUT' and bill_id:
            existing = bills_table.get_item(Key={'userId': user_id, 'billId': bill_id}).get('Item')
            if not existing:
                return create_response(404, {'error': 'Bill not found.'})

            body = json.loads(event.get('body') or '{}')
            now_wib = datetime.now(WIB)

            if body.get('action') == 'pay':
                paid_cycle = (body.get('cycleKey') or '').strip() or now_wib.strftime('%Y-%m')
                today_str = now_wib.strftime('%Y-%m-%d')
                amount = Decimal(str(existing.get('amount', 0)))
                asset_id = body.get('assetId') or existing.get('assetId') or None

                bills_table.update_item(
                    Key={'userId': user_id, 'billId': bill_id},
                    UpdateExpression='SET lastPaidMonth = :m',
                    ExpressionAttributeValues={':m': paid_cycle},
                )
                transactions_table.put_item(Item={
                    'userId': user_id,
                    'transactionId': str(uuid.uuid4()),
                    'amount': amount,
                    'type': 'expense',
                    'category': existing.get('category', 'Utilities'),
                    'description': f"Tagihan: {existing.get('name')}",
                    'date': today_str,
                    'assetId': asset_id,
                    'createdAt': now_wib.isoformat(),
                })
                if asset_id:
                    asset_item = assets_table.get_item(Key={'userId': user_id, 'assetId': asset_id}).get('Item')
                    if asset_item:
                        new_bal = Decimal(str(asset_item.get('amount', 0))) - amount
                        assets_table.update_item(
                            Key={'userId': user_id, 'assetId': asset_id},
                            UpdateExpression='SET amount = :val, updatedAt = :t',
                            ExpressionAttributeValues={':val': new_bal, ':t': now_wib.isoformat()},
                        )
                        history_table.put_item(Item={
                            'assetId': asset_id,
                            'date': today_str,
                            'amount': new_bal,
                            'userId': user_id,
                        })
                existing['lastPaidMonth'] = paid_cycle
                return create_response(200, existing)

            is_active = body.get('isActive', existing.get('isActive', True))
            name = (body.get('name') or existing.get('name')).strip()
            amount = Decimal(str(body.get('amount') or existing.get('amount')))
            due_day = max(1, min(31, int(body.get('dueDay', existing.get('dueDay', 1)))))
            category = body.get('category', existing.get('category', 'Utilities'))

            bills_table.update_item(
                Key={'userId': user_id, 'billId': bill_id},
                UpdateExpression='SET #nm = :n, amount = :a, dueDay = :d, category = :c, isActive = :act',
                ExpressionAttributeNames={'#nm': 'name'},
                ExpressionAttributeValues={
                    ':n': name,
                    ':a': amount,
                    ':d': due_day,
                    ':c': category,
                    ':act': bool(is_active),
                },
            )
            existing.update({'name': name, 'amount': amount, 'dueDay': due_day, 'category': category, 'isActive': bool(is_active)})
            return create_response(200, existing)

        if method == 'DELETE' and bill_id:
            existing = bills_table.get_item(Key={'userId': user_id, 'billId': bill_id}).get('Item')
            if not existing:
                return create_response(404, {'error': 'Bill not found.'})
            bills_table.delete_item(Key={'userId': user_id, 'billId': bill_id})
            return create_response(200, {'deleted': bill_id})

        return create_response(405, {'error': 'Method not allowed.'})
    except Exception as exc:
        print(f"RecurringBills error: {exc}")
        return create_response(500, {'error': 'Internal server error', 'details': str(exc)})
