
import { useCallback, useEffect, useRef, useState } from "react";

const API_BASE = "http://localhost:8000";
const WS_BASE = "ws://localhost:8000";

const FIELD_ID = "FIELD_01";
const REPORT_STORAGE_KEY = "sunbula_field_report_id";

const CENTER = [30.5877, 31.5020];

const ROWS = 6;
const COLS = 6;
const FIELD_SIZE_METERS = 60;

const LAT_OFFSET = FIELD_SIZE_METERS / 2 / 111320;

const LNG_OFFSET =
  FIELD_SIZE_METERS /
  2 /
  (111320 * Math.cos((CENTER[0] * Math.PI) / 180));

const FIELD_BOUNDS = {
  min_lat: CENTER[0] - LAT_OFFSET,
  max_lat: CENTER[0] + LAT_OFFSET,
  min_lng: CENTER[1] - LNG_OFFSET,
  max_lng: CENTER[1] + LNG_OFFSET,
};

const suggestions = [
  {
    icon: "🌱",
    title: "Analyze my soil",
    description: "Understand soil readings and soil conditions.",
    prompt: "How can I analyze my soil?",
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
    prompt: "Explain NPK levels and their importance.",
  },
  {
    icon: "🌾",
    title: "Farming advice",
    description: "Get practical tips for healthier crops.",
    prompt: "Give me practical tips to improve crop growth.",
  },
];

