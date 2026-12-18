
from pathlib import Path

from app.rag import add_document

BASE_DIR = Path(__file__).resolve().parent.parent
KNOWLEDGE_DIR = BASE_DIR / "knowledge" / "agricultural_docs"


def ingest_documents():
    files = list(KNOWLEDGE_DIR.glob("*.txt"))
    files += list(KNOWLEDGE_DIR.glob("*.md"))

    if not files:
        print("No knowledge documents found.")
        return

    for file_path in files:
        text = file_path.read_text(encoding="utf-8")

        chunks_count = add_document(
            text=text,
            source=file_path.name
        )

        print(f"Added {file_path.name}: {chunks_count} chunks")


if __name__ == "__main__":
    ingest_documents()
