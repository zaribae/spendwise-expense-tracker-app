import json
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
            description = (body.get('description') or '').strip()
            total_amount = Decimal(str(body.get('totalAmount') or 0))
            raw_participants = body.get('participants') or []
            names = [str(p).strip() for p in raw_participants if str(p).strip()]
            include_self = bool(body.get('includeSelf', True))

            if not description or total_amount <= 0 or not names:
                return create_response(400, {'error': 'description, totalAmount > 0, and participants are required.'})

            divisor = len(names) + (1 if include_self else 0)
            amount_per_person = (total_amount / Decimal(str(divisor))).quantize(Decimal('1'))
            now_wib = datetime.now(WIB).isoformat()

            item = {
                'splitId': str(uuid.uuid4()),
                'userId': user_id,
                'description': description,
                'totalAmount': total_amount,
                'amountPerPerson': amount_per_person,
                'participants': [{'name': n, 'amountOwed': amount_per_person, 'status': 'UNPAID'} for n in names],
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
