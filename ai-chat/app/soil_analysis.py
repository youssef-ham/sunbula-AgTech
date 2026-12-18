
import math

from app.robot import (
    get_robot_data,
    get_reading_age,
)

from app.soil_rules import analyze_soil_findings


# Sensor fields and their expected units.
SOIL_FIELDS = {
    "ph": {"label": "pH", "unit": ""},
    "moisture_pct": {"label": "Soil Moisture", "unit": "%"},
    "soil_temp_c": {"label": "Soil Temperature", "unit": "°C"},
    "ec_us_cm": {"label": "Electrical Conductivity", "unit": "µS/cm"},
    "nitrogen_mg_kg": {"label": "Nitrogen", "unit": "mg/kg"},
    "phosphorus_mg_kg": {"label": "Phosphorus", "unit": "mg/kg"},
    "potassium_mg_kg": {"label": "Potassium", "unit": "mg/kg"},
}


# Basic physical/data-integrity limits only.
# These are NOT agronomic diagnosis thresholds.
FIELD_LIMITS = {
    "ph": (0, 14),
    "moisture_pct": (0, 100),
    "soil_temp_c": (-50, 100),
    "ec_us_cm": (0, None),
    "nitrogen_mg_kg": (0, None),
    "phosphorus_mg_kg": (0, None),
    "potassium_mg_kg": (0, None),
}


def is_valid_number(value):
    """Accept finite numeric values, but reject booleans and nulls."""
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


def validate_sensor_value(field, value):
    """Validate the data type and basic physical limits of one reading."""

    if value is None:
        return {
            "valid": False,
            "status": "missing",
            "reason": "No reading received.",
        }

    if not is_valid_number(value):
        return {
            "valid": False,
            "status": "invalid",
            "reason": "Reading is not a valid finite number.",
        }

    minimum, maximum = FIELD_LIMITS[field]

    if minimum is not None and value < minimum:
        return {
            "valid": False,
            "status": "invalid",
            "reason": f"Reading is below the allowed data limit ({minimum}).",
        }

    if maximum is not None and value > maximum:
        return {
            "valid": False,
            "status": "invalid",
            "reason": f"Reading is above the allowed data limit ({maximum}).",
        }

    return {
        "valid": True,
        "status": "available",
        "value": value,
        "unit": SOIL_FIELDS[field]["unit"],
    }


def analyze_soil_data(data):
    """
    Validate soil sensor data.

    Data is accepted regardless of its age or missing receipt timestamp.
    Numeric values and basic physical limits are still validated.
    """

    if not isinstance(data, dict):
        return {
            "success": False,
            "status": "unavailable",
            "message": "No valid robot data is available.",
            "readings": {},
            "missing_fields": list(SOIL_FIELDS),
            "invalid_fields": [],
        }

    age = get_reading_age(data)

    # Keep protection against clearly invalid future timestamps.
    if age is not None and age < -60:
        return {
            "success": False,
            "status": "invalid_timestamp",
            "message": "The server receipt time appears to be in the future.",
            "readings": {},
            "missing_fields": list(SOIL_FIELDS),
            "invalid_fields": [],
        }

    soil = data.get("soil")

    if not isinstance(soil, dict):
        soil = {}

    readings = {}
    missing_fields = []
    invalid_fields = []

    soil_reading_flag = soil.get("is_valid_reading")

    for field, metadata in SOIL_FIELDS.items():

        if soil_reading_flag is False:
            result = {
                "valid": False,
                "status": "invalid",
                "reason": "The device marked soil readings as invalid.",
            }
        else:
            result = validate_sensor_value(field, soil.get(field))

        readings[field] = {
            "label": metadata["label"],
            **result,
        }

        if result["status"] == "missing":
            missing_fields.append(field)

        elif result["status"] == "invalid":
            invalid_fields.append(field)

    available_count = sum(
        1 for reading in readings.values()
        if reading["valid"]
    )

    if available_count == len(SOIL_FIELDS):
        status = "complete"
    elif available_count > 0:
        status = "partial"
    else:
        status = "no_valid_readings"

    result = {
        "success": True,
        "status": status,
        "device_id": data.get("device_id"),
        "reading_age_seconds": (
            round(age, 1) if age is not None else None
        ),
        "data_freshness": (
            "unknown" if age is None
            else "recent" if age <= 300
            else "old"
        ),
        "soil_reading_flag": soil_reading_flag,
        "readings": readings,
        "available_count": available_count,
        "total_fields": len(SOIL_FIELDS),
        "missing_fields": missing_fields,
        "invalid_fields": invalid_fields,
        "limitations": [
            "Data validation is not an agronomic diagnosis.",
            "Agricultural interpretation requires crop and soil context.",
            "Server receipt time does not prove when the sensor measured the value.",
        ],
    }

    return result


def analyze_latest_soil():
    """Fetch, validate, and interpret the latest soil sensor data."""

    data = get_robot_data()

    if data is None:
        sensor_analysis = {
            "success": False,
            "status": "unavailable",
            "message": "Could not retrieve sensor data from the robot API.",
            "readings": {},
            "missing_fields": list(SOIL_FIELDS),
            "invalid_fields": [],
        }
    else:
        sensor_analysis = analyze_soil_data(data)

    intelligence = analyze_soil_findings(sensor_analysis)

    return {
        **sensor_analysis,
        "intelligence": intelligence,
    }
