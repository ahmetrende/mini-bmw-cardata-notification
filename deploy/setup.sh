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
# The branch that the server installs. Only a test of the script before a merge needs another branch.
BRANCH="${MINI_WATCH_SETUP_BRANCH:-main}"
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
# Reads one line from the person into ANSWER. Do not call it in $( ): at the end of the input it must stop the
# whole script. A last line without a line end is still an answer.
ANSWER=""
ask() {
  ANSWER=""
  if ! read -r -p "$1 " ANSWER && [ -z "$ANSWER" ]; then
    fail "Cevabın okunamadı. Script'i bir terminalde çalıştır." "The script could not read your answer. Run it in a terminal."
  fi
}

# The state file has one key=value on each line. Only this script writes it.
state_get() { if [ -f "$STATE" ]; then sed -n "s/^$1=//p" "$STATE" | tail -n 1; fi; }
state_set() {
  [ "$DRY_RUN" = 1 ] && return 0
  (umask 077; touch "$STATE"; { grep -v "^$1=" "$STATE" || true; printf '%s=%s\n' "$1" "$2"; } >"$STATE.new"; mv "$STATE.new" "$STATE")
}
# step <name> <function> [<Turkish title> <English title>]: runs the function one time. A long step gets a title,
# so the person sees that the script works.
step() {
  if [ "$(state_get "done_$1")" = 1 ]; then return 0; fi
  if [ -n "${3:-}" ]; then m "==> $3" "==> $4"; fi
  "$2"
  state_set "done_$1" 1
}

clean_id() { printf '%s' "$1" | tr -d ' "'"'"'\r\n\t'; }
valid_client_id() { [[ "$1" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]]; }
# A value from the state file gets the same check as a new value. A value with a wrong form counts as no value.
valid_timezone() { [[ "$1" =~ ^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$ ]]; }
valid_topic() { [[ "$1" =~ ^mini-[0-9a-f]{18}$ ]]; }
valid_project() { [[ "$1" =~ ^cardata-notify-[0-9a-f]{6}$ ]]; }
valid_billing() { [[ "$1" =~ ^[0-9A-Za-z]{6}(-[0-9A-Za-z]{6}){2}$ ]]; }
# Random hex text, 2 characters for each byte. No openssl: /dev/urandom and od are on each Linux and macOS.
random_hex() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }
new_topic() { printf 'mini-%s' "$(random_hex 9)"; }
budget_amount() { case "$1" in TRY) echo 45 ;; USD | EUR | GBP) echo 1 ;; *) echo "" ;; esac; }

ask_client_id() {
  CLIENT_ID="$(state_get client_id)"
  while ! valid_client_id "$CLIENT_ID"; do
    ask "$(m "Portaldaki Client ID'yi yapıştır ve Enter'a bas:" "Paste the Client ID from the portal and press Enter:")"
    CLIENT_ID="$(clean_id "$ANSWER")"
    valid_client_id "$CLIENT_ID" || m "Bu bir Client ID değil. 36 karakterdir ve 4 tire içerir. Örnek: 1a2b3c4d-1111-2222-3333-444455556666" "This is not a Client ID. It has 36 characters and 4 hyphens. Example: 1a2b3c4d-1111-2222-3333-444455556666"
  done
  state_set client_id "$CLIENT_ID"
}

ask_language() {
  local saved
  saved="$(state_get language)"
  if [ "$saved" = tr ] || [ "$saved" = en ]; then LANGUAGE="$saved"; return 0; fi
  ask 'Dil / Language: tr, en [tr]:'
  case "$ANSWER" in en | EN) LANGUAGE=en ;; *) LANGUAGE=tr ;; esac
  state_set language "$LANGUAGE"
}

no_timezone() { fail "Saat dilimi bulunamadı: $TIMEZONE. Örnek: Europe/Istanbul." "The time zone was not found: $TIMEZONE. Example: Europe/Istanbul."; }

