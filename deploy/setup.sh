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

have() { command -v "$1" >/dev/null 2>&1; }

precheck() {
  have gcloud || fail "gcloud bulunamadı. Bu komutu Google Cloud Shell'de çalıştır." "gcloud was not found. Run this command in Google Cloud Shell."
  [ -n "$(gcloud config get-value account 2>/dev/null)" ] || fail "Google hesabı görünmüyor. Cloud Shell'de Authorize düğmesine bas." "No Google account. Press Authorize in Cloud Shell."
  BILLING="$(state_get billing)"
  [ -n "$BILLING" ] && return 0
  local list count
  list="$(gcloud billing accounts list --filter=open=true --format='value(name.basename())' 2>/dev/null || true)"
  count="$(printf '%s' "$list" | grep -c . || true)"
  if [ "$count" = 0 ]; then
    fail "Fatura hesabı yok. Önce kartını gir: https://console.cloud.google.com/billing" "No billing account. Enter your card first: https://console.cloud.google.com/billing"
  elif [ "$count" = 1 ]; then
    BILLING="$list"
  else
    printf '%s\n' "$list" | nl -w1 -s') '
    local pick
    pick="$(ask "$(m "Hangi fatura hesabı? Numarasını yaz:" "Which billing account? Type its number:")")"
    BILLING="$(printf '%s\n' "$list" | sed -n "${pick//[^0-9]/}p")"
    [ -n "$BILLING" ] || fail "Geçerli bir numara yazmadın." "That was not a valid number."
  fi
  state_set billing "$BILLING"
}

confirm_plan() {
  m "Script şunları açacak: 1 proje, 1 bütçe uyarısı, 1 sunucu (e2-micro, us-central1, 30 GB standart disk)." "The script will create: 1 project, 1 budget alert, 1 server (e2-micro, us-central1, 30 GB standard disk)."
  m "Bunlar Google'ın ücretsiz sınırları içinde. Sınırı aşan kullanım ücretlidir: https://cloud.google.com/free" "These are in the free limits of Google. Use above the limits costs money: https://cloud.google.com/free"
  if [ "$DRY_RUN" = 1 ]; then return 0; fi
  local word answer
  word="$(m evet yes)"
  answer="$(ask "$(m "Devam etmek için evet yaz:" "Type yes to continue:")")"
  [ "$answer" = "$word" ] || fail "Onay gelmedi. Hiçbir şey açılmadı." "No confirmation. Nothing was created."
}

make_project() {
  # Save the name first. If the session ends during the create, the next run uses the same name.
  if [ -z "$PROJECT" ]; then
    PROJECT="cardata-notify-$(random_hex 3)"
    [[ "$PROJECT" =~ ^cardata-notify-[0-9a-f]{6}$ ]] || fail "Rastgele proje adı üretilemedi." "The script could not make a random project name."
    state_set project "$PROJECT"
  fi
  exists gcloud projects describe "$PROJECT" || run gcloud projects create "$PROJECT" --name=cardata-notification
  export CLOUDSDK_CORE_PROJECT="$PROJECT"
  run gcloud billing projects link "$PROJECT" --billing-account="$BILLING"
  run gcloud config set project "$PROJECT"
  run gcloud services enable compute.googleapis.com billingbudgets.googleapis.com iap.googleapis.com
}

make_budget() {
  local currency amount
  currency="$(gcloud billing accounts describe "$BILLING" --format='value(currencyCode)' 2>/dev/null || true)"
  amount="$(budget_amount "$currency")"
  if [ -z "$amount" ]; then amount="$(ask "$(m "Bütçe uyarısı tutarı ($currency), yaklaşık 1 USD karşılığı:" "Budget alert amount ($currency), about 1 USD:")")"; amount="${amount//[^0-9]/}"; fi
  [ -n "$amount" ] || fail "Tutar bir sayı olmalı." "The amount must be a number."
  run gcloud billing budgets create --billing-account="$BILLING" --display-name="cardata alert" --budget-amount="${amount}${currency}" \
    --filter-projects="projects/$PROJECT" --threshold-rule=percent=0.5 --threshold-rule=percent=1.0
}

make_server() {
  exists gcloud compute instances describe "$SERVER" --zone="$ZONE" && return 0
  run gcloud compute instances create "$SERVER" --zone="$ZONE" --machine-type=e2-micro \
    --image-family=ubuntu-2404-lts-amd64 --image-project=ubuntu-os-cloud --boot-disk-size=30GB --boot-disk-type=pd-standard
}

# True when a command on the server answers through the IAP tunnel. A new server needs some time: 8 tries, 15 seconds apart.
tunnel_works() {
  [ "$DRY_RUN" = 1 ] && return 0
  local try out
  for try in 1 2 3 4 5 6 7 8; do
    out="$(gcloud compute ssh "$SERVER" --zone="$ZONE" --tunnel-through-iap --quiet --command='echo IAP works' 2>/dev/null || true)"
    case "$out" in *"IAP works"*) return 0 ;; esac
    sleep 15
  done
  return 1
}

close_firewall() {
  exists gcloud compute firewall-rules describe allow-ssh-from-iap || run gcloud compute firewall-rules create allow-ssh-from-iap \
    --network=default --direction=INGRESS --action=ALLOW --rules=tcp:22 --source-ranges=35.235.240.0/20
  tunnel_works || fail "IAP tüneli çalışmadı. Hiçbir güvenlik duvarı kuralı silinmedi." "The IAP tunnel did not work. No firewall rule was deleted."
  local rule
  for rule in default-allow-ssh default-allow-rdp default-allow-icmp; do
    if [ "$DRY_RUN" = 1 ] || exists gcloud compute firewall-rules describe "$rule"; then run gcloud compute firewall-rules delete "$rule" --quiet; fi
  done
}

main() {
  if [ "${1:-}" = "--dry-run" ]; then DRY_RUN=1; fi
  set -E
  trap 'm "DURDU: bir komut hata verdi. Hata satırı yukarıda." "STOPPED: a command failed. The error line is above." >&2; m "Devam etmek için aynı komutu yeniden çalıştır: bash deploy/setup.sh" "To continue, run the same command again: bash deploy/setup.sh" >&2' ERR
  ask_language
  precheck
  ask_inputs
  # After a stop, the project name comes from the state file. gcloud reads the project from this variable.
  PROJECT="$(state_get project)"
  if [ -n "$PROJECT" ]; then export CLOUDSDK_CORE_PROJECT="$PROJECT"; fi
  step confirm confirm_plan
  step project make_project
  step budget make_budget
  step server make_server
  step firewall close_firewall
}

if [ "${MINI_WATCH_SETUP_TEST:-0}" != 1 ]; then main "$@"; fi
