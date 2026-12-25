import json
import boto3
import uuid
from decimal import Decimal
from datetime import datetime, timedelta, timezone
from collections import defaultdict
import os

WIB = timezone(timedelta(hours=7))

from openai import OpenAI

# --- Clients (Initialized outside handlers for performance) ---
dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('Transactions')
assets_table = dynamodb.Table('Assets')
history_table = dynamodb.Table('AssetHistory')
# bedrock_runtime = boto3.client(service_name='bedrock-runtime', region_name='ap-southeast-1')
client = OpenAI(
    base_url="https://api.groq.com/openai/v1",
    api_key=os.environ.get("GROQ_API_KEY")
) #temporary solution test

# --- Helper Classes & Functions ---
class DecimalEncoder(json.JSONEncoder):
    """Helper class to convert a DynamoDB item to JSON."""
    def default(self, o):
        if isinstance(o, Decimal):
            return float(o)
        return super(DecimalEncoder, self).default(o)

def get_user_id(event):
    """Extracts user ID from the Cognito authorizer context."""
    return event['requestContext']['authorizer']['claims']['sub']

def create_response(status_code, body):
    """Creates a standard API Gateway proxy response with CORS headers."""
    return {
        'statusCode': status_code,
        'headers': {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,Authorization',
            'Access-Control-Allow-Methods': 'OPTIONS,POST,GET'
        },
        'body': json.dumps(body, cls=DecimalEncoder)
    }

def update_asset_balance(user_id, asset_id, amount, transaction_type):
    """Updates asset balance and records history."""
    try:
        # 1. Get current asset
        response = assets_table.get_item(Key={'userId': user_id, 'assetId': asset_id})
        if 'Item' not in response: return

        asset = response['Item']
        current_amount = asset['amount']
        
        # 2. Calculate new amount
        tx_amount = Decimal(str(amount))
        if transaction_type.lower() == 'expense':
            new_amount = current_amount - tx_amount
        elif transaction_type.lower() == 'income':
            new_amount = current_amount + tx_amount
        else:
            return 

        # 3. Update Asset Table
        assets_table.update_item(
            Key={'userId': user_id, 'assetId': asset_id},
            UpdateExpression="SET amount = :a, updatedAt = :u",
            ExpressionAttributeValues={
                ':a': new_amount,
                ':u': datetime.utcnow().isoformat()
            }
        )
        
        # 4. Add to History Table
        history_table.put_item(Item={
            'assetId': asset_id,
            'date': datetime.now(WIB).strftime('%Y-%m-%d'),
            'amount': new_amount,
            'userId': user_id
        })
        
    except Exception as e:
        print(f"Error updating asset balance: {e}")

# --- Main Handler Router ---
def lambda_handler(event, context):
    """
    Main router. It checks the API path and calls the appropriate function.
    """
    print("Received event:", json.dumps(event))
    resource_path = event.get('path') or event.get('resource')

    if resource_path == '/process-text':
        return process_transaction_text(event, context)
    elif resource_path == '/transactions':
        return get_transactions(event, context)
    elif resource_path == '/stats':
        return get_stats(event, context)
    else:
        return create_response(404, {'error': 'Not Found', 'path_checked': resource_path})


# --- Specific Logic Functions ---

