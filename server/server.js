
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

const PORT = process.env.PORT || 5000;

// Keep the latest reading for existing frontend features.
let latestSoilData = null;

// Temporary in-memory history.
// This will be replaced with database storage later.
const sensorHistory = [];
const MAX_HISTORY_SIZE = 10000;

// --------------------------------------
// Helpers: Validation
// --------------------------------------

function numberOrNull(value, fieldName) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Invalid value for ${fieldName}`);
  }

  return value;
}

function getObject(value, fieldName) {
  if (value === undefined || value === null) {
    return {};
  }

  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid object: ${fieldName}`);
  }

  return value;
}

// --------------------------------------
// Normalize Sensor Data
// --------------------------------------

function normalizeSensorData(body) {
  const soilInput = getObject(body.soil, "soil");
  const environmentInput = getObject(
    body.environment,
    "environment"
  );
  const locationInput = getObject(body.location, "location");
  const robotInput = getObject(
    body.robot_status,
    "robot_status"
  );

  // Soil sensors
  const soil = {
    ph: numberOrNull(
      soilInput.ph ?? body.ph,
      "soil.ph"
    ),

    moisture_pct: numberOrNull(
      soilInput.moisture_pct ?? body.moisture,
      "soil.moisture_pct"
    ),

    soil_temp_c: numberOrNull(
      soilInput.soil_temp_c ?? body.temperature,
      "soil.soil_temp_c"
    ),

    ec_us_cm: numberOrNull(
      soilInput.ec_us_cm,
      "soil.ec_us_cm"
    ),

    nitrogen_mg_kg: numberOrNull(
      soilInput.nitrogen_mg_kg ?? body.nitrogen,
      "soil.nitrogen_mg_kg"
    ),

    phosphorus_mg_kg: numberOrNull(
      soilInput.phosphorus_mg_kg ?? body.phosphorus,
      "soil.phosphorus_mg_kg"
    ),

    potassium_mg_kg: numberOrNull(
      soilInput.potassium_mg_kg ?? body.potassium,
      "soil.potassium_mg_kg"
    ),

    is_valid_reading:
      typeof soilInput.is_valid_reading === "boolean"
        ? soilInput.is_valid_reading
        : true,
  };

  // Environment sensors
  const environment = {
    air_temp_c: numberOrNull(
      environmentInput.air_temp_c,
      "environment.air_temp_c"
    ),

    air_humidity_pct: numberOrNull(
      environmentInput.air_humidity_pct,
      "environment.air_humidity_pct"
    ),

    uv_index: numberOrNull(
      environmentInput.uv_index,
      "environment.uv_index"
    ),

    light_pct: numberOrNull(
      environmentInput.light_pct,
      "environment.light_pct"
    ),

    light_lux: numberOrNull(
      environmentInput.light_lux,
      "environment.light_lux"
    ),
  };

  // GPS location
  const location = {
    lat: numberOrNull(
      locationInput.lat,
      "location.lat"
    ),

    lng: numberOrNull(
      locationInput.lng,
      "location.lng"
    ),

    satellites: numberOrNull(
      locationInput.satellites,
      "location.satellites"
    ),

    gps_valid:
      typeof locationInput.gps_valid === "boolean"
        ? locationInput.gps_valid
        : null,
  };

  // Validate GPS coordinate ranges when provided.
  if (
    location.lat !== null &&
    (location.lat < -90 || location.lat > 90)
  ) {
    throw new Error("Invalid GPS latitude");
  }

  if (
    location.lng !== null &&
    (location.lng < -180 || location.lng > 180)
  ) {
    throw new Error("Invalid GPS longitude");
  }

  // Robot status
  const robot_status = {
    battery_pct: numberOrNull(
      robotInput.battery_pct,
      "robot_status.battery_pct"
    ),

    arm_state:
      typeof robotInput.arm_state === "string"
        ? robotInput.arm_state
        : null,
  };

  // At least one numerical sensor reading is required.
  const allReadings = [
    ...Object.values(soil).filter(
      value => typeof value === "number"
    ),

    ...Object.values(environment).filter(
      value => typeof value === "number"
    ),
  ];

  if (allReadings.length === 0) {
    throw new Error("No valid sensor readings were provided");
  }

  const receivedAt = new Date().toISOString();

  const timestamp =
    typeof body.timestamp === "string" &&
    !Number.isNaN(Date.parse(body.timestamp))
      ? body.timestamp
      : receivedAt;

  return {
    measurement_id:
      typeof body.measurement_id === "string"
        ? body.measurement_id
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,

    device_id:
      typeof body.device_id === "string"
        ? body.device_id
        : "AGRI_BOT_01",

    field_id:
      typeof body.field_id === "string"
        ? body.field_id
        : "FIELD_01",

    timestamp,
    received_at: receivedAt,

    location,
    environment,
    soil,
    robot_status,

    // Backward compatibility with old frontend
    ph: soil.ph,
    nitrogen: soil.nitrogen_mg_kg,
    phosphorus: soil.phosphorus_mg_kg,
    potassium: soil.potassium_mg_kg,
    moisture: soil.moisture_pct,
    temperature: soil.soil_temp_c,

    updatedAt: receivedAt,
  };
}

