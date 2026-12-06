# M10 Scoring Model - build from the REPO ROOT:  docker build -f services/scorer/Dockerfile -t scorer:$TAG .
# The model is NOT in git: it is downloaded at build time from the GitHub Release (no runtime internet egress).
FROM python:3.12.8-slim AS build
WORKDIR /build
COPY libs/common ./common
COPY services/scorer/requirements.txt .
RUN pip install --no-cache-dir --prefix=/install ./common -r requirements.txt \
 && pip install --no-cache-dir --prefix=/install llama-cpp-python==0.3.16 \
      --only-binary=llama-cpp-python --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu
ARG MODEL_URL=https://github.com/hussainali-code/Idea_Generator_Multi-Agent_RAG/releases/download/scorer-v1/scorer-q4_k_m.gguf
RUN mkdir -p /models && if [ -n "$MODEL_URL" ]; then \
      python -c "import sys,urllib.request; urllib.request.urlretrieve(sys.argv[1], '/models/scorer.gguf')" "$MODEL_URL"; fi

FROM python:3.12.8-slim
RUN apt-get update && apt-get -y upgrade && apt-get install -y --no-install-recommends libgomp1 \
 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 10001 app
WORKDIR /app
COPY --from=build /install /usr/local
COPY --from=build /models /models
COPY services/scorer/src ./src
ENV MODEL_PATH=/models/scorer.gguf
USER 10001
EXPOSE 8000
CMD ["uvicorn", "--factory", "src.main:build", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
