# OpenHands integration notes

## Why both OpenHands and Gemini are present

- Gemini is the LLM: it reasons, plans, writes code and interprets tool results.
- OpenHands is the software-agent runtime: it manages the conversation loop and tools for inspecting/editing files and running commands.
- SECONDS is the customer-facing product.

The customer does not select a model and does not see internal provider configuration.

## Components

1. `server/index.js` validates the request, writes the browser's current project snapshot into a project-specific local workspace, and launches the Python bridge.
2. `server/openhands/run_agent.py` creates an OpenHands SDK `LLM`, default agent, remote `Workspace`, and `Conversation`.
3. The SDK connects to the local Agent Server using `OPENHANDS_URL` and `OPENHANDS_API_KEY`.
4. The Agent Server executes the tools against the `working_dir` supplied by the bridge.
5. The Express API reads the resulting project files and returns them to the browser.

## Model naming

The bridge reads the same `GEMINI_MODEL` value used by the SECONDS documentation endpoint and adds the LiteLLM `gemini/` provider prefix internally. Configure the model only once in `.env`. Confirm that the selected model is currently available to your Google AI Studio key.

## Local server security

The start script sets:

- `OH_SESSION_API_KEYS_0` from `OPENHANDS_API_KEY`
- `OH_SECRET_KEY` from `OPENHANDS_SECRET_KEY`
- `DO_NOT_TRACK=1`
- bind address `127.0.0.1`

OpenHands documents `X-Session-API-Key` authentication for protected Agent Server APIs and recommends keeping the server local or behind a private network/TLS boundary. Never run an unauthenticated Agent Server on a public interface.

## Troubleshooting

### `ModuleNotFoundError: openhands`

Run:

```bash
source .venv-openhands/bin/activate
pip install -r requirements-openhands.txt
```

Then ensure `.env` contains:

```dotenv
OPENHANDS_PYTHON=.venv-openhands/bin/python
```

### Agent Server returns 401

Make sure the same `OPENHANDS_API_KEY` value is in `.env` and the Agent Server was started using `npm run openhands:server`. Restart it after changing `.env`.

### Agent Server health works but agent fails

Check the Express terminal output and verify:
- `GEMINI_API_KEY` is valid.
- `GEMINI_MODEL` is set to a model available to your Google AI Studio key; the bridge adds the provider prefix internally.
- The model is available for the API key.
- Python dependencies installed successfully.
- The project workspace exists under `workspace/projects/`.

### Port 8000 is already in use

Stop the other service or change `--port` in `scripts/start-openhands.sh` and update `OPENHANDS_URL` in `.env` to match.

## Production migration checklist

Do not deploy this local workspace design as a public code execution service. Before production:

- Use a disposable Docker/Kubernetes workspace per project/task.
- Run agent workers with non-root users and minimal filesystem mounts.
- Apply CPU, memory, disk, process-count and wall-clock limits.
- Restrict outbound network access and block cloud metadata endpoints.
- Never mount the host home directory, SSH keys, cloud credentials or Docker socket into untrusted workspaces.
- Put Agent Server behind a private network and service authentication.
- Add user authentication, ownership checks, quotas, rate limits, audit trails and cancellation.
- Persist project files in private object storage / database with owner-scoped access.
- Add a real build-and-preview service with a separate origin and sandboxed iframe.
