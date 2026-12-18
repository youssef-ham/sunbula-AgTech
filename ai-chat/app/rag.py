import hashlib
import re
from pathlib import Path

import chromadb
from sentence_transformers import SentenceTransformer


# ==========================================
# PATHS AND CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATH = BASE_DIR / "chroma_db"
KNOWLEDGE_DIR = BASE_DIR / "knowledge" / "agricultural_docs"

EMBEDDING_MODEL_NAME = "intfloat/multilingual-e5-small"

CHUNK_SIZE = 500
CHUNK_OVERLAP = 80


# ==========================================
# INITIALIZATION
# ==========================================

client = chromadb.PersistentClient(path=str(DB_PATH))

collection = client.get_or_create_collection(
    name="agricultural_knowledge",
    metadata={"hnsw:space": "cosine"}
)

embedding_model = SentenceTransformer(EMBEDDING_MODEL_NAME)


# ==========================================
# TEXT CHUNKING
# ==========================================

# Supports IDs such as:
# [IRR-001]
# [SOIL-006]
# [AI-001]
# [AI-RULE-001]
RECORD_PATTERN = re.compile(
    r"(?m)^\[([A-Z][A-Z0-9-]*-\d+)\]"
)


def split_long_record(text, chunk_size=CHUNK_SIZE, overlap=CHUNK_OVERLAP):
    """
    Split a long knowledge record while keeping its ID and title
    at the beginning of every resulting chunk.
    """

    text = text.strip()

    if not text:
        return []

    lines = text.splitlines()

    # Keep the first line as the record header.
    # Example: [IRR-001] علامات احتياج النبات للماء
    header = lines[0].strip()
    body = "\n".join(lines[1:]).strip()

    all_words = text.split()

    if len(all_words) <= chunk_size:
        return [text]

    header_words = header.split()
    body_words = body.split()

    # Reserve space for the header in every chunk.
    available_words = max(50, chunk_size - len(header_words))

    chunks = []
    start = 0

    while start < len(body_words):
        end = start + available_words

        part = body_words[start:end]
        chunk = header + "\n" + " ".join(part)

        chunks.append(chunk.strip())

        if end >= len(body_words):
            break

        start = end - overlap

    return chunks


def split_by_words(text, chunk_size=CHUNK_SIZE, overlap=CHUNK_OVERLAP):
    """
    Fallback for text files that do not contain record IDs.
    """

    words = text.split()

    if not words:
        return []

    chunks = []
    start = 0

    while start < len(words):
        end = start + chunk_size

        chunks.append(" ".join(words[start:end]))

        if end >= len(words):
            break

        start = end - overlap

    return chunks


def chunk_text(text, chunk_size=CHUNK_SIZE, overlap=CHUNK_OVERLAP):
    """
    Split knowledge files by their record IDs.

    Each record is kept independent.
    Long records are split into smaller chunks while
    preserving their ID and title.
    """

    text = text.strip()

    if not text:
        return []

    matches = list(RECORD_PATTERN.finditer(text))

    # No IDs found: use ordinary word-based chunking.
    if not matches:
        return split_by_words(text, chunk_size, overlap)

    chunks = []

    # Handle any meaningful introduction before the first record.
    preamble = text[:matches[0].start()].strip()

    if preamble:
        preamble_words = preamble.split()

        # Ignore short decorative headers and separators.
        if len(preamble_words) > 20:
            chunks.extend(
                split_by_words(preamble, chunk_size, overlap)
            )

    # Extract each record separately.
    for index, match in enumerate(matches):

        start = match.start()

        if index + 1 < len(matches):
            end = matches[index + 1].start()
        else:
            end = len(text)

        record = text[start:end].strip()

        if not record:
            continue

        record_chunks = split_long_record(
            record,
            chunk_size=chunk_size,
            overlap=overlap
        )

        chunks.extend(record_chunks)

    return chunks


# ==========================================
# DOCUMENT INDEXING
# ==========================================

def get_document_hash(text):
    """Generate SHA256 hash to detect file changes."""

    return hashlib.sha256(
        text.encode("utf-8")
    ).hexdigest()


