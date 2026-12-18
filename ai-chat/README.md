# 🌱 Sunbula AI – Intelligent Agricultural Assistant

An AI-powered agricultural assistant designed to help farmers make better agricultural decisions through intelligent text and voice conversations.

Sunbula AI combines Large Language Models (LLMs), Retrieval-Augmented Generation (RAG), Speech-to-Text (STT), and Text-to-Speech (TTS) to deliver practical agricultural guidance in Arabic.

The system focuses on agricultural knowledge retrieval, natural conversations, and voice interaction to make AI technology more accessible to farmers.

---

## ✨ Features

- **AI Agricultural Chat:** Ask agricultural questions and receive intelligent responses in Arabic.
- **Voice Interaction:** Communicate with the assistant using voice.
- **Speech-to-Text:** Convert spoken Arabic questions into text.
- **Text-to-Speech:** Generate spoken responses from assistant messages.
- **RAG Pipeline:** Retrieve relevant agricultural knowledge before generating responses.
- **Vector Search:** Find relevant information using semantic similarity.
- **Knowledge Management:** Organize agricultural information into structured knowledge records.
- **Real-Time Communication:** Support WebSocket-based text and voice conversations.
- **REST API:** Provide endpoints for frontend and application integration.

---

## 🧠 System Architecture

Sunbula AI follows a modular architecture that combines language models with an agricultural knowledge retrieval pipeline.

### Text Conversation Flow

```text
User Question
     |
     v
Chat API
     |
     v
RAG Retrieval
     |
     v
ChromaDB Vector Search
     |
     v
Relevant Agricultural Context
     |
     v
Groq LLM
     |
     v
Arabic AI Response
```

### Voice Conversation Flow

```text
User Audio
     |
     v
Speech-to-Text
     |
     v
Recognized Text
     |
     v
RAG + LLM Processing
     |
     v
Generated Response
     |
     v
Text-to-Speech
     |
     v
Audio Response
```

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Python 3.12 | Core development |
| FastAPI | Backend API |
| Uvicorn | ASGI server |
| uv | Dependency and environment management |
| Groq API | LLM inference |
| GPT-OSS 120B | Language model |
| ChromaDB | Vector database |
| Sentence Transformers | Embedding generation |
| multilingual-e5-small | Multilingual embeddings |
| Groq Whisper | Speech recognition |
| edge-tts | Speech generation |
| WebSockets | Real-time communication |

---

## 📚 Retrieval-Augmented Generation (RAG)

The assistant uses RAG to improve the relevance of its agricultural responses.

Instead of relying only on the language model's internal knowledge, the system retrieves relevant information from a dedicated agricultural knowledge base.

### RAG Pipeline

1. Receive the user's agricultural question.
2. Process the question using the embedding model.
3. Search the ChromaDB vector collection.
4. Retrieve the most relevant knowledge chunks.
5. Provide the retrieved context to the LLM.
6. Generate an answer based on the available agricultural information.

### Embedding Model

```text
intfloat/multilingual-e5-small
```

### Vector Database

```text
ChromaDB
```

### Knowledge Base

Agricultural knowledge is maintained in structured text documents, including topics such as:

- Irrigation management.
- Soil moisture.
- Soil salinity.
- Fertilizers.
- Crop health.
- Agricultural practices.
- Sensor-related agricultural information.

Knowledge records use unique identifiers such as:

```text
[IRR-001]
[SOIL-002]
[AI-RULE-001]
```

This structure helps organize information and identify the source of retrieved knowledge.

---

## 🎙️ Voice Processing

### Speech-to-Text (STT)

The system uses Groq Whisper to recognize spoken Arabic and convert audio into text.

Current model:

```text
whisper-large-v3-turbo
```

### Text-to-Speech (TTS)

The current development implementation uses:

```text
edge-tts
```

The generated audio can be delivered to the client through the voice communication pipeline.

---

## 📁 Project Structure

