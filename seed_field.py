import json
import math
import random
import urllib.request

URL = "http://localhost:5000/api/sensors"

# مركز الخريطة التجريبية
CENTER_LAT = 30.5877
CENTER_LNG = 31.5020

# شبكة 6x6، مساحة الخلية 10 أمتار
CELL_OFFSETS = [-25, -15, -5, 5, 15, 25]

random.seed(42)

def coordinates(north_m, east_m):
    lat = CENTER_LAT + north_m / 111320
    lng = CENTER_LNG + east_m / (
        111320 * math.cos(math.radians(CENTER_LAT))
    )
    return round(lat, 7), round(lng, 7)

count = 0

for row, north in enumerate(CELL_OFFSETS, start=1):
    for col, east in enumerate(CELL_OFFSETS, start=1):

        for sample in range(3):
            lat, lng = coordinates(
                north + random.uniform(-1, 1),
                east + random.uniform(-1, 1)
            )

            payload = {
                "device_id": f"DEMO_ROBOT_R{row}_C{col}",
                "field_id": "FIELD_01",
                "soil": {
                    "ph": round(random.uniform(6.2, 7.2), 2),
                    "moisture_pct": round(random.uniform(30, 55), 2),
                    "soil_temp_c": round(random.uniform(23, 30), 2),
                    "ec_us_cm": round(random.uniform(500, 1100), 2),
                    "nitrogen_mg_kg": round(random.uniform(40, 80), 2),
                    "phosphorus_mg_kg": round(random.uniform(20, 45), 2),
                    "potassium_mg_kg": round(random.uniform(100, 180), 2)
                },
                "location": {
                    "lat": lat,
                    "lng": lng,
                    "gps_valid": True,
                    "satellites": 8
                },
                "robot_status": {
                    "battery_pct": 90,
                    "arm_state": "idle"
                }
            }

            request = urllib.request.Request(
                URL,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST"
            )

            with urllib.request.urlopen(request, timeout=10) as response:
                result = json.loads(response.read().decode("utf-8"))

            if not result.get("success", False):
                raise RuntimeError(f"Failed at R{row}-C{col}: {result}")

            count += 1

print(f"Successfully submitted {count} DEMO readings.")
print("Field: FIELD_01")
print("Grid: 6 rows x 6 columns")
print("Samples per cell: 3")
