
import os
from pathlib import Path

from dotenv import load_dotenv
from elevenlabs.client import ElevenLabs

load_dotenv()

API_KEY = os.getenv("ELEVENLABS_API_KEY")
VOICE_ID = os.getenv("ELEVENLABS_VOICE_ID")

if not API_KEY:
    raise ValueError("ELEVENLABS_API_KEY is missing from .env")

if not VOICE_ID:
    raise ValueError("ELEVENLABS_VOICE_ID is missing from .env")

client = ElevenLabs(api_key=API_KEY)

text = """
أهلاً بيك! أنا سنبلة، مساعدك الزراعي الذكي.
خلينا نتابع حالة محصولك مع بعض.
قولي، هل التربة عندك جافة؟ وإيه نوع المحصول اللي بتزرعه؟
"""

print("Generating Arabic voice...")

audio = client.text_to_speech.convert(
    text=text,
    voice_id=VOICE_ID,
    model_id="eleven_v4",
    output_format="mp3_44100_128",
)

output_path = Path("generated_audio/elevenlabs_test.mp3")
output_path.parent.mkdir(parents=True, exist_ok=True)

with open(output_path, "wb") as file:
    for chunk in audio:
        if chunk:
            file.write(chunk)

print(f"Audio generated successfully: {output_path}")
