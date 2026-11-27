# Stage 1: Build React/Vite frontend
FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Serve API + built frontend from FastAPI on port 3000
FROM python:3.12-slim
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./backend/
COPY --from=frontend-build /app/frontend/dist ./static

EXPOSE 3000
ENV PORT=3000
ENV DATABASE_PATH=/app/data/vanierp.db

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "3000"]
