
import asyncio
import re
import tempfile
from pathlib import Path
from typing import Any

from fastapi import (
    FastAPI,
    File,
    HTTPException,
    Request,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse

from app.voice_chat import voice_chat
from app.speech_to_text import transcribe_audio
from app.streaming import stream_ai_response
from app.soil_analysis import analyze_latest_soil
from app.field_intelligence import analyze_field_cell
from app.field_report import build_field_report
from app.report_store import store_report, get_report


app = FastAPI(title="Sunbula AI Service")


# -------------------------
# CORS
# -------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -------------------------
# Shared helpers
# -------------------------

def validate_context(context: Any) -> dict:
    if context is None:
        return {}

    if not isinstance(context, dict):
        raise HTTPException(
            status_code=400,
            detail="Context must be an object.",
        )

    allowed_fields = (
        "crop",
        "soil_type",
        "growth_stage",
        "irrigation_method",
        "ec_method",
    )

    validated = {}

    for field in allowed_fields:
        value = context.get(field)

        if value is not None and not isinstance(value, str):
            raise HTTPException(
                status_code=400,
                detail=f"Context field '{field}' must be a string.",
            )

        cleaned = value.strip() if isinstance(value, str) else None
        validated[field] = cleaned or None

    return validated


def get_report_context(payload: dict) -> dict:
    return validate_context(payload.get("context", {}))


# -------------------------
# Health check
# -------------------------

@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "Sunbula",
    }


# -------------------------
# Soil Analysis API
# -------------------------

@app.get("/api/soil-analysis")
def api_soil_analysis():
    try:
        return analyze_latest_soil()

    except Exception as error:
        print(f"Soil Analysis API Error: {error}")

        raise HTTPException(
            status_code=502,
            detail="Could not retrieve soil sensor data.",
        )


# -------------------------
# Smart Field Cell Analysis
# -------------------------