ask_inputs() {
  ask_client_id
  TIMEZONE="$(state_get timezone)"
  if ! valid_timezone "$TIMEZONE"; then
    local default=UTC
    [ "$LANGUAGE" = tr ] && default=Europe/Istanbul
    ask "$(m "Saat dilimi [$default]:" "Time zone [$default]:")"
    TIMEZONE="$ANSWER"
    valid_timezone "$TIMEZONE" || TIMEZONE="$default"
    # A name with the right form can be wrong ("Istanbul"). Find that here, before the script creates a resource.
    if [ -d /usr/share/zoneinfo ] && [ ! -f "/usr/share/zoneinfo/$TIMEZONE" ]; then no_timezone; fi
    state_set timezone "$TIMEZONE"
  fi
  TOPIC="$(state_get topic)"
  if ! valid_topic "$TOPIC"; then
    # The server and the phone can have the name of an earlier run. A new name must go to the two of them and to the service.
    local name
    if [ -n "$TOPIC" ]; then for name in install phone start; do state_set "done_$name" ""; done; fi
    TOPIC="$(new_topic)"
    # A failed command in $( ) does not stop the script. A short topic name is easy to guess, so check it here.
    valid_topic "$TOPIC" || fail "Rastgele konu adı üretilemedi." "The script could not make a random topic name."
    state_set topic "$TOPIC"
  fi
}

have() { command -v "$1" >/dev/null 2>&1; }

precheck() {
  have gcloud || fail "gcloud bulunamadı. Bu komutu Google Cloud Shell'de çalıştır." "gcloud was not found. Run this command in Google Cloud Shell."
  [ -n "$(gcloud config get-value account 2>/dev/null)" ] || fail "Google hesabı görünmüyor. Cloud Shell'de Authorize düğmesine bas." "No Google account. Press Authorize in Cloud Shell."
  BILLING="$(state_get billing)"
  valid_billing "$BILLING" && return 0
  local list count
  list="$(gcloud billing accounts list --filter=open=true --format='value(name.basename())' 2>/dev/null || true)"
  count="$(printf '%s' "$list" | grep -c . || true)"
  if [ "$count" = 0 ]; then
    fail "Fatura hesabı yok. Önce kartını gir: https://console.cloud.google.com/billing" "No billing account. Enter your card first: https://console.cloud.google.com/billing"
  elif [ "$count" = 1 ]; then
    BILLING="$list"
  else
    printf '%s\n' "$list" | nl -w1 -s') '
    ask "$(m "Hangi fatura hesabı? Numarasını yaz:" "Which billing account? Type its number:")"
    # Only a whole number from the list. With an empty answer sed would print each line of the list.
    if [[ "$ANSWER" =~ ^[1-9][0-9]*$ ]] && [ "$ANSWER" -le "$count" ] 2>/dev/null; then
      BILLING="$(printf '%s\n' "$list" | sed -n "${ANSWER}p")"
    else
      fail "Geçerli bir numara yazmadın." "That was not a valid number."
    fi
  fi
  state_set billing "$BILLING"
}

# Without the state file the script does not know an earlier setup (the file was deleted, or this is another
# Cloud Shell). A second server would run the program a second time with the same car account.
no_second_setup() {
  [ "$DRY_RUN" = 1 ] && return 0
  local old
  old="$(gcloud projects list --filter='name=cardata-notification' --format='value(projectId)' 2>/dev/null | head -n 1 || true)"
  [ -z "$old" ] || fail "Bu Google hesabında önceki bir kurulumun projesi var: $old. Script ikinci bir sunucu açmaz. Yeniden kurmak için önce o projeyi Google Cloud Console'da kapat." "This Google account has the project of an earlier setup: $old. The script does not create a second server. For a new setup, first shut down that project in the Google Cloud Console."
}

# Without a project name, the resources of the done steps are not in the project that the script creates now.
# So each step runs again.
forget_steps() {
  [ "$DRY_RUN" = 1 ] && return 0
  [ -f "$STATE" ] || return 0
  (umask 077; { grep -v '^done_' "$STATE" || true; } >"$STATE.new"; mv "$STATE.new" "$STATE")
}

