
from app.chat import chat


def test_chat_with_rag():

    question = "Why should farmers avoid irrigation when only the soil surface is dry?"

    response = chat(question)

    print("\nFarmer Question:")
    print(question)

    print("\nSunbula AI Answer:")
    print(response)

    assert response


if __name__ == "__main__":
    test_chat_with_rag()
