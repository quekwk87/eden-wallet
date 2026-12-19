# Eden Wallet Telegram bot

A Supabase Edge Function (Deno). The live copy runs in the `edenwallet` Supabase project as `telegram-bot`.
This folder is a backup of the deployed code. It is not deployed automatically: after you change it here, redeploy it.

- `index.ts`: the webhook handler (Telegram messages, buttons, `/month`, `/undo`)
- `logic.ts`: pure logic with no network or database calls. It decides which ledger an entry goes on and which account type it gets.

## Deploy

```bash
supabase functions deploy telegram-bot --no-verify-jwt --project-ref dhtjkupgbdutakbdyblu
```

Keep `--no-verify-jwt`. Telegram can't send a Supabase JWT, so the function checks the
`TELEGRAM_WEBHOOK_SECRET` header instead.

Secrets are set with `supabase secrets set`, never in code: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`,
and optionally `GEMINI_API_KEY` / `ANTHROPIC_API_KEY`. See the top of `index.ts`.

## Tables it uses

- `transactions` and `workspace_settings`, the same tables the app uses
- `telegram_links`: which chat ids may log, and whether each one is Ducky or Monkey
- `telegram_log`: one row per logged entry, used for Undo, the buttons and duplicate checks
