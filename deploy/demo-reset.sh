#!/bin/sh
# Resets the demo business (services, hours, owner login, bookings): now, then every night.
# 03:00 in Pakistan is 22:00 UTC all year (no daylight saving), so plain UTC is enough.
set -u

reset() {
  # Wait for the API's migrations on the first start.
  for attempt in 1 2 3 4 5 6 7 8 9 10; do
    npm run db:seed && return 0
    echo "Demo reset failed (attempt $attempt), trying again in 30 s"
    sleep 30
  done
}

reset
while true; do
  now=$(date -u +%s)
  next=$(date -u -d 'today 22:00' +%s)
  [ "$next" -le "$now" ] && next=$(date -u -d 'tomorrow 22:00' +%s)
  echo "Next demo reset in $(( (next - now) / 60 )) minutes"
  sleep $((next - now))
  reset
done
