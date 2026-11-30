# Telegram bot & Mini App setup (BotFather)

Everything below uses placeholders. Never commit a real token; it lives only in Cloudflare secrets.

| Placeholder | Meaning |
| --- | --- |
| `<BOT_USERNAME>` | Your bot's username without `@`, e.g. `nexora_market_bot` |
| `<APP_URL>` | Public HTTPS base URL of the deployment, e.g. `https://nexora.<subdomain>.workers.dev` or your custom domain |

## 1. Create the bot

1. Open [@BotFather](https://t.me/BotFather) → `/newbot`.
2. Display name: **NEXORA**. Username: something ending in `bot`, e.g. `nexora_market_bot`.

## 2. Get the token and store it

BotFather replies with a token like `123456789:AA…`. Treat it as a password.

```bash
pnpm telegram:secrets
```

This prompts for the token (input hidden), generates a random webhook secret, and stores both as Cloudflare
secrets (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`) via `wrangler secret put`. Nothing is printed or written
to disk.

## 3. Configure the username

Set `"TELEGRAM_BOT_USERNAME": "<BOT_USERNAME>"` in `wrangler.jsonc` → `vars` (not a secret), and make sure
`"AUTH_URL"` is `<APP_URL>`. Commit and deploy.

## 4. Mini App domain

BotFather → `/mybots` → your bot → **Bot Settings → Configure Mini App → Enable Mini App** → URL `<APP_URL>/tg`.
(Optional) also `/setdomain` for Login Widget use: `<APP_URL>` host.

## 5. Menu button

Done automatically in step 8 (`setChatMenuButton` → "Open NEXORA" → `<APP_URL>/tg`). Manual alternative:
BotFather → Bot Settings → **Menu Button** → URL `<APP_URL>/tg`, title `Open NEXORA`.

## 6. Description

Also applied automatically in step 8 from the Telegram Control Center texts (short description + description).
Manual: `/setdescription`, `/setabouttext`.

## 7. Commands

Applied automatically in step 8. Manual `/setcommands` list:

```
start - Welcome & open the marketplace
shop - Open the NEXORA Mini App
catalog - Browse the product catalog
cart - Your cart summary
orders - Recent demo orders
profile - Profile and NEXORA XP
help - All commands
support - Contact support
about - About NEXORA
```

## 8. Register the webhook

Sign in at `<APP_URL>/admin/login` → **Telegram** → Overview → **Apply webhook, commands & menu button**.
This calls `setWebhook` with `url=<APP_URL>/api/telegram/webhook`, `secret_token=<TELEGRAM_WEBHOOK_SECRET>`,
`allowed_updates=["message","callback_query"]`, then `setMyCommands`, `setChatMenuButton` and the descriptions.

Manual equivalent (replace placeholders locally; don't paste the token into shared places):

```bash
curl -s "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -d "url=<APP_URL>/api/telegram/webhook" -d "secret_token=<WEBHOOK_SECRET>" \
  -d 'allowed_updates=["message","callback_query"]'
```

## 9. Verify the webhook

- Telegram Control Center → Overview shows **Connected**, the bot ID, "Registered: matches", pending updates = 0.
- `GET <APP_URL>/api/telegram/webhook` → `{"ok":true,"configured":true,"secretConfigured":true}`.
- Manual: `https://api.telegram.org/bot<TOKEN>/getWebhookInfo` → `url` equals `<APP_URL>/api/telegram/webhook`,
  no `last_error_message`.
- Requests without the right `X-Telegram-Bot-Api-Secret-Token` header get **401**.

## 10. Test the Mini App

1. Open `https://t.me/<BOT_USERNAME>` → **Start**. You get the welcome message with **OPEN NEXORA MARKETPLACE**.
2. Tap it: the Mini App opens inside Telegram, signs you in from verified `initData`, and greets you by name.
3. Add a product, check out (demo), and you receive a **Demo order confirmed** message with a "View order" button.
4. Send `/cart`, `/orders`, `/profile` to see the same data the website shows.
5. Admin alerts: Control Center → Notifications → **Connect my Telegram** → Start → **Send test notification**.
6. Deep links: `https://t.me/<BOT_USERNAME>?startapp=p_<product-slug>` opens a product directly.

### Troubleshooting

| Symptom | Fix |
| --- | --- |
| Mini App shows "Telegram sign-in didn't complete (TG_NOT_CONFIGURED)" | `TELEGRAM_BOT_TOKEN` secret missing — step 2 |
| "Telegram data rejected (bad_hash)" | Token secret belongs to a different bot than the one launching the app |
| "(expired)" | initData older than 24 h — close and reopen the Mini App |
| Webhook "different URL" | Re-run step 8 after changing `AUTH_URL` or the domain |
| Bot silent | Check `/admin/health` → Telegram webhook → last delivery error |
