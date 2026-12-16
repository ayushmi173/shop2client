#!/usr/bin/env bash
# Ensures PASSWORD_ENCRYPTION_KEY / JWT_SECRET_KEY exist in env files,
# without ever printing secret values.
#
# Rules (matching packages/backend/src/common/security/secrets.ts):
#   - If PASSWORD_ENCRYPTION_KEY is missing but a JWT secret exists, copy the
#     JWT secret into it. This preserves the currently-effective key, so
#     existing password hashes keep verifying. NEVER invent a fresh
#     encryption key when users already exist.
#   - If no JWT secret exists at all, generate one strong value and use it
#     for both keys (fresh environment, no existing credentials).
#   - If everything is already set, this is a no-op.
#
# Usage: ./scripts/set-app-secrets.sh [.env .env.production ...]
set -euo pipefail

FILES=("$@")
if [ "${#FILES[@]}" -eq 0 ]; then
  FILES=(.env .env.production)
fi

get_val() { # file key -> value or empty
  grep "^$2=" "$1" 2>/dev/null | head -n1 | cut -d= -f2- || true
}

ensure_newline() {
  if [ -s "$1" ] && [ -n "$(tail -c1 "$1")" ]; then
    printf '\n' >>"$1"
  fi
}

append_kv() { # file key value
  ensure_newline "$1"
  printf '%s=%s\n' "$2" "$3" >>"$1"
}

for file in "${FILES[@]}"; do
  [ -f "$file" ] || { echo "$file: not found, skipped"; continue; }

  enc="$(get_val "$file" PASSWORD_ENCRYPTION_KEY)"
  jwt="$(get_val "$file" JWT_SECRET_KEY)"
  legacy="$(get_val "$file" JWT_SECRET)"

  if [ -z "$jwt" ] && [ -n "$legacy" ]; then
    append_kv "$file" JWT_SECRET_KEY "$legacy"
    jwt="$legacy"
    echo "$file: JWT_SECRET_KEY set from legacy JWT_SECRET"
  fi

  if [ -z "$enc" ] && [ -z "$jwt" ]; then
    jwt="$(openssl rand -hex 32)"
    append_kv "$file" JWT_SECRET_KEY "$jwt"
    echo "$file: JWT_SECRET_KEY generated"
  fi

  if [ -z "$enc" ]; then
    append_kv "$file" PASSWORD_ENCRYPTION_KEY "$jwt"
    echo "$file: PASSWORD_ENCRYPTION_KEY set to match JWT_SECRET_KEY"
  fi

  if [ -n "$(get_val "$file" PASSWORD_ENCRYPTION_KEY)" ] &&
     [ -n "$(get_val "$file" JWT_SECRET_KEY)" ]; then
    echo "$file: OK (both keys present)"
  fi
done
