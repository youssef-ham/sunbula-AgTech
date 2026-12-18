
import { useEffect, useState } from "react";

const API_URL = "http://localhost:8000/api/soil-analysis";
const REFRESH_INTERVAL = 3000;

const sensors = [
  { key: "ph", name: "Soil pH", description: "Acidity level", icon: "⚗️", unit: "", color: "#8b7cf6" },
  { key: "moisture_pct", name: "Soil Moisture", description: "Water content", icon: "💧", unit: "%", color: "#3998e8" },
  { key: "soil_temp_c", name: "Soil Temperature", description: "Temperature reading", icon: "🌡️", unit: "°C", color: "#ed9654" },
  { key: "ec_us_cm", name: "Electrical Conductivity", description: "Soil conductivity", icon: "⚡", unit: "µS/cm", color: "#d4a34e" },
  { key: "nitrogen_mg_kg", name: "Nitrogen", description: "Nutrient level", icon: "🌿", unit: "mg/kg", color: "#45a879" },
  { key: "phosphorus_mg_kg", name: "Phosphorus", description: "Nutrient level", icon: "🧪", unit: "mg/kg", color: "#d18b55" },
  { key: "potassium_mg_kg", name: "Potassium", description: "Nutrient level", icon: "🌱", unit: "mg/kg", color: "#6b9cdb" },
];

function formatValue(reading, fallbackUnit) {
  if (!reading || reading.value === null || reading.value === undefined) return "—";

  const value = Number(reading.value);
  if (!Number.isFinite(value)) return "—";

  const unit = reading.unit ?? fallbackUnit;
  return `${value}${unit ? ` ${unit}` : ""}`;
}

function getReadingState(reading) {
  if (!reading) return "No data";
  if (reading.valid === true) return "Valid";
  return reading.status || "Unavailable";
}

function getText(item) {
  if (typeof item === "string" || typeof item === "number") return String(item);
  if (!item || typeof item !== "object") return "";

  return (
    item.message ||
    item.description ||
    item.text ||
    item.title ||
    item.recommendation ||
    item.name ||
    ""
  );
}

function getSeverity(item) {
  const severity = String(item?.severity || item?.level || "").toLowerCase();

  if (
    severity.includes("high") ||
    severity.includes("critical") ||
    severity.includes("danger") ||
    severity.includes("error")
  ) return "danger";

  if (severity.includes("warning") || severity.includes("medium")) {
    return "warning";
  }

  return "info";
}

