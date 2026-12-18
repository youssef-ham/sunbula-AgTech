
from typing import Any


FIELD_LABELS = {
    "ph": "درجة حموضة التربة",
    "moisture_pct": "رطوبة التربة",
    "soil_temp_c": "درجة حرارة التربة",
    "ec_us_cm": "التوصيل الكهربائي للتربة",
    "nitrogen_mg_kg": "النيتروجين",
    "phosphorus_mg_kg": "الفوسفور",
    "potassium_mg_kg": "البوتاسيوم",
}


def get_value(readings: dict, field: str) -> float | None:
    if not isinstance(readings, dict):
        return None

    item = readings.get(field)

    if not isinstance(item, dict) or item.get("valid") is not True:
        return None

    value = item.get("value")

    if value is None or isinstance(value, bool):
        return None

    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def analyze_ph(value: float) -> dict[str, Any]:
    if value < 7:
        direction = "acidic"
        label = "القراءة تميل للحموضة"
    elif value > 7:
        direction = "alkaline"
        label = "القراءة تميل للقلوية"
    else:
        direction = "neutral"
        label = "القراءة متعادلة"

    return {
        "direction": direction,
        "label": label,
        "message": (
            f"{label}. لا يمكن الحكم على ملاءمة هذه القراءة "
            "للمحصول دون معرفة نوعه ومرجع زراعي مناسب."
        ),
    }


def analyze_soil_findings(
    sensor_analysis: dict,
    crop: str | None = None,
    soil_type: str | None = None,
    growth_stage: str | None = None,
    irrigation_method: str | None = None,
    ec_method: str | None = None,
) -> dict[str, Any]:

    if not isinstance(sensor_analysis, dict):
        return {
            "status": "invalid_input",
            "findings": [],
            "recommendations": [],
            "required_context": [],
            "limitations": ["بيانات تحليل الحساسات غير صالحة."],
        }

    readings = sensor_analysis.get("readings", {})
    if not isinstance(readings, dict):
        readings = {}

    available = {
        field: get_value(readings, field)
        for field in FIELD_LABELS
    }

    available = {
        field: value
        for field, value in available.items()
        if value is not None
    }

    if not available:
        return {
            "status": "no_valid_readings",
            "findings": [],
            "recommendations": [
                "تحقق من اتصال الحساسات وصحة إرسال القراءات."
            ],
            "required_context": [],
            "limitations": [
                "لا توجد قراءات صالحة يمكن تحليلها."
            ],
        }

    findings = []
    recommendations = []
    required_context = []

    def require(field: str, question: str):
        if not locals_context.get(field):
            required_context.append(question)

    locals_context = {
        "crop": crop,
        "soil_type": soil_type,
        "growth_stage": growth_stage,
        "irrigation_method": irrigation_method,
        "ec_method": ec_method,
    }

    if "ph" in available:
        result = analyze_ph(available["ph"])
        findings.append({
            "field": "ph",
            "label": FIELD_LABELS["ph"],
            "value": available["ph"],
            "message": result["message"],
        })
        require("crop", "ما نوع المحصول المزروع؟")
        require("soil_type", "ما نوع التربة؟")

    if "moisture_pct" in available:
        findings.append({
            "field": "moisture_pct",
            "label": FIELD_LABELS["moisture_pct"],
            "value": available["moisture_pct"],
            "message": (
                "تم تسجيل قراءة رطوبة التربة. لا تكفي القراءة وحدها "
                "لتحديد احتياج النبات للري."
            ),
        })
        require("crop", "ما نوع المحصول المزروع؟")
        require("growth_stage", "ما مرحلة نمو المحصول؟")
        require("soil_type", "ما نوع التربة؟")
        require("irrigation_method", "ما طريقة الري المستخدمة؟")
        recommendations.append(
            "افحص رطوبة منطقة الجذور، ولا تعتمد على جفاف سطح التربة وحده."
        )

    if "soil_temp_c" in available:
        findings.append({
            "field": "soil_temp_c",
            "label": FIELD_LABELS["soil_temp_c"],
            "value": available["soil_temp_c"],
            "message": (
                "تم تسجيل درجة حرارة التربة. تفسير تأثيرها يحتاج "
                "معرفة المحصول ومرحلة النمو."
            ),
        })
        require("crop", "ما نوع المحصول المزروع؟")
        require("growth_stage", "ما مرحلة نمو المحصول؟")

    if "ec_us_cm" in available:
        findings.append({
            "field": "ec_us_cm",
            "label": FIELD_LABELS["ec_us_cm"],
            "value": available["ec_us_cm"],
            "message": (
                "تم تسجيل قراءة التوصيل الكهربائي. لا يمكن تفسيرها "
                "بدقة دون معرفة طريقة القياس ومعايرة الحساس."
            ),
        })
        require("ec_method", "كيف تم قياس التوصيل الكهربائي؟")
        recommendations.append(
            "إذا كان هناك اشتباه في مشكلة ملوحة، قارن القراءة "
            "بتحليل معتمد للتربة أو مياه الري."
        )

    for field in (
        "nitrogen_mg_kg",
        "phosphorus_mg_kg",
        "potassium_mg_kg",
    ):
        if field in available:
            findings.append({
                "field": field,
                "label": FIELD_LABELS[field],
                "value": available[field],
                "message": (
                    "القراءة متاحة، لكنها لا تثبت وحدها وجود نقص "
                    "أو زيادة في العنصر."
                ),
            })
            require("crop", "ما نوع المحصول المزروع؟")
            require("soil_type", "ما نوع التربة؟")

    limitations = [
        "التحليل أولي ولا يمثل تشخيصًا زراعيًا نهائيًا.",
        "تفسير القراءات يحتاج نوع المحصول والتربة ومرحلة النمو.",
        "لا يتم اقتراح جرعات تسميد اعتمادًا على قراءات الحساسات وحدها.",
        "قراءة التوصيل الكهربائي تعتمد على طريقة القياس والمعايرة.",
        "لا يمكن استنتاج صحة المحصول من قراءة واحدة.",
    ]

    if len(available) < len(FIELD_LABELS):
        limitations.append(
            "بعض المؤشرات غير متاحة، لذلك التحليل جزئي."
        )

    return {
        "status": (
            "available"
            if len(available) == len(FIELD_LABELS)
            else "partial"
        ),
        "findings": findings,
        "recommendations": recommendations,
        "required_context": list(dict.fromkeys(required_context)),
        "limitations": limitations,
    }
