# Stagnot

Hub for the Stagnot sensors: tracks how long water sits in vases and plant trays, alerts the owner
(email, Telegram) and tells self-draining trays when to drain.

## Device API

`POST /api/device/readings` with header `x-device-key: <secret>`

```json
{ "device_id": "tray-01", "water": true, "level": 40, "raw": 2210, "type": "tray", "timestamp": 1764310000 }
```

- `water` is required. `level` (0-100), `raw`, `timestamp` and `type` (`vase` or `tray`, first contact only) are optional.
- An unknown `device_id` registers itself with that key. The response carries a `pairing_code` until someone claims it in the app.
- Response: `{ ok, claimed, pairing_code?, risk, hours, command: { id, kind } | null, next_check_sec }`.

`POST /api/device/ack` with the same header: `{ "device_id": "tray-01", "command_id": 12, "ok": true }` after a drain.

## Env

| Name | What |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase project |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only, for the hub's writes |
| `RESEND_API_KEY`, `RESEND_FROM` | Sign-in codes and alert emails |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` | Telegram alerts |
| `ADMIN_KEY` | Guards `/api/telegram/setup` |
| `APP_URL` | Public URL used in alert links |
| `RAIN_LAT`, `RAIN_LNG` | Where to check rain (defaults to SUTD) |
