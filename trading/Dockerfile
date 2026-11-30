# Variante B: Container. Build: docker compose build   Start: docker compose up -d
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN useradd --create-home --uid 10001 ats
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=ats:ats ats ./ats
COPY --chown=ats:ats configs ./configs
COPY --chown=ats:ats .claude ./.claude
COPY --chown=ats:ats scripts ./scripts
RUN mkdir -p /app/data /app/reports && chown -R ats:ats /app/data /app/reports
USER ats
HEALTHCHECK --interval=60s --timeout=10s --start-period=60s --retries=3 CMD ["python", "-m", "ats.cli", "health"]
CMD ["python", "-m", "ats.cli", "run", "--log-file", "data/logs/engine.log"]
