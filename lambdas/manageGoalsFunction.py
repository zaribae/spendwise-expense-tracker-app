import json
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import boto3
from boto3.dynamodb.conditions import Key

WIB = timezone(timedelta(hours=7))

dynamodb = boto3.resource('dynamodb')
goals_table = dynamodb.Table('SavingsGoals')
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
        goal_id = path_params.get('goalId')

        if method == 'GET':
            resp = goals_table.query(KeyConditionExpression=Key('userId').eq(user_id))
            items = sorted(resp.get('Items', []), key=lambda x: x.get('createdAt', ''), reverse=True)
            return create_response(200, items)

        if method == 'POST':
            body = json.loads(event.get('body') or '{}')
            name = (body.get('name') or '').strip()
            target_amount = Decimal(str(body.get('targetAmount') or 0))
            current_amount = Decimal(str(body.get('currentAmount') or 0))
            target_date = (body.get('targetDate') or '').strip()
            category = (body.get('category') or 'Savings').strip()

            if not name or target_amount <= 0:
                return create_response(400, {'error': 'name and targetAmount > 0 are required.'})

            now_iso = datetime.now(WIB).isoformat()
            item = {
                'userId': user_id,
                'goalId': str(uuid.uuid4()),
                'name': name,
                'targetAmount': target_amount,
                'currentAmount': max(Decimal('0'), current_amount),
                'targetDate': target_date,
                'category': category,
                'createdAt': now_iso,
                'updatedAt': now_iso,
            }
            goals_table.put_item(Item=item)
            return create_response(201, item)

        if method == 'PUT' and goal_id:
            existing = goals_table.get_item(Key={'userId': user_id, 'goalId': goal_id}).get('Item')
            if not existing:
                return create_response(404, {'error': 'Goal not found.'})

            body = json.loads(event.get('body') or '{}')
            now_wib = datetime.now(WIB)
            top_up = Decimal(str(body.get('topUpAmount') or 0))
            source_asset_id = body.get('sourceAssetId')

            if top_up > 0:
                new_current = Decimal(str(existing.get('currentAmount', 0))) + top_up
                goals_table.update_item(
                    Key={'userId': user_id, 'goalId': goal_id},
                    UpdateExpression='SET currentAmount = :c, updatedAt = :t',
                    ExpressionAttributeValues={':c': new_current, ':t': now_wib.isoformat()},
                )
                if source_asset_id:
                    asset_item = assets_table.get_item(Key={'userId': user_id, 'assetId': source_asset_id}).get('Item')
                    if asset_item:
                        new_bal = Decimal(str(asset_item.get('amount', 0))) - top_up
                        assets_table.update_item(
                            Key={'userId': user_id, 'assetId': source_asset_id},
                            UpdateExpression='SET amount = :val, updatedAt = :t',
                            ExpressionAttributeValues={':val': new_bal, ':t': now_wib.isoformat()},
                        )
                        history_table.put_item(Item={
                            'assetId': source_asset_id,
                            'date': now_wib.strftime('%Y-%m-%d'),
                            'amount': new_bal,
                            'userId': user_id,
                        })
                existing['currentAmount'] = new_current
                return create_response(200, existing)

            name = (body.get('name') or existing.get('name')).strip()
            target_amount = Decimal(str(body.get('targetAmount') or existing.get('targetAmount')))
            current_amount = Decimal(str(body.get('currentAmount', existing.get('currentAmount', 0))))
            target_date = body.get('targetDate', existing.get('targetDate', ''))
            category = body.get('category', existing.get('category', 'Savings'))

            goals_table.update_item(
                Key={'userId': user_id, 'goalId': goal_id},
                UpdateExpression='SET #nm = :n, targetAmount = :ta, currentAmount = :ca, targetDate = :td, category = :cat, updatedAt = :t',
                ExpressionAttributeNames={'#nm': 'name'},
                ExpressionAttributeValues={
                    ':n': name,
                    ':ta': target_amount,
                    ':ca': current_amount,
                    ':td': target_date,
                    ':cat': category,
                    ':t': now_wib.isoformat(),
                },
            )
            existing.update({
                'name': name,
                'targetAmount': target_amount,
                'currentAmount': current_amount,
                'targetDate': target_date,
                'category': category,
            })
            return create_response(200, existing)

        if method == 'DELETE' and goal_id:
            existing = goals_table.get_item(Key={'userId': user_id, 'goalId': goal_id}).get('Item')
            if not existing:
                return create_response(404, {'error': 'Goal not found.'})
            goals_table.delete_item(Key={'userId': user_id, 'goalId': goal_id})
            return create_response(200, {'deleted': goal_id})

        return create_response(405, {'error': 'Method not allowed.'})
    except Exception as exc:
        print(f"Goals error: {exc}")
        return create_response(500, {'error': 'Internal server error', 'details': str(exc)})
