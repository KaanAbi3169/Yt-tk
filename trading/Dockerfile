FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN useradd --create-home --uid 10001 ats
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=ats:ats . .
USER ats
HEALTHCHECK --interval=60s --timeout=5s --retries=3 CMD python -m ats.cli status > /dev/null || exit 1
CMD ["python", "-m", "ats.cli", "run"]
