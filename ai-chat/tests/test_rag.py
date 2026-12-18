
from app.rag import search_knowledge


def test_rag_search():
    question = "ليه مش المفروض أسقي النبات بمجرد جفاف سطح التربة؟"

    results = search_knowledge(question, n_results=3)

    print("\nSearch Results:")

    for result in results:
        print("\nSource:", result["source"])
        print("Content:", result["content"])

    assert len(results) > 0, "No results found!"


if __name__ == "__main__":
    test_rag_search()

