
from app.llm import generate_response
from app.rag import search_knowledge
from app.robot import get_robot_data
from app.soil_analysis import analyze_soil_data
from app.soil_rules import analyze_soil_findings


def build_knowledge_context(results: list) -> str:
    """Format retrieved agricultural knowledge."""

    if not results:
        return "لم يتم العثور على معلومات زراعية مرتبطة بالسؤال."

    context_parts = []

    for item in results:
        record_id = item.get("record_id", "Unknown")
        source = item.get("source", "Unknown")
        content = item.get("content", "")

        context_parts.append(
            f"""
معرّف المعلومة: {record_id}
المصدر: {source}

{content}
""".strip()
        )

    return "\n\n--------------------\n\n".join(context_parts)


def build_soil_intelligence_context(sensor_analysis: dict) -> str:
    """Build soil intelligence context from one sensor snapshot."""

    try:
        if not isinstance(sensor_analysis, dict):
            return "تعذر الحصول على بيانات الحساسات."

        findings = analyze_soil_findings(sensor_analysis)

        if not isinstance(findings, dict):
            return "تعذر إجراء التحليل الزراعي."

        sections = [
            f"حالة قراءات الحساسات: {sensor_analysis.get('status', 'unknown')}"
        ]

        readings = sensor_analysis.get("readings", {})

        if isinstance(readings, dict):
            sections.append("\nالقراءات المتاحة:")

            for field, item in readings.items():
                if not isinstance(item, dict):
                    continue

                if item.get("valid") is True:
                    label = item.get("label", field)
                    value = item.get("value")
                    unit = item.get("unit", "")
                    sections.append(f"- {label}: {value} {unit}")

        sections.append("\nنتائج التحليل الزراعي:")

        for finding in findings.get("findings", []):
            if isinstance(finding, dict):
                sections.append(f"- {finding.get('message', '')}")

        sections.append("\nالتوصيات الأولية:")

        for recommendation in findings.get("recommendations", []):
            sections.append(f"- {recommendation}")

        required_context = findings.get("required_context", [])

        if required_context:
            sections.append("\nمعلومات نحتاجها من المزارع:")

            for item in required_context:
                sections.append(f"- {item}")

        limitations = findings.get("limitations", [])

        if limitations:
            sections.append("\nحدود التحليل:")

            for item in limitations:
                sections.append(f"- {item}")

        return "\n".join(sections)

    except Exception as error:
        print(f"Soil Intelligence Error: {error}")
        return "تعذر إكمال التحليل الزراعي حاليًا."


def chat(message: str) -> str:
    """Generate an agricultural answer using RAG and soil sensor data."""

    message = message.strip()

    if not message:
        return "اكتب سؤالك الزراعي علشان أقدر أساعدك."

    # 1. Retrieve agricultural knowledge
    results = search_knowledge(message, n_results=4)
    knowledge_context = build_knowledge_context(results)

    # 2. Get one sensor snapshot
    try:
        sensor_data = get_robot_data()

        # get_robot_data() returns the sensor payload directly,
        # not the original Node.js {success, data} response.
        if isinstance(sensor_data, dict) and sensor_data.get("soil"):
            sensor_analysis = analyze_soil_data(sensor_data)
        else:
            sensor_analysis = {
                "success": False,
                "status": "unavailable",
                "readings": {},
                "message": "لا توجد بيانات حساسات متاحة حاليًا."
            }

    except Exception as error:
        print(f"Sensor Data Error: {error}")

        sensor_analysis = {
            "success": False,
            "status": "unavailable",
            "readings": {},
            "message": "تعذر الاتصال ببيانات الحساسات."
        }

    # 3. Run Soil Intelligence using the same snapshot
    soil_intelligence_context = build_soil_intelligence_context(
        sensor_analysis
    )

    # 4. Combine all contexts
    context = f"""
================================
أولًا: بيانات الحساسات
================================

{sensor_analysis}

================================
ثانيًا: نتائج Soil Intelligence
================================

{soil_intelligence_context}

================================
ثالثًا: المعرفة الزراعية المسترجعة من RAG
================================

{knowledge_context}

================================
تعليمات الإجابة
================================

- أجب باللغة العربية المصرية البسيطة والمفهومة للمزارع.
- استخدم المعرفة الزراعية المسترجعة عند ارتباطها بالسؤال.
- استخدم بيانات الحساسات فقط إذا كانت حديثة وصالحة ومرتبطة بالسؤال.
- لا تعتبر القيمة غير المتاحة مساوية للصفر.
- لا تخترع أي قراءة أو معلومة رقمية.
- لا تعتمد على قراءة قديمة أو غير صالحة.
- فرّق بين قراءة الحساس والاستنتاج الزراعي.
- لا تعتبر قراءة الرطوبة وحدها دليلًا كافيًا على احتياج النبات للري.
- لا تقدم مواعيد ري أو جرعات أسمدة ثابتة دون معلومات كافية.
- لا تشخص الملوحة من EC دون معرفة طريقة القياس ومعايرة الحساس.
- لا تعتبر قراءة NPK وحدها دليلًا قاطعًا على نقص أو زيادة العناصر.
- إذا كانت المعلومات غير كافية، اسأل المزارع عن المعلومات الناقصة.
- لا تدّعِ أن بيانات الاختبار بيانات حقيقية من الروبوت.
- إذا تعارضت المعرفة العامة مع بيانات الحساسات، وضّح الفرق ولا تخمّن.
- قدّم نصيحة عملية وآمنة ومختصرة.
"""

    # 5. Generate answer using Groq
    answer = generate_response(
        message=message,
        context=context
    )

    return answer.strip()
