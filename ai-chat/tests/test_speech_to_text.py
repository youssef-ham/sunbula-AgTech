
from app.speech_to_text import transcribe_audio


AUDIO_PATH = "test_audio.mp3"


def main():
    try:
        print("Transcribing audio...")

        text = transcribe_audio(AUDIO_PATH)

        print("\nRecognized Arabic Text:")
        print(text)

    except Exception as error:
        print(f"Error: {error}")


if __name__ == "__main__":
    main()
