
import asyncio
import time
from pathlib import Path
from uuid import uuid4

from app.speech_to_text import transcribe_audio
from app.chat import chat
from app.text_to_speech import generate_speech


async def voice_chat(audio_path: str) -> dict:
    timings = {}
    total_start = time.perf_counter()

    # 1. Speech to Text
    start = time.perf_counter()

    user_message = transcribe_audio(audio_path)

    timings["speech_to_text"] = round(
        time.perf_counter() - start, 2
    )

    if not user_message:
        raise ValueError("Could not recognize speech")

    # 2. RAG + LLM
    start = time.perf_counter()

    ai_response = chat(user_message)

    timings["rag_and_llm"] = round(
        time.perf_counter() - start, 2
    )

    # 3. Text to Speech
    output_dir = Path("generated_audio")
    output_dir.mkdir(parents=True, exist_ok=True)

    audio_filename = f"{uuid4().hex}.mp3"
    output_path = output_dir / audio_filename

    start = time.perf_counter()

    audio_response = await generate_speech(
        text=ai_response,
        output_path=str(output_path)
    )

    timings["text_to_speech"] = round(
        time.perf_counter() - start, 2
    )

    timings["total"] = round(
        time.perf_counter() - total_start, 2
    )

    return {
        "success": True,
        "user_message": user_message,
        "ai_response": ai_response,
        "audio_response": audio_response,
        "timings": timings
    }


if __name__ == "__main__":
    result = asyncio.run(
        voice_chat("test_audio.mp3")
    )

    print("\n========== PERFORMANCE ==========")

    for stage, duration in result["timings"].items():
        print(f"{stage}: {duration} seconds")

    print("=================================")
