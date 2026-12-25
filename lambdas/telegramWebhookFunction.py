import json
import os
import boto3
import uuid
import requests
import time
import base64
import calendar
import re
from decimal import Decimal
from datetime import datetime, date, timedelta, timezone
from collections import defaultdict

WIB = timezone(timedelta(hours=7))

# --- Clients ---
dynamodb = boto3.resource('dynamodb')
transactions_table = dynamodb.Table('Transactions')
link_table = dynamodb.Table('TelegramLinks')
assets_table = dynamodb.Table('Assets')
budgets_table = dynamodb.Table('Budgets')
history_table = dynamodb.Table('AssetHistory')
cognito_client = boto3.client('cognito-idp')

# --- Helper Classes ---
class DecimalEncoder(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, Decimal): return float(o)
        return super(DecimalEncoder, self).default(o)

def send_telegram_message(chat_id, text):
    token = os.environ['TELEGRAM_TOKEN']
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = {"chat_id": chat_id, "text": text, "parse_mode": "Markdown"}
    try:
        requests.post(url, json=payload, timeout=5)
    except Exception as e:
        print(f"Gagal mengirim pesan: {e}")

def get_user_id_from_telegram(chat_id):
    try:
        response = link_table.get_item(Key={'pk': f"CHAT#{chat_id}"})
        return response.get('Item', {}).get('userId')
    except: return None

def parse_cycle_config(raw_value):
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
    max_day = calendar.monthrange(year, month)[1]
    key = f"{year:04d}-{month:02d}"
    overrides = config.get('overrides', {})
    if key in overrides:
        return date(year, month, max(1, min(max_day, overrides[key])))
    day = max(1, min(max_day, config.get('payday', 1)))
    candidate = date(year, month, day)
    if config.get('adjust_weekend'):
        if candidate.weekday() == 5:
            day = max(1, day - 1)
        elif candidate.weekday() == 6:
            day = max(1, day - 2)
    return date(year, month, day)

def get_cycle_range_for_date(target_date, config):
    curr_start = get_cycle_start_date(target_date.year, target_date.month, config)
    if target_date >= curr_start:
        y, m = target_date.year, target_date.month
    else:
        m = 12 if target_date.month == 1 else target_date.month - 1
        y = target_date.year - 1 if target_date.month == 1 else target_date.year
        curr_start = get_cycle_start_date(y, m, config)
    next_m = 1 if m == 12 else m + 1
    next_y = y + 1 if m == 12 else y
    next_start = get_cycle_start_date(next_y, next_m, config)
    return curr_start, next_start - timedelta(days=1)

def get_user_cycle_config(user_id):
    try:
        user_pool_id = os.environ.get('USER_POOL_ID')
        if not user_pool_id: return parse_cycle_config(None)
        user_info = cognito_client.admin_get_user(UserPoolId=user_pool_id, Username=user_id)
        for attr in user_info.get('UserAttributes', []):
            if attr['Name'] == 'custom:payday': return parse_cycle_config(attr['Value'])
    except: pass
    return parse_cycle_config(None)

def clean_json_content(content):
    """Mengekstrak JSON dari teks AI yang cerewet menggunakan Regex"""
    content = content.strip()
    
    # 1. Coba cari blok yang diapit oleh ```json ... ``` atau ``` ... ```
    match = re.search(r'```(?:json)?(.*?)```', content, re.DOTALL | re.IGNORECASE)
    if match:
        print(match.group(1).strip())
        
    # 2. Jika tidak ada blok kode, cari kurung kurawal pertama { dan terakhir }
    start_idx = content.find('{')
    end_idx = content.rfind('}')
    
    if start_idx != -1 and end_idx != -1:
        return content[start_idx:end_idx+1].strip()
        
    # 3. Fallback jika format aneh
    return content

# ==========================================
# 🗣️ OTAK 0: PEMROSESAN SUARA (WHISPER) [FITUR BARU]
# ==========================================
def download_telegram_voice(file_id):
    """Mengunduh file suara .ogg dari Telegram"""
    token = os.environ['TELEGRAM_TOKEN']
    file_info_url = f"https://api.telegram.org/bot{token}/getFile?file_id={file_id}"
    res_data = requests.get(file_info_url, timeout=10).json()
    if not res_data.get('ok'): 
        raise Exception(f"Gagal mendapat file_path audio: {res_data}")
    
    file_path = res_data['result']['file_path']
    download_url = f"https://api.telegram.org/file/bot{token}/{file_path}"
    audio_res = requests.get(download_url, timeout=15)
    audio_res.raise_for_status()
    return audio_res.content