confirm_plan() {
  m "Script şunları açacak: 1 proje, 1 bütçe uyarısı, 1 sunucu (e2-micro, us-central1, 30 GB standart disk)." "The script will create: 1 project, 1 budget alert, 1 server (e2-micro, us-central1, 30 GB standard disk)."
  m "Bunlar Google'ın ücretsiz sınırları içinde. Sınırı aşan kullanım ücretlidir: https://cloud.google.com/free" "These are in the free limits of Google. Use above the limits costs money: https://cloud.google.com/free"
  m "Bütçe uyarısı ücretsizdir. Maliyet sınıra yaklaşırsa Google sana e-posta atar. Uyarı harcamayı durdurmaz." "The budget alert is free. Google sends you an e-mail when the cost comes near the limit. The alert does not stop the cost."
  m "Script sunucuyu internete kapatır: SSH yalnız Google'ın IAP tüneliyle çalışır. Script 3 varsayılan firewall kuralını siler." "The script closes the server to the internet: SSH works only through the IAP tunnel of Google. It deletes the 3 default firewall rules."
  if [ "$DRY_RUN" = 1 ]; then return 0; fi
  local answer
  ask "$(m "Devam etmek için evet yaz:" "Type yes to continue:")"
  # Capital letters and spaces are not an error of the person. The two words confirm in each language.
  answer="$(printf '%s' "$ANSWER" | tr '[:upper:]' '[:lower:]' | tr -d ' \t')"
  [ "$answer" = evet ] || [ "$answer" = yes ] || fail "Onay gelmedi. Hiçbir şey açılmadı." "No confirmation. Nothing was created."
}

make_project() {
  local try errors
  errors="$(mktemp)"
  for try in 1 2 3; do
    # Save the name first. If the session ends during the create, the next run uses the same name.
    if [ -z "$PROJECT" ]; then
      PROJECT="cardata-notify-$(random_hex 3)"
      [[ "$PROJECT" =~ ^cardata-notify-[0-9a-f]{6}$ ]] || fail "Rastgele proje adı üretilemedi." "The script could not make a random project name."
      state_set project "$PROJECT"
    fi
    if exists gcloud projects describe "$PROJECT" || run gcloud projects create "$PROJECT" --name=cardata-notification 2>"$errors"; then break; fi
    # A project of another Google account can have this name. Only then does the script make a new name, 3 times at most.
    # After each other error the project can exist, so the name stays in the state file.
    if [ "$try" = 3 ] || ! grep -q 'already in use' "$errors"; then
      cat "$errors" >&2
      rm -f "$errors"
      return 1
    fi
    PROJECT=""
  done
  rm -f "$errors"
  export CLOUDSDK_CORE_PROJECT="$PROJECT"
  run gcloud billing projects link "$PROJECT" --billing-account="$BILLING"
  run gcloud config set project "$PROJECT"
  run gcloud services enable compute.googleapis.com billingbudgets.googleapis.com iap.googleapis.com
}

# True when the billing account has a budget for this project. A budget names the project by its number.
budget_exists() {
  [ "$DRY_RUN" = 1 ] && return 1
  local number
  number="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)' 2>/dev/null || true)"
  [[ "$number" =~ ^[0-9]+$ ]] || return 1
  gcloud billing budgets list --billing-account="$BILLING" --format='value(budgetFilter.projects)' 2>/dev/null | grep -Eq "projects/$number(;|\$)"
}