@app.post("/api/field-intelligence/analyze")
async def api_field_cell_analysis(data: dict):
    try:
        cell_id = data.get("cell_id")
        readings = data.get("readings", [])

        if not isinstance(cell_id, str) or not cell_id.strip():
            raise HTTPException(
                status_code=400,
                detail="cell_id is required.",
            )

        if not isinstance(readings, list):
            raise HTTPException(
                status_code=400,
                detail="readings must be a list.",
            )

        context = get_report_context(data)

        result = analyze_field_cell(
            cell_id=cell_id.strip(),
            sensor_readings=readings,
            crop=context.get("crop"),
            soil_type=context.get("soil_type"),
            growth_stage=context.get("growth_stage"),
            irrigation_method=context.get("irrigation_method"),
            ec_method=context.get("ec_method"),
        )

        return {
            "success": True,
            "data": result,
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except Exception as error:
        print(f"Field Intelligence Error: {error}")

        raise HTTPException(
            status_code=500,
            detail="Could not analyze field cell.",
        )


# -------------------------
# Generate Full Field Report
# -------------------------

@app.post("/api/field-intelligence/report")
async def create_field_report(request: Request):
    try:
        try:
            payload = await request.json()
        except Exception:
            raise HTTPException(
                status_code=400,
                detail="Request body must contain valid JSON.",
            )

        if not isinstance(payload, dict):
            raise HTTPException(
                status_code=400,
                detail="Invalid request body.",
            )

        field_id = payload.get("field_id", "FIELD_01")
        grid = payload.get("grid", {})

        if not isinstance(field_id, str) or not field_id.strip():
            raise HTTPException(
                status_code=400,
                detail="field_id is required.",
            )

        if not isinstance(grid, dict):
            raise HTTPException(
                status_code=400,
                detail="Grid configuration must be an object.",
            )

        context = get_report_context(payload)

        bounds = grid.get("bounds", {})
        rows = grid.get("rows", 6)
        cols = grid.get("cols", 6)

        if not isinstance(bounds, dict):
            raise HTTPException(
                status_code=400,
                detail="Grid bounds must be an object.",
            )

        if (
            not isinstance(rows, int)
            or isinstance(rows, bool)
            or not isinstance(cols, int)
            or isinstance(cols, bool)
            or rows < 1
            or cols < 1
            or rows > 30
            or cols > 30
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid grid dimensions.",
            )

        report = await asyncio.to_thread(
            build_field_report,
            field_id=field_id.strip(),
            bounds=bounds,
            rows=rows,
            cols=cols,
            crop=context.get("crop"),
            soil_type=context.get("soil_type"),
            growth_stage=context.get("growth_stage"),
            irrigation_method=context.get("irrigation_method"),
            ec_method=context.get("ec_method"),
            limit=10000,
        )

        if not isinstance(report, dict) or report.get("success") is not True:
            raise ValueError("Field report generation failed.")

        report_id = store_report(report)

        return {
            **report,
            "report_id": report_id,
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except Exception as error:
        print(f"[Field Report Error] {error}")

        raise HTTPException(
            status_code=500,
            detail="Could not generate the field report.",
        )


# -------------------------
# Retrieve Stored Field Report
# -------------------------

@app.get("/api/field-intelligence/report/{report_id}")
async def retrieve_field_report(report_id: str):
    report = get_report(report_id)

    if report is None:
        raise HTTPException(
            status_code=404,
            detail="Field report not found or expired.",
        )

    return {
        "success": True,
        "report_id": report_id,
        "report": report,
    }


# -------------------------
# Voice chat API
# -------------------------

@app.post("/api/voice-chat")
async def api_voice_chat(file: UploadFile = File(...)):
    temp_path = None

    try:
        suffix = Path(
            file.filename or "recording.webm"
        ).suffix or ".webm"

        with tempfile.NamedTemporaryFile(
            suffix=suffix,
            delete=False,
        ) as temp_audio:
            temp_path = Path(temp_audio.name)
            temp_audio.write(await file.read())

        result = await voice_chat(str(temp_path))

        audio_path = Path(result["audio_response"])
        audio_id = audio_path.stem

        return {
            "success": True,
            "user_message": result["user_message"],
            "ai_response": result["ai_response"],
            "audio_url": f"/api/voice-chat/audio/{audio_id}",
            "timings": result.get("timings", {}),
        }

    except Exception as error:
        print(f"Voice Chat API Error: {error}")

        raise HTTPException(
            status_code=500,
            detail="Could not process voice message.",
        )

    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink()

        await file.close()


# -------------------------
# Serve generated audio
# -------------------------

@app.get("/api/voice-chat/audio/{audio_id}")
async def get_voice_response(audio_id: str):
    if not re.fullmatch(r"[a-fA-F0-9]{32}", audio_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid audio ID.",
        )

    audio_path = (
        Path(__file__).resolve().parent.parent
        / "generated_audio"
        / f"{audio_id}.mp3"
    )

    if not audio_path.exists():
        raise HTTPException(
            status_code=404,
            detail="Audio file not found.",
        )

    return FileResponse(
        audio_path,
        media_type="audio/mpeg",
        filename=f"{audio_id}.mp3",
    )


# -------------------------
# Voice chat WebSocket
# -------------------------

@app.websocket("/ws/voice-chat")
async def websocket_voice_chat(websocket: WebSocket):
    await websocket.accept()

    temp_path = None

    try:
        report_id = websocket.query_params.get("report_id")
        field_report = get_report(report_id) if report_id else None

        await websocket.send_json({
            "type": "status",
            "message": "connected",
        })

        if report_id and field_report is None:
            await websocket.send_json({
                "type": "status",
                "message": "field_report_unavailable",
            })

        audio_bytes = await websocket.receive_bytes()

        with tempfile.NamedTemporaryFile(
            suffix=".webm",
            delete=False,
        ) as temp_audio:
            temp_path = Path(temp_audio.name)
            temp_audio.write(audio_bytes)

        await websocket.send_json({
            "type": "status",
            "message": "transcribing",
        })

        user_message = await asyncio.to_thread(
            transcribe_audio,
            str(temp_path),
        )

        if not user_message:
            await websocket.send_json({
                "type": "error",
                "message": "Could not recognize speech.",
            })
            return

        await websocket.send_json({
            "type": "transcript",
            "text": user_message,
        })

        await stream_ai_response(
            user_message,
            websocket,
            field_report=field_report,
        )

    except WebSocketDisconnect:
        print("Voice client disconnected.")

    except Exception as error:
        print(f"Voice WebSocket error: {error}")

        try:
            await websocket.send_json({
                "type": "error",
                "message": (
                    "An error occurred while processing voice chat."
                ),
            })
        except Exception:
            pass

    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink()


# -------------------------
# Text chat WebSocket
# -------------------------

@app.websocket("/ws/text-chat")
async def websocket_text_chat(websocket: WebSocket):
    await websocket.accept()

    try:
        report_id = websocket.query_params.get("report_id")
        field_report = get_report(report_id) if report_id else None

        await websocket.send_json({
            "type": "status",
            "message": "connected",
        })

        if report_id and field_report is None:
            await websocket.send_json({
                "type": "status",
                "message": "field_report_unavailable",
            })

        data = await websocket.receive_json()

        if not isinstance(data, dict):
            await websocket.send_json({
                "type": "error",
                "message": "Invalid message format.",
            })
            return

        message = data.get("message", "")

        if not isinstance(message, str):
            await websocket.send_json({
                "type": "error",
                "message": "Message must be text.",
            })
            return

        message = message.strip()

        if not message:
            await websocket.send_json({
                "type": "error",
                "message": "Message cannot be empty.",
            })
            return

        await websocket.send_json({
            "type": "transcript",
            "text": message,
        })

        await stream_ai_response(
            message,
            websocket,
            field_report=field_report,
        )

    except WebSocketDisconnect:
        print("Text client disconnected.")

    except Exception as error:
        print(f"Text WebSocket error: {error}")

        try:
            await websocket.send_json({
                "type": "error",
                "message": (
                    "An error occurred while processing your message."
                ),
            })
        except Exception:
            pass


# -------------------------
# Voice chat web interface
# -------------------------

@app.get("/voice", response_class=HTMLResponse)
async def voice_interface():
    html_path = (
        Path(__file__).resolve().parent.parent
        / "voice.html"
    )

    if not html_path.exists():
        raise HTTPException(
            status_code=404,
            detail="voice.html not found.",
        )

    return FileResponse(
        html_path,
        media_type="text/html",
    )
