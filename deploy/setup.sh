#!/usr/bin/env bash
# Sets up the server from Google Cloud Shell with one command. See docs/en/00-quick-setup.md.
#
#   bash deploy/setup.sh            # start, or continue after a stop
#   bash deploy/setup.sh --dry-run  # print the commands, run nothing
#
# It asks for the Client ID, the language and the time zone. It never asks for a password, a card or a code.
# It keeps its progress in ~/.mini-watch-setup, so the same command continues after a stop.
set -euo pipefail

STATE="${MINI_WATCH_SETUP_STATE:-$HOME/.mini-watch-setup}"
ZONE=us-central1-a
SERVER=cardata-server
REPO_URL=https://github.com/ahmetrende/mini-bmw-cardata-notification.git
DRY_RUN=0
LANGUAGE=tr
CLIENT_ID="" TIMEZONE="" TOPIC="" PROJECT="" BILLING=""

m() { if [ "$LANGUAGE" = tr ]; then printf '%s\n' "$1"; else printf '%s\n' "$2"; fi; }
fail() {
  m "DURDU: $1" "STOPPED: $2" >&2
  m "Devam etmek için aynı komutu yeniden çalıştır: bash deploy/setup.sh" "To continue, run the same command again: bash deploy/setup.sh" >&2
  exit 1
}
run() { if [ "$DRY_RUN" = 1 ]; then printf 'DRY-RUN: %s\n' "$*"; else "$@"; fi; }
exists() { [ "$DRY_RUN" = 1 ] && return 1; "$@" >/dev/null 2>&1; }
ask() { local answer=""; read -r -p "$1 " answer || true; printf '%s' "$answer"; }

# The state file has one key=value on each line. Only this script writes it.
state_get() { if [ -f "$STATE" ]; then sed -n "s/^$1=//p" "$STATE" | tail -n 1; fi; }
state_set() {
  [ "$DRY_RUN" = 1 ] && return 0
  (umask 077; touch "$STATE"; { grep -v "^$1=" "$STATE" || true; printf '%s=%s\n' "$1" "$2"; } >"$STATE.new"; mv "$STATE.new" "$STATE")
}
step() {
  if [ "$(state_get "done_$1")" = 1 ]; then return 0; fi
  "$2"
  state_set "done_$1" 1
}

clean_id() { printf '%s' "$1" | tr -d ' "'"'"'\r\n\t'; }
valid_client_id() { [[ "$1" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]]; }
# Random hex text, 2 characters for each byte. No openssl: /dev/urandom and od are on each Linux and macOS.
random_hex() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }
new_topic() { printf 'mini-%s' "$(random_hex 9)"; }
budget_amount() { case "$1" in TRY) echo 45 ;; USD | EUR | GBP) echo 1 ;; *) echo "" ;; esac; }

ask_client_id() {
  CLIENT_ID="$(state_get client_id)"
  while ! valid_client_id "$CLIENT_ID"; do
    CLIENT_ID="$(clean_id "$(ask "$(m "Portaldaki Client ID'yi yapıştır ve Enter'a bas:" "Paste the Client ID from the portal and press Enter:")")")"
    valid_client_id "$CLIENT_ID" || m "Bu bir Client ID değil. 36 karakterdir ve 4 tire içerir. Örnek: 1a2b3c4d-1111-2222-3333-444455556666" "This is not a Client ID. It has 36 characters and 4 hyphens. Example: 1a2b3c4d-1111-2222-3333-444455556666"
  done
  state_set client_id "$CLIENT_ID"
}

ask_language() {
  LANGUAGE="$(state_get language)"
  if [ "$LANGUAGE" != tr ] && [ "$LANGUAGE" != en ]; then
    case "$(ask 'Dil / Language: tr, en [tr]:')" in en | EN) LANGUAGE=en ;; *) LANGUAGE=tr ;; esac
    state_set language "$LANGUAGE"
  fi
}

ask_inputs() {
  ask_client_id
  TIMEZONE="$(state_get timezone)"
  if [ -z "$TIMEZONE" ]; then
    local default=UTC
    [ "$LANGUAGE" = tr ] && default=Europe/Istanbul
    TIMEZONE="$(ask "$(m "Saat dilimi [$default]:" "Time zone [$default]:")")"
    [[ "$TIMEZONE" =~ ^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$ ]] || TIMEZONE="$default"
    state_set timezone "$TIMEZONE"
  fi
  TOPIC="$(state_get topic)"
  if [ -z "$TOPIC" ]; then
    TOPIC="$(new_topic)"
    # A failed command in $( ) does not stop the script. A short topic name is easy to guess, so check it here.
    [[ "$TOPIC" =~ ^mini-[0-9a-f]{18}$ ]] || fail "Rastgele konu adı üretilemedi." "The script could not make a random topic name."
    state_set topic "$TOPIC"
  fi
}

main() {
  if [ "${1:-}" = "--dry-run" ]; then DRY_RUN=1; fi
  ask_language
  ask_inputs
}

if [ "${MINI_WATCH_SETUP_TEST:-0}" != 1 ]; then main "$@"; fi
