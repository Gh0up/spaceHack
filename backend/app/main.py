from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.routers import auth as auth_router
from app.routers import users as users_router
from app.routers import cards as cards_router
from app.routers import comments as comments_router
from app.routers import friends as friends_router
from app.routers import likes as likes_router
from app.routers.posts import router as posts_router, feed_router

app = FastAPI(title=settings.app_name, debug=settings.debug)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

upload_path = Path(settings.upload_dir)
upload_path.mkdir(parents=True, exist_ok=True)
app.mount(settings.upload_url_prefix, StaticFiles(directory=str(upload_path)), name="uploads")

app.include_router(auth_router.router, prefix=settings.api_v1_prefix)
app.include_router(users_router.router, prefix=settings.api_v1_prefix)
app.include_router(posts_router, prefix=settings.api_v1_prefix)
app.include_router(feed_router, prefix=settings.api_v1_prefix)
app.include_router(likes_router.router, prefix=settings.api_v1_prefix)
app.include_router(comments_router.router, prefix=settings.api_v1_prefix)
app.include_router(friends_router.router, prefix=settings.api_v1_prefix)
app.include_router(cards_router.router, prefix=settings.api_v1_prefix)

@app.get("/health", tags=["system"])
async def health() -> dict:
    return {"status": "ok"}