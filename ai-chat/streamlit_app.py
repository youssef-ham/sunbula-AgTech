
import asyncio
import hashlib
import tempfile
from pathlib import Path

import streamlit as st

from app.voice_chat import voice_chat


st.set_page_config(
    page_title="Sunbula AI",
    page_icon="🌱",
    layout="centered"
)

st.title("🌱 Sunbula AI")
st.subheader("Your Agricultural Voice Assistant")

st.write("اتكلم مع المساعد الزراعي واسأله عن مشاكل محصولك.")

# Chat history
if "messages" not in st.session_state:
    st.session_state.messages = []

if "processed_audio" not in st.session_state:
    st.session_state.processed_audio = None


# Display previous messages
for message in st.session_state.messages:
    with st.chat_message(message["role"]):
        st.write(message["content"])

        if message.get("audio"):
            st.audio(message["audio"], format="audio/mp3")


st.divider()

st.write("### 🎙️ اتكلم مع Sunbula AI")

audio_input = st.audio_input(
    "اضغط على الميكروفون وسجّل سؤالك"
)


if audio_input is not None:

    audio_bytes = audio_input.getvalue()
    audio_hash = hashlib.sha256(audio_bytes).hexdigest()

    # Process only new recordings
    if audio_hash != st.session_state.processed_audio:

        with st.spinner("جاري فهم سؤالك وتجهيز الرد..."):

            temp_path = None

            try:
                with tempfile.NamedTemporaryFile(
                    suffix=".wav",
                    delete=False
                ) as temp_audio:

                    temp_path = Path(temp_audio.name)
                    temp_audio.write(audio_bytes)

                result = asyncio.run(
                    voice_chat(str(temp_path))
                )

                user_message = result["user_message"]
                ai_response = result["ai_response"]

                response_audio_path = Path(
                    result["audio_response"]
                )

                if not response_audio_path.exists():
                    raise FileNotFoundError(
                        "AI audio response was not generated"
                    )

                audio_data = response_audio_path.read_bytes()

                # Save conversation
                st.session_state.messages.append({
                    "role": "user",
                    "content": user_message
                })

                st.session_state.messages.append({
                    "role": "assistant",
                    "content": ai_response,
                    "audio": audio_data
                })

                st.session_state.processed_audio = audio_hash

                st.rerun()

            except Exception as error:
                st.error(f"حدث خطأ: {error}")

            finally:
                if temp_path and temp_path.exists():
                    temp_path.unlink()


if st.button("🗑️ مسح المحادثة"):
    st.session_state.messages = []
    st.session_state.processed_audio = None
    st.rerun()
