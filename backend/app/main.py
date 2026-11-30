from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import Base, engine

from app.api.routes import router
from app.api.realtime import router as realtime_router
from app.api.ai import router as ai_router

# Import models before create_all
import app.models  # noqa: F401


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
)


# --------------------------------------------------
# CORS
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# Database
# --------------------------------------------------

Base.metadata.create_all(bind=engine)


# --------------------------------------------------
# Upload directory
# --------------------------------------------------

Path(settings.UPLOAD_DIR).mkdir(
    parents=True,
    exist_ok=True,
)


# --------------------------------------------------
# API Routers
# --------------------------------------------------

app.include_router(
    router,
    prefix="/api",
)

app.include_router(
    realtime_router,
    prefix="/api",
)

app.include_router(
    ai_router,
    prefix="/api",
)


# --------------------------------------------------
# Root
# --------------------------------------------------

@app.get("/")
def root():
    return {
        "message": "AI Mock Interview Platform API",
        "status": "running",
    }


# --------------------------------------------------
# Health Check
# --------------------------------------------------

@app.get("/api/health")
def health():
    return {
        "status": "ok",
    }