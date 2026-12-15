# SECONDS

**Ideas to applications. Faster.**

**SECONDS** is an AI-assisted application development workspace that transforms ideas into applications using autonomous AI coding agents. Users can describe development tasks, generate and modify source code, manage projects, generate documentation, inspect code quality, and export complete projects from a unified workspace.

## What is included

- AI-Powered Application Development: Generate and modify applications using natural-language instructions.

- OpenHands Agent Integration: Autonomous coding workflows powered by the OpenHands SDK and Agent Server.

- Google Gemini Integration: Gemini provides the intelligence behind agent reasoning and AI-powered features.

- React + TypeScript Workspace: Responsive development environment with minimal black-and-white styling.

- Express Backend: Handles API requests, project synchronization, AI integrations, and agent execution.

- Python Bridge: Connects the SECONDS backend with the OpenHands Agent Server.

- Multi-File Code Editing: Create and modify multiple files within a project workspace.

- Project Management: Browser-local project list and source code editor.

- AI Documentation Generator: Generate structured project documentation using Gemini.

- Quality Inspector: Lightweight heuristic-based source code inspection.

- Project Export: Download complete project source code as a ZIP archive.

## Architecture

```text
SECONDS React UI :5180
        |
        v
SECONDS Express API :8788
        |
        +---- Gemini API (documentation / source analysis)
        |
        +---- Python OpenHands SDK bridge
                    |
                    v
             OpenHands Agent Server :8000
                    |
                    v
             Local project workspace
                    |
                    v
             Gemini model (agent reasoning)
```

OpenHands is responsible for the agent loop and tool execution. Gemini supplies the model intelligence. SECONDS owns the product UI, project workflow, documentation and quality features.

## Requirements

- Node.js 20+ (Node 22 recommended)
- Python 3.12+
- `uv` or Python `venv` + `pip`
- A Google Gemini API key
- macOS/Linux for the included shell setup scripts (Windows users can run the equivalent commands manually)

## Quick start

### 1. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set:

```dotenv
GEMINI_API_KEY=your_new_google_ai_studio_key
GEMINI_MODEL=gemini-2.5-flash
PORT=8788
APP_URL=http://localhost:5180

OPENHANDS_URL=http://127.0.0.1:8000
OPENHANDS_API_KEY=replace_with_a_random_secret
OPENHANDS_SECRET_KEY=replace_with_another_random_secret
OPENHANDS_PYTHON=.venv-openhands/bin/python
OPENHANDS_WORKSPACE_ROOT=workspace/projects
OPENHANDS_TIMEOUT_SECONDS=900
OPENHANDS_MAX_ITERATIONS=10
```

Generate two different secrets:

```bash
openssl rand -hex 32
openssl rand -hex 32
```

Paste the first into `OPENHANDS_API_KEY` and the second into `OPENHANDS_SECRET_KEY`. Do not use the same value for both.

If an API key was previously pasted into a chat or committed, revoke it and create a replacement.

### 2. Install Node dependencies

```bash
npm install
```

### 3. Install OpenHands Python packages

```bash
./scripts/setup-openhands.sh
```

The script uses Python 3.12 by default. If your Python 3.12 executable has a different name, pass it:

```bash
./scripts/setup-openhands.sh python3.12
```

### 4. Start OpenHands Agent Server

Open a terminal in the SECONDS project folder:

```bash
npm run openhands:server
```

Keep this terminal running. Check `http://127.0.0.1:8000/health` in your browser. The Agent Server must stay local and must not be exposed publicly.

### 5. Start SECONDS

Open a second terminal in the same project folder:

```bash
npm run dev
```

Open:

- Frontend: http://localhost:5180
- Express API health: http://127.0.0.1:8788/api/health
- OpenHands health: http://127.0.0.1:8000/health
- OpenHands API docs: http://127.0.0.1:8000/docs

For coding tasks, the UI calls `/api/agent/run`. Express snapshots the browser project files into `workspace/projects/<project-id>`, starts the Python bridge, and the bridge creates an OpenHands SDK conversation against the Agent Server. The agent's resulting workspace files are returned to the UI.

## Important local-development safety boundary

This integration is a **local founder-development setup**, not a multi-tenant production sandbox.

The Agent Server can execute terminal commands and access files available to its process. The included script binds it to `127.0.0.1`, but the local workspace is not a hardened container boundary. Only run it with projects and prompts you trust. Do not expose port 8000 or the Node API to the public internet. Do not use this configuration for arbitrary customer code.

Before allowing external users, move each project into a dedicated disposable Docker/Kubernetes workspace with CPU, memory, disk, network and time limits; enforce ownership and authentication; use a private Agent Server network; add audit logs, rate limits, secret isolation and abuse controls. A prompt telling an agent to stay in a directory is not a security boundary.


## Useful commands

```bash
npm run check
npm run build
```

See [FOUNDER_SETUP.md](./FOUNDER_SETUP.md) and [OPENHANDS_SETUP.md](./OPENHANDS_SETUP.md) for more detail.