function formatTime(value) {
  if (!value) return "Waiting for data";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently updated";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function SoilAnalysis() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdate, setLastUpdate] = useState(null);

  useEffect(() => {
    let mounted = true;

    const fetchSoilData = async () => {
      try {
        const response = await fetch(API_URL);

        if (!response.ok) {
          throw new Error(`Server returned ${response.status}`);
        }

        const result = await response.json();

        if (!mounted) return;

        setData(result);

        if (
          result.status === "unavailable" ||
          result.status === "stale" ||
          result.success === false
        ) {
          setError(
            result.message ||
            (result.status === "stale"
              ? "Sensor data is older than the allowed time limit."
              : "Soil sensor data is currently unavailable.")
          );
        } else {
          setError("");
          setLastUpdate(new Date());
        }
      } catch (err) {
        if (!mounted) return;

        setError(
          "Unable to connect to the Soil Intelligence service. Please check the connection."
        );
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchSoilData();
    const interval = setInterval(fetchSoilData, REFRESH_INTERVAL);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const isStale = data?.status === "stale";
  const isUnavailable =
    data?.status === "unavailable" || data?.success === false;

  const showWarning = Boolean(error) || isStale || isUnavailable;

  const readings = data?.readings || {};
  const intelligence = data?.intelligence || {};

  const findings = intelligence.findings || [];
  const recommendations = intelligence.recommendations || [];

  const availableCount =
    data?.available_count ??
    sensors.filter((sensor) => readings[sensor.key]?.valid === true).length;

  const totalFields = data?.total_fields ?? sensors.length;

  const isConnected = !showWarning && data !== null;

  return (
    <div className="soil-dashboard">
      <style>{`
        .soil-dashboard {
          --soil-primary: #25865a;
          --soil-text: #202b25;
          --soil-muted: #7b8981;
          --soil-border: #e8eee9;
          --soil-bg: #f6f9f6;
          width: 100%;
          min-height: 100vh;
          padding: 30px;
          background: var(--soil-bg);
          color: var(--soil-text);
          font-family: inherit;
          box-sizing: border-box;
        }

        .soil-dashboard * { box-sizing: border-box; }

        .soil-container {
          max-width: 1450px;
          margin: 0 auto;
        }

        .soil-topbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 28px;
          flex-wrap: wrap;
        }

        .soil-brand {
          display: flex;
          align-items: center;
          gap: 13px;
        }

        .soil-brand-icon {
          width: 48px;
          height: 48px;
          display: grid;
          place-items: center;
          border-radius: 15px;
          background: #e2f3e9;
          font-size: 25px;
        }

        .soil-brand h1 {
          margin: 0;
          font-size: 23px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .soil-brand p {
          margin: 4px 0 0;
          font-size: 13px;
          color: var(--soil-muted);
        }

        .soil-connection {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 10px 15px;
          border: 1px solid var(--soil-border);
          border-radius: 30px;
          background: white;
          font-size: 13px;
          font-weight: 600;
        }

        .soil-connection-dot {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: #df5d5d;
        }

        .soil-connection.online .soil-connection-dot {
          background: #2da66c;
          box-shadow: 0 0 0 4px #e5f5eb;
        }

        .soil-hero {
          position: relative;
          overflow: hidden;
          padding: 32px;
          margin-bottom: 25px;
          border-radius: 22px;
          background: linear-gradient(115deg, #176b45, #299465);
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 25px;
        }

        .soil-hero-content {
          position: relative;
          z-index: 1;
        }

        .soil-hero-label {
          margin: 0 0 10px;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 1.7px;
          opacity: .8;
        }

        .soil-hero h2 {
          margin: 0;
          font-size: clamp(24px, 3vw, 34px);
          font-weight: 750;
        }

        .soil-hero-description {
          max-width: 570px;
          margin: 11px 0 0;
          color: rgba(255,255,255,.83);
          font-size: 14px;
          line-height: 1.8;
        }

        .soil-hero-stat {
          position: relative;
          z-index: 1;
          min-width: 145px;
          padding: 20px;
          border: 1px solid rgba(255,255,255,.2);
          border-radius: 17px;
          background: rgba(255,255,255,.12);
          text-align: center;
        }

        .soil-hero-stat strong {
          display: block;
          font-size: 34px;
          font-weight: 800;
        }

        .soil-hero-stat span {
          display: block;
          margin-top: 5px;
          font-size: 12px;
          color: rgba(255,255,255,.85);
        }

        .soil-section { margin-bottom: 27px; }

        .soil-section-header {
          display: flex;
          justify-content: space-between;
          align-items: end;
          gap: 15px;
          margin-bottom: 15px;
          flex-wrap: wrap;
        }

        .soil-section-header h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 750;
        }

        .soil-section-header p {
          margin: 5px 0 0;
          font-size: 12px;
          color: var(--soil-muted);
        }

        .soil-update-label {
          color: var(--soil-muted);
          font-size: 12px;
        }

        .soil-sensor-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 15px;
        }

        .soil-sensor-card {
          min-width: 0;
          padding: 19px;
          border: 1px solid var(--soil-border);
          border-radius: 17px;
          background: white;
          box-shadow: 0 3px 12px rgba(31,70,47,.025);
          transition: transform .2s ease, box-shadow .2s ease;
        }

        .soil-sensor-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 9px 22px rgba(31,70,47,.07);
        }

        .soil-sensor-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .soil-sensor-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          font-size: 20px;
        }

        .soil-sensor-status {
          font-size: 10px;
          font-weight: 700;
          color: #27915e;
          background: #eaf6ef;
          padding: 5px 8px;
          border-radius: 20px;
        }

        .soil-sensor-status.invalid {
          color: #b77926;
          background: #fff4df;
        }

        .soil-sensor-card h4 {
          margin: 17px 0 4px;
          font-size: 13px;
          font-weight: 700;
        }

        .soil-sensor-description {
          color: var(--soil-muted);
          font-size: 11px;
        }

        .soil-sensor-value {
          margin-top: 17px;
          font-size: 25px;
          font-weight: 800;
          color: #25352b;
          overflow-wrap: anywhere;
        }

        .soil-sensor-value.empty { color: #b6c0b9; }

        .soil-progress-track {
          height: 4px;
          margin-top: 15px;
          overflow: hidden;
          border-radius: 10px;
          background: #edf1ee;
        }

        .soil-progress-fill {
          height: 100%;
          border-radius: inherit;
        }

        .soil-intelligence-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        .soil-panel {
          min-width: 0;
          padding: 22px;
          border: 1px solid var(--soil-border);
          border-radius: 18px;
          background: white;
          box-shadow: 0 3px 12px rgba(31,70,47,.025);
        }

        .soil-panel-heading {
          display: flex;
          align-items: center;
          gap: 11px;
          margin-bottom: 18px;
        }

        .soil-panel-icon {
          width: 38px;
          height: 38px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 12px;
          background: #eaf5ed;
          font-size: 18px;
        }

        .soil-panel-heading h4 {
          margin: 0;
          font-size: 15px;
          font-weight: 750;
        }

        .soil-panel-heading p {
          margin: 4px 0 0;
          color: var(--soil-muted);
          font-size: 11px;
        }

        .soil-message-list {
          display: grid;
          gap: 10px;
        }

        .soil-message {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          padding: 13px 14px;
          border: 1px solid #edf0ed;
          border-radius: 12px;
          background: #fbfcfb;
        }

        .soil-message-marker {
          width: 8px;
          height: 8px;
          flex-shrink: 0;
          margin-top: 7px;
          border-radius: 50%;
          background: #399b6b;
        }

        .soil-message.warning .soil-message-marker { background: #d89a36; }
        .soil-message.danger .soil-message-marker { background: #dc6262; }

        .soil-message p {
          margin: 0;
          color: #46544b;
          font-size: 13px;
          line-height: 1.8;
          overflow-wrap: anywhere;
        }

        .soil-message p[dir="rtl"] {
          text-align: right;
          width: 100%;
        }

        .soil-empty {
          padding: 18px;
          border: 1px dashed #dfe8e1;
          border-radius: 12px;
          color: #8b9890;
          background: #fafcfb;
          font-size: 13px;
          text-align: center;
        }

        /* Centered warning state */

        .soil-warning-wrapper {
          min-height: 440px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 35px 15px;
        }

        .soil-warning-card {
          width: 100%;
          max-width: 590px;
          padding: 42px 35px;
          text-align: center;
          border: 1px solid #f1dfbd;
          border-radius: 24px;
          background: linear-gradient(145deg, #fffdf8, #ffffff);
          box-shadow: 0 12px 40px rgba(115, 83, 29, .07);
          animation: soil-warning-appear .35s ease;
        }

        @keyframes soil-warning-appear {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .soil-warning-icon {
          width: 82px;
          height: 82px;
          margin: 0 auto 22px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #fff2d8;
          color: #c78b2f;
          font-size: 36px;
          box-shadow: 0 0 0 9px #fff9ec;
        }

        .soil-warning-badge {
          display: inline-block;
          margin-bottom: 13px;
          padding: 7px 13px;
          border-radius: 30px;
          background: #fff1d7;
          color: #a87325;
          font-size: 11px;
          font-weight: 750;
          letter-spacing: 1px;
          text-transform: uppercase;
        }

        .soil-warning-card h3 {
          margin: 0 0 12px;
          color: #303b32;
          font-size: 23px;
          font-weight: 800;
        }

        .soil-warning-card p {
          max-width: 440px;
          margin: 0 auto;
          color: #788078;
          font-size: 14px;
          line-height: 1.9;
        }

        .soil-warning-note {
          margin-top: 23px;
          padding: 13px 16px;
          border-radius: 12px;
          background: #fff8e9;
          color: #98733c;
          font-size: 12px;
          line-height: 1.8;
        }

        .soil-loading {
          padding: 60px 20px;
          text-align: center;
          color: var(--soil-muted);
        }

        .soil-loading-spinner {
          width: 34px;
          height: 34px;
          margin: 0 auto 15px;
          border: 3px solid #e1eee5;
          border-top-color: #25865a;
          border-radius: 50%;
          animation: soil-spin .8s linear infinite;
        }

        @keyframes soil-spin { to { transform: rotate(360deg); } }

        .soil-footer {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          padding: 18px 0 5px;
          border-top: 1px solid var(--soil-border);
          color: var(--soil-muted);
          font-size: 11px;
        }

        @media (max-width: 1100px) {
          .soil-sensor-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }

        @media (max-width: 760px) {
          .soil-dashboard { padding: 20px 15px; }

          .soil-hero {
            padding: 24px;
            align-items: flex-start;
            flex-direction: column;
          }

          .soil-hero-stat {
            min-width: 120px;
            padding: 12px 20px;
          }

          .soil-hero-stat strong { font-size: 27px; }

          .soil-sensor-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 11px;
          }

          .soil-sensor-card { padding: 14px; }
          .soil-sensor-value { font-size: 21px; }
          .soil-intelligence-grid { grid-template-columns: 1fr; }

          .soil-warning-card {
            padding: 32px 22px;
          }

          .soil-warning-card h3 { font-size: 20px; }
        }

        @media (max-width: 390px) {
          .soil-sensor-grid { grid-template-columns: 1fr; }

          .soil-topbar {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>

      <div className="soil-container">
        <header className="soil-topbar">
          <div className="soil-brand">
            <div className="soil-brand-icon">🌿</div>
            <div>
              <h1>SUNBULA</h1>
              <p>Smart Soil Analysis & Agricultural Intelligence</p>
            </div>
          </div>

          <div className={`soil-connection ${isConnected ? "online" : ""}`}>
            <span className="soil-connection-dot" />
            {isConnected ? "Sensor Connected" : "Connection Unavailable"}
          </div>
        </header>

        <section className="soil-hero">
          <div className="soil-hero-content">
            <p className="soil-hero-label">SOIL INTELLIGENCE SYSTEM</p>
            <h2>Soil Analysis Dashboard</h2>
            <p className="soil-hero-description">
              Monitor soil conditions, review sensor measurements, and get
              intelligent agricultural insights based on available readings.
            </p>
          </div>

          <div className="soil-hero-stat">
            <strong>
              {showWarning ? "—" : `${availableCount}/${totalFields}`}
            </strong>
            <span>Valid Sensor Readings</span>
          </div>
        </section>

        {loading && !data ? (
          <div className="soil-loading">
            <div className="soil-loading-spinner" />
            Loading soil analysis data...
          </div>
        ) : showWarning ? (
          <section className="soil-warning-wrapper">
            <div className="soil-warning-card">
              <div className="soil-warning-icon">⚠️</div>

              <div className="soil-warning-badge">
                Sensor Data Warning
              </div>

              <h3>
                {isStale
                  ? "Sensor Data Is Outdated"
                  : isUnavailable
                    ? "Sensor Data Unavailable"
                    : "Connection Problem"}
              </h3>

              <p>
                {isStale
                  ? "The latest sensor readings are older than the allowed time limit. New measurements are required before displaying soil analysis."
                  : error ||
                    "We couldn't retrieve the latest sensor readings. Please check the sensor connection and try again."}
              </p>

              <div className="soil-warning-note">
                <strong>What should you do?</strong>
                <br />
                Make sure the robot and sensor system are running correctly.
                The dashboard will automatically check for new readings.
              </div>
            </div>
          </section>
        ) : (
          <>
            <section className="soil-section">
              <div className="soil-section-header">
                <div>
                  <h3>Sensor Measurements</h3>
                  <p>
                    Real-time readings received from the soil monitoring system.
                  </p>
                </div>

                <span className="soil-update-label">
                  Last update: {formatTime(lastUpdate)}
                </span>
              </div>

              <div className="soil-sensor-grid">
                {sensors.map((sensor) => {
                  const reading = readings[sensor.key];
                  const valid = reading?.valid === true;

                  return (
                    <article className="soil-sensor-card" key={sensor.key}>
                      <div className="soil-sensor-top">
                        <div
                          className="soil-sensor-icon"
                          style={{
                            backgroundColor: `${sensor.color}18`,
                            color: sensor.color,
                          }}
                        >
                          {sensor.icon}
                        </div>

                        <span
                          className={`soil-sensor-status ${
                            valid ? "" : "invalid"
                          }`}
                        >
                          {getReadingState(reading)}
                        </span>
                      </div>

                      <h4>{sensor.name}</h4>

                      <div className="soil-sensor-description">
                        {sensor.description}
                      </div>

                      <div className={`soil-sensor-value ${!valid ? "empty" : ""}`}>
                        {valid ? formatValue(reading, sensor.unit) : "—"}
                      </div>

                      <div className="soil-progress-track">
                        <div
                          className="soil-progress-fill"
                          style={{
                            width: valid ? "100%" : "0%",
                            backgroundColor: sensor.color,
                          }}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="soil-section">
              <div className="soil-section-header">
                <div>
                  <h3>Agricultural Intelligence</h3>
                  <p>
                    Analysis and recommendations generated from the available
                    soil information.
                  </p>
                </div>
              </div>

              <div className="soil-intelligence-grid">
                <div className="soil-panel">
                  <div className="soil-panel-heading">
                    <div className="soil-panel-icon">🔍</div>
                    <div>
                      <h4>Soil Findings</h4>
                      <p>Detected observations from sensor readings</p>
                    </div>
                  </div>

                  <div className="soil-message-list">
                    {findings.length > 0 ? (
                      findings.map((item, index) => (
                        <div
                          className={`soil-message ${getSeverity(item)}`}
                          key={index}
                        >
                          <span className="soil-message-marker" />
                          <p dir="rtl">{getText(item)}</p>
                        </div>
                      ))
                    ) : (
                      <div className="soil-empty">
                        No soil findings are available yet.
                      </div>
                    )}
                  </div>
                </div>

                <div className="soil-panel">
                  <div className="soil-panel-heading">
                    <div className="soil-panel-icon">💡</div>
                    <div>
                      <h4>Smart Recommendations</h4>
                      <p>Suggested actions for better soil management</p>
                    </div>
                  </div>

                  <div className="soil-message-list">
                    {recommendations.length > 0 ? (
                      recommendations.map((item, index) => (
                        <div className="soil-message" key={index}>
                          <span className="soil-message-marker" />
                          <p dir="rtl">{getText(item)}</p>
                        </div>
                      ))
                    ) : (
                      <div className="soil-empty">
                        Recommendations will appear when sufficient data is available.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <footer className="soil-footer">
              <span>SUNBULA Agricultural Intelligence Platform</span>
              <span>
                Auto-refresh every 3 seconds · {formatTime(lastUpdate)}
              </span>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
