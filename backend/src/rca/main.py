import logging

from fastapi import FastAPI

from rca import __version__
from rca.api import routes_health, routes_incidents
from rca.config import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(level=settings.log_level)
    app = FastAPI(title="RCA Agent", version=__version__)
    app.include_router(routes_health.router)
    app.include_router(routes_incidents.router)
    return app


app = create_app()
