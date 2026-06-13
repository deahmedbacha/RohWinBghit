#!/usr/bin/env bash
# Sync the current LAN IP across backend, frontend-web, and frontend-mobile .env files.
# Usage:
#   ./scripts/set-lan-ip.sh            # auto-detect IP from en0/en1
#   ./scripts/set-lan-ip.sh 192.168.1.42

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

detect_ip() {
    # Try common mac interfaces in order: Wi-Fi, hotspot, Thunderbolt, Ethernet
    for iface in en0 en1 en2 en3 en4 en5 en6 en7 en8; do
        ip="$(ipconfig getifaddr "$iface" 2>/dev/null || true)"
        if [[ -n "$ip" ]]; then
            echo "$ip"
            return 0
        fi
    done
    return 1
}

IP="${1:-$(detect_ip || true)}"
if [[ -z "${IP}" ]]; then
    echo "error: could not auto-detect LAN IP; pass it explicitly: $0 <ip>" >&2
    exit 1
fi

echo "Using LAN IP: $IP"

# Pattern: replace any existing host:port in the URL with the new IP:port.
# Updates only the *_API_URL and *_PUBLIC_URL lines; leaves other keys untouched.
update_file() {
    local file="$1"
    local key="$2"
    local port="$3"
    local scheme="${4:-http}"
    local path="${5:-}"

    [[ -f "$file" ]] || { echo "  skip (missing): $file"; return; }

    local new_value="${scheme}://${IP}:${port}${path}"
    if grep -qE "^${key}=" "$file"; then
        # macOS sed: -i '' for in-place without backup
        sed -i '' -E "s#^${key}=.*#${key}=${new_value}#" "$file"
        echo "  ${file##${ROOT_DIR}/}: ${key}=${new_value}"
    else
        echo "${key}=${new_value}" >> "$file"
        echo "  ${file##${ROOT_DIR}/}: ${key}=${new_value}  (appended)"
    fi
}

echo "Updating frontend-web/.env"
update_file "$ROOT_DIR/frontend-web/.env" "VITE_API_URL" 8080 http /api

echo "Updating frontend-mobile/.env"
update_file "$ROOT_DIR/frontend-mobile/.env" "EXPO_PUBLIC_API_URL" 8080 http /api

echo "Updating backend/.env"
update_file "$ROOT_DIR/backend/.env" "APP_PUBLIC_URL" 3000 http
update_file "$ROOT_DIR/backend/.env" "API_PUBLIC_URL" 8080 http

echo
echo "Done. Restart backend and frontend dev servers to pick up changes."
