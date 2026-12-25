import json
import boto3
import uuid
import calendar
from decimal import Decimal
from datetime import datetime, date, timedelta, timezone
from dateutil.relativedelta import relativedelta
from collections import defaultdict
import os

WIB = timezone(timedelta(hours=7))

# --- Clients (Initialized outside handlers for performance) ---
dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('Transactions') 
bedrock_runtime = boto3.client(service_name='bedrock-runtime', region_name='ap-southeast-1')
cognito_client = boto3.client('cognito-idp')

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
        user_id = get_user_id(event)
        body = json.loads(event['body'])
        user_text = body.get('text')
        if not user_text:
            return create_response(400, {'error': 'Input text is required.'})
        expense_categories = ['Food', 'Transport', 'Housing', 'Utilities', 'Entertainment', 'Health', 'Shopping', 'Education', 'Other']
        
        # FIX: Updated prompt and API call to use the modern "Messages API" for Claude 3
        prompt = f"""You are an expert financial assistant specializing in Indonesian Rupiah (IDR). Analyze the following user text and extract the transaction details into a valid JSON object.

            User text: "{user_text}"

            Follow these rules strictly:
            1.  The currency is always Indonesian Rupiah (IDR).
            2.  Determine if the transaction is an 'income' or 'expense'.
            3.  Extract the numerical 'amount'. If the text contains 'k' or 'ribu' after a number, interpret it as thousands (e.g., 10k = 10000). If the text contains 'jt' or 'juta', interpret it as millions (e.g., 2jt = 2000000).
            4.  If it is an 'expense', classify it into one of the following categories: {expense_categories}. If it is 'income', the category must be "Income".
            5.  Create a brief, descriptive 'description' from the text.
            6.  If the text implies a date (e.g., "kemarin", "selasa lalu"), determine the correct date in 'YYYY-MM-DD' format. If no date is mentioned, use today's date: {datetime.now(WIB).strftime('%Y-%m-%d')}.
            7.  Your final output must be ONLY the JSON object, with no other text or explanations.

            Example 1: User input "Beli Kopi 15 ribu"
            {{
              "amount": 15000,
              "type": "expense",
              "category": "Food",
              "description": "Beli Kopi",
              "date": "{datetime.now(WIB).strftime('%Y-%m-%d')}"
            }}

            Example 2: User input "Gaji 5jt"
            {{
              "amount": 5000000,
              "type": "income",
              "category": "Income",
              "description": "Gaji",
              "date": "{datetime.now(WIB).strftime('%Y-%m-%d')}"
            }}"""
        
        # FIX: Using the new Messages API format
        bedrock_body = json.dumps({
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": 1000,
            "messages": [
                {
                    "role": "user",
                    "content": prompt
                }
            ]
        })
        
        # FIX: Using the Claude 3 Haiku model ID
        model_id = 'anthropic.claude-3-haiku-20240307-v1:0'
        
        response = bedrock_runtime.invoke_model(body=bedrock_body, modelId=model_id, accept='application/json', contentType='application/json')
        response_body = json.loads(response.get('body').read())
        
        # FIX: Parsing the response from the new Messages API format
        json_string = response_body['content'][0]['text']

        if json_string.strip().startswith('```json'):
            json_string = json_string.strip()[7:-3].strip()
            
        transaction_data = json.loads(json_string)
        item = {'userId': user_id, 'transactionId': str(uuid.uuid4()), 'amount': Decimal(str(transaction_data['amount'])), 'type': transaction_data['type'], 'category': transaction_data['category'], 'description': transaction_data.get('description', ''), 'date': transaction_data['date'], 'createdAt': datetime.utcnow().isoformat()}
        table.put_item(Item=item)
        return create_response(201, {'message': 'Transaction processed successfully', 'data': item})
    except Exception as e:
        print(f"Error in process_transaction_text: {e}")
        return create_response(500, {'error': 'Could not process transaction text.', 'details': str(e)})

def get_transactions(event, context):
    try:
        user_id = get_user_id(event)
        response = table.query(KeyConditionExpression=boto3.dynamodb.conditions.Key('userId').eq(user_id))
        return create_response(200, response.get('Items', []))
    except Exception as e:
        print(f"Error in get_transactions: {e}")
        return create_response(500, {'error': 'Could not retrieve transactions.', 'details': str(e)})

def parse_cycle_config(raw_value):
    """Parses custom:payday (legacy int string or compact JSON {p, w, o})."""
    default = {'payday': 1, 'adjust_weekend': False, 'overrides': {}}
    if raw_value is None or str(raw_value).strip() == '':
        return default

    raw_str = str(raw_value).strip()
    if raw_str.isdigit():
        return {'payday': max(1, min(31, int(raw_str))), 'adjust_weekend': False, 'overrides': {}}

    try:
        parsed = json.loads(raw_str)
        payday = max(1, min(31, int(parsed.get('p', parsed.get('payday', 1)))))
        adjust_weekend = bool(parsed.get('w', parsed.get('adjustWeekend', False)))
        raw_overrides = parsed.get('o', parsed.get('overrides', {})) or {}
        overrides = {}
        for k, v in raw_overrides.items():
            if isinstance(k, str) and len(k) == 7 and k[4] == '-':
                overrides[k] = max(1, min(31, int(v)))
        return {'payday': payday, 'adjust_weekend': adjust_weekend, 'overrides': overrides}
    except Exception:
        return default