def transcribe_audio_with_groq(audio_bytes):
    """Mengubah suara menjadi teks menggunakan Groq Whisper"""
    api_key = os.environ.get('GROQ_API_KEY')
    url = "https://api.groq.com/openai/v1/audio/transcriptions"
    headers = {"Authorization": f"Bearer {api_key}"}
    files = {
        "file": ("audio.ogg", audio_bytes, "audio/ogg"),
        "model": (None, "whisper-large-v3"),
        "language": (None, "id")
    }
    response = requests.post(url, headers=headers, files=files, timeout=20)
    response.raise_for_status()
    return response.json().get('text', '')

# ==========================================
# 🧠 OTAK 1: PEMROSESAN TEKS (UNIFIED)
# ==========================================
def call_groq_unified(user_text, user_id):
    api_key = os.environ.get('GROQ_API_KEY')
    model = os.environ.get('GROQ_MODEL', 'openai/gpt-oss-120b')
    url = "https://api.groq.com/openai/v1/chat/completions"
    
    # 1. Ambil Data Assets
    assets_raw = []
    assets_text = ""
    asset_options_prompt = "No assets available"
    total_asset = 0
    try:
        assets_raw = assets_table.query(KeyConditionExpression=boto3.dynamodb.conditions.Key('userId').eq(user_id)).get('Items', [])
        assets_text = ", ".join([f"{a['name']} (Rp{int(a['amount']):,})" for a in assets_raw])
        total_asset = sum([int(a['amount']) for a in assets_raw])
        
        if assets_raw:
            asset_options_prompt = ", ".join([f"{{'name': '{a['name']}', 'id': '{a['assetId']}'}}" for a in assets_raw])
    except: pass

    # 2. Ambil Data Budgets
    budgets_text = ""
    try:
        budgets = budgets_table.query(KeyConditionExpression=boto3.dynamodb.conditions.Key('userId').eq(user_id)).get('Items', [])
        budgets_text = ", ".join([f"{b['category']} (Rp{int(b['amount']):,})" for b in budgets])
    except: pass

    # 3. Hitung Transaksi Siklus Saat Ini (WIB)
    now = datetime.now(WIB)
    cycle_config = get_user_cycle_config(user_id)
    start_date, end_date = get_cycle_range_for_date(now.date(), cycle_config)
    start_str = start_date.strftime('%Y-%m-%d')
    end_str = end_date.strftime('%Y-%m-%d')
    cycle_income = 0
    cycle_expense = 0
    expense_by_category = defaultdict(int)
    recent_txs_text = ""
    
    try:
        txs = transactions_table.query(KeyConditionExpression=boto3.dynamodb.conditions.Key('userId').eq(user_id)).get('Items', [])
        recent_txs = sorted(txs, key=lambda x: x['date'], reverse=True)[:5]
        recent_txs_text = "\n".join([f"- {t['date']}: {t['description']} ({t['type']} Rp{int(t['amount']):,})" for t in recent_txs])

        for t in txs:
            if start_str <= t['date'] <= end_str:
                amt = int(t['amount'])
                if t['type'] == 'income':
                    cycle_income += amt
                else:
                    cycle_expense += amt
                    cat = t.get('category', 'Other')
                    expense_by_category[cat] += amt
    except: pass
    
    cat_expense_text = ", ".join([f"{k} (Rp{v:,})" for k, v in expense_by_category.items()])

    prompt = f"""You are DompetHub AI, a smart financial advisor.
    Today's Date: {now.strftime('%Y-%m-%d')}.
    
    USER FINANCIAL DATA:
    - Total Assets: Rp{total_asset:,} [{assets_text}]
    - Available Assets to choose: [{asset_options_prompt}]
    - Budgets Setup: [{budgets_text if budgets_text else 'No budgets set'}]
    - Current Cycle (Since {start_str}): Total Income Rp{cycle_income:,}, Total Expense Rp{cycle_expense:,}
      Expenses by Category: [{cat_expense_text if cat_expense_text else 'No expenses yet'}]
    - Last 5 Transactions:
    {recent_txs_text if recent_txs_text else 'No transactions'}
    
    USER MESSAGE: "{user_text}"
    
    INSTRUCTIONS:
    1. If user wants to RECORD A TRANSACTION (e.g., "makan 20k pakai gopay"): 
       - Set "is_transaction": true.
       - Extract amount, type, category, description, date.
       - Determine which asset/wallet was used from "Available Assets". If not mentioned, don't link it to any assets.
       - IF the user mentions splitting, sharing, or "patungan" with others (e.g., "split sama Budi", "bagi 3 sama Andi dan Citra"):
         Set "is_split": true.
         - If they specify per-person orders or custom amounts (e.g., "split: Budi ramen 50k, Andi gyoza 30k" or "makan 150k, Budi 60k, Andi 40k"), populate "split_items": [{{"name": "Budi", "amountOwed": 60000, "items": ["Ramen"]}}] (excluding the user themselves, distributing tax/service/discount proportionally) and leave "split_participants": [].
         - Otherwise (equal split), extract ONLY the names of the other people into "split_participants" and leave "split_items": [].
         The "amount" MUST be the TOTAL receipt amount (before splitting).
    2. If user ASKS A QUESTION or wants ADVICE (e.g. "budget saya", "saran keuangan"): 
       - Set "is_transaction": false. 
       - Put your answer in "advisor_reply".

    *** STRICT FORMATTING RULES FOR "advisor_reply" ***
    - Language: INDONESIAN.
    - Context: This message will be sent directly to a Telegram mobile chat. Keep it concise, neat, and structured.
    - Structure: Use short paragraphs and lists. DO NOT use Markdown tables (pipes like |) because they look broken on Telegram.
    - Markdown: Use bold (*text*) for numbers and key amounts.
    - Lists: Use proper bullet points (•) for items.
    - Emojis: Use relevant emojis to make it engaging (e.g., 💡, 💰, 📈, 🚨, ✅).
    - Line Breaks: Use real newlines for spacing, avoid writing literal backslash-n characters.
    
    Valid Categories: Food, Transport, Housing, Utilities, Entertainment, Health, Shopping, Education, Investment, Savings, Emergency Fund, Other.
    
    OUTPUT MUST BE EXACTLY 1 RAW JSON OBJECT:
    {{"is_transaction": true/false, "amount": 0, "type": "expense", "category": "Food", "description": "", "date": "YYYY-MM-DD", "assetId": "id", "assetName": "name", "advisor_reply": "Jawaban AI", "is_split": false, "split_participants": [], "split_items": []}}
    """

    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {"messages": [{"role": "system", "content": "You output only raw JSON."}, {"role": "user", "content": prompt}], "model": model, "temperature": 0.2}

    response = requests.post(url, json=payload, headers=headers, timeout=15)
    response.raise_for_status()
    
    content = clean_json_content(response.json()['choices'][0]['message']['content'])
    return json.loads(content)

