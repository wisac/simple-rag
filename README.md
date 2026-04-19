# Simple RAG API

This project is a NestJS + PostgreSQL (pgvector) backend for a Question and
Answer Retrieval-Augmented Generation workflow.

It supports:

- Text knowledge ingestion (chunk + embed + store)
- File knowledge ingestion (store original file, split, transcribe, embed, store)
- Semantic search over stored chunks
- Answer generation with retrieved context

## Tech stack

- NestJS 11
- TypeORM
- PostgreSQL + pgvector
- Gemini APIs via `@google/genai`
- ffmpeg/ffprobe (via static binaries) for media splitting
- pdf-lib for PDF page splitting

## Project structure (high level)

- `src/app.controller.ts`: HTTP endpoints
- `src/app.service.ts`: application orchestration
- `src/services/chunking`: text chunking
- `src/services/embedding`: embedding generation + vector normalization
- `src/services/retrieval`: vector search strategies
- `src/services/file-loading/file-splitter.service.ts`: file splitting
- `src/services/file-loading/file-transcription.service.ts`: media/PDF transcription
- `src/services/file-storage/file-storage.service.ts`: local disk storage
- `src/database`: entities + migrations

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Create `.env` (or `.env.local`) with at least:

```env
APP_NAME=Simple RAG
NODE_ENV=development
PORT=4000

GEMINI_API_KEY=your_api_key

DB_HOST=localhost
DB_PORT=5435
DB_USERNAME=isaac
DB_PASSWORD=isaac
DB_NAME=simple_rag
DB_SYNCHRONIZE=false
DB_LOGGING=false
```

### 3. Start PostgreSQL (pgvector)

```bash
docker compose up -d
```

Default compose service exposes Postgres on `localhost:5435`.

### 4. Run migrations

```bash
npm run migration:run
```

### 5. Start the API

```bash
npm run start:dev
```

Health check:

```bash
curl http://localhost:4000/
```

## NPM scripts

- `npm run start:dev`: run with watch
- `npm run build`: build project
- `npm run migration:run`: run DB migrations
- `npm run migration:revert`: revert last migration
- `npm run migration:create --name=Name`
- `npm run migration:generate --name=Name`
- `npm run test`, `npm run test:e2e`, `npm run test:cov`

## API endpoints

### `GET /`

Returns `OK`.

### `POST /add-text-knowledge`

Adds text knowledge, chunks it, embeds with `RETRIEVAL_DOCUMENT`, and stores
chunks in DB.

Request body:

```json
{
  "text": "Your source text here"
}
```

Constraints:

- `text` required
- max length `10000`

### `POST /add-file-knowledge`

Multipart upload with field name `file`.

Supported MIME types:

- `application/pdf`
- `audio/mpeg`
- `audio/wav`
- `audio/x-wav`
- `video/mp4`
- `video/quicktime`

Max upload size: `10 MB`.

Pipeline:

1. Save original file to local storage (`storage/` grouped by file type)
2. Split file into chunks by type constraints
3. Transcribe each split chunk
4. Embed transcriptions as text with `RETRIEVAL_DOCUMENT`
5. Save chunk content + embedding in DB with `sourceType: file`

### `POST /search`

Semantic search on stored chunks.

Request body:

```json
{
  "text": "query text",
  "limit": 5
}
```

Notes:

- Current app flow uses `searchMethod: "cosine"`
- Query embeddings use `QUESTION_ANSWERING`

### `POST /ask`

Retrieves relevant chunks and sends context + question to Gemini for final
answer generation.

Request body:

```json
{
  "question": "When was Rosaanova founded?",
  "contextLimit": 5,
  "systemPrompt": "optional custom system instruction"
}
```

## File splitting constraints

Implemented in `file-splitter.service.ts`.

### PDF

- Split by page
- One page per chunk

### Audio

- Supported: MP3, WAV
- Chunk duration: max `80s` per chunk

### Video

- Supported container: MP4, MOV
- Supported codecs: H264, H265 (HEVC), AV1, VP9
- Chunk duration: max `120s` per chunk
- Audio track not used during split output (`-an`)
- Frame sampling metadata:
  - duration <= 32s: 1 fps
  - duration > 32s: uniform sampling up to 32 frames

## Embeddings and retrieval notes

- Embedding dimensionality is set to `1536`
- Vectors are L2-normalized before persistence/use
- Keep query and corpus vectors in compatible space:
  - corpus: `RETRIEVAL_DOCUMENT`
  - query: `QUESTION_ANSWERING`
- Retrieval uses pgvector cosine distance (`<=>`) and maps score as
  `1 - distance`
- For ivfflat, probes are raised during search to improve recall on small data

## Local file storage

Original uploaded files are stored under:

- `storage/images`
- `storage/docs`
- `storage/videos`
- `storage/audios`

The service supports retrieval by:

- group + filename
- relative path

## Troubleshooting

### Search returns irrelevant chunks

- Ensure data was ingested after the latest embedding strategy updates.
- If embeddings were generated with older logic/model-space combinations,
  re-ingest the dataset.
- With very small corpora, ivfflat index settings can affect recall.

### File ingestion errors

- Confirm file MIME type is supported
- Confirm file is within 10 MB limit
- Ensure `GEMINI_API_KEY` is valid

