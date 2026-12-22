FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && groupadd -g 1100 commons && useradd -u 1100 -g commons -M commons
COPY --chown=commons:commons . .
RUN mkdir -p /app/.private/media /app/staticfiles && chown -R commons:commons /app/.private /app/staticfiles
USER commons
RUN SECRET_KEY="$(python -c 'from secrets import token_urlsafe; print(token_urlsafe(64))')" python manage.py collectstatic --noinput && python -m ingestion.wikidata audit
EXPOSE 8000
CMD ["gunicorn","--no-control-socket","--bind=0.0.0.0:8000","--workers=1","--threads=4","--timeout=60","catalog.wsgi:application"]
