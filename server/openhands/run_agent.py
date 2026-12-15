"""
SECONDS -> OpenHands SDK bridge.

Receives one JSON object on stdin and runs a Gemini-backed OpenHands agent
against a workspace owned by the local Agent Server.
"""
from __future__ import annotations
import json
import os
import sys
from pathlib import Path

def emit(payload: dict) -> None:
    sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\n")
    sys.stdout.flush()

def main() -> int:
    try:
        request = json.load(sys.stdin)
        working_dir = str(request["working_dir"])
        prompt = str(request["prompt"]).strip()
        mode = str(request.get("mode", "build"))
        if not prompt:
            raise ValueError("A non-empty prompt is required.")

        server_url = os.environ.get("OPENHANDS_URL", "http://127.0.0.1:8000").rstrip("/")
        server_key = os.environ.get("OPENHANDS_API_KEY", "")
        gemini_key = os.environ.get("GEMINI_API_KEY", "")
        model_name = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
        model = model_name if model_name.startswith("gemini/") else f"gemini/{model_name}"
        timeout = int(os.environ.get("OPENHANDS_TIMEOUT_SECONDS", "900"))
        max_iterations = int(os.environ.get("OPENHANDS_MAX_ITERATIONS", "10"))

        if not server_key:
            raise RuntimeError("OPENHANDS_API_KEY is missing. Configure it in .env.")
        if not gemini_key:
            raise RuntimeError("GEMINI_API_KEY is missing. Configure it in .env.")
        if not Path(working_dir).is_dir():
            raise RuntimeError(f"Project workspace does not exist: {working_dir}")

        from pydantic import SecretStr
        from openhands.sdk import Conversation, LLM, Workspace
        from openhands.tools.preset.default import get_default_agent

        llm = LLM(model=model, api_key=SecretStr(gemini_key))
        agent = get_default_agent(llm=llm, cli_mode=True)
        workspace = Workspace(host=server_url, api_key=server_key, working_dir=working_dir)

        guardrails = (
            "You are the SECONDS autonomous software engineering agent. Work only inside "
            "the current project workspace. Inspect existing files before changing them. "
            "Plan briefly, then implement the request across all necessary files. Preserve "
            "existing conventions and avoid unrelated rewrites. Use terminal checks when "
            "appropriate and fix errors you introduce. Do not claim tests passed unless "
            "you actually ran them. Never expose secrets or access unrelated host files. "
            "For explain mode, inspect and explain without modifying files. For fix mode, "
            "prioritize the reported issue and minimize unrelated changes. End with a concise "
            "summary and disclose checks that could not be run."
        )
        task = f"{guardrails}\n\nMODE: {mode.upper()}\nUSER REQUEST:\n{prompt}"
        conversation = Conversation(
            agent=agent,
            workspace=workspace,
            max_iteration_per_run=max_iterations,
        )
        conversation.send_message(task)
        conversation.run(timeout=timeout)

        try:
            event_count = len(conversation.state.events)
        except Exception:
            event_count = 0
        try:
            conversation.close()
        except Exception:
            pass
        emit({"ok": True, "message": "SECONDS completed your request.", "eventCount": event_count})
        return 0
    except Exception as exc:
        emit({
            "ok": False,
            "error": str(exc),
            "hint": "Check OpenHands Agent Server, Python dependencies, Gemini API key and model configuration."
        })
        return 1

if __name__ == "__main__":
    raise SystemExit(main())