```text
ai-chat/
│
├── app/
│   ├── api.py
│   ├── chat.py
│   ├── llm.py
│   ├── rag.py
│   └── streaming.py
│
├── knowledge/
│   └── agricultural_docs/
│       ├── agricultural_knowledge.txt
│       └── soil_moisture.txt
│
├── tests/
│   ├── test_rag.py
│   ├── test_chat.py
│   └── test_speech_to_text.py
│
├── chroma_db/
│
├── .env
├── .gitignore
├── pyproject.toml
├── uv.lock
└── README.md
```

---

## ⚙️ Installation & Setup

### 1. Requirements

Make sure the following are installed:

- Python 3.12.x
- uv
- Git
- Internet connection
- Groq API key

### 2. Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
```

Navigate to the project directory:

```bash
cd YOUR_REPOSITORY_NAME
```

### 3. Install Dependencies

```bash
uv sync
```

This command installs the dependencies defined in the project configuration and synchronizes the virtual environment.

### 4. Configure Environment Variables

Create a `.env` file in the project root:

```bash
touch .env
```

Add the following:

```env
API_KEY=YOUR_GROQ_API_KEY
GROK_MODEL=openai/gpt-oss-120b
```

Optional Hugging Face configuration:

```env
HF_TOKEN=YOUR_HUGGINGFACE_TOKEN
```

**Important:** Never commit your `.env` file or expose API keys publicly.

---

## 🚀 Running the Application

Start the FastAPI server:

```bash
uv run uvicorn app.api:app --host 0.0.0.0 --port 8000 --reload
```

When the server starts successfully, access:

| Service | URL |
|---|---|
| Voice Chat Interface | http://localhost:8000/voice |
| API Documentation | http://localhost:8000/docs |
| Health Check | http://localhost:8000/health |

To stop the server:

```bash
Ctrl + C
```

---

## 🔌 API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/health` | GET | Service health check |
| `/api/voice-chat` | POST | Voice chat processing |
| `/api/voice-chat/audio/{audio_id}` | GET | Retrieve generated audio |
| `/ws/voice-chat` | WebSocket | Real-time voice conversations |
| `/ws/text-chat` | WebSocket | Real-time text conversations |
| `/voice` | GET | Voice chat testing interface |

For interactive API documentation:

```text
http://localhost:8000/docs
```

---

## 🧪 Testing

Run the following commands from the project directory.

### Test RAG Retrieval

```bash
uv run python -m tests.test_rag
```

### Test AI Chat

```bash
uv run python -m tests.test_chat
```

### Test Speech-to-Text

```bash
uv run python -m tests.test_speech_to_text
```

Some tests require a valid Groq API key and an active internet connection.

---

## 🔄 Updating the Knowledge Base

After modifying agricultural knowledge documents, rebuild the vector index:

```bash
uv run python -c "from app.rag import load_knowledge_base; load_knowledge_base(force=True)"
```

Check the number of indexed chunks:

```bash
uv run python -c "from app.rag import collection; print('Total indexed chunks:', collection.count())"
```

---

## 🔐 Environment Variables

| Variable | Description | Required |
|---|---|---|
| `API_KEY` | Groq API key | Yes |
| `GROK_MODEL` | LLM model identifier | Yes |
| `HF_TOKEN` | Hugging Face access token | Optional |

---

## 🛡️ Important Notes

- Keep API credentials private.
- Use `uv sync` to install dependencies.
- Use `uv run` to execute project commands.
- The first RAG execution may download the embedding model.
- The vector database is stored locally in `chroma_db/`.
- The microphone requires browser permissions and a secure context for remote access.
- Verify API and WebSocket request formats against the current implementation before integrating another client.



---

## 🌱 About Sunbula AI

Sunbula AI aims to make agricultural knowledge more accessible through conversational artificial intelligence, helping farmers understand agricultural challenges and make more informed decisions.

**Smart Agriculture. Intelligent Assistance. Better Decisions.**