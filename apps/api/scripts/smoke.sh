#!/usr/bin/env bash
# End-to-end check against a running `wrangler dev` (default http://localhost:8787):
# sign up, create a studio and a package, run a walk-in session with a photo,
# deliver it, open the gallery as a customer, and book a slot.
set -euo pipefail

BASE="${BASE:-http://localhost:8787}"
JAR="$(mktemp)"
WORK="$(mktemp -d)"
trap 'rm -f "$JAR"; rm -rf "$WORK"' EXIT
EMAIL="smoke-$(date +%s)@example.com"
SLUG="smoke-$(date +%s)"

json() { curl -sS -b "$JAR" -c "$JAR" -H 'content-type: application/json' -H "origin: $BASE" "$@"; }
field() { node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const v=JSON.parse(d)$1;if(v===undefined){console.error(d);process.exit(1)}console.log(v)})"; }
step() { printf '\n== %s\n' "$1"; }

step 'sign up'
json -X POST "$BASE/api/auth/sign-up/email" -d "{\"name\":\"Smoke Test\",\"email\":\"$EMAIL\",\"password\":\"rahasia123\"}" | field '.user.email'

step 'me before studio'
json "$BASE/api/me" | field '.studio'

step 'create studio'
json -X POST "$BASE/api/studio" -d "{\"name\":\"Smoke Studio\",\"slug\":\"$SLUG\",\"city\":\"Jakarta\",\"whatsapp\":\"0812-3456-7890\"}" | field '.whatsapp'

step 'create package'
PKG=$(json -X POST "$BASE/api/packages" -d '{"name":"Self Photo 15 menit","price":50000,"durationMinutes":15,"maxPeople":4}' | field '.id')
echo "$PKG"

step 'walk-in session with PIN'
SESSION=$(json -X POST "$BASE/api/sessions" -d "{\"customerName\":\"Rara\",\"customerWhatsapp\":\"081298765432\",\"packageId\":\"$PKG\",\"people\":2,\"pin\":\"2468\"}")
SID=$(echo "$SESSION" | field '.id')
CODE=$(echo "$SESSION" | field '.code')
echo "$SID $CODE"

step 'deliver with no photos is refused'
json -o /dev/null -w '%{http_code}\n' -X POST "$BASE/api/sessions/$SID/deliver"

step 'upload a photo'
printf '\xff\xd8\xff\xe0fake-jpeg-original' > "$WORK/IMG_0001.jpg"
printf 'RIFF\x10\x00\x00\x00WEBPVP8 fake-thumb' > "$WORK/thumb.webp"
curl -sS -b "$JAR" -H "origin: $BASE" \
  -F "file=@$WORK/IMG_0001.jpg;type=image/jpeg" \
  -F "thumb=@$WORK/thumb.webp;type=image/webp" \
  -F width=4000 -F height=6000 \
  "$BASE/api/sessions/$SID/photos" | field '.filename'

step 'deliver'
URL=$(json -X POST "$BASE/api/sessions/$SID/deliver" | field '.galleryUrl')
echo "$URL"

step 'gallery is locked without the PIN'
curl -sS "$BASE/api/g/$CODE" | field '.locked'

step 'gallery opens with the PIN'
GALLERY=$(curl -sS "$BASE/api/g/$CODE?pin=2468")
echo "$GALLERY" | field '.photos.length'
ORIGINAL=$(echo "$GALLERY" | field '.photos[0].url')

step 'original downloads with the token, not without'
curl -sS -o /dev/null -w '%{http_code} ' "$BASE$ORIGINAL&download=1"
curl -sS -o /dev/null -w '%{http_code}\n' "$BASE${ORIGINAL%%\?*}"

step 'download counter'
curl -sS -H 'content-type: application/json' -X POST "$BASE/api/g/$CODE/downloaded" -d '{"count":1}' | field '.ok'

step 'public studio and slots tomorrow'
TOMORROW=$(node -e "console.log(new Date(Date.now()+7*3600e3+864e5).toISOString().slice(0,10))")
curl -sS "$BASE/api/public/studios/$SLUG" | field '.packages.length'
SLOT=$(curl -sS "$BASE/api/public/studios/$SLUG/slots?date=$TOMORROW&packageId=$PKG" | field '.slots[0].startsAt')
echo "$SLOT"

step 'book the slot, then the same slot is full'
curl -sS -H 'content-type: application/json' -X POST "$BASE/api/public/studios/$SLUG/bookings" \
  -d "{\"packageId\":\"$PKG\",\"startsAt\":$SLOT,\"customerName\":\"Dimas\",\"customerWhatsapp\":\"0813 1111 2222\",\"people\":3}" | field '.code'
curl -sS -o /dev/null -w '%{http_code}\n' -H 'content-type: application/json' -X POST "$BASE/api/public/studios/$SLUG/bookings" \
  -d "{\"packageId\":\"$PKG\",\"startsAt\":$SLOT,\"customerName\":\"Sari\",\"customerWhatsapp\":\"0813 3333 4444\",\"people\":1}"

step 'stats'
json "$BASE/api/studio/stats" | field '.month'

step 'delete session frees storage'
json -X DELETE "$BASE/api/sessions/$SID" | field '.ok'
json "$BASE/api/studio/stats" | field '.storageBytes'

printf '\nAll steps passed.\n'
