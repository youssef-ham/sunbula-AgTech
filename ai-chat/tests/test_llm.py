
from app.llm import generate_response


def test_groq_connection():
    print("Testing Groq API...")

    response = generate_response(
        "اشرح أهمية قياس رطوبة التربة للمزارع."
    )

    assert response
    print("\nAI Response:")
    print(response)


if __name__ == "__main__":
    test_groq_connection()
