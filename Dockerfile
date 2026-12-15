FROM node:20-slim AS fe
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci || npm install
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY graphpatch_v2/requirements-web.txt graphpatch_v2/requirements-web.txt
RUN pip install --no-cache-dir -r graphpatch_v2/requirements-web.txt
COPY graphpatch_v2/ graphpatch_v2/
COPY --from=fe /app/frontend/dist frontend/dist
ENV GP_HOST=0.0.0.0
CMD ["python", "-m", "graphpatch_v2.server", "--no-browser"]