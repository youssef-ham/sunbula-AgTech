
from typing import Any

from app.soil_rules import (
    FIELD_LABELS,
    analyze_soil_findings,
)


SOIL_FIELDS = {
    "ph": {"label": "درجة حموضة التربة", "unit": "pH"},
    "moisture_pct": {"label": "رطوبة التربة", "unit": "%"},
    "soil_temp_c": {"label": "درجة حرارة التربة", "unit": "°C"},
    "ec_us_cm": {"label": "التوصيل الكهربائي للتربة", "unit": "µS/cm"},
    "nitrogen_mg_kg": {"label": "النيتروجين", "unit": "mg/kg"},
    "phosphorus_mg_kg": {"label": "الفوسفور", "unit": "mg/kg"},
    "potassium_mg_kg": {"label": "البوتاسيوم", "unit": "mg/kg"},
}


def calculate_cell_averages(readings: list) -> dict:
    collected = {field: [] for field in SOIL_FIELDS}
    valid_sample_count = 0

    for reading in readings:
        if not isinstance(reading, dict):
            continue

        soil = reading.get("soil")
        if not isinstance(soil, dict):
            continue

        if reading.get("is_valid_reading") is False:
            continue

        if soil.get("is_valid_reading") is False:
            continue

        sample_has_valid_value = False

        for field in SOIL_FIELDS:
            value = soil.get(field)

            if value is None or isinstance(value, bool):
                continue

            try:
                numeric_value = float(value)
            except (TypeError, ValueError):
                continue

            collected[field].append(numeric_value)
            sample_has_valid_value = True

        if sample_has_valid_value:
            valid_sample_count += 1

    averages = {
        field: (
            sum(values) / len(values)
            if values else None
        )
        for field, values in collected.items()
    }

    return {
        "averages": averages,
        "valid_sample_count": valid_sample_count,
        "field_sample_counts": {
            field: len(values)
            for field, values in collected.items()
        },
    }


def build_sensor_analysis(averages: dict) -> dict:
    sensor_readings = {}
    available_count = 0

    for field, metadata in SOIL_FIELDS.items():
        value = averages.get(field)
        valid = value is not None

        if valid:
            available_count += 1

        sensor_readings[field] = {
            "label": metadata["label"],
            "value": round(value, 2) if valid else None,
            "unit": metadata["unit"],
            "valid": valid,
        }

    return {
        "success": available_count > 0,
        "status": (
            "available"
            if available_count == len(SOIL_FIELDS)
            else "partial"
            if available_count > 0
            else "unavailable"
        ),
        "available_fields_count": available_count,
        "total_fields_count": len(SOIL_FIELDS),
        "readings": sensor_readings,
    }


def analyze_field_cell(
    cell_id: str,
    sensor_readings: list,
    crop: str | None = None,
    soil_type: str | None = None,
    growth_stage: str | None = None,
    irrigation_method: str | None = None,
    ec_method: str | None = None,
) -> dict[str, Any]:

    calculated = calculate_cell_averages(sensor_readings)
    averages = calculated["averages"]
    sensor_analysis = build_sensor_analysis(averages)

    findings = analyze_soil_findings(
        sensor_analysis,
        crop=crop,
        soil_type=soil_type,
        growth_stage=growth_stage,
        irrigation_method=irrigation_method,
        ec_method=ec_method,
    )

    available_fields = [
        field for field, value in averages.items()
        if value is not None
    ]

    coverage = len(available_fields) / len(SOIL_FIELDS) * 100

    return {
        "cell_id": cell_id,
        "classification": "insufficient_data",
        "classification_label": "بيانات غير كافية",
        "color": "gray",
        "sample_count": calculated["valid_sample_count"],
        "measurements": averages,
        "field_sample_counts": calculated["field_sample_counts"],
        "available_fields": available_fields,
        "data_coverage_pct": round(coverage, 2),
        "data_quality": {
            "status": sensor_analysis["status"],
            "available_fields": len(available_fields),
            "total_fields": len(SOIL_FIELDS),
            "coverage_pct": round(coverage, 2),
        },
        "agricultural_context": {
            "crop": crop,
            "soil_type": soil_type,
            "growth_stage": growth_stage,
            "irrigation_method": irrigation_method,
            "ec_method": ec_method,
        },
        "ai_analysis": {
            "status": findings.get("status", "unknown"),
            "findings": findings.get("findings", []),
            "recommendations": findings.get("recommendations", []),
            "required_context": findings.get("required_context", []),
            "limitations": findings.get("limitations", []),
        },
        "agricultural_health": {
            "status": "not_assessed",
            "label": "لم يتم إجراء تشخيص زراعي نهائي",
            "reason": (
                "الألوان تعرض مقارنة إحصائية أولية بين قراءات الخلايا، "
                "ولا تمثل حكمًا معتمدًا على صحة المحصول."
            ),
        },
    }
