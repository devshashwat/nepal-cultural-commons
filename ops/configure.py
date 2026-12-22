"""Generate secrets once without printing them or replacing an existing configuration."""

from pathlib import Path
from secrets import token_urlsafe

root = Path(__file__).resolve().parent.parent
file = root / ".env"
contents = (root / ".env.example").read_text()
for key in ("POSTGRES_PASSWORD", "WEB_DB_PASSWORD", "SECRET_KEY"):
    contents = contents.replace(f"\n{key}=\n", f"\n{key}={token_urlsafe(64)}\n")
with file.open("x") as config:
    file.chmod(0o600)
    config.write(contents)
