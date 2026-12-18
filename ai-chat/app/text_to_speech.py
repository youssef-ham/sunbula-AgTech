
import edge_tts


VOICE = "ar-EG-SalmaNeural"


async def generate_speech(
    text: str,
    output_path: str = "response.mp3"
) -> str:

    if not text.strip():
        raise ValueError("Text cannot be empty")

    communicate = edge_tts.Communicate(
        text=text,
        voice=VOICE
    )

    await communicate.save(output_path)

    return output_path
