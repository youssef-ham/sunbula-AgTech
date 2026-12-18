import { useState } from "react";

function RobotControl() {
  const [direction, setDirection] = useState("Stopped");
  const [speed, setSpeed] = useState(50);

  const moveRobot = (newDirection) => {
    setDirection(newDirection);
  };

  const stopRobot = () => {
    setDirection("Stopped");
  };

  const movements = {
    Forward: "Moving Forward",
    Backward: "Moving Backward",
    Left: "Turning Left",
    Right: "Turning Right",
    Stopped: "Robot Stopped",
  };

  return (
    <div className="robot-page modern-robot-page">
      {/* HEADER */}
      <div className="robot-modern-header">
        <div>
          <span className="robot-eyebrow">ROBOT MANAGEMENT SYSTEM</span>
          <h1>Robot Control</h1>
          <p>Control and monitor your Sunbula agricultural robot.</p>
        </div>

        <div className="robot-connection-badge">
          <span></span>
          Connected
        </div>
      </div>

      {/* ROBOT OVERVIEW */}
      <section className="robot-overview-cards">
        <div className="robot-overview-card">
          <div className="robot-overview-icon green">🤖</div>
          <div>
            <span>ROBOT STATUS</span>
            <strong>Ready</strong>
            <small>System operational</small>
          </div>
        </div>

        <div className="robot-overview-card">
          <div className="robot-overview-icon blue">🔋</div>
          <div>
            <span>BATTERY LEVEL</span>
            <strong>87%</strong>
            <small>Good condition</small>
          </div>
        </div>

        <div className="robot-overview-card">
          <div className="robot-overview-icon purple">⚙️</div>
          <div>
            <span>MOVEMENT</span>
            <strong>{direction}</strong>
            <small>Current direction</small>
          </div>
        </div>
      </section>

      {/* MAIN CONTROL */}
      <div className="robot-modern-layout">
        <section className="modern-control-panel">
          <div className="robot-panel-heading">
            <div>
              <h2>Movement Control</h2>
              <p>Choose a direction to control the robot</p>
            </div>
            <span className="control-heading-icon">🎮</span>
          </div>

          <div className="robot-direction-pad">
            <button
              className="direction-button forward"
              onClick={() => moveRobot("Forward")}
              aria-label="Move Forward"
            >
              <span>↑</span>
              <small>FORWARD</small>
            </button>

            <div className="robot-middle-controls">
              <button
                className="direction-button"
                onClick={() => moveRobot("Left")}
                aria-label="Move Left"
              >
                <span>←</span>
                <small>LEFT</small>
              </button>

              <button className="robot-stop-button" onClick={stopRobot}>
                <span>■</span>
                STOP
              </button>

              <button
                className="direction-button"
                onClick={() => moveRobot("Right")}
                aria-label="Move Right"
              >
                <span>→</span>
                <small>RIGHT</small>
              </button>
            </div>

            <button
              className="direction-button backward"
              onClick={() => moveRobot("Backward")}
              aria-label="Move Backward"
            >
              <span>↓</span>
              <small>BACKWARD</small>
            </button>
          </div>

          <div className="robot-control-note">
            <span>ℹ️</span>
            Select a direction or press STOP.
          </div>
        </section>

        {/* STATUS PANEL */}
        <section className="modern-robot-status">
          <div className="robot-panel-heading">
            <div>
              <h2>Robot Status</h2>
              <p>Current robot information</p>
            </div>
        import { Link } from "react-router-dom";
import { soilData, robotData, recommendations } from "../data/mockData";

function Dashboard() {
  const sensors = [
    {
      name: "pH Level",
      value: soilData.ph,
      unit: "",
      icon: "🧪",
      status: "Low",
      type: "warning",
      percent: 45,
    },
    {
      name: "Nitrogen",
      value: soilData.nitrogen,
      unit: "mg/kg",
      icon: "🌱",
      status: "Low",
      type: "warning",
      percent: 35,
    },
    {
      name: "Phosphorus",
      value: soilData.phosphorus,
      unit: "mg/kg",
      icon: "🧫",
      status: "Normal",
      type: "normal",
      percent: 70,
    },
    {
      name: "Potassium",
      value: soilData.potassium,
      unit: "mg/kg",
      icon: "🍃",
      status: "Low",
      type: "warning",
      percent: 40,
    },
    {
      name: "Moisture",
      value: soilData.moisture,
      unit: "%",
      icon: "💧",
      status: "Low",
      type: "warning",
      percent: 32,
    },
    {
      name: "Temperature",
      value: soilData.temperature,
      unit: "°C",
      icon: "🌡️",
      status: "Normal",
      type: "normal",
      percent: 65,
    },
  ];

  return (
    <div className="dashboard-page">
      {/* HEADER */}
      <div className="dashboard-header">
        <div>
          <span className="dashboard-eyebrow">SMART AGRICULTURE SYSTEM</span>
          <h1>Welcome to Sunbula 🌱</h1>
          <p>
            Monitor your agricultural robot and soil conditions from one place.
          </p>
        </div>

        <div className="dashboard-actions">
          <Link to="/soil-analysis" className="primary-button">
            View Soil Analysis →
          </Link>
          <Link to="/robot-control" className="secondary-button">
            🤖 Control Robot
          </Link>
        </div>
      </div>

      {/* ROBOT OVERVIEW */}
      <div className="dashboard-section-heading">
        <div>
          <h2>Robot Overview</h2>
          <p>Current system status</p>
        </div>
        <span className="live-label">
          <span className="live-dot"></span>
          System Overview
        </span>
      </div>

      <section className="status-cards">
        <div className="card dashboard-stat-card">
          <div className="stat-top">
            <div className="stat-icon green-icon">🤖</div>
            <span className="stat-label">ROBOT STATUS</span>
          </div>
          <strong className="stat-value">{robotData.status}</strong>
          <p>Ready to operate</p>
          <div className="stat-footer">
            <span className="small-green-dot"></span>
            Robot connection status
          </div>
        </div>

        <div className="card dashboard-stat-card">
          <div className="stat-top">
            <div className="stat-icon blue-icon">🔋</div>
            <span className="stat-label">BATTERY LEVEL</span>
          </div>
          <strong className="stat-value">{robotData.battery}%</strong>
          <p>Battery condition</p>
          <div className="stat-progress">
            <span style={{ width: `${robotData.battery}%` }}></span>
          </div>
        </div>

        <div className="card dashboard-stat-card">
          <div className="stat-top">
            <div className="stat-icon purple-icon">📶</div>
            <span className="stat-label">CONNECTION</span>
          </div>
          <strong className="stat-value">{robotData.connection}</strong>
          <p>Network connection</p>
          <div className="stat-footer">
            <span className="small-green-dot"></span>
            Connection information
          </div>
        </div>
      </section>

      {/* SOIL OVERVIEW */}
      <section className="dashboard-soil-section">
        <div className="dashboard-section-heading">
          <div>
            <h2>Soil Overview</h2>
            <p>Latest soil sensor readings</p>
          </div>

          <Link to="/soil-analysis" className="view-all-link">
            View all →
          </Link>
        </div>

        <div className="modern-sensor-grid">
          {sensors.map((sensor) => (
            <div className="modern-sensor-card" key={sensor.name}>
              <div className="modern-sensor-top">
                <div className="sensor-icon-box">{sensor.icon}</div>

                <span className={`modern-status ${sensor.type}`}>
                  {sensor.status}
                </span>
              </div>

              <p>{sensor.name}</p>

              <div className="modern-sensor-value">
                {sensor.value}
                <small>{sensor.unit}</small>
              </div>

              <div className="sensor-progress">
                <span
                  className={sensor.type}
                  style={{ width: `${sensor.percent}%` }}
                ></span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* BOTTOM SECTION */}
      <section className="dashboard-bottom modern-dashboard-bottom">
        <div className="recommendation modern-panel">
          <div className="panel-heading">
            <div className="panel-heading-icon">💡</div>
            <div>
              <h2>Soil Recommendations</h2>
              <p>Suggestions based on soil readings</p>
            </div>
          </div>

          {recommendations.map((item, index) => (
            <div className="modern-recommendation-item" key={index}>
              <span className={`recommendation-indicator ${item.type}`}>
                {item.type === "warning" ? "!" : "✓"}
              </span>

              <div>
                <h3>{item.title}</h3>
                <p>{item.message}</p>
              </div>
            </div>
          ))}

          <Link to="/soil-analysis" className="panel-link">
            Explore soil analysis →
          </Link>
        </div>

        <div className="quick-control modern-panel">
          <div className="panel-heading">
            <div className="panel-heading-icon">🤖</div>
            <div>
              <h2>Robot Control</h2>
              <p>Current robot movement</p>
            </div>
          </div>

          <div className="movement-display">
            <span className="movement-icon">⚙️</span>
            <div>
              <small>CURRENT MOVEMENT</small>
              <strong>{robotData.movement}</strong>
            </div>
          </div>

          <div className="robot-speed-display">
            <span>Robot Speed</span>
            <strong>{robotData.speed}%</strong>
          </div>

          <div className="speed-progress">
            <span style={{ width: `${robotData.speed}%` }}></span>
          </div>

          <Link to="/robot-control" className="control-button">
            Open Robot Controls →
          </Link>
        </div>
      </section>

      <div className="dashboard-footer">
        <span>🌱 Sunbula Smart Agriculture System</span>
        <span>Monitoring your farm intelligently</span>
      </div>
    </div>
  );
}

export default Dashboard;
    <span className="control-heading-icon">📊</span>
          </div>

          <div className="modern-status-item">
            <span>Connection</span>
            <strong className="status-connected">
              <i></i> Connected
            </strong>
          </div>

          <div className="modern-status-item">
            <span>Current Movement</span>
            <strong>{direction}</strong>
          </div>

          <div className="modern-status-item">
            <span>Battery</span>
            <strong>87%</strong>
          </div>

          <div className="modern-status-item">
            <span>Speed</span>
            <strong>{speed}%</strong>
          </div>

          <div className="robot-current-action">
            <span>⚡ CURRENT ACTION</span>
            <h3>{movements[direction]}</h3>
          </div>
        </section>
      </div>

      {/* SPEED CONTROL */}
      <section className="modern-speed-panel">
        <div className="robot-panel-heading">
          <div>
            <h2>Speed Control</h2>
            <p>Adjust the robot movement speed</p>
          </div>

          <div className="speed-icon">⚡</div>
        </div>

        <div className="modern-speed-value">
          <strong>{speed}%</strong>
          <span>Selected Speed</span>
        </div>

        <input
          className="modern-speed-slider"
          type="range"
          min="0"
          max="100"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          style={{
            "--speed-progress": `${speed}%`,
          }}
        />

        <div className="modern-speed-labels">
          <span>0% · Slow</span>
          <span>50% · Medium</span>
          <span>100% · Fast</span>
        </div>
      </section>

      <div className="robot-page-footer">
        <span>🤖 Sunbula Robot Management</span>
        <span>Smart Agricultural Control System</span>
      </div>
    </div>
  );
}

export default RobotControl;
