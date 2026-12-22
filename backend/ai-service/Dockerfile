FROM python:3.10-slim

WORKDIR /app
RUN apt-get update && apt-get install -y \
    libgl1 libglib2.0-0 libsm6 libxext6 libxrender-dev build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Download antelopev2 into the flat layout InsightFace needs. We do this
# manually because the official zip nests its files, which breaks the
# library's auto-download (assert 'detection' in self.models).
RUN python download_models.py

# Verify the model actually loads — fail the build early if it doesn't.
RUN python -c "from insightface.app import FaceAnalysis; \
    app = FaceAnalysis(name='antelopev2', root='./models', \
    providers=['CPUExecutionProvider']); \
    app.prepare(ctx_id=0, det_size=(640, 640)); print('antelopev2 OK')"

# Everything the service needs is baked in: the runtime user only reads
RUN useradd --create-home --uid 1000 app
USER app

EXPOSE 8001
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001"]
