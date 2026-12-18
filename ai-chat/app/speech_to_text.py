
from pathlib import Path
from groq import Groq

from app.config import API_KEY

client = Groq(api_key=API_KEY)

WHISPER_MODEL = "whisper-large-v3-turbo"


def transcribe_audio(audio_path: str) -> str:
    """
    Convert Arabic speech audio into text using Groq Whisper.
    """

    file_path = Path(audio_path)

    if not file_path.exists():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    with open(file_path, "rb") as audio_file:
        transcription = client.audio.transcriptions.create(
            file=(file_path.name, audio_file.read()),
            model=WHISPER_MODEL,
            language="ar",
            response_format="json"
        )

    return transcription.text.strip()
