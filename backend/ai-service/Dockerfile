FROM python:3.10-slim

WORKDIR /app
RUN apt-get update && apt-get install -y \
    libgl1 libglib2.0-0 libsm6 libxext6 libxrender-dev build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Pre-download the InsightFace model the app actually uses (antelopev2) at
# build time, so the first request is fast and the container needs no network.
RUN python -c "from insightface.app import FaceAnalysis; \
    app = FaceAnalysis(name='antelopev2', root='./models', \
    providers=['CPUExecutionProvider']); app.prepare(ctx_id=0, det_size=(640, 640))"

EXPOSE 8001
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001"]
