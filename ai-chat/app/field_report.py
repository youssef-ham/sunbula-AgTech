
import json
import statistics
import urllib.parse
import urllib.request
from typing import Any

from app.field_intelligence import (
    SOIL_FIELDS,
    analyze_field_cell,
)


NODE_API_URL = "http://localhost:5000"


def fetch_sensor_history(
    field_id: str,
    limit: int = 10000,
) -> list[dict]:

    if not field_id:
        raise ValueError("Field ID is required.")

    if not isinstance(limit, int) or isinstance(limit, bool) or limit < 1:
        raise ValueError("Limit must be a positive integer.")

    params = urllib.parse.urlencode({
        "field_id": field_id,
    })

    url = f"{NODE_API_URL}/api/sensors/history?{params}"

    request = urllib.request.Request(
        url,
        headers={"Accept": "application/json"},
    )

    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            payload = json.loads(
                response.read().decode("utf-8")
            )

        if not isinstance(payload, dict):
            raise ValueError("Invalid API response.")

        if not payload.get("success"):
            raise RuntimeError("Sensor history request failed.")

        readings = payload.get("data", [])

        if not isinstance(readings, list):
            raise ValueError("Invalid sensor history response.")

        # Node history currently returns the full matching history.
        # Apply the requested limit here, not in the Node endpoint.
        return [
            item for item in readings[:limit]
            if isinstance(item, dict)
        ]

    except Exception as error:
        raise RuntimeError(
            f"Could not retrieve sensor history: {error}"
        ) from error


def get_gps_coordinates(
    reading: dict,
) -> tuple[float, float] | None:

    location = reading.get("location")

    if not isinstance(location, dict):
        return None

    if location.get("gps_valid") is not True:
        return None

    try:
        lat = float(location["lat"])
        lng = float(location["lng"])
    except (KeyError, TypeError, ValueError):
        return None

    if not (-90 <= lat <= 90):
        return None

    if not (-180 <= lng <= 180):
        return None

    return lat, lng


def get_cell_position(
    lat: float,
    lng: float,
    bounds: dict,
    rows: int,
    cols: int,
) -> tuple[int, int] | None:

    min_lat = bounds["min_lat"]
    max_lat = bounds["max_lat"]
    min_lng = bounds["min_lng"]
    max_lng = bounds["max_lng"]

    if not (min_lat <= lat <= max_lat):
        return None

    if not (min_lng <= lng <= max_lng):
        return None

    row = int(
        (max_lat - lat) /
        (max_lat - min_lat) * rows
    )

    col = int(
        (lng - min_lng) /
        (max_lng - min_lng) * cols
    )

    return (
        min(row, rows - 1),
        min(col, cols - 1),
    )


def classify_cells_by_relative_anomalies(cells: list) -> None:
    """
    Compare each cell's measurements with other cells.

    This is statistical screening only. It does not apply
    crop-specific agricultural thresholds or diagnose plant health.
    """

    for cell in cells:
        cell["relative_anomalies"] = []

    for field, metadata in SOIL_FIELDS.items():
        valid_cells = [
            cell for cell in cells
            if cell.get("sample_count", 0) > 0
            and cell.get("measurements", {}).get(field) is not None
        ]

        # Avoid drawing conclusions from very small comparison groups.
        if len(valid_cells) < 5:
            continue

        values = [
            float(cell["measurements"][field])
            for cell in valid_cells
        ]

        median_value = statistics.median(values)
        deviations = [
            abs(value - median_value)
            for value in values
        ]
        mad = statistics.median(deviations)

        # Without measurable spread, no reliable relative score
        # can be calculated for this field.
        if mad == 0:
            continue

        for cell in valid_cells:
            value = float(cell["measurements"][field])
            modified_z_score = (
                0.6745 * (value - median_value) / mad
            )

            absolute_score = abs(modified_z_score)

            if absolute_score >= 3.5:
                level = "high"
                label = "اختلاف إحصائي واضح"
            elif absolute_score >= 2.5:
                level = "moderate"
                label = "اختلاف إحصائي يحتاج متابعة"
            else:
                continue

            cell["relative_anomalies"].append({
                "field": field,
                "label": metadata["label"],
                "value": round(value, 2),
                "field_median": round(median_value, 2),
                "modified_z_score": round(modified_z_score, 2),
                "level": level,
                "message": (
                    f"قراءة {metadata['label']} تختلف إحصائيًا "
                    "عن أغلب الخلايا التي تتوفر بها قراءة لهذا المؤشر."
                ),
            })

    for cell in cells:
        sample_count = cell.get("sample_count", 0)
        available_fields = cell.get("available_fields", [])
        anomalies = cell.get("relative_anomalies", [])

        if sample_count <= 0 or len(available_fields) < 2:
            classification = "insufficient_data"
            label = "بيانات غير كافية"
            color = "gray"

        elif any(
            anomaly["level"] == "high"
            for anomaly in anomalies
        ):
            classification = "relative_outlier"
            label = "مؤشرات مقلقة نسبيًا"
            color = "red"

        elif (
            anomalies
            or len(available_fields) < len(SOIL_FIELDS)
            or sample_count < 2
        ):
            classification = "needs_follow_up"
            label = "يحتاج متابعة"
            color = "yellow"

        else:
            classification = "relatively_stable"
            label = "مؤشرات مستقرة نسبيًا"
            color = "green"

        cell["classification"] = classification
        cell["classification_label"] = label
        cell["color"] = color

        cell["agricultural_health"] = {
            "status": "not_assessed",
            "label": "لا يمثل تشخيصًا زراعيًا نهائيًا",
            "reason": (
                "التصنيف مبني على توافر البيانات والمقارنة "
                "الإحصائية بين الخلايا، وليس على حدود زراعية "
                "معتمدة أو تشخيص لصحة المحصول."
            ),
        }


