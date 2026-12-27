# Live Ubuntu Server + HTTPS Guide

When you are ready to launch publicly on an Ubuntu 24.04 VPS + Domain Name:

1. **Point your domain's DNS `A` record** to your server IP address.
2. **Install Node 22+, PostgreSQL, and Caddy** on the Ubuntu server:
   - `sudo apt update && sudo apt install -y postgresql postgresql-contrib caddy`
   - Install Node.js 22+ (`curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs`)
3. **Create the production database:**
   - `sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'STRONG_DB_PASSWORD';"`
   - `sudo -u postgres createdb oromia_learning`
4. **Clone & build in `/opt/oromia-learning-platform`:**
   - `git clone https://github.com/diro25/oromia-learning-platform.git /opt/oromia-learning-platform`
   - `cd /opt/oromia-learning-platform && npm ci`
   - Copy `apps/api/.env.production.example` to `apps/api/.env` and generate secrets with `openssl rand -hex 32`.
   - `npm run db:generate -w @oromia/api`
   - `npm run db:deploy -w @oromia/api`
   - `npm run db:seed -w @oromia/api`
   - `npm run build`
5. **Serve Frontend + Enable HTTPS:**
   - `sudo mkdir -p /var/www/oromia-learning && sudo cp -r apps/web/dist /var/www/oromia-learning/`
   - Edit `deploy/Caddyfile` with your domain -> `sudo cp deploy/Caddyfile /etc/caddy/Caddyfile`
   - `sudo cp deploy/oromia-api.service /etc/systemd/system/oromia-api.service`
   - `sudo systemctl daemon-reload && sudo systemctl enable --now oromia-api && sudo systemctl reload caddy`
6. **Daily Backups:**
   - Run `scripts/backup-db.sh /var/backups/oromia` via daily cron.
