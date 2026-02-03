# 🫟 Melt - Development Environment Setup

## Overview

This guide will get you up and running with the Melt development environment in ~30 minutes.

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Repository Setup](#2-repository-setup)
3. [Backend Setup](#3-backend-setup)
4. [Mobile App Setup](#4-mobile-app-setup)
5. [Running Everything](#5-running-everything)
6. [Development Tools](#6-development-tools)
7. [Troubleshooting](#7-troubleshooting)

---

## 1. Prerequisites

### Required Software

| Software | Version | Installation |
|----------|---------|--------------|
| **Node.js** | 20 LTS | [nodejs.org](https://nodejs.org) or `nvm install 20` |
| **pnpm** | 8+ | `npm install -g pnpm` |
| **Docker** | Latest | [docker.com](https://docker.com) |
| **Git** | 2.40+ | [git-scm.com](https://git-scm.com) |
| **Expo CLI** | Latest | `npm install -g expo-cli` |
| **EAS CLI** | Latest | `npm install -g eas-cli` |

### For iOS Development (Mac only)

| Software | Version | Installation |
|----------|---------|--------------|
| **Xcode** | 15+ | App Store |
| **CocoaPods** | Latest | `sudo gem install cocoapods` |
| **iOS Simulator** | iOS 17+ | Via Xcode |

### For Android Development

| Software | Version | Installation |
|----------|---------|--------------|
| **Android Studio** | Latest | [developer.android.com](https://developer.android.com/studio) |
| **Java JDK** | 17 | `brew install openjdk@17` |
| **Android SDK** | API 34 | Via Android Studio |

### Recommended Tools

| Tool | Purpose | Installation |
|------|---------|--------------|
| **VS Code** | Editor | [code.visualstudio.com](https://code.visualstudio.com) |
| **TablePlus** | Database GUI | [tableplus.com](https://tableplus.com) |
| **Insomnia/Postman** | API testing | [insomnia.rest](https://insomnia.rest) |
| **Expo Go** | Mobile testing | App Store / Play Store |

---

## 2. Repository Setup

### Clone the Repositories

```bash
# Create workspace directory
mkdir -p ~/projects/melt && cd ~/projects/melt

# Clone repositories
git clone git@github.com:melt-app/melt-api.git
git clone git@github.com:melt-app/melt-mobile.git
git clone git@github.com:melt-app/melt-web.git  # Optional

# Repository structure
melt/
├── melt-api/       # Backend API
├── melt-mobile/    # React Native app
└── melt-web/       # Next.js web app (optional)
```

### Install Dependencies

```bash
# Backend
cd melt-api
pnpm install

# Mobile
cd ../melt-mobile
pnpm install

# Web (if applicable)
cd ../melt-web
pnpm install
```

---

## 3. Backend Setup

### 3.1 Start Infrastructure Services

```bash
cd melt-api

# Start PostgreSQL, Redis, and MinIO (S3-compatible storage)
docker compose up -d

# Verify services are running
docker compose ps
```

**docker-compose.yml:**

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: melt-postgres
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: melt
      POSTGRES_PASSWORD: melt_dev_password
      POSTGRES_DB: melt_dev
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U melt -d melt_dev"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: melt-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5

  minio:
    image: minio/minio:latest
    container_name: melt-minio
    ports:
      - "9000:9000"
      - "9001:9001"
    environment:
      MINIO_ROOT_USER: melt_access_key
      MINIO_ROOT_PASSWORD: melt_secret_key
    volumes:
      - minio_data:/data
    command: server /data --console-address ":9001"

  # Optional: Redis Commander (GUI for Redis)
  redis-commander:
    image: rediscommander/redis-commander:latest
    container_name: melt-redis-commander
    ports:
      - "8081:8081"
    environment:
      REDIS_HOSTS: local:redis:6379
    depends_on:
      - redis

volumes:
  postgres_data:
  redis_data:
  minio_data:
```

### 3.2 Environment Configuration

```bash
# Copy example environment file
cp .env.example .env

# Edit .env with your local settings
```

**.env (development):**

```bash
# ===========================================
# APPLICATION
# ===========================================
NODE_ENV=development
PORT=3001
HOST=0.0.0.0
LOG_LEVEL=debug

# ===========================================
# DATABASE
# ===========================================
DATABASE_URL=postgresql://melt:melt_dev_password@localhost:5432/melt_dev

# ===========================================
# REDIS
# ===========================================
REDIS_URL=redis://localhost:6379

# ===========================================
# AUTHENTICATION
# ===========================================
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# ===========================================
# STORAGE (MinIO / S3)
# ===========================================
S3_ENDPOINT=http://localhost:9000
S3_BUCKET=melt-dev
S3_ACCESS_KEY=melt_access_key
S3_SECRET_KEY=melt_secret_key
S3_REGION=us-east-1
S3_FORCE_PATH_STYLE=true

# CDN URL (for file downloads)
CDN_URL=http://localhost:9000/melt-dev

# ===========================================
# EMAIL (development - use Mailpit or console)
# ===========================================
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=noreply@melt.app

# ===========================================
# PUSH NOTIFICATIONS (optional for dev)
# ===========================================
EXPO_ACCESS_TOKEN=

# ===========================================
# EXTERNAL SERVICES (optional for dev)
# ===========================================
# SENTRY_DSN=
# POSTHOG_API_KEY=

# ===========================================
# FEATURE FLAGS
# ===========================================
ENABLE_SIGNUP=true
ENABLE_SOCIAL_AUTH=false
```

### 3.3 Database Setup

```bash
# Run database migrations
pnpm db:migrate

# Seed development data
pnpm db:seed

# (Optional) Reset database completely
pnpm db:reset
```

**package.json scripts:**

```json
{
  "scripts": {
    "db:migrate": "kysely migrate:latest",
    "db:migrate:down": "kysely migrate:down",
    "db:migrate:make": "kysely migrate:make",
    "db:seed": "tsx scripts/seed.ts",
    "db:reset": "pnpm db:migrate:down && pnpm db:migrate && pnpm db:seed"
  }
}
```

### 3.4 Create S3 Bucket

```bash
# Using MinIO Client (mc)
brew install minio/stable/mc

# Configure MinIO alias
mc alias set melt http://localhost:9000 melt_access_key melt_secret_key

# Create bucket
mc mb melt/melt-dev

# Set bucket policy (public read for thumbnails)
mc anonymous set download melt/melt-dev/thumbnails
```

### 3.5 Start Backend Server

```bash
# Development mode with hot reload
pnpm dev

# Output:
# 🫟 Melt API starting...
# ✅ Database connected
# ✅ Redis connected
# ✅ S3 connected
# 🚀 Server listening on http://localhost:3001
# 📡 WebSocket ready on ws://localhost:3001
```

### 3.6 Verify Backend

```bash
# Health check
curl http://localhost:3001/health

# Expected response:
# {"status":"ok","version":"1.0.0","timestamp":"2025-01-29T12:00:00Z"}

# API docs (if enabled)
open http://localhost:3001/docs
```

---

## 4. Mobile App Setup

### 4.1 Environment Configuration

```bash
cd melt-mobile

# Copy example environment
cp .env.example .env
```

**.env (mobile):**

```bash
# API Configuration
EXPO_PUBLIC_API_URL=http://localhost:3001/v1
EXPO_PUBLIC_SOCKET_URL=ws://localhost:3001

# For physical device testing, use your machine's IP
# EXPO_PUBLIC_API_URL=http://192.168.1.100:3001/v1
# EXPO_PUBLIC_SOCKET_URL=ws://192.168.1.100:3001
```

### 4.2 iOS Setup (Mac only)

```bash
# Install CocoaPods dependencies
cd ios && pod install && cd ..

# Or use npx
npx pod-install
```

### 4.3 Android Setup

```bash
# Ensure Android SDK is configured
# Add to ~/.zshrc or ~/.bashrc:
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/platform-tools

# Create Android Virtual Device (AVD) via Android Studio
# Or use: avdmanager create avd -n Pixel_6_API_34 -k "system-images;android-34;google_apis;arm64-v8a"
```

### 4.4 Start Development Server

```bash
# Start Expo development server
pnpm start

# Or with specific options:
pnpm start --clear  # Clear cache
pnpm start --ios    # Open iOS simulator
pnpm start --android # Open Android emulator
```

### 4.5 Running on Devices

**iOS Simulator:**
```bash
pnpm ios
# Or press 'i' in the Expo CLI
```

**Android Emulator:**
```bash
pnpm android
# Or press 'a' in the Expo CLI
```

**Physical Device (Expo Go):**
1. Install "Expo Go" from App Store / Play Store
2. Scan QR code from terminal
3. Make sure device is on same network as dev machine

**Development Build (for native modules):**
```bash
# Create development build
eas build --profile development --platform ios
eas build --profile development --platform android

# Install on device/simulator and connect to dev server
```

---

## 5. Running Everything

### 5.1 Quick Start Script

Create a script to start everything:

```bash
#!/bin/bash
# scripts/dev-start.sh

echo "🫟 Starting Melt development environment..."

# Start Docker services
echo "📦 Starting Docker services..."
cd ~/projects/melt/melt-api
docker compose up -d

# Wait for services
echo "⏳ Waiting for services to be ready..."
sleep 5

# Start backend
echo "🚀 Starting backend..."
cd ~/projects/melt/melt-api
pnpm dev &

# Wait for backend
sleep 3

# Start mobile
echo "📱 Starting mobile app..."
cd ~/projects/melt/melt-mobile
pnpm start

echo "✅ Development environment ready!"
```

### 5.2 VS Code Workspace

Create a workspace file for multi-repo development:

```json
// melt.code-workspace
{
  "folders": [
    {
      "name": "🔧 API",
      "path": "melt-api"
    },
    {
      "name": "📱 Mobile",
      "path": "melt-mobile"
    },
    {
      "name": "🌐 Web",
      "path": "melt-web"
    }
  ],
  "settings": {
    "typescript.preferences.importModuleSpecifier": "relative",
    "editor.formatOnSave": true,
    "editor.defaultFormatter": "esbenp.prettier-vscode",
    "editor.codeActionsOnSave": {
      "source.fixAll.eslint": true
    }
  },
  "extensions": {
    "recommendations": [
      "esbenp.prettier-vscode",
      "dbaeumer.vscode-eslint",
      "bradlc.vscode-tailwindcss",
      "prisma.prisma",
      "ms-azuretools.vscode-docker"
    ]
  }
}
```

### 5.3 Terminal Layout (iTerm2 / tmux)

```
┌─────────────────────────────────────────────────────────────┐
│                    Docker Logs                               │
│  docker compose logs -f                                      │
├─────────────────────────────┬───────────────────────────────┤
│      Backend Server         │      Mobile Server            │
│  cd melt-api && pnpm dev    │  cd melt-mobile && pnpm start │
├─────────────────────────────┴───────────────────────────────┤
│                    Shell (for commands)                      │
└─────────────────────────────────────────────────────────────┘
```

---

## 6. Development Tools

### 6.1 VS Code Extensions

**Required:**
- ESLint (`dbaeumer.vscode-eslint`)
- Prettier (`esbenp.prettier-vscode`)
- TypeScript (`ms-vscode.vscode-typescript-next`)

**Recommended:**
- GitLens (`eamodio.gitlens`)
- Docker (`ms-azuretools.vscode-docker`)
- Thunder Client (`rangav.vscode-thunder-client`)
- React Native Tools (`msjsdiag.vscode-react-native`)
- Expo Tools (`expo.vscode-expo-tools`)
- Tailwind CSS (`bradlc.vscode-tailwindcss`)
- Error Lens (`usernamehw.errorlens`)

### 6.2 VS Code Settings

```json
// .vscode/settings.json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit",
    "source.organizeImports": "explicit"
  },
  "typescript.preferences.importModuleSpecifier": "relative",
  "typescript.updateImportsOnFileMove.enabled": "always",
  "files.associations": {
    "*.css": "tailwindcss"
  },
  "[typescript]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  },
  "[typescriptreact]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  },
  "[json]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  }
}
```

### 6.3 Debug Configurations

```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug API",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "pnpm",
      "runtimeArgs": ["dev"],
      "cwd": "${workspaceFolder}/melt-api",
      "console": "integratedTerminal",
      "internalConsoleOptions": "neverOpen"
    },
    {
      "name": "Debug API Tests",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "pnpm",
      "runtimeArgs": ["test", "--", "--watch"],
      "cwd": "${workspaceFolder}/melt-api",
      "console": "integratedTerminal"
    },
    {
      "name": "Attach to Expo",
      "type": "reactnative",
      "request": "attach",
      "cwd": "${workspaceFolder}/melt-mobile",
      "platform": "exponent"
    }
  ]
}
```

### 6.4 Database Tools

**TablePlus Connection:**
```
Host: localhost
Port: 5432
User: melt
Password: melt_dev_password
Database: melt_dev
```

**psql CLI:**
```bash
# Connect to database
psql postgresql://melt:melt_dev_password@localhost:5432/melt_dev

# Useful commands
\dt                 # List tables
\d+ users           # Describe table
\x                  # Toggle expanded output
SELECT * FROM users LIMIT 5;
```

### 6.5 Redis Tools

**Redis CLI:**
```bash
redis-cli

# Useful commands
KEYS *              # List all keys
GET key             # Get value
MONITOR             # Watch all commands
INFO                # Server info
FLUSHALL            # Clear all data (careful!)
```

**Redis Commander:**
```
URL: http://localhost:8081
```

### 6.6 API Testing

**Import OpenAPI spec to Insomnia/Postman:**
1. Open Insomnia/Postman
2. Import from file: `docs/openapi.yaml`
3. Set environment variable: `baseUrl = http://localhost:3001/v1`

**Example requests collection:**
```
📁 Auth
  ├── POST Register
  ├── POST Login
  ├── POST Refresh Token
  └── POST Logout

📁 Projects
  ├── GET List Projects
  ├── POST Create Project
  └── GET Project Details

📁 Messages
  ├── GET Channel Messages
  ├── POST Send Message
  └── POST Elevate to Task
```

---

## 7. Troubleshooting

### Common Issues

#### Docker Issues

```bash
# Container won't start
docker compose down -v  # Remove volumes
docker compose up -d    # Recreate

# Port already in use
lsof -i :5432  # Find process using port
kill -9 <PID>  # Kill process

# Out of disk space
docker system prune -a  # Clean up unused images
```

#### Database Issues

```bash
# Connection refused
# Check if PostgreSQL is running:
docker compose ps

# Migration failed
pnpm db:migrate:down  # Rollback
pnpm db:migrate       # Re-run

# Reset everything
pnpm db:reset
```

#### Mobile Issues

```bash
# Metro bundler issues
pnpm start --clear

# iOS build issues
cd ios && pod install --repo-update && cd ..

# Android build issues
cd android && ./gradlew clean && cd ..

# Expo cache issues
expo start -c

# Node modules issues
rm -rf node_modules
pnpm install
```

#### Network Issues (Physical Device)

```bash
# Find your IP address
# Mac:
ipconfig getifaddr en0

# Update .env with your IP
EXPO_PUBLIC_API_URL=http://192.168.1.XXX:3001/v1

# Ensure firewall allows connections
# Mac: System Preferences > Security > Firewall > Allow
```

#### WebSocket Connection Issues

```bash
# Check if WebSocket server is running
wscat -c ws://localhost:3001

# If connection refused, verify:
# 1. Backend is running
# 2. CORS is configured
# 3. No proxy blocking WebSocket
```

### Getting Help

1. **Check the logs:**
   ```bash
   # Backend logs
   docker compose logs -f
   
   # Mobile logs
   # Check terminal or React Native Debugger
   ```

2. **Search existing issues:**
   - [GitHub Issues](https://github.com/melt-app/melt-api/issues)

3. **Ask in Slack:**
   - `#dev-help` channel

4. **Pair with teammate:**
   - Schedule a quick debugging session

---

## Quick Reference

### Useful Commands

```bash
# Backend
pnpm dev              # Start development server
pnpm test             # Run tests
pnpm test:watch       # Run tests in watch mode
pnpm lint             # Lint code
pnpm typecheck        # TypeScript check
pnpm db:migrate       # Run migrations
pnpm db:seed          # Seed database
pnpm db:reset         # Reset database

# Mobile
pnpm start            # Start Expo server
pnpm ios              # Run on iOS simulator
pnpm android          # Run on Android emulator
pnpm lint             # Lint code
pnpm typecheck        # TypeScript check
pnpm test             # Run tests
eas build --profile development  # Create dev build

# Docker
docker compose up -d   # Start services
docker compose down    # Stop services
docker compose logs -f # View logs
docker compose ps      # Check status
```

### Development URLs

| Service | URL |
|---------|-----|
| API | http://localhost:3001 |
| API Docs | http://localhost:3001/docs |
| WebSocket | ws://localhost:3001 |
| PostgreSQL | localhost:5432 |
| Redis | localhost:6379 |
| Redis Commander | http://localhost:8081 |
| MinIO Console | http://localhost:9001 |
| MinIO API | http://localhost:9000 |

### Test Accounts (after seeding)

| Email | Password | Role |
|-------|----------|------|
| alex@melt.app | password123 | Owner |
| sarah@melt.app | password123 | Member |
| mike@melt.app | password123 | Member |

---

*Happy coding! 🫟*
