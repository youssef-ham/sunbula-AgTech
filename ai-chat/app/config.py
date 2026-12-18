import os
from dotenv import load_dotenv

load_dotenv()

API_KEY = os.getenv("API_KEY")
GROK_MODEL = os.getenv("GROK_MODEL", "openai/gpt-oss-120b")

if not API_KEY:
    raise ValueError("API_KEY is missing")