# ==========================================
# 👁️ OTAK 2: PEMROSESAN GAMBAR (VISION LLAMA 4)
# ==========================================
def download_telegram_image(file_id):
    """Mengunduh gambar dari Telegram dan ubah ke Base64"""
    token = os.environ['TELEGRAM_TOKEN']
    file_info_url = f"https://api.telegram.org/bot{token}/getFile?file_id={file_id}"
    res_data = requests.get(file_info_url, timeout=10).json()
    if not res_data.get('ok'): 
        raise Exception(f"Gagal mendapat file_path: {res_data}")
    
    file_path = res_data['result']['file_path']
    download_url = f"https://api.telegram.org/file/bot{token}/{file_path}"
    img_res = requests.get(download_url, timeout=15)
    img_res.raise_for_status()
    
    base64_image = base64.b64encode(img_res.content).decode('utf-8')
    return f"data:image/jpeg;base64,{base64_image}"

def call_groq_vision(base64_image_url, user_id, caption=""):
    """Mengirim gambar (dan caption) ke model Vision Groq (Qwen 3.8 27B)"""
    api_key = os.environ.get('GROQ_API_KEY')
    
    # DOKUMENTASI RESMI GROQ 2026: Menggunakan Qwen 3.8 27B Multimodal/Vision
    model = "qwen/qwen3.8-27b"
    
    url = "https://api.groq.com/openai/v1/chat/completions"
    current_date = datetime.now(WIB).strftime('%Y-%m-%d')
    categories = ['Food', 'Transport', 'Housing', 'Utilities', 'Entertainment', 'Health', 'Shopping', 'Education', 'Investment', 'Savings', 'Emergency Fund', 'Other']

    asset_options_prompt = "No assets available"
    try:
        assets_raw = assets_table.query(KeyConditionExpression=boto3.dynamodb.conditions.Key('userId').eq(user_id)).get('Items', [])
        if assets_raw:
            asset_options_prompt = ", ".join([f"{{'name': '{a['name']}', 'id': '{a['assetId']}'}}" for a in assets_raw])
    except: pass

    caption_instruction = f"""
    The user attached this text note with the image: "{caption}"
    Pay close attention to this note. If the user mentions a specific wallet/payment method (e.g. "Gopay", "BCA") in the note, match it with the "Available Assets to choose" and use its ID and Name.
    IF the user mentions splitting, sharing, or "patungan" with others:
    - Set "is_split": true. The "amount" MUST remain the TOTAL receipt amount.
    - If the note specifies who ordered which items on the receipt (e.g. "split: Budi pesan ramen & ocha, Andi gyoza"), calculate each friend's exact share from the receipt (including proportional tax/service/discount) and put them into "split_items": [{{"name": "Budi", "amountOwed": 65000, "items": ["Ramen", "Ocha"]}}] (excluding the user themselves), leaving "split_participants": [].
    - Otherwise (equal split, e.g. "split sama Budi dan Andi"), put ONLY the other people's names into "split_participants" and leave "split_items": [].
    """ if caption else ""

    prompt = f"""Analyze this receipt image.
    Today's Date: {current_date}.
    Available Assets to choose: [{asset_options_prompt}]
    
    Instructions:
    1. Find the TOTAL/GRAND TOTAL amount to pay. Extract only the numbers.
    2. Find the Store Name as the description.
    3. Pick 1 Category: {categories}.
    4. The receipt can be in Bahasa or English so adjust accordingly.
    5. Determine the assetId and assetName based on the user's note. If no specific asset is mentioned in the note, leave assetId as null.
    
    {caption_instruction}
    
    Output ONLY a valid JSON object. DO NOT include any conversational text, explanations, or preambles. JUST THE JSON.
    {{"is_transaction": true, "amount": 0, "type": "expense", "category": "Food", "description": "Store Name", "date": "{current_date}", "assetId": "id-here", "assetName": "name-here", "is_split": false, "split_participants": [], "split_items": []}}
    """

    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {
        "model": model,
        "messages": [{
            "role": "user",
            "content": [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": base64_image_url}}
            ]
        }]
    }

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=25)
        if response.status_code != 200:
            print(f"Vision API Error: {response.text}")
            response.raise_for_status()
            
        content = clean_json_content(response.json()['choices'][0]['message']['content'])
        return json.loads(content)
    except Exception as e:
        print(f"Error pada call_groq_vision: {e}")
        raise e

