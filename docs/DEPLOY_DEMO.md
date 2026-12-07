# Demo server

A live demo for the marketing team: the booking app, the dashboard and the API on one small server, with HTTPS, and the demo data put back as new every night.

| Address                        | What                                                       |
| ------------------------------ | ---------------------------------------------------------- |
| `https://book.<domain>/b/demo` | The booking page customers see (add `?lang=ur` for Urdu)   |
| `https://app.<domain>`         | The dashboard: `owner@demo.test` and `DEMO_OWNER_PASSWORD` |
| `https://api.<domain>/health`  | The API's health check                                     |

Everything is in `deploy/`: a `Dockerfile`, `docker-compose.yml` (Postgres, the API, Caddy with both apps, and the nightly reset), the `Caddyfile` and `.env.example`.

**This is a demo, not the launch.** Real clients wait for L1 (backups, monitoring, a privacy policy). Never put real customers' data on it: it's wiped every night.

## 1. Rent a server

- Any small Linux VM, e.g. Hetzner or DigitalOcean: **Ubuntu 24.04, 2 GB RAM** (building the apps needs it), 1–2 CPUs.
- Note its public IPv4 address, e.g. `203.0.113.5`.
- Allow incoming ports **22, 80 and 443** in the provider's firewall.

## 2. Install Docker and get the code

```bash
ssh root@203.0.113.5
curl -fsSL https://get.docker.com | sh
git clone https://github.com/shayan6/Appointment-app.git appt
cd appt
```

The repo is private, so `git clone` asks for a username and password. Use your GitHub username and a **fine-grained personal access token** with read-only access to this one repository (GitHub → Settings → Developer settings), not your GitHub password.

## 3. Settings

```bash
cp deploy/.env.example deploy/.env
nano deploy/.env
```

- `DEMO_DOMAIN`: **no domain yet?** Use the server's IP with dashes and `.sslip.io`: `203-0-113-5.sslip.io`. sslip.io is a free service that points those names at that IP, so nothing needs setting up.
- `ACME_EMAIL`: your email, for notices about the HTTPS certificates.
- `POSTGRES_PASSWORD` and `DEMO_OWNER_PASSWORD`: long random values (`openssl rand -base64 24`). Anyone with the link can reach the dashboard, so don't keep `demo-password`.

## 4. Start it

```bash
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
```

The first build takes a few minutes. Then:

- `https://api.<domain>/health` should say `"status":"ok"`.
- `https://book.<domain>/b/demo` shows the demo business.
- Log in at `https://app.<domain>` as `owner@demo.test` with `DEMO_OWNER_PASSWORD`.

If a page says the connection isn't secure, Caddy is still fetching certificates; give it a minute and check `docker compose -f deploy/docker-compose.yml logs web`.

## Day to day

Shorten the commands with an alias: `alias demo='docker compose -f deploy/docker-compose.yml --env-file deploy/.env'`.

| Task                                       | Command                                                      |
| ------------------------------------------ | ------------------------------------------------------------ |
| Deploy the latest code                     | `git pull && demo up -d --build`                             |
| Reset the demo data now                    | `demo restart demo-reset`                                    |
| Check every API route after a deploy       | `demo exec api npm run smoke -- http://localhost:4000`       |
| See what's happening                       | `demo logs -f api` (or `web`, `demo-reset`)                  |
| Switch a feature off for the demo business | `demo exec api npm run features -- off demo reminders.voice` |
| Stop everything                            | `demo down` (the data stays; `demo down -v` wipes it)        |

**The nightly reset** (03:00 in Pakistan) brings back the services, opening hours, owner login and a few bookings on the next open day, and removes everything the team added to the demo business. Other businesses aren't touched: create one for a client's own demo with `demo exec api npm run admin -- create-business …`, and it stays.

## Adding a domain later

1. At the domain's DNS provider, add **A records** for `book`, `app` and `api`, each pointing at the server's IP.
2. Set `DEMO_DOMAIN=yourapp.pk` in `deploy/.env`.
3. `demo up -d --build`. The apps are rebuilt with the new addresses and Caddy gets new certificates.

Old sslip.io links stop working, so print QR codes only once the domain is in place.

## Why three addresses on one domain

The dashboard logs in with a cookie that the browser only sends to the API when both are on the same site (`SameSite=Lax`, see [PLAN_DASHBOARD.md](./PLAN_DASHBOARD.md)). `app.` and `api.` under one domain meet that. Two unrelated addresses, such as two separate tunnel links, don't, and the login fails.

sslip.io certificates come from Let's Encrypt, like any other. If one is ever refused because too many have been issued for sslip.io, use your own domain.

## What the demo can't do yet

Tell the team, so they don't promise it:

- **Messages are written, not sent.** Confirmations and change notices are created, but go to the API log instead of WhatsApp or SMS until Meta has approved the WhatsApp account (phase B5c). See them with `demo logs -f api | grep message`.
- **Reminder settings** are on the dashboard's Reminders page: which channels customers can choose, when reminders go out, a preview, and tomorrow's reminders with their status. Voice calls start switched off.
- **Reminders the day before are logged too**, at 18:00 the day before (Pakistan time). The nightly reset's demo bookings get them, so the log shows one each evening.
