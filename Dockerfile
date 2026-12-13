FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /srv/cyber-awareness-lab

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && addgroup --system appgroup \
    && adduser --system --ingroup appgroup appuser

COPY app ./app
COPY scripts ./scripts
RUN chown -R appuser:appgroup /srv/cyber-awareness-lab

USER appuser

EXPOSE 8000

# Bind $PORT when provided (Render sets PORT, default 10000); falls back to
# 8000 for local Docker/Compose runs where PORT is unset.
CMD ["sh", "-c", "gunicorn --bind 0.0.0.0:${PORT:-8000} --workers 2 --threads 4 --access-logfile - 'app:create_app()'"]
