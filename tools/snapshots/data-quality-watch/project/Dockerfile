FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY dqwatch ./dqwatch
COPY sql ./sql
COPY checks.yaml .
CMD ["python", "-m", "dqwatch.main"]
