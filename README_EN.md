# CloudFlow

[![CI](https://github.com/XiaoMa-77/cloudflow/actions/workflows/ci.yml/badge.svg)](https://github.com/XiaoMa-77/cloudflow/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/XiaoMa-77/cloudflow)](https://github.com/XiaoMa-77/cloudflow/releases)
[![Vue 3 + Flask](https://img.shields.io/badge/Stack-Vue%203%20%2B%20Flask-42b883)](DESIGN.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

[中文](README.md) · [English](README_EN.md) · [Mobile UI](docs/images/files-mobile.png) · [Architecture & Design](DESIGN.md) · [Changelog](CHANGELOG.md)

**Self-hosted private cloud drive with SHA-256 instant deduplication, resumable chunked uploads, content-addressable blob storage, and optional multimodal AI analysis & semantic RAG Q&A (Vue 3 + Flask).**

![CloudFlow file manager, search, and upload view with local demo data](docs/images/files.png)

## Architecture

```mermaid
flowchart LR
    subgraph FE ["Frontend · Vue 3 SPA"]
        UI["Files / Smart Search<br/>AI Analysis / Password Vault"]
    end

    subgraph BE ["Backend · Flask"]
        API["REST API"]
        UPLOAD["Instant Upload / Chunk Merge"]
        RAG["RAG Pipeline<br/>Chunk -> Embed -> Top-K"]
        WORKER["Async AI Worker Queue"]
        SEC["PBKDF2 Password Hash<br/>Fernet Vault Encryption"]
    end

    subgraph STORE ["Storage"]
        DB[("SQLite / SQLAlchemy")]
        BLOB[("Content-Addressable Blobs<br/>blobs/&lt;hash&gt;")]
    end

    subgraph AI ["Optional AI Services"]
        KIMI["Kimi kimi-k2.6<br/>Chat + Vision"]
        EMB["MiniMax embo-01 /<br/>OpenAI-Compatible / Local Fallback"]
    end

    UI --> API
    API --> UPLOAD --> BLOB
    API --> RAG
    API --> SEC
    WORKER --> KIMI
    RAG --> EMB
    RAG --> KIMI
    API --> DB
    RAG --> DB
```

## Key Features

- **Resumable Chunked Uploads & Instant Deduplication**: Computes client-side SHA-256 (`contentHash`); matching blobs complete instantly without re-uploading. Large files upload in 4 MB chunks with automatic retry, resume, and server-side SHA-256 verification.
- **Content-Addressable Storage (CAS)**: Stores deduplicated blobs under `blobs/<prefix>/<sha256>` with reference counting across users and safe recycle-bin cleanup.
- **Semantic Search & RAG Q&A**: Automatically chunks analyzed documents (700 chars / 80 overlap), indexes via MiniMax `embo-01`, any OpenAI-compatible embeddings API, or built-in offline n-gram feature hashing, and answers natural-language queries with file citations.
- **Multimodal AI Analysis**: Asynchronous analysis of `txt/md/docx/csv/xlsx/pdf` into structured reports and image OCR/scene tagging (`jpg/png/gif/webp`).
- **Security & Admin**: `pbkdf2:sha256` password hashing (with transparent migration), Fernet-encrypted password vault, shares, favorites, recycle bin, storage quotas, and audit logs.

<details>
<summary>Login view screenshot</summary>

![CloudFlow login screen](docs/images/login.png)

</details>

## Quick Start

Requires **Python 3.10+** and **Node.js 20.19+ / 22.12+** (to build the frontend).

### 1. Start the Flask Backend

```bash
cd cloudflow/backend
pip install -r requirements.txt
# Optional: create .env for MOONSHOT_API_KEY, EMBEDDING_* and PASSWORD_BOOK_KEY
python app.py
```

Runs on **http://localhost:8080** and seeds local demo accounts (`user` / `123456`, admin `admin` / `123456`). Change default credentials and keys before any production deployment.

### 2. Build the Vue 3 Frontend

```bash
cd cloudflow/admin
npm ci
npm test
npm run build
```

The Flask backend serves the built SPA directly at `http://localhost:8080` (use `npm run dev` for hot reload).

## Core API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Captcha login + PBKDF2 hash verification |
| `POST` | `/api/files/upload/check` | Instant-upload SHA-256 dedup check |
| `POST` | `/api/files/upload/init` | Initialize resumable chunked upload session |
| `POST` | `/api/files/upload/chunk` | Upload chunk (256 KB – 16 MB) |
| `POST` | `/api/files/upload/complete` | Merge chunks with streaming SHA-256 verification |
| `POST` | `/api/ai-analysis/run` | Queue asynchronous document/image analysis |
| `POST` | `/api/ai-search` | Semantic search + optional RAG answer (`withAnswer`) |
| `GET` | `/api/ai-search/status` | Index statistics and embedding provider status |
| `POST` | `/api/ai-search/reindex` | Rebuild all semantic indexes |

## Testing & CI

Backend tests run offline using Flask `test_client` and temporary SQLite/storage directories:

```bash
cd cloudflow/backend
pip install -r requirements.txt pytest
python -m pytest tests -q
```

[GitHub Actions](.github/workflows/ci.yml) verifies Python syntax, backend pytest suite, app route registration, and Vue production builds on every push and PR.

## License

[MIT License](LICENSE) © 2026 XiaoMa-77.
