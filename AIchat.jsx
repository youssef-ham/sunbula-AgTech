
import { useEffect, useRef, useState } from "react";

const suggestions = [
  {
    icon: "🌱",
    title: "Analyze my soil",
    description: "Understand soil health and nutrient levels.",
    prompt: "How can I analyze my soil health?",
  },
  {
    icon: "💧",
    title: "Smart irrigation",
    description: "Get advice about watering your crops.",
    prompt: "How can I improve my irrigation system?",
  },
  {
    icon: "🧪",
    title: "NPK nutrients",
    description: "Learn about nitrogen, phosphorus and potassium.",
    prompt: "Explain NPK levels and how to improve them.",
  },
  {
    icon: "🌾",
    title: "Farming advice",
    description: "Get practical tips for healthier crops.",
    prompt: "Give me some tips to improve crop growth.",
  },
];

const WS_BASE = "ws://localhost:8000";

function AIChat() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! I'm Sunbula AI, your smart agricultural assistant. 🌱\n\nI can help you understand soil analysis, irrigation, fertilizers, and crop health. What would you like to know today?",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const socketRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioQueueRef = useRef([]);
  const isPlayingAudioRef = useRef(false);
  const voiceTranscriptReceivedRef = useRef(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Update the latest assistant message
  const updateLastAssistant = (text, append = false) => {
    setMessages((prev) => {
      const updated = [...prev];

      for (let i = updated.length - 1; i >= 0; i--) {
        if (updated[i].role === "assistant") {
          updated[i] = {
            ...updated[i],
            text: append ? updated[i].text + text : text,
          };
          return updated;
        }
      }

      return [...updated, { role: "assistant", text }];
    });
  };

  // Play received audio chunks one after another
  const playNextAudio = () => {
    if (isPlayingAudioRef.current) return;

    const nextAudio = audioQueueRef.current.shift();

    if (!nextAudio) return;

    isPlayingAudioRef.current = true;

    const audio = new Audio(nextAudio);

    audio.onended = () => {
      isPlayingAudioRef.current = false;
      playNextAudio();
    };

    audio.onerror = () => {
      isPlayingAudioRef.current = false;
      playNextAudio();
    };

    audio.play().catch((error) => {
      console.warn("Audio playback error:", error);
      isPlayingAudioRef.current = false;
      playNextAudio();
    });
  };

  const enqueueAudio = (base64Audio) => {
    if (!base64Audio) return;

    audioQueueRef.current.push(
      `data:audio/mpeg;base64,${base64Audio}`
    );

    playNextAudio();
  };

  // Handle messages received from Python WebSocket
  const handleSocketMessage = (event, source) => {
    try {
      const data = JSON.parse(event.data);

      if (data.type === "status") {
        console.log("AI Status:", data.message);
        return;
      }

      if (data.type === "transcript") {
        if (source === "voice") {
          voiceTranscriptReceivedRef.current = true;

          setMessages((prev) => [
            ...prev,
            { role: "user", text: data.text },
            { role: "assistant", text: "" },
          ]);
        }

        return;
      }

      if (data.type === "speech") {
        if (data.text) {
          updateLastAssistant(data.text, true);
        }

        if (data.data) {
          enqueueAudio(data.data);
        }

        return;
      }

      if (data.type === "done") {
        setLoading(false);

        if (socketRef.current) {
          socketRef.current.close();
          socketRef.current = null;
        }

        return;
      }

      if (data.type === "error" || data.error) {
        throw new Error(data.message || data.error);
      }
    } catch (error) {
      console.error("WebSocket message error:", error);

      if (source === "voice" && !voiceTranscriptReceivedRef.current) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: `Sorry, something went wrong: ${error.message}`,
          },
        ]);
      } else {
        updateLastAssistant(
          `\n\nSorry, something went wrong: ${error.message}`,
          true
        );
      }

      setLoading(false);
    }
  };

  // Send a text message through Python WebSocket
  const sendMessage = (customMessage) => {
    const message = (customMessage ?? input).trim();

    if (!message || loading || recording) return;

    setMessages((prev) => [
      ...prev,
      { role: "user", text: message },
      { role: "assistant", text: "" },
    ]);

    setInput("");
    setLoading(true);

    const socket = new WebSocket(`${WS_BASE}/ws/text-chat`);
    socketRef.current = socket;

    socket.onopen = () => {
      socket.send(JSON.stringify({ message }));
    };

    socket.onmessage = (event) => {
      handleSocketMessage(event, "text");
    };

    socket.onerror = () => {
      updateLastAssistant(
        "Unable to connect to Sunbula AI. Please check that the Python server is running."
      );
      setLoading(false);
    };

    socket.onclose = () => {
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };

    textareaRef.current?.focus();
  };

  // Start voice recording and connect to Python WebSocket
  const startVoiceRecording = async () => {
    if (loading || recording) return;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Microphone access is not supported by this browser."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      mediaStreamRef.current = stream;

      const socket = new WebSocket(`${WS_BASE}/ws/voice-chat`);
      socketRef.current = socket;

      socket.onmessage = (event) => {
        handleSocketMessage(event, "voice");
      };

      socket.onerror = () => {
        console.error("Voice WebSocket connection error.");
      };

      await new Promise((resolve, reject) => {
        socket.onopen = resolve;

        socket.onerror = () => {
          reject(new Error("Could not connect to the AI voice service."));
        };
      });

      voiceTranscriptReceivedRef.current = false;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported(
        "audio/webm;codecs=opus"
      )
        ? "audio/webm;codecs=opus"
        : "audio/webm";

      const recorder = new MediaRecorder(stream, { mimeType });

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        try {
          const audioBlob = new Blob(audioChunksRef.current, {
            type: mimeType,
          });

          if (!audioBlob.size) {
            throw new Error("No audio was recorded.");
          }

          setLoading(true);

          const audioBuffer = await audioBlob.arrayBuffer();

          if (socket.readyState !== WebSocket.OPEN) {
            throw new Error("Voice connection was closed.");
          }

          socket.send(audioBuffer);
        } catch (error) {
          console.error("Voice recording error:", error);

          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              text: `Voice error: ${error.message}`,
            },
          ]);

          setLoading(false);
        } finally {
          stream.getTracks().forEach((track) => track.stop());
          mediaStreamRef.current = null;
        }
      };

      recorder.start();
      setRecording(true);
    } catch (error) {
      console.error("Microphone error:", error);

      mediaStreamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      mediaStreamRef.current = null;

      socketRef.current?.close();
      socketRef.current = null;

      setRecording(false);

      alert(
        error.message ||
          "Could not access the microphone. Please check your browser permissions."
      );
    }
  };

  // Stop recording and send audio to Python
  const stopVoiceRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const toggleVoiceRecording = () => {
    if (recording) {
      stopVoiceRecording();
    } else {
      startVoiceRecording();
    }
  };

  useEffect(() => {
    return () => {
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }

      mediaStreamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      socketRef.current?.close();
    };
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  const isWelcome = messages.length === 1;

  return (
    <div className="Sunbula-ai-page">
      <header className="ai-top-header">
        <div className="ai-title-group">
          <div className="ai-main-logo">🌿</div>

          <div>
            <h1>
              Sunbula <span>AI</span>
            </h1>
            <p>Your intelligent agricultural companion</p>
          </div>
        </div>

        <div className="ai-online-status">
          <span className="online-dot"></span>
          AI Assistant
        </div>
      </header>

      <main className="ai-workspace">
        <div className="ai-chat-area">
          {isWelcome && (
            <div className="ai-welcome">
              <div className="ai-welcome-orbit">
                <div className="ai-welcome-icon">🌱</div>
                <span className="orbit orbit-one"></span>
                <span className="orbit orbit-two"></span>
              </div>

              <span className="ai-welcome-label">
                SMART AGRICULTURE ASSISTANT
              </span>

              <h2>
                Growing smarter,
                <br />
                <span>with Sunbula AI.</span>
              </h2>

              <p className="ai-welcome-description">
                Your personal AI assistant for smarter farming. Ask questions,
                understand your soil, and discover better ways to care for your
                crops.
              </p>

              <div className="ai-suggestions">
                {suggestions.map((item) => (
                  <button
                    className="ai-suggestion-card"
                    key={item.title}
                    onClick={() => sendMessage(item.prompt)}
                    disabled={loading}
                  >
                    <span className="suggestion-icon">{item.icon}</span>

                    <span className="suggestion-content">
                      <strong>{item.title}</strong>
                      <small>{item.description}</small>
                    </span>

                    <span className="suggestion-arrow">↗</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isWelcome && (
            <div className="ai-conversation">
              <div className="conversation-heading">
                <div>
                  <span className="conversation-label">CONVERSATION</span>
                  <h2>Let's talk agriculture.</h2>
                </div>

                <span className="conversation-count">
                  {messages.length - 1} messages
                </span>
              </div>

              {messages.slice(1).map((message, index) => (
                <div
                  key={index}
                  className={`ai-message-row ${message.role}`}
                >
                  {message.role === "assistant" && (
                    <div className="ai-avatar">🌿</div>
                  )}

                  <div className="ai-message-content">
                    <span className="ai-message-name">
                      {message.role === "user" ? "You" : "Sunbula AI"}
                    </span>

                    <div className="ai-message-bubble">
                      {message.text ? (
                        message.text
                      ) : (
                        <span className="ai-typing">
                          <i></i>
                          <i></i>
                          <i></i>
                          <small>Thinking...</small>
                        </span>
                      )}
                    </div>
                  </div>

                  {message.role === "user" && (
                    <div className="user-avatar">You</div>
                  )}
                </div>
              ))}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <div className="ai-composer-wrapper">
          <div className="ai-composer">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask Sunbula AI anything about farming..."
              rows={2}
              disabled={loading || recording}
            />

            <div className="ai-composer-bottom">
              <span className="ai-input-hint">
                <span>↵</span> Enter to send · Shift + Enter for new line
              </span>

              <div className="ai-composer-actions">
                <button
                  type="button"
                  className={`ai-mic-button ${recording ? "recording" : ""}`}
                  onClick={toggleVoiceRecording}
                  disabled={loading && !recording}
                  aria-label={
                    recording ? "Stop recording" : "Start voice recording"
                  }
                  title={
                    recording ? "Stop recording" : "Record voice message"
                  }
                >
                  {recording ? "⏹" : "🎙️"}
                </button>

                <button
                  className="ai-send-button"
                  onClick={() => sendMessage()}
                  disabled={!input.trim() || loading || recording}
                  aria-label="Send message"
                >
                  {loading ? (
                    <span className="send-loading">•••</span>
                  ) : (
                    <>
                      Send <span>➤</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {recording && (
            <p className="ai-disclaimer">
              🔴 Recording... Press the microphone button again to send.
            </p>
          )}

          {!recording && (
            <p className="ai-disclaimer">
              Sunbula AI can make mistakes. Always verify important agricultural
              decisions.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

export default AIChat;
