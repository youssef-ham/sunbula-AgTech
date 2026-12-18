
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  MapContainer,
  TileLayer,
  Rectangle,
  Popup,
  Tooltip,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";
import "./RobotMap.css";

// ============================================
// SUNBULA FIELD MAP CONFIGURATION
// ============================================

const FIELD_ID = "FIELD_01";

const AI_API_URL = "http://localhost:8000";
const REPORT_STORAGE_KEY = "sunbula_field_report_id";

const CENTER = [30.5877, 31.5020];

const ROWS = 6;
const COLS = 6;
const CELL_SIZE_METERS = 10;
const FIELD_SIZE_METERS = ROWS * CELL_SIZE_METERS;

const METERS_PER_DEGREE = 111320;

const LAT_OFFSET =
  (FIELD_SIZE_METERS / 2) / METERS_PER_DEGREE;

const LNG_OFFSET =
  (FIELD_SIZE_METERS / 2) /
  (METERS_PER_DEGREE * Math.cos(CENTER[0] * Math.PI / 180));

const BOUNDS = {
  min_lat: CENTER[0] - LAT_OFFSET,
  max_lat: CENTER[0] + LAT_OFFSET,
  min_lng: CENTER[1] - LNG_OFFSET,
  max_lng: CENTER[1] + LNG_OFFSET,
};

// ============================================
// MAP COLORS AND LABELS
// ============================================

const COLORS = {
  green: "#22c55e",
  yellow: "#facc15",
  red: "#ef4444",
  gray: "#9ca3af",
};

const LABELS = {
  green: "Relatively Stable Indicators",
  yellow: "Needs Monitoring",
  red: "Concerning Indicators",
  gray: "Insufficient Data",
};

const FIELD_LABELS = {
  ph: "Soil pH",
  moisture_pct: "Soil Moisture",
  soil_temp_c: "Soil Temperature",
  ec_us_cm: "Electrical Conductivity",
  nitrogen_mg_kg: "Nitrogen",
  phosphorus_mg_kg: "Phosphorus",
  potassium_mg_kg: "Potassium",
};

// ============================================
// HELPER FUNCTIONS
// ============================================

function getCellBounds(row, col) {
  const cellLat = (LAT_OFFSET * 2) / ROWS;
  const cellLng = (LNG_OFFSET * 2) / COLS;

  const north = BOUNDS.max_lat - row * cellLat;
  const south = north - cellLat;

  const west = BOUNDS.min_lng + col * cellLng;
  const east = west + cellLng;

  return [
    [south, west],
    [north, east],
  ];
}

function formatValue(value, field) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return "Not available";
  }

  const units = {
    moisture_pct: "%",
    soil_temp_c: "°C",
    ec_us_cm: "µS/cm",
    nitrogen_mg_kg: "mg/kg",
    phosphorus_mg_kg: "mg/kg",
    potassium_mg_kg: "mg/kg",
  };

  return `${Number(value).toFixed(2)} ${units[field] || ""}`.trim();
}

function getClassificationLabel(cell) {
  if (!cell || cell.sample_count <= 0) {
    return LABELS.gray;
  }

  return LABELS[cell.color] || LABELS.gray;
}

function getCellColor(cell) {
  if (!cell || cell.sample_count <= 0) {
    return COLORS.gray;
  }

  return COLORS[cell.color] || COLORS.gray;
}

// ============================================
// ROBOT MAP COMPONENT
// ============================================

