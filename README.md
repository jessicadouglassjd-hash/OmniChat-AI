# OmniChat AI

Hybrid AI chat starter: React + TypeScript frontend, Python + FastAPI API, and Ollama for local or server-hosted model inference.

## Requirements
- Node.js 20+
- Python 3.11+
- Ollama installed and running
- At least one model downloaded in Ollama

## 1. Start Ollama
Install Ollama from https://ollama.com, then run:

```bash
ollama pull llama3.2
```

Ollama normally starts as a background service. If it is not running, start it with `ollama serve`.

## 2. Start the Python API
Open a terminal in `backend/`:

```bash
python -m venv .venv
```

Windows PowerShell:
```powershell
.venv\Scripts\Activate.ps1
```

macOS/Linux:
```bash
source .venv/bin/activate
```

Then:
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API health: http://localhost:8000/health  
Interactive API docs: http://localhost:8000/docs

## 3. Start the frontend
Open another terminal in `frontend/`:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

## Configuration
Copy `backend/.env.example` to `backend/.env` and adjust values if needed. Copy `frontend/.env.example` to `frontend/.env.local` if the API is not at `http://localhost:8000`.

## Production architecture
Build the frontend with `npm run build` and serve `frontend/dist` using Nginx or another static web server. Run FastAPI as a separate protected service behind a reverse proxy. Keep Ollama private on the server's internal network; do not expose port 11434 directly to the public internet.

This starter intentionally does not include authentication, persistent chat history, rate limiting, or multi-user isolation. Add those before exposing it to public users.
