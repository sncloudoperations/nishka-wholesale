#!/bin/bash
set -e

echo "🚀 Starting Deployment Process..."

# 1. Pull latest changes
echo "📥 Pulling latest code..."
git pull origin main

# 2. Update dependencies
echo "📦 Installing Node Modules..."
npm ci  # Use ci instead of install for strict parity with package-lock.json

# 3. Prisma Parity Enforcement
echo "⚙️  Generating Prisma Client..."
npx prisma generate

echo "🗄️  Applying Database Migrations..."
# CRITICAL: We strictly use 'migrate deploy' in production, never 'db push'
npx prisma migrate deploy

# 4. Restart Server
echo "🔄 Restarting Backend Server..."
pm2 restart backend || pm2 start server.js --name "backend"

echo "✅ Deployment Successful!"