def get_cycle_start_date(year, month, config):
    """Returns the start date for a given (year, month) cycle."""
    max_day = calendar.monthrange(year, month)[1]
    key = f"{year:04d}-{month:02d}"
    overrides = config.get('overrides', {})

    if key in overrides:
        return date(year, month, max(1, min(max_day, overrides[key])))

    day = max(1, min(max_day, config.get('payday', 1)))
    candidate = date(year, month, day)

    if config.get('adjust_weekend'):
        # Python weekday(): Monday=0 ... Saturday=5, Sunday=6
        if candidate.weekday() == 5:
            day = max(1, day - 1)
        elif candidate.weekday() == 6:
            day = max(1, day - 2)

    return date(year, month, day)


def get_cycle_range_by_month(year, month, config):
    """Returns contiguous (start_date, end_date) for the cycle starting in (year, month)."""
    start_d = get_cycle_start_date(year, month, config)
    next_month_first = date(year, month, 1) + relativedelta(months=1)
    next_start_d = get_cycle_start_date(next_month_first.year, next_month_first.month, config)
    end_d = next_start_d - timedelta(days=1)
    return start_d, end_d


def get_user_cycle_config(user_id, user_pool_id):
    try:
        user_info = cognito_client.admin_get_user(UserPoolId=user_pool_id, Username=user_id)
        for attr in user_info.get('UserAttributes', []):
            if attr['Name'] == 'custom:payday':
                return parse_cycle_config(attr['Value'])
    except Exception as e:
        print(f"Could not fetch payday for user {user_id}: {e}")
    return parse_cycle_config(None)


def get_stats(event, context):
    """
    This handler calculates and returns statistics for a user.
    """
    try:
        user_id = get_user_id(event)
        user_pool_id = os.environ['USER_POOL_ID']

        cycle_config = get_user_cycle_config(user_id, user_pool_id)
        now = datetime.now(WIB)
        today = now.date()

        response = table.query(KeyConditionExpression=boto3.dynamodb.conditions.Key('userId').eq(user_id))
        transactions = response.get('Items', [])

        # Determine which cycle month 'today' belongs to
        current_month_start = get_cycle_start_date(today.year, today.month, cycle_config)
        if today >= current_month_start:
            base_anchor = date(today.year, today.month, 1)
        else:
            base_anchor = date(today.year, today.month, 1) - relativedelta(months=1)

        # --- NEW: Cycle-based calculations ---
        cycle_summaries = []

        for i in range(6): # For the last 6 cycles
            cycle_anchor = base_anchor - relativedelta(months=i)
            start_date, end_date = get_cycle_range_by_month(cycle_anchor.year, cycle_anchor.month, cycle_config)

            start_date_str = start_date.strftime('%Y-%m-%d')
            end_date_str = end_date.strftime('%Y-%m-%d')

            # Filter transactions that fall within this cycle
            cycle_transactions = [t for t in transactions if start_date_str <= t['date'] <= end_date_str]

            income = sum(float(t['amount']) for t in cycle_transactions if t['type'] == 'income')
            expenses = sum(float(t['amount']) for t in cycle_transactions if t['type'] == 'expense')
            
            category_breakdown_data = defaultdict(float)
            for t in cycle_transactions:
                if t['type'] == 'expense':
                    category_breakdown_data[t['category']] += float(t['amount'])
            
            category_breakdown = [{'category': k, 'total': v} for k, v in category_breakdown_data.items()]

            cycle_summaries.append({
                'startDate': start_date_str,
                'endDate': end_date_str,
                'income': income,
                'expenses': expenses,
                'categoryBreakdown': category_breakdown
            })

        # The current cycle summary is the first item from our calculation
        current_cycle_summary = cycle_summaries[0] if cycle_summaries else {
            'income': 0, 'expenses': 0, 'balance': 0, 'startDate': '', 'endDate': ''
        }
        if 'income' in current_cycle_summary: # Add balance to the current cycle summary
             current_cycle_summary['balance'] = current_cycle_summary['income'] - current_cycle_summary['expenses']

        # --- Daily summary for the calendar view (still based on calendar month) ---
        daily_summary_data = defaultdict(lambda: {'expenses': 0})
        current_month_str = now.strftime('%Y-%m')
        for t in transactions:
            if t['date'].startswith(current_month_str) and t['type'] == 'expense':
                daily_summary_data[int(t['date'][8:])]['expenses'] += float(t['amount'])
        daily_summary = [{'day': k, 'expenses': v['expenses']} for k,v in sorted(daily_summary_data.items())]
        
        return create_response(200, {
            'cycleSummaries': cycle_summaries,
            'dailySummary': daily_summary,
            'currentCycleSummary': current_cycle_summary
        })
    except Exception as e:
        print(f"Error in get_stats: {e}")
        return create_response(500, {'error': 'Could not calculate stats.', 'details': str(e)})
