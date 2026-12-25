import json
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import boto3

WIB = timezone(timedelta(hours=7))

dynamodb = boto3.resource('dynamodb')
assets_table = dynamodb.Table('Assets')
history_table = dynamodb.Table('AssetHistory')
transactions_table = dynamodb.Table('Transactions')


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
            'Access-Control-Allow-Methods': 'OPTIONS,POST',
        },
        'body': json.dumps(body, cls=DecimalEncoder),
    }


def get_user_id(event):
    return event['requestContext']['authorizer']['claims']['sub']


def lambda_handler(event, context):
    if event.get('httpMethod') == 'OPTIONS':
        return create_response(200, {'ok': True})

    try:
        user_id = get_user_id(event)
        body = json.loads(event.get('body') or '{}')

        from_id = body.get('fromAssetId')
        to_id = body.get('toAssetId')
        amount = Decimal(str(body.get('amount') or 0))
        admin_fee = Decimal(str(body.get('adminFee') or 0))
        note = (body.get('note') or '').strip()

        if not from_id or not to_id or from_id == to_id:
            return create_response(400, {'error': 'Source and destination wallets must be different.'})
        if amount <= 0 or admin_fee < 0:
            return create_response(400, {'error': 'Transfer amount must be > 0 and adminFee >= 0.'})

        from_item = assets_table.get_item(Key={'userId': user_id, 'assetId': from_id}).get('Item')
        to_item = assets_table.get_item(Key={'userId': user_id, 'assetId': to_id}).get('Item')

        if not from_item or not to_item:
            return create_response(404, {'error': 'Source or destination asset not found.'})

        now_wib = datetime.now(WIB)
        now_iso = now_wib.isoformat()
        today_str = now_wib.strftime('%Y-%m-%d')

        new_from_balance = Decimal(str(from_item.get('amount', 0))) - amount - admin_fee
        new_to_balance = Decimal(str(to_item.get('amount', 0))) + amount

        assets_table.update_item(
            Key={'userId': user_id, 'assetId': from_id},
            UpdateExpression='SET amount = :val, updatedAt = :t',
            ExpressionAttributeValues={':val': new_from_balance, ':t': now_iso},
        )
        assets_table.update_item(
            Key={'userId': user_id, 'assetId': to_id},
            UpdateExpression='SET amount = :val, updatedAt = :t',
            ExpressionAttributeValues={':val': new_to_balance, ':t': now_iso},
        )

        history_table.put_item(Item={'assetId': from_id, 'date': today_str, 'amount': new_from_balance, 'userId': user_id})
        history_table.put_item(Item={'assetId': to_id, 'date': today_str, 'amount': new_to_balance, 'userId': user_id})

        if admin_fee > 0:
            desc = f"Biaya Admin Transfer: {from_item.get('name')} → {to_item.get('name')}"
            if note:
                desc = f"{desc} ({note})"
            transactions_table.put_item(Item={
                'userId': user_id,
                'transactionId': str(uuid.uuid4()),
                'amount': admin_fee,
                'type': 'expense',
                'category': 'Other',
                'description': desc,
                'date': today_str,
                'assetId': from_id,
                'createdAt': now_iso,
            })

        return create_response(200, {
            'message': 'Transfer completed',
            'fromBalance': new_from_balance,
            'toBalance': new_to_balance,
        })
    except Exception as exc:
        print(f"Transfer error: {exc}")
        return create_response(500, {'error': 'Transfer failed', 'details': str(exc)})
