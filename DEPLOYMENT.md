# 🚀 VPS Deployment Guide

### Next.js + Express + Prisma + PostgreSQL (Production Setup)

This guide provides a **complete, battle-tested deployment process** for running the application on a VPS using:

* Nginx (reverse proxy)
* PM2 (process manager)
* PostgreSQL (isolated DB)
* SSL (HTTPS)

---

# 📦 Prerequisites

* Ubuntu 20.04 / 22.04 VPS
* Node.js 18+
* PostgreSQL installed
* Nginx installed
* PM2 installed:

```bash
npm install -g pm2
```

---

# 🔌 Port Allocation (Avoid Conflicts)

Use isolated ports:

| Service  | Port |
| -------- | ---- |
| Frontend | 3018 |
| Backend  | 4018 |

Check availability:

```bash
lsof -i :3018
lsof -i :4018
```

---

# 🗄️ Database Setup (Isolated)

```bash
sudo -u postgres psql
```

```sql
CREATE DATABASE nishka_db;

CREATE USER nishka_user WITH ENCRYPTED PASSWORD 'YOUR_PASSWORD';

ALTER DATABASE nishka_db OWNER TO nishka_user;

GRANT ALL PRIVILEGES ON DATABASE nishka_db TO nishka_user;

\c nishka_db

GRANT ALL ON SCHEMA public TO nishka_user;

\q
```

---

# 📥 Clone Repository

```bash
cd /var/www
git clone git@github.com:YOUR_USERNAME/YOUR_REPO.git nishka-app
cd nishka-app
```

---

# ⚙️ Backend Setup (Express + Prisma)

```bash
cd backend
npm install
```

## Create `.env`

```env
NODE_ENV=production
PORT=4018
DATABASE_URL="postgresql://nishka_user:PASSWORD@localhost:5432/nishka_db"
JWT_SECRET="your_secret"
FRONTEND_URL="https://nishka.worqithelpdesk.com"
```

## Prisma Setup

```bash
npx prisma generate
npx prisma migrate deploy
```

## Start Backend

```bash
pm2 start server.js --name nishka-backend
pm2 save
```

---

# 🌐 Frontend Setup (Next.js)

```bash
cd ../frontend
npm install
```

## Create `.env.local` (IMPORTANT)

```env
NEXT_PUBLIC_API_URL="https://nishka.worqithelpdesk.com/api"
NEXT_PUBLIC_SOCKET_URL="https://nishka.worqithelpdesk.com"
```

## Clean Build (VERY IMPORTANT)

```bash
rm -rf .next
npm run build
```

## Start Frontend (Force Port)

```bash
pm2 start npm --name nishka-frontend -- start -- -p 3018
pm2 save
```

---

# 🔄 PM2 Startup (Auto Restart on Reboot)

```bash
pm2 startup
```

Run the command it outputs.

---

# 🌍 Nginx Configuration

```bash
nano /etc/nginx/sites-available/nishka
```

## Add:

```nginx
server {
    server_name nishka.worqithelpdesk.com;

    # Frontend (Next.js)
    location / {
        proxy_pass http://localhost:3018;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }

    # Backend API (IMPORTANT: NO trailing slash)
    location /api/ {
        proxy_pass http://localhost:4018;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }

    # WebSocket (Socket.IO)
    location /socket.io/ {
        proxy_pass http://localhost:4018;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
    }

    # Uploads (Static Files)
    location /uploads/ {
        alias /var/www/nishka-app/backend/uploads/;
        access_log off;
        expires 30d;
    }

    listen 443 ssl;
    ssl_certificate /etc/letsencrypt/live/nishka.worqithelpdesk.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/nishka.worqithelpdesk.com/privkey.pem;
}
```

---

## Enable Site

```bash
ln -s /etc/nginx/sites-available/nishka /etc/nginx/sites-enabled/
nginx -t
systemctl restart nginx
```

---

# 🔒 SSL Setup

```bash
apt install certbot python3-certbot-nginx -y
certbot --nginx -d nishka.worqithelpdesk.com
```

---

# 🧪 Testing

### Backend

```bash
curl http://localhost:4018/api/auth/check-setup
```

### Frontend

```bash
curl http://localhost:3018
```

### Domain

```
https://nishka.worqithelpdesk.com
```

### Upload Test

```
https://nishka.worqithelpdesk.com/uploads/<filename>
```

---

# 🚨 Common Issues & Fixes

---

## ❌ 502 Bad Gateway

**Cause:** Wrong nginx proxy_pass

❌ Wrong:

```nginx
proxy_pass http://localhost:4018/;
```

✅ Correct:

```nginx
proxy_pass http://localhost:4018;
```

---

## ❌ API calling localhost

**Cause:** Frontend built with wrong env

**Fix:**

```bash
rm -rf .next
npm run build
```

---

## ❌ WebSocket not working

Ensure:

```nginx
location /socket.io/ {
    proxy_pass http://localhost:4018;
}
```

---

## ❌ Uploads not loading

Ensure:

```nginx
alias /var/www/nishka-app/backend/uploads/;
```

---

## ❌ Port conflict

Check:

```bash
lsof -i :PORT
```

---

# 🎯 Final Architecture

```
Browser
   ↓
nishka.worqithelpdesk.com (Nginx)
   ↓
Frontend (3018) → Next.js
Backend (4018) → Express + Prisma
Uploads → /var/www/nishka-app/backend/uploads
Database → PostgreSQL (isolated)
```

---

# ✅ Done

Your application is now:

* Production-ready ✅
* SSL secured ✅
* Isolated from other apps ✅
* Restart-safe (PM2) ✅
* Supports uploads ✅
* Supports WebSockets ✅

---

# 🚀 Optional Improvements

* CI/CD (auto deploy from GitHub)
* Zero downtime deploy
* Monitoring (PM2 + alerts)
* Move uploads to S3/CDN

---