def build_field_report(
    field_id: str,
    bounds: dict,
    rows: int = 6,
    cols: int = 6,
    crop: str | None = None,
    soil_type: str | None = None,
    growth_stage: str | None = None,
    irrigation_method: str | None = None,
    ec_method: str | None = None,
    limit: int = 10000,
) -> dict[str, Any]:

    if not isinstance(rows, int) or isinstance(rows, bool) or rows < 1:
        raise ValueError("Rows must be a positive integer.")

    if not isinstance(cols, int) or isinstance(cols, bool) or cols < 1:
        raise ValueError("Columns must be a positive integer.")

    if rows > 30 or cols > 30:
        raise ValueError("Grid dimensions cannot exceed 30.")

    if not isinstance(bounds, dict):
        raise ValueError("Bounds must be a dictionary.")

    required = ("min_lat", "max_lat", "min_lng", "max_lng")

    try:
        bounds = {
            key: float(bounds[key])
            for key in required
        }
    except (KeyError, TypeError, ValueError):
        raise ValueError("Invalid grid boundaries.")

    if not all(
        -90 <= bounds[key] <= 90
        for key in ("min_lat", "max_lat")
    ):
        raise ValueError("Latitude boundaries are out of range.")

    if not all(
        -180 <= bounds[key] <= 180
        for key in ("min_lng", "max_lng")
    ):
        raise ValueError("Longitude boundaries are out of range.")

    if bounds["min_lat"] >= bounds["max_lat"]:
        raise ValueError("Invalid latitude boundaries.")

    if bounds["min_lng"] >= bounds["max_lng"]:
        raise ValueError("Invalid longitude boundaries.")

    readings = fetch_sensor_history(field_id, limit)

    grid = {
        f"R{r + 1}-C{c + 1}": []
        for r in range(rows)
        for c in range(cols)
    }

    gps_readings = 0
    outside_readings = 0
    invalid_gps_readings = 0

    for reading in readings:
        coordinates = get_gps_coordinates(reading)

        if coordinates is None:
            invalid_gps_readings += 1
            continue

        gps_readings += 1
        lat, lng = coordinates

        position = get_cell_position(
            lat,
            lng,
            bounds,
            rows,
            cols,
        )

        if position is None:
            outside_readings += 1
            continue

        row, col = position
        cell_id = f"R{row + 1}-C{col + 1}"
        grid[cell_id].append(reading)

    cells = []

    for cell_id, cell_readings in grid.items():
        result = analyze_field_cell(
            cell_id=cell_id,
            sensor_readings=cell_readings,
            crop=crop,
            soil_type=soil_type,
            growth_stage=growth_stage,
            irrigation_method=irrigation_method,
            ec_method=ec_method,
        )
        cells.append(result)

    classify_cells_by_relative_anomalies(cells)

    classification_counts = {}

    for cell in cells:
        classification = cell["classification"]
        classification_counts[classification] = (
            classification_counts.get(classification, 0) + 1
        )

    cells_with_data = sum(
        1 for cell in cells
        if cell.get("sample_count", 0) > 0
    )

    assigned_readings = sum(
        len(cell_readings)
        for cell_readings in grid.values()
    )

    return {
        "success": True,
        "field_id": field_id,
        "grid": {
            "rows": rows,
            "cols": cols,
            "bounds": bounds,
        },
        "agricultural_context": {
            "crop": crop,
            "soil_type": soil_type,
            "growth_stage": growth_stage,
            "irrigation_method": irrigation_method,
            "ec_method": ec_method,
        },
        "summary": {
            "total_cells": rows * cols,
            "cells_with_data": cells_with_data,
            "cells_without_data": len(cells) - cells_with_data,
            "total_history_readings": len(readings),
            "gps_readings": gps_readings,
            "assigned_readings": assigned_readings,
            "invalid_gps_readings": invalid_gps_readings,
            "readings_outside_grid": outside_readings,
            "classification_counts": classification_counts,
        },
        "classification_legend": {
            "green": "مؤشرات مستقرة نسبيًا",
            "yellow": "يحتاج متابعة",
            "red": "مؤشرات مقلقة نسبيًا",
            "gray": "بيانات غير كافية",
        },
        "classification_method": (
            "تصنيف أولي يعتمد على توافر القراءات والمقارنة "
            "الإحصائية بين الخلايا. لا يمثل تشخيصًا زراعيًا."
        ),
        "cells": cells,
        "limitations": [
            "يتم تحليل القراءات التي يعيدها مسار سجل الحساسات فقط.",
            "القراءات التي لا تحتوي على GPS صالح لا يتم توزيعها على الخلايا.",
            "الخلايا التي لا تحتوي على قراءات لا تصنف على أنها سليمة أو غير سليمة.",
            "المقارنة الإحصائية لا تعادل حدودًا زراعية معتمدة.",
            "التوصيات الزراعية تحتاج إلى سياق المحصول والتربة ومرحلة النمو.",
            "دقة الحساسات ومعايرتها تؤثر على موثوقية النتائج.",
            "لا يتم استنتاج صحة النبات أو تشخيص مرض من هذه الألوان.",
        ],
    }
