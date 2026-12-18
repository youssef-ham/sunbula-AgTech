
from pathlib import Path
from voicetut_tts import VoiceTutTTS

TEXT = """
أهلاً بيك، أنا سنبلة، مساعدك الزراعي الذكي.
لو التربة عندك نشفة من فوق، ده مش معناه بالضرورة إن المحصول محتاج ري.
خلينا نفحص رطوبة التربة عند منطقة الجذور الأول.
"""

OUTPUT = Path("sunbula_test.wav")
SPEAKER = "Yasmin"

def main():
    print("Loading VoiceTut-TTS model...")

    tts = VoiceTutTTS.from_pretrained(
        "mohammedaly22/VoiceTut-TTS"
    )

    print("Model loaded successfully!")
    print(f"Generating audio with speaker: {SPEAKER}")

    tts.synthesize(
        TEXT,
        speaker=SPEAKER,
        num_step=16,
        output=str(OUTPUT)
    )

    print(f"Audio generated successfully: {OUTPUT.resolve()}")

if __name__ == "__main__":
    main()
