from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from database import engine, Base, ensure_schema
from routers import auth, users, availability, crews, stats, work_sites
import seed


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await ensure_schema()
    await seed.seed_db()
    yield


app = FastAPI(
    title="CarPool Manager API",
    description="Gestione equipaggi car-sharing intelligente",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(users.router, prefix="/api/users", tags=["users"])
app.include_router(availability.router, prefix="/api/availability", tags=["availability"])
app.include_router(crews.router, prefix="/api/crews", tags=["crews"])
app.include_router(stats.router, prefix="/api/stats", tags=["stats"])
app.include_router(work_sites.router, prefix="/api/work-sites", tags=["work-sites"])


@app.get("/api/health")
async def health():
    return {"status": "ok", "version": "1.0.0"}