// --------------------------------------
// Server Status
// --------------------------------------

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Sunbula Sensor API is Running",
    status: "online",
  });
});

// --------------------------------------
// Receive Sensor Data
// POST /api/sensors
// --------------------------------------

app.post("/api/sensors", (req, res) => {
  try {
    const newReading = normalizeSensorData(req.body);

    // Update latest reading.
    latestSoilData = newReading;

    // Save every reading in history.
    sensorHistory.push(newReading);

    // Prevent unlimited memory growth.
    if (sensorHistory.length > MAX_HISTORY_SIZE) {
      sensorHistory.shift();
    }

    console.log(
      "Sensor data received:",
      newReading.device_id,
      newReading.field_id,
      newReading.received_at
    );

    res.status(200).json({
      success: true,
      message: "Sensor data received successfully",
      measurement_id: newReading.measurement_id,
      device_id: newReading.device_id,
      field_id: newReading.field_id,
      received_at: newReading.received_at,
      gps_available:
        newReading.location.gps_valid === true &&
        newReading.location.lat !== null &&
        newReading.location.lng !== null,
      total_readings: sensorHistory.length,
    });

  } catch (error) {
    console.error("Sensor Validation Error:", error.message);

    res.status(400).json({
      success: false,
      error: error.message,
    });
  }
});

// --------------------------------------
// Get Latest Sensor Data
// GET /api/sensors
// --------------------------------------

app.get("/api/sensors", (req, res) => {
  if (!latestSoilData) {
    return res.status(404).json({
      success: false,
      error: "No sensor readings received yet",
    });
  }

  res.json({
    success: true,
    data: latestSoilData,
  });
});

// --------------------------------------
// Get Sensor History
// GET /api/sensors/history
// GET /api/sensors/history?field_id=FIELD_01
// --------------------------------------

app.get("/api/sensors/history", (req, res) => {
  const fieldId =
    typeof req.query.field_id === "string"
      ? req.query.field_id
      : null;

  let readings = sensorHistory;

  if (fieldId) {
    readings = readings.filter(
      reading => reading.field_id === fieldId
    );
  }

  // Return newest readings first.
  const result = [...readings].reverse();

  res.json({
    success: true,
    total_readings: readings.length,
    returned_readings: result.length,
    data: result,
  });
});

// --------------------------------------
// Health Check
// GET /api/health
// --------------------------------------

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    server: "online",
    sensors_received: latestSoilData !== null,
    last_update: latestSoilData?.received_at || null,
    total_readings: sensorHistory.length,
  });
});

// --------------------------------------
// Start Server
// --------------------------------------

app.listen(PORT, () => {
  console.log("----------------------------------");
  console.log("Sunbula Sensor API");
  console.log(`Server running on port ${PORT}`);
  console.log("----------------------------------");
});
