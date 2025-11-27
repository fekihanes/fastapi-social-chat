from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from config import Config
from sqlalchemy import create_engine, text
from fastapi.staticfiles import StaticFiles
from pathlib import Path


# Ensure the database exists before importing modules that create tables
BASE_DB_URL =Config.SQLALCHEMY_DATABASE_URI.rsplit("/", 1)[0]
DATABASE_NAME = Config.SQLALCHEMY_DATABASE_URI.rsplit("/", 1)[1]
try:
    _tmp_engine = create_engine(BASE_DB_URL)
    with _tmp_engine.connect() as _conn:
        _conn = _conn.execution_options(isolation_level="AUTOCOMMIT")
        _conn.execute(text(f"CREATE DATABASE IF NOT EXISTS {DATABASE_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"))
finally:
    try:
        _tmp_engine.dispose()
    except Exception:
        pass

from app.routes.user_routes import user_router
from app.routes.auth_routes import auth_router
from app.routes.posts_router import posts_router
from app.routes.comments_router import comments_router
from websocket_routes import ws_router

app = FastAPI()

# CORS: allow browser preflight requests (OPTIONS) during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routes
app.include_router(user_router)
app.include_router(auth_router)
app.include_router(posts_router)
app.include_router(comments_router)
app.include_router(ws_router)


static_dir = Path(__file__).parent / "app" / "static"
# Ensure the static directory exists so StaticFiles can mount it reliably
static_dir.mkdir(parents=True, exist_ok=True)
app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


@app.get("/")
def read_root():
    return RedirectResponse(url="/static/view/index.html")
@app.get("/favicon.ico")
def favicon():
    return Response(status_code=204)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=5000, reload=True)
