#!/bin/bash

# AgentPay Setup Script
echo "🚀 Setting up AgentPay..."

# Check dependencies
if ! command -v pnpm &> /dev/null; then
    echo "❌ pnpm is not installed. Please install it first."
    exit 1
fi

# Install dependencies
echo "📦 Installing dependencies..."
pnpm install

# Copy .env files
echo "📝 Configuring environment..."
cp services/api/.env.example services/api/.env
cp services/webhook-worker/.env.example services/webhook-worker/.env
cp apps/dashboard/.env.local.example apps/dashboard/.env.local 2>/dev/null || echo "NEXT_PUBLIC_API_URL=http://localhost:3001" > apps/dashboard/.env.local

echo "✅ Setup complete! Next steps:"
echo "1. Update .env files with your database/redis credentials."
echo "2. Run 'pnpm db:migrate' to set up the database."
echo "3. Run 'pnpm dev' to start all services."