# --- USER AUTHENTICATION ---
def link_user(chat_id, code):
    try:
        response = link_table.get_item(Key={'pk': f"CODE#{code}"})
        item = response.get('Item')
        if not item: return False, "❌ Kode tidak valid."
        
        if 'ttl' in item and int(item['ttl']) < int(time.time()):
            link_table.delete_item(Key={'pk': f"CODE#{code}"})
            return False, "❌ Kode sudah kadaluarsa (>10 menit)."
            
        user_id = item['userId']
        link_table.put_item(Item={'pk': f"CHAT#{chat_id}", 'userId': user_id, 'linkedAt': datetime.utcnow().isoformat()})
        link_table.delete_item(Key={'pk': f"CODE#{code}"})
        return True, "✅ Akun berhasil terhubung!"
    except: return False, "Gagal."

# --- MAIN HANDLER ---
def lambda_handler(event, context):
    try:
        body = json.loads(event['body'])
        if 'message' not in body: return {'statusCode': 200}
        
        msg_obj = body['message']
        chat_id = msg_obj['chat']['id']
        msg_date = msg_obj.get('date', 0)
        
        # ANTI-SPAM (Diperbesar ke 60 detik untuk menoleransi proses antrean gambar Telegram)
        if int(time.time()) - msg_date > 60:
            return {'statusCode': 200, 'body': 'Ignored retry'}

        is_photo = 'photo' in msg_obj
        is_voice = 'voice' in msg_obj
        user_text = msg_obj.get('text', msg_obj.get('caption', '')).strip()
        
        if not is_photo and not is_voice and not user_text: 
            return {'statusCode': 200}

        if user_text.startswith('/start'):
            parts = user_text.split()
            if len(parts) == 2:
                success, msg = link_user(chat_id, parts[1])
                send_telegram_message(chat_id, msg)
            else:
                user_id = get_user_id_from_telegram(chat_id)
                if user_id: send_telegram_message(chat_id, "Tersambung! Kirim text, voice note, atau foto struk Anda.")
                else: send_telegram_message(chat_id, "Silakan hubungkan akun dari website (Kirim: /start <kode>).")
            return {'statusCode': 200}

        user_id = get_user_id_from_telegram(chat_id)
        if not user_id:
            send_telegram_message(chat_id, "🔒 Akun belum terhubung. Dapatkan kode di web DompetHub lalu ketik `/start <kode>`")
            return {'statusCode': 200}

        ai_response = None
        
        try:
            if is_photo:
                send_telegram_message(chat_id, "📸 _Sedang memindai struk Anda, mohon tunggu sebentar..._")
                file_id = msg_obj['photo'][-1]['file_id']
                base64_img = download_telegram_image(file_id)
                ai_response = call_groq_vision(base64_img, user_id, user_text)
            elif is_voice:
                send_telegram_message(chat_id, "🎙️ _Mendengarkan pesan suara Anda..._")
                file_id = msg_obj['voice']['file_id']
                audio_bytes = download_telegram_voice(file_id)
                user_text = transcribe_audio_with_groq(audio_bytes) # Konversi suara ke teks
                send_telegram_message(chat_id, f"🗣️ Teks terbaca: *'{user_text}'*\n⏳ Memproses ke sistem...")
                ai_response = call_groq_unified(user_text, user_id) # Proses ke Llama
            else:
                ai_response = call_groq_unified(user_text, user_id)
                
            if ai_response.get('is_transaction'):
                tx_amount = Decimal(str(ai_response['amount']))
                tx_type = ai_response['type']
                asset_id = ai_response.get('assetId')

                # Ikon penanda jenis input
                if is_voice: icon = "🎙️"
                elif is_photo: icon = "🧾"
                else: icon = ""
                
                deskripsi = f"{icon} {ai_response['description']}".strip()
                
                item = {
                    'userId': user_id,
                    'transactionId': str(uuid.uuid4()),
                    'amount': tx_amount,
                    'type': tx_type,
                    'category': ai_response['category'],
                    'description': deskripsi,
                    'date': ai_response['date'],
                    'assetId': asset_id,
                    'createdAt': datetime.utcnow().isoformat()
                }
                transactions_table.put_item(Item=item)

                # --- [FITUR BARU] LOGIKA SPLIT BILL ---
                split_msg = ""
                raw_split_items = [
                    s for s in (ai_response.get('split_items') or [])
                    if isinstance(s, dict) and str(s.get('name', '')).strip() and float(s.get('amountOwed') or 0) > 0
                ]
                if ai_response.get('is_split') and (raw_split_items or ai_response.get('split_participants')):
                    split_bills_table = dynamodb.Table('SplitBills')
                    split_id = str(uuid.uuid4())

                    if raw_split_items:
                        participants_data = []
                        detail_lines = []
                        for s in raw_split_items:
                            s_name = str(s['name']).strip()
                            s_owed = Decimal(str(round(float(s['amountOwed']))))
                            s_items = [str(i).strip() for i in (s.get('items') or []) if str(i).strip()]
                            participants_data.append({
                                'name': s_name,
                                'amountOwed': s_owed,
                                'items': s_items,
                                'status': 'UNPAID'
                            })
                            item_str = f" ({', '.join(s_items)})" if s_items else ""
                            detail_lines.append(f"• {s_name}: *Rp{int(s_owed):,}*{item_str}")

                        split_bills_table.put_item(Item={
                            'splitId': split_id,
                            'userId': user_id,
                            'transactionId': item['transactionId'],
                            'description': deskripsi,
                            'totalAmount': tx_amount,
                            'amountPerPerson': Decimal('0'),
                            'splitMode': 'ITEMIZED',
                            'participants': participants_data,
                            'status': 'OPEN',
                            'createdAt': datetime.utcnow().isoformat()
                        })
                        split_msg = "\n\n🔗 *Split Bill (Per Item) Aktif!*\n" + "\n".join(detail_lines)
                    else:
                        participants = ai_response['split_participants']
                        total_people = len(participants) + 1
                        amount_per_person = (tx_amount / Decimal(str(total_people))).quantize(Decimal('1'))
                        participants_data = [{
                            'name': name,
                            'amountOwed': amount_per_person,
                            'status': 'UNPAID'
                        } for name in participants]

                        split_bills_table.put_item(Item={
                            'splitId': split_id,
                            'userId': user_id,
                            'transactionId': item['transactionId'],
                            'description': deskripsi,
                            'totalAmount': tx_amount,
                            'amountPerPerson': amount_per_person,
                            'splitMode': 'EQUAL',
                            'participants': participants_data,
                            'status': 'OPEN',
                            'createdAt': datetime.utcnow().isoformat()
                        })
                        names_str = ", ".join(participants)
                        split_msg = f"\n\n🔗 *Split Bill Aktif!*\nTotal dibagi {total_people} orang.\nMenunggu bayaran *Rp{int(amount_per_person):,}* dari: {names_str}"
                # --------------------------------------
                
                asset_name = "Tidak ada"
                if asset_id and str(asset_id).lower() != 'none' and str(asset_id).lower() != 'null':
                    try:
                        asset_resp = assets_table.get_item(Key={'userId': user_id, 'assetId': asset_id})
                        if 'Item' in asset_resp:
                            asset_name = asset_resp['Item'].get('name', 'Wallet')
                            current_balance = Decimal(str(asset_resp['Item'].get('amount', 0)))
                            new_balance = current_balance + tx_amount if tx_type == 'income' else current_balance - tx_amount
                                
                            assets_table.update_item(
                                Key={'userId': user_id, 'assetId': asset_id},
                                UpdateExpression="SET amount = :val, updatedAt = :time",
                                ExpressionAttributeValues={':val': new_balance, ':time': datetime.utcnow().isoformat()}
                            )
                            history_table.put_item(Item={
                                'assetId': asset_id, 'date': datetime.now(WIB).strftime('%Y-%m-%d'),
                                'amount': new_balance, 'userId': user_id
                            })
                    except Exception as e:
                        print(f"Gagal update asset: {e}")

                tipe_input = "(Voice)" if is_voice else ("(Scan Struk)" if is_photo else "")
                emoji = "🟢" if tx_type == "income" else "🔴"
                
                # msg = f"✅ **Berhasil Dicatat! {tipe_input}**\n\n{emoji} {deskripsi}\n💰 *Rp{int(ai_response['amount']):,}*\n📂 {ai_response['category']}\n💳 Aset: {asset_name}\n📅 {ai_response['date']}"
                
                msg = f"✅ **Berhasil Dicatat! {tipe_input}**\n\n{emoji} {deskripsi}\n💰 *Rp{int(ai_response['amount']):,}*\n📂 {ai_response['category']}\n💳 Aset: {asset_name}\n📅 {ai_response['date']}{split_msg}"
                send_telegram_message(chat_id, msg)
                
            else:
                advisor_reply = ai_response.get('advisor_reply', "Maaf, saya tidak mengerti maksud Anda.")
                
                # --- BERSIHKAN FORMAT TAMPILAN TELEGRAM ---
                # 1. Ubah string literal "\n" yang lolos dari AI menjadi baris baru asli
                advisor_reply = advisor_reply.replace('\\n', '\n')
                
                # 2. Bersihkan spasi ganda berlebih
                advisor_reply = re.sub(r'\n\s*\n', '\n\n', advisor_reply)
                
                send_telegram_message(chat_id, f"🤖 *AI Advisor:*\n\n{advisor_reply}")
                
        except requests.exceptions.Timeout:
            send_telegram_message(chat_id, "⏳ Maaf, koneksi ke AI terlalu lambat. Coba lagi.")
        except Exception as e:
            print("AI Error:", e)
            send_telegram_message(chat_id, "❌ Terjadi kesalahan pada proses pemindaian gambar/teks.")

        return {'statusCode': 200}
        
    except Exception as e:
        print("Fatal Error:", e)
        return {'statusCode': 200}