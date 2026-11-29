# Wayfar API. Build from the repo root (it needs data/ for the visa rules):
#   docker build -f backend/Dockerfile -t wayfar-backend .
FROM python:3.14-slim-bookworm AS build
COPY --from=ghcr.io/astral-sh/uv:0.9.5 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /srv/backend
# dependencies first, so code changes don't reinstall them
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend/ ./
RUN uv sync --frozen --no-dev

FROM python:3.14-slim-bookworm
# the commit the image is built from: error reports say which version failed
ARG APP_RELEASE=""
ENV PATH="/srv/backend/.venv/bin:$PATH" PYTHONUNBUFFERED=1 ENV=prod APP_RELEASE=$APP_RELEASE
RUN useradd --system --uid 10001 --home /srv wayfar
WORKDIR /srv/backend
COPY --from=build --chown=wayfar /srv/backend /srv/backend
# the visa rules (imported into the database on every start); the 18 GB places file is not
# baked in: mount it at /srv/data/places.sqlite if you use it (else MapTiler answers)
COPY --chown=wayfar data/wayfar-visa.json data/wayfar-visa.sqlite /srv/data/
USER wayfar
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4)"
ENTRYPOINT ["/srv/backend/docker-entrypoint.sh"]
