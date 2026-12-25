import json
import os
import re
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import boto3
from boto3.dynamodb.conditions import Key

WIB = timezone(timedelta(hours=7))

dynamodb = boto3.resource('dynamodb')
split_bills_table = dynamodb.Table('SplitBills')
assets_table = dynamodb.Table('Assets')
history_table = dynamodb.Table('AssetHistory')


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


def clean_json_content(content):
    content = content.strip()
    match = re.search(r'```(?:json)?(.*?)```', content, re.DOTALL | re.IGNORECASE)
    if match:
        content = match.group(1).strip()
    start_idx = content.find('{')
    end_idx = content.rfind('}')
    if start_idx != -1 and end_idx != -1:
        return content[start_idx:end_idx + 1].strip()
    return content


def parse_receipt_with_groq(image_base64, note=''):
    api_key = os.environ.get('GROQ_API_KEY')
    if not api_key:
        raise ValueError('GROQ_API_KEY is not configured.')

    note_text = (note or '').strip()
    note_clause = (
        f'\nUser note: "{note_text}"\n'
        'If the user note mentions who ordered what or participant names, list all mentioned people in "participants" '
        '(use "Saya" if user refers to themselves) and put their names in each item\'s "suggestedAssignees".'
    ) if note_text else ''

    prompt = f"""Extract receipt items and totals for Indonesian Rupiah (IDR) split billing.
{note_clause}
Rules:
- All prices, tax, service, discount, and totalAmount must be integer numbers in IDR (no currency symbols or separators).
- If tax, service, or discount is not present, use 0.
- Each item in "items" must have: "name" (string), "price" (integer total line price), "suggestedAssignees" (array of strings, empty if unknown).

Output ONLY 1 raw JSON object:
{{"storeName": "", "items": [{{"name": "", "price": 0, "suggestedAssignees": []}}], "tax": 0, "service": 0, "discount": 0, "totalAmount": 0, "participants": []}}"""

    if image_base64:
        model = 'qwen/qwen3.8-27b'
        messages = [{
            'role': 'user',
            'content': [
                {'type': 'text', 'text': prompt},
                {'type': 'image_url', 'image_url': {'url': image_base64}},
            ],
        }]
    else:
        model = os.environ.get('GROQ_MODEL', 'openai/gpt-oss-120b')
        messages = [
            {'role': 'system', 'content': 'You output only raw JSON.'},
            {'role': 'user', 'content': prompt},
        ]

    payload = json.dumps({'model': model, 'messages': messages, 'temperature': 0.1}).encode('utf-8')
    req = urllib.request.Request(
        'https://api.groq.com/openai/v1/chat/completions',
        data=payload,
        headers={
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json',
            'User-Agent': 'DompetHub/1.0',
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            res_data = json.loads(resp.read().decode('utf-8'))
    except urllib.error.HTTPError as http_err:
        err_body = http_err.read().decode('utf-8', errors='replace')
        print(f"Groq API HTTP {http_err.code}: {err_body}")
        raise RuntimeError(f"Groq API HTTP {http_err.code}: {err_body[:300]}")

    parsed = json.loads(clean_json_content(res_data['choices'][0]['message']['content']))
    return {
        'storeName': str(parsed.get('storeName') or 'Patungan').strip(),
        'items': parsed.get('items') or [],
        'tax': int(round(float(parsed.get('tax') or 0))),
        'service': int(round(float(parsed.get('service') or 0))),
        'discount': int(round(float(parsed.get('discount') or 0))),
        'totalAmount': int(round(float(parsed.get('totalAmount') or 0))),
        'participants': [str(p).strip() for p in (parsed.get('participants') or []) if str(p).strip()],
    }


def lambda_handler(event, context):
    method = event.get('httpMethod', '')
    if method == 'OPTIONS':
        return create_response(200, {'ok': True})

    try:
        user_id = get_user_id(event)
        path_params = event.get('pathParameters') or {}
        split_id = path_params.get('splitId')

        if method == 'GET':
            resp = split_bills_table.query(
                IndexName='UserIdIndex',
                KeyConditionExpression=Key('userId').eq(user_id),
            )
            items = sorted(resp.get('Items', []), key=lambda x: x.get('createdAt', ''), reverse=True)
            return create_response(200, items)

        if method == 'POST':
            body = json.loads(event.get('body') or '{}')

            if body.get('action') == 'parse_receipt':
                image_b64 = body.get('imageBase64') or ''
                note = body.get('note') or ''
                if not image_b64 and not note.strip():
                    return create_response(400, {'error': 'imageBase64 or note is required.'})
                parsed = parse_receipt_with_groq(image_b64, note)
                return create_response(200, parsed)

            description = (body.get('description') or '').strip()
            total_amount = Decimal(str(body.get('totalAmount') or 0))
            raw_participants = body.get('participants') or []
            now_wib = datetime.now(WIB).isoformat()

            if raw_participants and isinstance(raw_participants[0], dict):
                participants_data = []
                for p in raw_participants:
                    p_name = str(p.get('name', '')).strip()
                    p_owed = float(p.get('amountOwed') or 0)
                    if p_name and p_owed > 0:
                        participants_data.append({
                            'name': p_name,
                            'amountOwed': Decimal(str(round(p_owed))),
                            'items': [str(i) for i in (p.get('items') or []) if str(i).strip()],
                            'status': 'UNPAID',
                        })
                if not description or total_amount <= 0 or not participants_data:
                    return create_response(400, {'error': 'description, totalAmount > 0, and participants are required.'})
                split_mode = 'ITEMIZED'
                amount_per_person = Decimal('0')
            else:
                names = [str(p).strip() for p in raw_participants if str(p).strip()]
                include_self = bool(body.get('includeSelf', True))
                if not description or total_amount <= 0 or not names:
                    return create_response(400, {'error': 'description, totalAmount > 0, and participants are required.'})
                divisor = len(names) + (1 if include_self else 0)
                amount_per_person = (total_amount / Decimal(str(divisor))).quantize(Decimal('1'))
                participants_data = [{'name': n, 'amountOwed': amount_per_person, 'status': 'UNPAID'} for n in names]
                split_mode = 'EQUAL'

            item = {
                'splitId': str(uuid.uuid4()),
                'userId': user_id,
                'description': description,
                'totalAmount': total_amount,
                'amountPerPerson': amount_per_person,
                'splitMode': split_mode,
                'participants': participants_data,
                'status': 'OPEN',
                'createdAt': now_wib,
            }
            split_bills_table.put_item(Item=item)
            return create_response(201, item)

        if method == 'PUT' and split_id:
            resp = split_bills_table.get_item(Key={'splitId': split_id})
            item = resp.get('Item')
            if not item or item.get('userId') != user_id:
                return create_response(404, {'error': 'Split bill not found.'})

            body = json.loads(event.get('body') or '{}')
            participant_name = body.get('participantName')
            new_status = body.get('status', 'PAID')
            credit_asset_id = body.get('creditAssetId')

            participants = item.get('participants', [])
            credited_amount = Decimal('0')

            for p in participants:
                if p.get('name') == participant_name:
                    prev_status = p.get('status')
                    p['status'] = new_status
                    if prev_status != 'PAID' and new_status == 'PAID':
                        credited_amount = Decimal(str(p.get('amountOwed', 0)))
                    break

            all_paid = all(p.get('status') == 'PAID' for p in participants) if participants else True
            bill_status = 'CLOSED' if all_paid else 'OPEN'

            split_bills_table.update_item(
                Key={'splitId': split_id},
                UpdateExpression='SET participants = :p, #st = :s',
                ExpressionAttributeNames={'#st': 'status'},
                ExpressionAttributeValues={':p': participants, ':s': bill_status},
            )

            if credit_asset_id and credited_amount > 0:
                asset_resp = assets_table.get_item(Key={'userId': user_id, 'assetId': credit_asset_id})
                asset_item = asset_resp.get('Item')
                if asset_item:
                    now_wib = datetime.now(WIB)
                    new_balance = Decimal(str(asset_item.get('amount', 0))) + credited_amount
                    assets_table.update_item(
                        Key={'userId': user_id, 'assetId': credit_asset_id},
                        UpdateExpression='SET amount = :val, updatedAt = :t',
                        ExpressionAttributeValues={':val': new_balance, ':t': now_wib.isoformat()},
                    )
                    history_table.put_item(Item={
                        'assetId': credit_asset_id,
                        'date': now_wib.strftime('%Y-%m-%d'),
                        'amount': new_balance,
                        'userId': user_id,
                    })

            item['participants'] = participants
            item['status'] = bill_status
            return create_response(200, item)

        if method == 'DELETE' and split_id:
            resp = split_bills_table.get_item(Key={'splitId': split_id})
            item = resp.get('Item')
            if not item or item.get('userId') != user_id:
                return create_response(404, {'error': 'Split bill not found.'})

            split_bills_table.delete_item(Key={'splitId': split_id})
            return create_response(200, {'deleted': split_id})

        return create_response(405, {'error': 'Method not allowed.'})
    except Exception as exc:
        print(f"SplitBills error: {exc}")
        return create_response(500, {'error': 'Internal server error', 'details': str(exc)})
