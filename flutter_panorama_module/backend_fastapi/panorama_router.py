"""
Mobile-only FastAPI router for TombFinder 360-degree panorama sync.
No web UI routes are exposed here.
"""

from io import BytesIO
import os
import uuid
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from PIL import Image
from pydantic import BaseModel

router = APIRouter(prefix="/api/v1/mobile/panoramas", tags=["mobile-panoramas"])

PANORAMA_STORAGE_DIR = os.getenv("PANORAMA_STORAGE_DIR", "./storage/panoramas")
MAX_WIDTH = 4096
MAX_HEIGHT = 2048

MYSQL_DDL = """
CREATE TABLE IF NOT EXISTS cemetery_panoramas (
    id VARCHAR(64) PRIMARY KEY,
    cemetery_id VARCHAR(64) NOT NULL,
    section_name VARCHAR(128) NOT NULL,
    file_path VARCHAR(512) NOT NULL,
    location POINT NOT NULL SRID 4326,
    initial_azimuth_deg DOUBLE NOT NULL DEFAULT 0.0,
    captured_by VARCHAR(128) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    SPATIAL INDEX idx_cemetery_panoramas_location (location)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS panorama_hotspots (
    id VARCHAR(64) PRIMARY KEY,
    panorama_id VARCHAR(64) NOT NULL,
    grave_id VARCHAR(64) NOT NULL,
    longitude_deg DOUBLE NOT NULL,
    latitude_deg DOUBLE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_panorama_grave (panorama_id, grave_id),
    CONSTRAINT fk_hotspot_panorama
        FOREIGN KEY (panorama_id) REFERENCES cemetery_panoramas(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
"""


class HotspotUpsertPayload(BaseModel):
    grave_id: str
    longitude_deg: float
    latitude_deg: float


def get_db_connection():
    """Replace with your project's MySQL 8.0 connection pool/helper."""
    raise NotImplementedError("Wire get_db_connection() to your MySQL 8.0 pool.")


@router.post("/upload")
async def upload_panorama(
    cemetery_id: str = Form(...),
    section_name: str = Form(...),
    lat: float = Form(...),
    lon: float = Form(...),
    initial_azimuth_deg: float = Form(0.0),
    captured_by: str | None = Form(None),
    file: UploadFile = File(...),
):
    raw_bytes = await file.read()
    try:
        img = Image.open(BytesIO(raw_bytes)).convert("RGB")
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid image file.") from exc

    width, height = img.size
    if height <= 0:
        raise HTTPException(status_code=400, detail="Invalid image dimensions.")

    aspect_ratio = width / height
    if aspect_ratio < 1.95 or aspect_ratio > 2.05:
        raise HTTPException(
            status_code=422,
            detail=f"Expected 2:1 equirectangular aspect ratio (got {aspect_ratio:.2f}).",
        )

    if width > MAX_WIDTH or height > MAX_HEIGHT:
        img = img.resize((MAX_WIDTH, MAX_HEIGHT), Image.Resampling.LANCZOS)

    os.makedirs(PANORAMA_STORAGE_DIR, exist_ok=True)
    panorama_id = str(uuid.uuid4())
    rel_path = f"{panorama_id}.webp"
    abs_path = os.path.join(PANORAMA_STORAGE_DIR, rel_path)
    img.save(abs_path, format="WEBP", quality=82, method=6)

    conn = get_db_connection()
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO cemetery_panoramas
                (id, cemetery_id, section_name, file_path, location, initial_azimuth_deg, captured_by)
            VALUES
                (%s, %s, %s, %s, ST_SRID(POINT(%s, %s), 4326), %s, %s)
            """,
            (
                panorama_id,
                cemetery_id,
                section_name,
                abs_path,
                lon,
                lat,
                initial_azimuth_deg,
                captured_by,
            ),
        )
    conn.commit()

    return {
        "panorama_id": panorama_id,
        "cemetery_id": cemetery_id,
        "section_name": section_name,
        "file_path": abs_path,
        "initial_azimuth_deg": initial_azimuth_deg,
    }


@router.get("/nearest")
def get_nearest_panorama(
    lat: float = Query(...),
    lon: float = Query(...),
):
    conn = get_db_connection()
    with conn.cursor(dictionary=True) as cur:
        cur.execute(
            """
            SELECT
                id AS panorama_id,
                cemetery_id,
                section_name,
                file_path,
                initial_azimuth_deg,
                ST_Distance_Sphere(location, ST_SRID(POINT(%s, %s), 4326)) AS distance_m
            FROM cemetery_panoramas
            ORDER BY distance_m ASC
            LIMIT 1
            """,
            (lon, lat),
        )
        pano = cur.fetchone()
        if not pano:
            raise HTTPException(status_code=404, detail="No panoramas found.")

        cur.execute(
            """
            SELECT grave_id, longitude_deg, latitude_deg
            FROM panorama_hotspots
            WHERE panorama_id = %s
            """,
            (pano["panorama_id"],),
        )
        pano["hotspots"] = cur.fetchall()

    return pano


@router.post("/{panorama_id}/hotspots")
def upsert_hotspot(panorama_id: str, payload: HotspotUpsertPayload):
    hotspot_id = str(uuid.uuid4())
    conn = get_db_connection()
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO panorama_hotspots (id, panorama_id, grave_id, longitude_deg, latitude_deg)
            VALUES (%s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
                longitude_deg = VALUES(longitude_deg),
                latitude_deg = VALUES(latitude_deg)
            """,
            (
                hotspot_id,
                panorama_id,
                payload.grave_id,
                payload.longitude_deg,
                payload.latitude_deg,
            ),
        )
    conn.commit()
    return {
        "status": "ok",
        "panorama_id": panorama_id,
        "grave_id": payload.grave_id,
        "longitude_deg": payload.longitude_deg,
        "latitude_deg": payload.latitude_deg,
    }
