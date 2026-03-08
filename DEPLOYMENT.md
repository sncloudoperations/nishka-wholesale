# Deploying to VPS (Ubuntu Server)

This guide provides step-by-step instructions for deploying the upgraded application to a Ubuntu VPS with Nginx and PM2.

## Prerequisites

- Ubuntu 20.04/22.04 LTS
- Node.js 18+ & npm
- PostgreSQL/MySQL Database
- Nginx
- PM2 (`npm install -g pm2`)

## 1. Clone & Install

```bash
git clone <your-repo-url>
cd jewellery-

# Backend Setup
cd backend
npm install
cp .env.example .env # Update with production values
npm run db:generate

# Frontend Setup
cd ../frontend
npm install
cp .env.example .env.local # Update with production values
npm run build
```

## 2. Environment Variables (.env)

Ensure your backend `.env` has:
```env
NODE_ENV=production
PORT=4015
FRONTEND_URL=https://yourdomain.com
DATABASE_URL="your-production-db-url"
JWT_SECRET="your-strong-secret"
```

## 3. Database Migrations

Run migrations to ensure the production database schema is up-to-date:
```bash
cd backend
npm run db:migrate
```

## 4. Start Services with PM2

```bash
cd backend
pm2 start server.js --name erp-api

cd ../frontend
pm2 start "npm run start" --name erp-frontend
```

## 5. Nginx Configuration

Create a config file at `/etc/nginx/sites-available/erp`:

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # Frontend
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:4015;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Socket.IO
    location /socket.io {
        proxy_pass http://localhost:4015;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
    }
}
```

Enable the site and restart Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/erp /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## 6. Troubleshooting

- **Logs**: Check `backend/logs/error.log` for backend crashes.
- **PM2 Logs**: Run `pm2 logs`.
- **Health Check**: Visit `https://yourdomain.com/api/health` to verify connectivity.
