
import asyncio

from app.text_to_speech import generate_speech


async def main():
    text = (
        "أهلاً بيك، أنا سنبولة، مساعدك الزراعي الذكي. "
        "إزاي أقدر أساعدك في أرضك النهارده؟"
    )

    try:
        output = await generate_speech(
            text=text,
            output_path="response.mp3"
        )

        print(f"Audio generated successfully: {output}")

    except Exception as error:
        print(f"Error: {error}")


if __name__ == "__main__":
    asyncio.run(main())
