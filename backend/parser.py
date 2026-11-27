import os
import json
import re
import requests

def parse_voice_transcript(transcript: str):
    """
    Dual-mode parser:
    1. If GEMINI_API_KEY or OPENAI_API_KEY is present, tries LLM structured extraction.
    2. Fallback: Zero-key deterministic regex & keyword parser for Manglish/Malayalam commodity trade commands.
    """
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()

    if gemini_key or openai_key:
        try:
            result = parse_with_llm(transcript, gemini_key or openai_key)
            if result:
                return result
        except Exception as e:
            print(f"LLM parsing failed: {e}. Falling back to deterministic parser.")

    return parse_with_deterministic_rules(transcript)

def parse_with_llm(transcript: str, api_key: str):
    # If using Gemini
    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" + api_key
    prompt = f"""
    You are VaniERP's intent parser for Indian commodity traders speaking Malayalam/Manglish.
    Extract structured JSON with intent and slots from this transcript: "{transcript}"
    Intents can be: INTAKE_BATCH, SALE, WHAT_IF, WHATSAPP_REMINDER, CHECK_STOCK, UNKNOWN.
    Return ONLY valid JSON matching:
    {{"intent": "...", "slots": {{...}}, "reply_preview": "..."}}
    """
    payload = {
        "contents": [{"parts": [{"text": prompt}]}]
    }
    resp = requests.post(url, json=payload, timeout=5)
    if resp.status_code == 200:
        data = resp.json()
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        # Clean markdown code blocks if any
        text = re.sub(r"^```json\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
        return json.loads(text)
    return None

def parse_with_deterministic_rules(transcript: str):
    t_lower = transcript.lower()

    # 1. Intake Batch (e.g. "100 kilo manjal 50000 roopakku vaangi")
    if "vaangi" in t_lower or "kilo" in t_lower and ("roopa" in t_lower or "aakki" in t_lower):
        # Extract numbers
        numbers = re.findall(r"\d[\d,]*\.?\d*", t_lower.replace(",", ""))
        nums = [float(n) for n in numbers]

        raw_qty = nums[0] if len(nums) > 0 else 100.0
        raw_cost = nums[1] if len(nums) > 1 else 50000.0
        grade_a = nums[2] if len(nums) > 2 else raw_qty * 0.6
        grade_b = nums[3] if len(nums) > 3 else raw_qty * 0.35
        waste = nums[4] if len(nums) > 4 else raw_qty - (grade_a + grade_b)
        labour = nums[5] if len(nums) > 5 else 2000.0

        return {
            "intent": "INTAKE_BATCH",
            "slots": {
                "commodity": "Turmeric (Manjal)" if "manjal" in t_lower else "Commodity",
                "raw_qty": raw_qty,
                "raw_cost": raw_cost,
                "grade_a": grade_a,
                "grade_b": grade_b,
                "wastage": waste,
                "labour": labour
            },
            "reply_preview": f"Batch ready: {raw_qty} kg raw, ₹{raw_cost}. Save cheyyatte?",
            "parser_mode": "Zero-Key Local Manglish Parser active"
        }

    # 2. Sale / Udhaar (e.g. "Ramesh-inu 5 box Grade B koduthu")
    elif "koduthu" in t_lower or "sale" in t_lower or "amesh" in t_lower:
        customer = "Ramesh Kollam" if "kollam" in t_lower else ("Ramesh Kayamkulam" if "kayamkulam" in t_lower else "Ramesh")
        grade = "Grade A" if "grade a" in t_lower else "Grade B"
        numbers = re.findall(r"\d[\d,]*\.?\d*", t_lower.replace(",", ""))
        qty = float(numbers[0]) if len(numbers) > 0 else 10.0
        price = float(numbers[1]) if len(numbers) > 1 else 580.0

        return {
            "intent": "SALE",
            "slots": {
                "customer": customer,
                "grade": grade,
                "qty": qty,
                "unit_price": price,
                "payment_mode": "credit" if "credit" in t_lower else "cash"
            },
            "reply_preview": f"Sale to {customer}: {qty} kg {grade} @ ₹{price}. Commit cheyyatte?",
            "parser_mode": "Zero-Key Local Manglish Parser active"
        }

    # 3. What-If Simulator (e.g. "20 kilo Grade B ₹510-nu koduthaal profit ethra?")
    elif "profit" in t_lower or "koduthaal" in t_lower or "ethra" in t_lower:
        numbers = re.findall(r"\d[\d,]*\.?\d*", t_lower.replace(",", ""))
        qty = float(numbers[0]) if len(numbers) > 0 else 20.0
        price = float(numbers[1]) if len(numbers) > 1 else 510.0
        grade = "Grade A" if "grade a" in t_lower else "Grade B"

        return {
            "intent": "WHAT_IF",
            "slots": {
                "grade": grade,
                "qty": qty,
                "offer_price": price
            },
            "reply_preview": f"Simulating {qty} kg {grade} at ₹{price}...",
            "parser_mode": "Zero-Key Local Manglish Parser active"
        }

    # 4. WhatsApp Reminder (e.g. "Ramesh-inu payment reminder ayakku")
    elif "reminder" in t_lower or "whatsapp" in t_lower or "ayakku" in t_lower:
        customer = "Ramesh Kollam" if "kollam" in t_lower else "Ramesh"
        return {
            "intent": "WHATSAPP_REMINDER",
            "slots": {
                "customer": customer
            },
            "reply_preview": f"Send WhatsApp payment reminder to {customer}?",
            "parser_mode": "Zero-Key Local Manglish Parser active"
        }

    # 5. Default / Unknown
    else:
        return {
            "intent": "UNKNOWN",
            "slots": {},
            "reply_preview": "Shabdam clear aayilla, please repeat slowly.",
            "parser_mode": "Zero-Key Local Manglish Parser active"
        }
