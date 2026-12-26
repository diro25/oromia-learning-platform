# Production Readiness Checklist (Prompt 7)

Before opening to public Grade 1–8 students in Oromia:
1. [ ] **HTTPS Active:** Serve behind `deploy/Caddyfile` (TLS 1.3) with `NODE_ENV=production`.
2. [ ] **Strong Secrets:** Replace `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `.env` with 64-char random strings.
3. [ ] **Database Backups:** Schedule `scripts/backup-db.sh` daily via cron and test restoring a backup.
4. [ ] **Educator Review:** Have Grade 6–8 teachers review seeded questions, textbook chunks, and Afaan Oromo tutor replies.
5. [ ] **AI Provider (Optional):** Set `AI_PROVIDER=ollama` (free local) or `gemini`/`openai` if desired; keep daily free quota enabled.
6. [ ] **All Automated Tests Pass:** Run `npm run build -w @oromia/api && npm test -w @oromia/api && npm run build -w @oromia/web`.