def process_transaction_text(event, context):
    try:
        user_id = event['requestContext']['authorizer']['claims']['sub']
        current_date = datetime.now(WIB).strftime('%Y-%m-%d')
        
        body = json.loads(event['body'])
        user_text = body.get('text')
        asset_id = body.get('assetId') # Capture the asset ID

        if not user_text or not user_text.strip():
            return create_response(400, {
                "error": "Text input is required"
            })
        
        expense_categories = ['Food', 'Transport', 'Housing', 'Utilities', 'Entertainment', 'Health', 'Shopping', 'Education', 'Investment', 'Savings', 'Emergency Fund', 'Other']

        # FIX: Updated prompt and API call to use the modern "Messages API" for Claude 3
        prompt = f"""
            You are an expert financial assistant specializing in Indonesian Rupiah (IDR). Analyze the following user text and extract the transaction details into a valid JSON object.

            User text: "{user_text}"

            Rules:
            - Currency is Indonesian Rupiah (IDR)
            - Determine if the transaction "type": "income" or "expense"
            - Parse "amount" as a number
            - "k"/"ribu" = thousands, "jt"/"juta" = millions
            - If expense, classify it into one of the following categories: {expense_categories}
            - If income, category must be "Income"
            - Create a brief, descriptive 'description' from the text.
            - Infer date if mentioned (e.g. "kemarin", "selasa lalu")
            - If no date mentioned, use: {current_date}

            JSON format:
            {{
            "amount": number,
            "type": "income|expense",
            "category": string,
            "description": string,
            "date": "YYYY-MM-DD"
            }}

            Example:
            User text: "Beli kopi 15 ribu"
            Output:
            {{
            "amount": 15000,
            "type": "expense",
            "category": "Food",
            "description": "Beli kopi",
            "date": "{current_date}"
            }}
            """
        
        # FIX: Using the new Messages API format
        # bedrock_body = json.dumps({
        #     "anthropic_version": "bedrock-2023-05-31",
        #     "max_tokens": 200,
        #     "messages": [
        #         {
        #             "role": "user",
        #             "content": prompt
        #         }
        #     ]
        # }) #will be use after quota return
        
        # FIX: Using the Claude 3 Haiku model ID
        # model_id = 'anthropic.claude-3-haiku-20240307-v1:0'
        # model_id = 'anthropic.claude-haiku-4-5-20251001-v1:0'
        
        # response = bedrock_runtime.invoke_model(body=bedrock_body, modelId=model_id, accept='application/json', contentType='application/json')
        # response_body = json.loads(response.get('body').read())
        
        # FIX: Parsing the response from the new Messages API format
        # json_string = ""
        # for block in response_body.get("content", []):
        #     if block.get("type") == "text":
        #         json_string += block.get("text", "")
        # json_string = json_string.strip()

        # if json_string.startswith("```"):
        #     json_string = json_string.strip("`")
        #     if json_string.lower().startswith("json"):
        #         json_string = json_string[4:].strip()

        # temporary groq solution
        response = client.chat.completions.create(
            # "llama-3.3-70b-versatile" is excellent for JSON and Logic
            # model="llama-3.3-70b-versatile",
            model="openai/gpt-oss-120b", 
            messages=[
                {"role": "system", "content": prompt},
                {"role": "user", "content": user_text}
            ],
            temperature=0,
            response_format={"type": "json_object"} # Forces valid JSON!
        )
            
        # transaction_data = json.loads(json_string)

        content = response.choices[0].message.content
        transaction_data = json.loads(content)
        # item = {
        #     'userId': user_id, 
        #     'transactionId': str(uuid.uuid4()), 
        #     'amount': Decimal(str(transaction_data['amount'])), 
        #     'type': transaction_data['type'], 
        #     'category': transaction_data['category'], 
        #     'description': transaction_data.get('description', ''), 
        #     'date': transaction_data['date'], 
        #     'createdAt': datetime.utcnow().isoformat()
        # }
        item = {
            'userId': user_id, 
            'transactionId': str(uuid.uuid4()), 
            'amount': Decimal(str(transaction_data['amount'])), 
            'type': transaction_data['type'], 
            'category': transaction_data.get('category', 'Other'), 
            'description': transaction_data.get('description', ''), 
            'date': transaction_data['date'],
            'assetId': asset_id, # Store the linked asset ID
            'createdAt': datetime.utcnow().isoformat()
        }
        table.put_item(Item=item)

        if asset_id:
            update_asset_balance(user_id, asset_id, item['amount'], item['type'])

        return create_response(201, {'message': 'Transaction processed successfully', 'data': item})
    except Exception as e:
        # error_msg = str(e)

        # if "Too many tokens per day" in error_msg:
        #     return create_response(429, {
        #         "error": "Daily AI quota exceeded. Please try again later.",
        #         'details': error_msg
        #     })

        # print(f"Error in process_transaction_text: {e}")
        # return create_response(500, {
        #     'error': 'Could not process transaction text.',
        #     'details': error_msg
        # })
        print(f"Error: {str(e)}")
        return create_response(500, {'error': 'Processing failed', 'details': str(e)})

def get_transactions(event, context):
    try:
        user_id = get_user_id(event)
        response = table.query(KeyConditionExpression=boto3.dynamodb.conditions.Key('userId').eq(user_id))
        return create_response(200, response.get('Items', []))
    except Exception as e:
        print(f"Error in get_transactions: {e}")
        return create_response(500, {'error': 'Could not retrieve transactions.', 'details': str(e)})

def get_stats(event, context):
    try:
        user_id = get_user_id(event)
        response = table.query(KeyConditionExpression=boto3.dynamodb.conditions.Key('userId').eq(user_id))
        transactions = response.get('Items', [])
        if not transactions:
            return create_response(200, {'monthlySummary': [], 'dailySummary': [], 'categorySummary': []})
        now = datetime.now(WIB)
        monthly_summary_data = defaultdict(lambda: {'income': 0, 'expenses': 0})
        for i in range(6):
            month_key = (now - timedelta(days=i*30)).strftime('%Y-%m')
            monthly_summary_data[month_key]
        for t in transactions:
            month_key = t['date'][:7]
            if month_key in monthly_summary_data:
                amount = float(t['amount'])
                if t['type'] == 'income': monthly_summary_data[month_key]['income'] += amount
                else: monthly_summary_data[month_key]['expenses'] += amount
        monthly_summary = [{'month': datetime.strptime(k, '%Y-%m').strftime('%b %Y'), **v} for k, v in sorted(monthly_summary_data.items())]
        daily_summary_data = defaultdict(lambda: {'expenses': 0})
        current_month_str = now.strftime('%Y-%m')
        days_in_month = (datetime(now.year, now.month, 1) + timedelta(days=32)).replace(day=1) - timedelta(days=1)
        for day in range(1, days_in_month.day + 1): daily_summary_data[day]
        for t in transactions:
            if t['date'].startswith(current_month_str) and t['type'] == 'expense':
                daily_summary_data[int(t['date'][8:])]['expenses'] += float(t['amount'])
        daily_summary = [{'day': k, **v} for k,v in sorted(daily_summary_data.items())]
        category_summary_data = defaultdict(float)
        for t in transactions:
            if t['date'].startswith(current_month_str) and t['type'] == 'expense':
                category_summary_data[t['category']] += float(t['amount'])
        category_summary = [{'category': k, 'total': v} for k, v in category_summary_data.items()]
        return create_response(200, {'monthlySummary': monthly_summary, 'dailySummary': daily_summary, 'categorySummary': category_summary})
    except Exception as e:
        print(f"Error in get_stats: {e}")
        return create_response(500, {'error': 'Could not calculate stats.', 'details': str(e)})