function RobotMap() {
  const [report, setReport] = useState(null);
  const [selectedCell, setSelectedCell] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ============================================
  // LOAD FIELD REPORT
  // ============================================

  const loadReport = useCallback(async () => {
    const reportId = localStorage.getItem(REPORT_STORAGE_KEY);

    if (!reportId) {
      setReport(null);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(
        `${AI_API_URL}/api/field-intelligence/report/${encodeURIComponent(reportId)}`
      );

      if (!response.ok) {
        throw new Error("Unable to load the field report.");
      }

      const result = await response.json();

      if (!result.success || !result.report) {
        throw new Error("Invalid field report data.");
      }

      setReport(result.report);
      setError("");

    } catch (err) {
      console.error("Sunbula field report error:", err);
      setError(err.message || "Something went wrong while loading the report.");

    } finally {
      setLoading(false);
    }
  }, []);

  // ============================================
  // AUTO REFRESH
  // ============================================

  useEffect(() => {
    loadReport();

    const interval = setInterval(loadReport, 5000);

    const handleStorage = () => {
      loadReport();
    };

    window.addEventListener("storage", handleStorage);

    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", handleStorage);
    };
  }, [loadReport]);

  // ============================================
  // FIELD DATA
  // ============================================

  const cells = useMemo(() => {
    if (!report?.cells) return [];

    return report.cells;
  }, [report]);

  const cellLookup = useMemo(() => {
    const lookup = {};

    cells.forEach((cell) => {
      lookup[cell.cell_id] = cell;
    });

    return lookup;
  }, [cells]);

  const summary = report?.summary;

  // ============================================
  // SUMMARY VALUES
  // ============================================

  const totalCells = summary?.total_cells ?? ROWS * COLS;
  const cellsWithData = summary?.cells_with_data ?? 0;
  const assignedReadings = summary?.assigned_readings ?? 0;

  const classificationCounts = summary?.classification_counts ?? {};

  const cellsNeedingAttention =
    (classificationCounts.needs_follow_up ?? 0) +
    (classificationCounts.relative_outlier ?? 0);

  // ============================================
  // SELECT CELL
  // ============================================

  const handleCellClick = (cellId) => {
    const cell = cellLookup[cellId];

    setSelectedCell(
      cell || {
        cell_id: cellId,
        color: "gray",
        classification_label: LABELS.gray,
        sample_count: 0,
        measurements: {},
        relative_anomalies: [],
        ai_analysis: {},
      }
    );
  };

  // ============================================
  // RENDER
  // ============================================

  return (
    <div className="robot-map-page">

      {/* PAGE HEADER */}

      <div className="dashboard-header">
        <h1>Sunbula Field Intelligence</h1>

        <p>
          Smart field monitoring and spatial soil analysis
        </p>
      </div>

      {/* FIELD SUMMARY */}

      <div className="field-map-summary">

        <div className="field-summary-card">
          <span>Total Cells</span>
          <strong>{totalCells}</strong>
        </div>

        <div className="field-summary-card">
          <span>Cells with Data</span>
          <strong>{cellsWithData}</strong>
        </div>

        <div className="field-summary-card">
          <span>Assigned Readings</span>
          <strong>{assignedReadings}</strong>
        </div>

        <div className="field-summary-card">
          <span>Cells Needing Attention</span>
          <strong>{cellsNeedingAttention}</strong>
        </div>

      </div>

      {/* MAIN MAP LAYOUT */}

      <div className="field-map-layout">

        {/* MAP PANEL */}

        <div className="field-map-panel">

          <div className="field-map-heading">

            <div>
              <h2>Field Map</h2>

              <p>
                Each square represents a 10 × 10 meter field cell
              </p>
            </div>

            <button
              type="button"
              onClick={loadReport}
              className="field-refresh-button"
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>

          </div>

          {/* LOADING */}

          {loading && (
            <p className="field-map-message">
              Loading field report...
            </p>
          )}

          {/* ERROR */}

          {error && (
            <p className="field-map-error">
              {error}
            </p>
          )}

          {/* EMPTY STATE */}

          {!loading && !report && !error && (
            <div className="field-map-empty">

              <h3>No Field Report Available</h3>

              <p>
                Open the Sunbula AI Assistant and select
                Analyze Field to generate a new field report.
              </p>

            </div>
          )}

          {/* LEAFLET MAP */}

          <div className="map-container">

            <MapContainer
              center={CENTER}
              zoom={19}
              scrollWheelZoom={true}
              className="leaflet-map"
            >

              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {Array.from({ length: ROWS * COLS }).map((_, index) => {

                const row = Math.floor(index / COLS);
                const col = index % COLS;

                const cellId = `R${row + 1}-C${col + 1}`;

                const cell = cellLookup[cellId];

                const color = getCellColor(cell);

                const isSelected =
                  selectedCell?.cell_id === cellId;

                return (
                  <Rectangle
                    key={cellId}
                    bounds={getCellBounds(row, col)}
                    pathOptions={{
                      color: isSelected ? "#111827" : "#ffffff",
                      weight: isSelected ? 3 : 1.5,
                      fillColor: color,
                      fillOpacity: 0.75,
                    }}
                    eventHandlers={{
                      click: () => handleCellClick(cellId),
                    }}
                  >

                    <Tooltip sticky>
                      {cellId}
                    </Tooltip>

                    <Popup>

                      <strong>{cellId}</strong>

                      <br />

                      {getClassificationLabel(cell)}

                      <br />

                      Samples: {cell?.sample_count || 0}

                    </Popup>

                  </Rectangle>
                );
              })}

            </MapContainer>

          </div>

          {/* MAP LEGEND */}

          <div className="field-map-legend">

            {Object.entries(LABELS).map(([key, label]) => (

              <div className="field-legend-item" key={key}>

                <span
                  className="field-legend-color"
                  style={{ background: COLORS[key] }}
                />

                <span>{label}</span>

              </div>

            ))}

          </div>

          <p className="field-map-note">
            Cell colors represent preliminary indicator assessments.
            They should not be interpreted as a final crop-health diagnosis.
          </p>

        </div>

        {/* CELL DETAILS PANEL */}

        <aside className="field-cell-panel">

          <h2>Cell Details</h2>

          {!selectedCell ? (

            <div className="field-cell-empty">

              <p>
                Select a cell on the map to view its details.
              </p>

            </div>

          ) : (

            <>

              {/* SELECTED CELL */}

              <h3>{selectedCell.cell_id}</h3>

              {/* CELL STATUS */}

              <div className="selected-cell-status">

                <span
                  className="field-legend-color"
                  style={{
                    background:
                      COLORS[selectedCell.color] || COLORS.gray,
                  }}
                />

                <strong>
                  {getClassificationLabel(selectedCell)}
                </strong>

              </div>

              {/* SAMPLE COUNT */}

              <p>
                Sample Count: {selectedCell.sample_count || 0}
              </p>

              {/* SENSOR MEASUREMENTS */}

              <h4>Sensor Measurements</h4>

              <div className="field-measurements">

                {Object.entries(FIELD_LABELS).map(([field, label]) => (

                  <div
                    className="field-measurement"
                    key={field}
                  >

                    <span>{label}</span>

                    <strong>
                      {formatValue(
                        selectedCell.measurements?.[field],
                        field
                      )}
                    </strong>

                  </div>

                ))}

              </div>

              {/* RELATIVE ANOMALIES */}

              <h4>Indicators to Review</h4>

              {selectedCell.relative_anomalies?.length ? (

                selectedCell.relative_anomalies.map((item, index) => (

                  <div
                    className="field-anomaly-item"
                    key={`${item.field || "indicator"}-${index}`}
                  >

                    <strong>
                      {FIELD_LABELS[item.field] || item.label || "Indicator"}
                    </strong>

                    <p>{item.message}</p>

                  </div>

                ))

              ) : (

                <p>
                  No statistical deviations are currently recorded
                  for this cell.
                </p>

              )}

              {/* AI RECOMMENDATIONS */}

              <h4>Analysis Recommendations</h4>

              {selectedCell.ai_analysis?.recommendations?.length ? (

                selectedCell.ai_analysis.recommendations.map(
                  (item, index) => (

                    <p key={index}>
                      {item}
                    </p>

                  )
                )

              ) : (

                <p>
                  No additional recommendations are currently available.
                </p>

              )}

            </>

          )}

        </aside>

      </div>

    </div>
  );
}

export default RobotMap;
