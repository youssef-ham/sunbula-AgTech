
import json
import os
import urllib.request
import urllib.error

from datetime import datetime, timezone


SENSOR_API_URL = os.getenv(
    "SENSOR_API_URL",
    "http://localhost:5000/api/sensors"
)


def get_robot_data():
    """Fetch the latest sensor data from the Node.js API."""
    try:
        request = urllib.request.Request(
            SENSOR_API_URL,
            headers={"Accept": "application/json"}
        )

        with urllib.request.urlopen(request, timeout=5) as response:
            result = json.loads(response.read().decode("utf-8"))

        if not result.get("success"):
            return None

        return result.get("data")

    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
        print(f"[Robot API Error] {error}")
        return None

    except Exception as error:
        print(f"[Robot Error] {error}")
        return None


def get_reading_age(data):
    """Calculate the age of the latest reading using server receipt time."""
    received_at = data.get("received_at") or data.get("updatedAt")

    if not received_at:
        return None

    try:
        reading_time = datetime.fromisoformat(
            received_at.replace("Z", "+00:00")
        )

        if reading_time.tzinfo is None:
            reading_time = reading_time.replace(tzinfo=timezone.utc)

        age = (
            datetime.now(timezone.utc) - reading_time
        ).total_seconds()

        return age

    except (ValueError, TypeError):
        return None


def get_robot_context():
    """Build a safe Arabic context for the agricultural assistant."""

    data = get_robot_data()

    if not data:
        return """
بيانات الروبوت:
لا توجد بيانات متاحة حاليًا من الروبوت.
لا تفترض أي قراءات للحساسات ولا تخترع بيانات.
"""

    age = get_reading_age(data)

    # حماية من التوقيت المستقبلي غير المنطقي
    if age is not None and age < -60:
        return """
بيانات الروبوت:
وقت القراءة غير منطقي ويبدو أنه في المستقبل.
لا تستخدم هذه البيانات لاتخاذ قرارات زراعية.
"""

    soil = data.get("soil") or {}
    environment = data.get("environment") or {}
    location = data.get("location") or {}
    robot_status = data.get("robot_status") or {}

    lines = [
        "بيانات الروبوت والحساسات:",
        f"معرف الجهاز: {data.get('device_id', 'غير متاح')}"
    ]

    if age is None:
        lines.append("عمر القراءة: غير معروف.")
        lines.append(
            "تنبيه: وقت استقبال البيانات غير متاح، "
            "لذلك لا يمكن التأكد من حداثة القراءة."
        )
    else:
        age_seconds = int(max(0, age))
        age_minutes = age_seconds // 60

        lines.append(f"عمر القراءة: {age_seconds} ثانية.")

        if age_seconds > 300:
            lines.append(
                f"تنبيه: آخر قراءة وصلت منذ حوالي {age_minutes} دقيقة. "
                "البيانات قديمة نسبيًا، لكنها متاحة ويمكن استخدامها "
                "مع توضيح عمرها للمزارع."
            )
        else:
            lines.append("حالة البيانات: حديثة.")

    # بيانات التربة
    lines.append("\nقراءات التربة:")

    if soil.get("is_valid_reading") is False:
        lines.append(
            "تنبيه: قراءات التربة معلّمة على أنها غير صالحة. "
            "لا تستخدمها في التحليل أو التوصيات."
        )
    else:
        soil_fields = {
            "moisture_pct": "رطوبة التربة",
            "soil_temp_c": "درجة حرارة التربة",
            "ph": "درجة الحموضة pH",
            "ec_us_cm": "التوصيل الكهربائي EC",
            "nitrogen_mg_kg": "النيتروجين",
            "phosphorus_mg_kg": "الفوسفور",
            "potassium_mg_kg": "البوتاسيوم"
        }

        for key, label in soil_fields.items():
            value = soil.get(key)

            if value is not None:
                lines.append(f"{label}: {value}")

    # بيانات البيئة
    lines.append("\nالبيانات البيئية:")

    environment_fields = {
        "air_temp_c": "درجة حرارة الهواء",
        "air_humidity_pct": "رطوبة الهواء",
        "uv_index": "مؤشر الأشعة فوق البنفسجية",
        "light_pct": "نسبة الإضاءة",
        "light_lux": "شدة الإضاءة"
    }

    for key, label in environment_fields.items():
        value = environment.get(key)

        if value is not None:
            lines.append(f"{label}: {value}")

    # الموقع
    lines.append("\nالموقع:")

    if location.get("gps_valid") is True:
        lat = location.get("lat")
        lng = location.get("lng")

        if lat is not None and lng is not None:
            lines.append(f"خط العرض: {lat}")
            lines.append(f"خط الطول: {lng}")
        else:
            lines.append("بيانات GPS غير مكتملة.")
    else:
        lines.append("موقع GPS غير متاح أو غير مؤكد.")

    # حالة الروبوت
    lines.append("\nحالة الروبوت:")

    battery = robot_status.get("battery_pct")
    arm_state = robot_status.get("arm_state")

    if battery is not None:
        lines.append(f"نسبة البطارية: {battery}%")

    if arm_state is not None:
        lines.append(f"حالة الذراع: {arm_state}")

    lines.append("""
تعليمات مهمة:
- استخدم بيانات الحساسات المتاحة حتى لو كانت قديمة.
- وضّح عمر القراءة للمزارع إذا كان معروفًا.
- لا تصف البيانات القديمة بأنها قراءات لحظية أو مباشرة.
- لا تعتبر القيم غير المتاحة صفرًا.
- لا تصدر قرار ري اعتمادًا على نسبة الرطوبة وحدها.
- راعِ نوع المحصول والتربة ومرحلة النمو وعمق الحساس والطقس.
- إذا كانت المعلومات غير كافية، وضّح ذلك واسأل المزارع عن المعلومات الناقصة.
- لا تخترع أي قراءات أو معلومات عن الروبوت.
""")

    return "\n".join(lines)
