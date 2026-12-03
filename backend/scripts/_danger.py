"""Guard for scripts that delete data in a real database.

A destructive script calls `confirm_destructive(...)` before it touches
anything. It proceeds only when:

* APP_ENV is not production, and
* the caller passes `--confirm <project-ref>`, where `<project-ref>` is the
  Supabase project id (the subdomain of SUPABASE_URL). Typing the id makes it
  impossible to wipe the wrong project by running the wrong terminal command.

Nothing here prints a secret.
"""

from __future__ import annotations

import argparse
import os
import sys
from urllib.parse import urlparse


def project_ref(supabase_url: str) -> str:
    host = urlparse(supabase_url or "").hostname or ""
    return host.split(".")[0] if host else ""


def confirm_destructive(action: str, argv: list[str] | None = None) -> None:
    """Exit unless the operator explicitly confirmed `action` for this project."""
    parser = argparse.ArgumentParser(description=action)
    parser.add_argument(
        "--confirm",
        metavar="PROJECT_REF",
        help="The Supabase project id (subdomain of SUPABASE_URL) this run may delete from.",
    )
    args, _ = parser.parse_known_args(argv)

    if os.environ.get("APP_ENV", "").strip().lower() in ("production", "prod", "live"):
        sys.exit(f"Refusing: '{action}' never runs with APP_ENV=production.")

    expected = project_ref(os.environ.get("SUPABASE_URL", ""))
    if not expected:
        sys.exit("Refusing: SUPABASE_URL is not set, so the target project is unknown.")
    if args.confirm != expected:
        sys.exit(
            f"This will {action} in Supabase project '{expected}'.\n"
            f"Nothing was changed. To proceed, run again with: --confirm {expected}"
        )