def add_document(text, source, document_hash=None):
    """
    Add or replace one knowledge file in ChromaDB.

    Old chunks belonging to the same source are deleted
    before inserting the updated chunks.
    """

    chunks = chunk_text(text)

    if not chunks:
        print(f"Skipped empty document: {source}")
        return 0

    if document_hash is None:
        document_hash = get_document_hash(text)

    # Remove previous chunks from this source.
    collection.delete(
        where={"source": source}
    )

    # E5 models expect passage: prefix for stored documents.
    passages = [
        f"passage: {chunk}"
        for chunk in chunks
    ]

    embeddings = embedding_model.encode(
        passages,
        normalize_embeddings=True
    ).tolist()

    ids = []
    metadatas = []

    for index, chunk in enumerate(chunks):

        record_match = RECORD_PATTERN.search(chunk)

        record_id = (
            record_match.group(1)
            if record_match
            else "INTRO"
        )

        ids.append(f"{source}_{index}")

        metadatas.append({
            "source": source,
            "record_id": record_id,
            "chunk_index": index,
            "document_hash": document_hash
        })

    collection.upsert(
        ids=ids,
        documents=chunks,
        embeddings=embeddings,
        metadatas=metadatas
    )

    return len(chunks)


# ==========================================
# AUTOMATIC KNOWLEDGE BASE LOADING
# ==========================================

def load_knowledge_base(force=False):
    """
    Automatically load all TXT files from agricultural_docs.

    Unchanged files are skipped using their SHA256 hash.
    Changed files are re-indexed.
    """

    if not KNOWLEDGE_DIR.exists():
        print(f"Knowledge directory not found: {KNOWLEDGE_DIR}")
        return

    total_new_chunks = 0

    files = sorted(KNOWLEDGE_DIR.glob("*.txt"))

    if not files:
        print("No TXT knowledge files found.")
        return

    for file_path in files:

        source = file_path.name

        text = file_path.read_text(
            encoding="utf-8"
        ).strip()

        if not text:
            print(f"Skipped empty file: {source}")
            continue

        current_hash = get_document_hash(text)

        # Check whether this file was already indexed.
        existing = collection.get(
            where={"source": source},
            include=["metadatas"]
        )

        existing_metadatas = existing.get("metadatas") or []

        already_indexed = (
            bool(existing_metadatas)
            and all(
                metadata.get("document_hash") == current_hash
                for metadata in existing_metadatas
            )
        )

        if already_indexed and not force:
            print(f"Already indexed: {source}")
            continue

        number_of_chunks = add_document(
            text=text,
            source=source,
            document_hash=current_hash
        )

        total_new_chunks += number_of_chunks

        print(
            f"Indexed: {source} | Chunks: {number_of_chunks}"
        )

    print("----------------------------------")
    print(f"Total new/updated chunks: {total_new_chunks}")
    print(f"Total chunks in database: {collection.count()}")
    print("----------------------------------")


# ==========================================
# KNOWLEDGE SEARCH
# ==========================================

def search_knowledge(query, n_results=4):
    """
    Search agricultural knowledge using semantic similarity.

    Returns:
        [
            {
                "content": "...",
                "source": "...",
                "record_id": "...",
                "distance": 0.0
            }
        ]
    """

    query = query.strip()

    if not query or collection.count() == 0:
        return []

    # E5 models expect query: prefix for search queries.
    query_embedding = embedding_model.encode(
        [f"query: {query}"],
        normalize_embeddings=True
    ).tolist()

    number_of_results = min(
        n_results,
        collection.count()
    )

    results = collection.query(
        query_embeddings=query_embedding,
        n_results=number_of_results,
        include=[
            "documents",
            "metadatas",
            "distances"
        ]
    )

    documents = results.get("documents", [[]])[0]
    metadatas = results.get("metadatas", [[]])[0]
    distances = results.get("distances", [[]])[0]

    retrieved_knowledge = []

    for document, metadata, distance in zip(
        documents,
        metadatas,
        distances
    ):

        retrieved_knowledge.append({
            "content": document,
            "source": metadata.get("source", "Unknown"),
            "record_id": metadata.get("record_id", "Unknown"),
            "distance": distance
        })

    return retrieved_knowledge


# ==========================================
# LOAD KNOWLEDGE BASE ON IMPORT
# ==========================================

load_knowledge_base()