make_budget() {
  # The session can end after the budget command and before the script saves the step. Then do not make a second budget.
  if budget_exists; then return 0; fi
  local currency amount
  currency="$(gcloud billing accounts describe "$BILLING" --format='value(currencyCode)' 2>/dev/null || true)"
  amount="$(budget_amount "$currency")"
  if [ -z "$amount" ]; then
    ask "$(m "Bütçe uyarısı tutarı ($currency), yaklaşık 1 USD karşılığı:" "Budget alert amount ($currency), about 1 USD:")"
    # Only digits. "1.5" must not become 15.
    amount="$ANSWER"
  fi
  [[ "$amount" =~ ^[1-9][0-9]*$ ]] || fail "Tutar bir tam sayı olmalı." "The amount must be a whole number."
  # Google refuses this command for about 3 minutes after it creates a project (seen on 2026-12-16). So try again.
  local try errors
  errors="$(mktemp)"
  for try in 1 2 3 4 5 6 7 8 9 10 11 12; do
    if run gcloud billing budgets create --billing-account="$BILLING" --display-name="cardata alert" --budget-amount="${amount}${currency}" \
      --filter-projects="projects/$PROJECT" --threshold-rule=percent=0.5 --threshold-rule=percent=1.0 2>"$errors"; then
      rm -f "$errors"
      return 0
    fi
    m "Google yeni projeyi henüz hazırlamadı. Script 15 saniye sonra yeniden dener ($try/12)." "Google did not finish the new project yet. The script tries again in 15 seconds ($try/12)."
    sleep 15
  done
  # The last error text of gcloud. Without it, a permission error looks like a project that is not ready.
  cat "$errors" >&2
  rm -f "$errors"
  fail "Bütçe uyarısı kurulamadı. Birkaç dakika sonra aynı komutu yeniden çalıştır." "The budget alert was not set. Run the same command again in some minutes."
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

on_server() { run gcloud compute ssh "$SERVER" --zone="$ZONE" --tunnel-through-iap --quiet --command="$1"; }

install_program() {
  [[ "$BRANCH" =~ ^[A-Za-z0-9._/-]+$ ]] || fail "Branch adı geçerli değil." "The branch name is not valid."
  on_server "sudo apt-get update -qq && sudo apt-get install -y -qq git"
  # A clone that stopped can leave a folder without .git. Then clone again.
  on_server "test -d mini-bmw-cardata-notification/.git || { rm -rf mini-bmw-cardata-notification && git clone -q --branch $BRANCH $REPO_URL; }"
  # Before install.sh: a time zone that the server refuses must not make a new release at each run.
  # An empty value in the state makes the script ask for the time zone again.
  on_server "sudo timedatectl set-timezone $TIMEZONE" || { state_set timezone ""; no_timezone; }
  on_server "cd mini-bmw-cardata-notification && git pull -q --ff-only && sudo env MINI_WATCH_FROM_SETUP=1 bash deploy/install.sh"
  # The Client ID and the topic name are private. A dry run does not print them.
  local id="$CLIENT_ID" topic="$TOPIC"
  if [ "$DRY_RUN" = 1 ]; then id="<client-id>"; topic="<topic>"; fi
  on_server "cd mini-bmw-cardata-notification && sudo env MINI_WATCH_DATA=/var/lib/mini-watch /usr/local/bin/node deploy/write-config.mjs $id $topic $LANGUAGE $TIMEZONE"
}

phone_step() {
  # A dry run saves no topic name. The real run makes another name, so the person must not subscribe now.
  if [ "$DRY_RUN" = 1 ]; then
    m "Deneme çalıştırması: gerçek çalıştırma burada konu adını gösterir ve abone olmanı bekler." "Dry run: the real run shows the topic name here and waits until you subscribed."
    return 0
  fi
  m "Telefonunda ntfy uygulamasını aç. + düğmesine bas. Şu konu adını yaz ve Subscribe'a bas:" "Open the ntfy app on your phone. Press +. Type this topic name and press Subscribe:"
  printf '\n    %s\n\n' "$TOPIC"
  ask "$(m "Abone olunca Enter'a bas:" "Press Enter after you subscribed:")"
}

login_step() {
  m "Şimdi araç hesabınla giriş var. Önce portaldaki iki anahtarın açık olduğunu kontrol et." "Now you log in to the car account. First check that the two switches in the portal are on."
  m "Aşağıda USER_CODE ve VERIFICATION_URI satırları çıkacak. Adresi tarayıcıda aç ve MINI ID'nle giriş yap. Kod alanı boşsa USER_CODE değerini yaz. Sonra onayla." "The lines USER_CODE and VERIFICATION_URI will show below. Open the address in the browser and log in with your MINI ID. If the code field is empty, type the USER_CODE value. Then approve."
  on_server "sudo mini-watch login" \
    || fail "Giriş tamamlanmadı. Kod 5 dakika geçerlidir." "The login did not finish. The code is valid for 5 minutes."
}

start_service() {
  # A restart, not only a start: the service writes "Subscribed" one time for each connection.
  # After a stop of this step, the next run needs a new line to see.
  on_server "sudo systemctl enable mini-watch && sudo systemctl restart mini-watch"
  on_server "for i in \$(seq 1 40); do sudo journalctl -u mini-watch --since=-5min -o cat --no-pager | grep 'Subscribed: ' >/dev/null && exit 0; sleep 3; done; exit 1" \
    || fail "Servis akışa bağlanmadı. Portalda iki anahtarın açık olduğunu kontrol et." "The service did not connect to the stream. Check that the two switches in the portal are on."
  on_server "sudo mini-watch doctor"
}

# Not a step: it runs at each start of the script. So the person can try again after a change on the phone.
test_notification() {
  m "==> Deneme bildirimi yollanıyor." "==> Sending a test notification."
  on_server "sudo mini-watch ntfy-test"
  # A dry run sends nothing, so it must not tell that a notification went to the phone.
  if [ "$DRY_RUN" = 1 ]; then return 0; fi
  m "Telefonuna bir deneme bildirimi gitti. Geldiyse kurulum bitti." "A test notification went to your phone. If it arrived, the setup is done."
  m "Gelmediyse telefon ayarlarında ntfy bildirimlerini aç ve şunu çalıştır: bash deploy/setup.sh" "If it did not arrive, turn on the ntfy notifications in the phone settings and run: bash deploy/setup.sh"
}

# The ERR trap also runs in a subshell, for example in $( ). There it prints nothing.
# The main shell sees the failure and prints the message one time.
stopped() {
  [ "$BASH_SUBSHELL" = 0 ] || return 0
  m "DURDU: bir komut hata verdi. Hata satırı yukarıda." "STOPPED: a command failed. The error line is above." >&2
  m "Devam etmek için aynı komutu yeniden çalıştır: bash deploy/setup.sh" "To continue, run the same command again: bash deploy/setup.sh" >&2
}

main() {
  if [ "${1:-}" = "--dry-run" ]; then DRY_RUN=1; fi
  set -E
  trap stopped ERR
  ask_language
  precheck
  ask_inputs
  # After a stop, the project name comes from the state file. gcloud reads the project from this variable.
  PROJECT="$(state_get project)"
  valid_project "$PROJECT" || PROJECT=""
  if [ -n "$PROJECT" ]; then export CLOUDSDK_CORE_PROJECT="$PROJECT"; else no_second_setup; forget_steps; fi
  step confirm confirm_plan
  step project make_project "Proje açılıyor ve fatura hesabına bağlanıyor." "Creating the project and linking the billing account."
  step budget make_budget "Bütçe uyarısı kuruluyor." "Setting the budget alert."
  step server make_server "Sunucu açılıyor." "Creating the server."
  step firewall close_firewall "Sunucu internete kapatılıyor." "Closing the server to the internet."
  step install install_program "Program sunucuya kuruluyor." "Installing the program on the server."
  step phone phone_step
  step login login_step
  step start start_service "Servis başlatılıyor ve akışa bağlanması bekleniyor." "Starting the service and waiting for the stream."
  test_notification
}

if [ "${MINI_WATCH_SETUP_TEST:-0}" != 1 ]; then main "$@"; fi