function AIChat() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text:
        "Hello! I'm Sunbula, your smart agricultural assistant. 🌱\n\n" +
        "I can help you understand soil analysis, irrigation, fertilizers, " +
        "and crop conditions. What would you like to know today?",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [recording, setRecording] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");

  const [crop, setCrop] = useState("");
  const [fieldReport, setFieldReport] = useState(null);
  const [analyzingField, setAnalyzingField] = useState(false);
  const [fieldError, setFieldError] = useState("");

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const socketRef = useRef(null);
  const recorderRef = useRef(null);
  const mediaStreamRef = useRef(null);

  const audioQueueRef = useRef([]);
  const audioPlayingRef = useRef(false);
  const currentAudioRef = useRef(null);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });

    return () => {
      isMountedRef.current = false;

      socketRef.current?.close();

      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }

      mediaStreamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      currentAudioRef.current?.pause();
      currentAudioRef.current = null;

      audioQueueRef.current = [];
      audioPlayingRef.current = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  const getReportSocketUrl = (path) => {
    const reportId = localStorage.getItem(REPORT_STORAGE_KEY);

    if (!reportId) {
      return `${WS_BASE}${path}`;
    }

    return `${WS_BASE}${path}?report_id=${encodeURIComponent(reportId)}`;
  };

  const updateAssistantMessage = (text) => {
    if (!text || !isMountedRef.current) return;

    setMessages((prev) => {
      const last = prev[prev.length - 1];

      if (last?.role === "assistant") {
        return prev.map((item, index) =>
          index === prev.length - 1
            ? { ...item, text: item.text + text }
            : item
        );
      }

      return [...prev, { role: "assistant", text }];
    });
  };

  const showError = (message) => {
    if (!isMountedRef.current) return;

    setMessages((prev) => {
      const last = prev[prev.length - 1];

      if (last?.role === "assistant" && !last.text) {
        return prev.map((item, index) =>
          index === prev.length - 1
            ? { ...item, text: message }
            : item
        );
      }

      return [...prev, { role: "assistant", text: message }];
    });
  };

  // Audio playback queue
  const playNextAudio = () => {
    if (
      audioPlayingRef.current ||
      audioQueueRef.current.length === 0
    ) {
      return;
    }

    const audioData = audioQueueRef.current.shift();

    const audio = new Audio(
      `data:audio/mpeg;base64,${audioData}`
    );

    currentAudioRef.current = audio;
    audioPlayingRef.current = true;

    const finishAudio = () => {
      audioPlayingRef.current = false;
      currentAudioRef.current = null;
      playNextAudio();
    };

    audio.onended = finishAudio;
    audio.onerror = finishAudio;

    audio.play().catch((error) => {
      console.error("Audio playback error:", error);
      finishAudio();
    });
  };

  const queueAudio = (base64Data) => {
    if (!base64Data) return;

    audioQueueRef.current.push(base64Data);
    playNextAudio();
  };

  // Handle messages from Python WebSocket
  const handleServerMessage = (data, isVoice) => {
    if (!data || typeof data !== "object") return;

    if (data.type === "status") {
      console.log("Python status:", data.message);

      if (data.message === "transcribing") {
        setVoiceStatus("Understanding your voice...");
      }

      if (data.message === "field_report_unavailable") {
        console.warn("The saved field report is unavailable.");
      }

      return;
    }

    if (data.type === "transcript") {
      setVoiceStatus("Preparing your answer...");

      setMessages((prev) => [
        ...prev,
        { role: "user", text: data.text || "" },
        { role: "assistant", text: "" },
      ]);

      return;
    }

    if (data.type === "speech") {
      updateAssistantMessage(data.text || "");

      if (isVoice && data.data) {
        queueAudio(data.data);
      }

      return;
    }

    if (data.type === "error") {
      showError(data.message || "AI service error.");

      setLoading(false);
      setRecording(false);
      setVoiceStatus("");

      return;
    }

    if (data.type === "done") {
      setLoading(false);
      setRecording(false);
      setVoiceStatus("Response completed.");

      window.setTimeout(() => {
        if (isMountedRef.current) {
          setVoiceStatus("");
        }
      }, 2000);

      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.close();
      }
    }
  };

  // Text chat
  const sendMessage = (customMessage) => {
    const message = (customMessage ?? input).trim();

    if (!message || loading || analyzingField) return;

    setMessages((prev) => [
      ...prev,
      { role: "user", text: message },
      { role: "assistant", text: "" },
    ]);

    setInput("");
    setLoading(true);
    setVoiceStatus("");

    const socket = new WebSocket(
      getReportSocketUrl("/ws/text-chat")
    );

    socketRef.current = socket;

    socket.onopen = () => {
      socket.send(JSON.stringify({ message }));
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        handleServerMessage(data, false);
      } catch (error) {
        console.error("Text response error:", error);
      }
    };

    socket.onerror = () => {
      showError(
        "Cannot connect to Sunbula. Check that the Python service is running."
      );

      setLoading(false);
    };

    socket.onclose = () => {
      setLoading(false);
    };
  };

  // Analyze the entire field and save the report
  const analyzeField = async () => {
    if (analyzingField || loading || recording) return;

    setAnalyzingField(true);
    setFieldError("");

    try {
      const response = await fetch(
        `${API_BASE}/api/field-intelligence/report`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            field_id: FIELD_ID,
            grid: {
              rows: ROWS,
              cols: COLS,
              bounds: FIELD_BOUNDS,
            },
            context: {
              crop: crop.trim() || null,
            },
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Could not generate field report."
        );
      }

      if (!result.success || !result.report_id) {
        throw new Error("Invalid field report response.");
      }

      localStorage.setItem(
        REPORT_STORAGE_KEY,
        result.report_id
      );

      const reportResponse = await fetch(
        `${API_BASE}/api/field-intelligence/report/${encodeURIComponent(
          result.report_id
        )}`
      );

      const storedResult = await reportResponse.json();

      if (!reportResponse.ok || !storedResult.report) {
        throw new Error("Could not retrieve the generated report.");
      }

      setFieldReport(storedResult.report);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            "تم إنشاء تقرير تحليل الحقل بنجاح. 🌱\n\n" +
            `إجمالي الخلايا: ${result.summary.total_cells}\n` +
            `الخلايا التي تحتوي على بيانات: ${result.summary.cells_with_data}\n` +
            `الخلايا بدون بيانات: ${result.summary.cells_without_data}\n` +
            `القراءات الموزعة: ${result.summary.assigned_readings}\n\n` +
            "تقدر تسألني دلوقتي عن حالة الأرض بالكامل أو عن خلية محددة، " +
            "مثلاً R2-C4.",
        },
      ]);
    } catch (error) {
      console.error("Field analysis error:", error);
      setFieldError(error.message || "Could not analyze the field.");
    } finally {
      setAnalyzingField(false);
    }
  };

  // Start voice recording
  const startVoiceRecording = async () => {
    if (loading || analyzingField) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      showError("Your browser does not support microphone recording.");
      return;
    }

    if (!window.MediaRecorder) {
      showError("Audio recording is not supported by this browser.");
      return;
    }

    try {
      const mediaStream =
        await navigator.mediaDevices.getUserMedia({
          audio: true,
        });

      mediaStreamRef.current = mediaStream;

      const mimeType = MediaRecorder.isTypeSupported(
        "audio/webm;codecs=opus"
      )
        ? "audio/webm;codecs=opus"
        : "audio/webm";

      const recorder = new MediaRecorder(mediaStream, {
        mimeType,
      });

      recorderRef.current = recorder;

      const audioChunks = [];

      const socket = new WebSocket(
        getReportSocketUrl("/ws/voice-chat")
      );

      socketRef.current = socket;

      setLoading(true);
      setVoiceStatus("Connecting to Sunbula...");

      socket.onopen = () => {
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunks.push(event.data);
          }
        };

        recorder.onstop = async () => {
          mediaStream.getTracks().forEach((track) => {
            track.stop();
          });

          mediaStreamRef.current = null;

          const audioBlob = new Blob(audioChunks, {
            type: mimeType,
          });

          if (audioBlob.size === 0) {
            showError("No audio was recorded. Please try again.");

            setLoading(false);
            socket.close();

            return;
          }

          if (socket.readyState === WebSocket.OPEN) {
            setVoiceStatus("Sending your voice...");

            try {
              const audioBuffer = await audioBlob.arrayBuffer();

              if (socket.readyState === WebSocket.OPEN) {
                socket.send(audioBuffer);
              }
            } catch (error) {
              console.error("Audio sending error:", error);

              showError("Could not send the recorded audio.");
              setLoading(false);
              socket.close();
            }
          }
        };

        recorder.start();

        setRecording(true);
        setVoiceStatus("Listening... Press the microphone to stop.");
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          handleServerMessage(data, true);
        } catch (error) {
          console.error("Voice response error:", error);
        }
      };

      socket.onerror = () => {
        showError("Cannot connect to the Python voice service.");

        setLoading(false);
        setRecording(false);
        setVoiceStatus("");

        mediaStream.getTracks().forEach((track) => {
          track.stop();
        });

        mediaStreamRef.current = null;
      };

      socket.onclose = () => {
        setLoading(false);
        setRecording(false);

        mediaStreamRef.current?.getTracks().forEach((track) => {
          track.stop();
        });

        mediaStreamRef.current = null;
      };
    } catch (error) {
      console.error("Microphone error:", error);

      mediaStreamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      mediaStreamRef.current = null;

      setLoading(false);
      setRecording(false);

      showError(
        "Cannot access microphone. Please allow microphone permission and try again."
      );
    }
  };

  // Stop recording
  const stopVoiceRecording = () => {
    if (
      recorderRef.current &&
      recorderRef.current.state === "recording"
    ) {
      recorderRef.current.stop();

      setRecording(false);
      setVoiceStatus("Processing your voice...");
    }
  };

  const handleMicrophone = () => {
    if (recording) {
      stopVoiceRecording();
    } else {
      startVoiceRecording();
    }
  };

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
            <h1>Sunbula</h1>
            <p>Your intelligent agricultural companion</p>
          </div>
        </div>

        <div className="ai-online-status">
          <span className="online-dot" />
          AI Assistant
        </div>
      </header>

      <main className="ai-workspace">
        {/* Field intelligence */}
        <section className="field-analysis-box">
          <div>
            <h3>🌱 Field Intelligence</h3>
            <p>
              Analyze sensor readings across your field and ask
              questions about individual cells.
            </p>
          </div>

          <div className="field-analysis-controls">
            <input
              type="text"
              value={crop}
              onChange={(event) => setCrop(event.target.value)}
              placeholder="Crop name (optional)"
              disabled={analyzingField || loading}
            />

            <button
              type="button"
              onClick={analyzeField}
              disabled={analyzingField || loading || recording}
            >
              {analyzingField
                ? "Analyzing field..."
                : "Analyze Field"}
            </button>
          </div>

          {fieldError && (
            <p className="field-analysis-error">
              {fieldError}
            </p>
          )}

          {fieldReport && (
            <div className="field-analysis-success">
              <span>✓ Field report loaded successfully.</span>
              <span>
                {fieldReport.summary?.cells_with_data ?? 0} cells
                with sensor data.
              </span>
              <span>
                You can ask about the entire field or a cell such as
                R2-C4.
              </span>
            </div>
          )}
        </section>

        <div className="ai-chat-area">
          {isWelcome && (
            <div className="ai-welcome">
              <div className="ai-welcome-orbit">
                <div className="ai-welcome-icon">🌱</div>
                <span className="orbit orbit-one" />
                <span className="orbit orbit-two" />
              </div>

              <span className="ai-welcome-label">
                SMART AGRICULTURE ASSISTANT
              </span>

              <h2>
                Growing smarter,
                <br />
                <span>with Sunbula.</span>
              </h2>

              <p className="ai-welcome-description">
                Your personal AI assistant for smarter farming.
                Ask questions, understand your soil, and discover
                better ways to care for your crops.
              </p>

              <div className="ai-suggestions">
                {suggestions.map((item) => (
                  <button
                    className="ai-suggestion-card"
                    key={item.title}
                    onClick={() => sendMessage(item.prompt)}
                    disabled={loading || analyzingField}
                  >
                    <span className="suggestion-icon">
                      {item.icon}
                    </span>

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
                  <span className="conversation-label">
                    CONVERSATION
                  </span>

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
                      {message.role === "user" ? "You" : "Sunbula"}
                    </span>

                    <div className="ai-message-bubble">
                      {message.text ? (
                        message.text
                      ) : (
                        <span className="ai-typing">
                          <i />
                          <i />
                          <i />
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
          {voiceStatus && (
            <p
              style={{
                textAlign: "center",
                fontSize: "13px",
                marginBottom: "10px",
                color: recording ? "#dc5555" : "inherit",
              }}
            >
              {recording ? "🔴 " : "🎙️ "}
              {voiceStatus}
            </p>
          )}

          <div className="ai-composer">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask Sunbula anything about farming..."
              rows={2}
              disabled={loading || analyzingField}
            />

            <div className="ai-composer-bottom">
              <span className="ai-input-hint">
                <span>↵</span> Enter to send · Shift + Enter for new line
              </span>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <button
                  type="button"
                  onClick={handleMicrophone}
                  disabled={loading && !recording}
                  aria-label={
                    recording ? "Stop recording" : "Start recording"
                  }
                  title={
                    recording ? "Stop recording" : "Start voice chat"
                  }
                  style={{
                    width: "44px",
                    height: "44px",
                    borderRadius: "50%",
                    border: "none",
                    cursor:
                      loading && !recording ? "not-allowed" : "pointer",
                    background: recording ? "#dc4545" : "#16865a",
                    color: "white",
                    fontSize: "20px",
                    opacity: loading && !recording ? 0.5 : 1,
                  }}
                >
                  {recording ? "■" : "🎙️"}
                </button>

                <button
                  className="ai-send-button"
                  onClick={() => sendMessage()}
                  disabled={
                    !input.trim() || loading || analyzingField
                  }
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

          <p className="ai-disclaimer">
            Sunbula AI can make mistakes. Always verify important
            agricultural decisions.
          </p>
        </div>
      </main>
    </div>
  );
}

export default AIChat;
