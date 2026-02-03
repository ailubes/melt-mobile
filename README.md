# 🫟 Melt App

A real-time collaboration platform for teams, featuring chat messaging, task management, decision tracking, and file sharing.

## Overview

Melt is a full-stack collaboration application consisting of:

- **Backend API** (`melt-server/`) - Node.js/Express API with Prisma ORM, PostgreSQL, Redis, and Socket.io for real-time features
- **Mobile App** (`melt-mobile/`) - React Native/Expo mobile application

The project uses Docker for containerized development, making it easy to get started with a consistent environment across all platforms.

---

## Prerequisites

Before you begin, ensure you have the following installed:

| Software | Version | Purpose | Installation |
|----------|---------|---------|--------------|
| **Docker** | 20.10+ | Container runtime | [docker.com](https://www.docker.com/get-started) |
| **Docker Compose** | 2.0+ | Multi-container orchestration | Included with Docker Desktop |
| **Node.js** | 20 LTS | JavaScript runtime | [nodejs.org](https://nodejs.org) or `nvm install 20` |
| **npm** | 9+ | Package manager | Included with Node.js |
| **Git** | 2.40+ | Version control | [git-scm.com](https://git-scm.com) |

### For Mobile Development

| Software | Purpose | Installation |
|----------|---------|--------------|
| **Expo CLI** | React Native development | `npm install -g @expo/cli` |
| **Expo Go** | Mobile testing | [iOS App Store](https://apps.apple.com/app/expo-go/id982107779) / [Google Play](https://play.google.com/store/apps/details?id=host.exp.exponent) |

### Optional Tools

| Tool | Purpose | Installation |
|------|---------|--------------|
| **Make** | Build automation | Included on macOS/Linux; Windows: `choco install make` or use Git Bash |
| **TablePlus/pgAdmin** | Database GUI | [tableplus.com](https://tableplus.com) / Included with `make up-dev` |
| **Insomnia/Postman** | API testing | [insomnia.rest](https://insomnia.rest) |

---

## Quick Start

Get the Melt app running locally in just a few steps:

### 1. Clone and Setup

```bash
# Clone the repository
git clone <repository-url>
cd melt-app

# Run initial setup (installs dependencies, copies env files)
make setup
```

### 2. Configure Environment

```bash
# The setup command copies melt-server/.env.example to melt-server/.env
# Review and update the environment file if needed:
cat melt-server/.env
```

### 3. Start the Backend

```bash
# Start all Docker services (PostgreSQL, Redis, API Server)
make up

# Or start with development tools (includes pgAdmin)
make up-dev
```

### 4. Start the Mobile App

```bash
# In a new terminal, start the mobile app
make dev-mobile

# Or manually:
cd melt-mobile && npm start
```

### 5. Access the Application

- **API Server**: http://localhost:3000
- **pgAdmin** (if using `up-dev`): http://localhost:5050
- **Mobile App**: Scan the QR code with Expo Go app

---

## Detailed Setup

### Backend Setup (Docker)

The backend runs entirely in Docker containers. No local Node.js installation is required for the backend.

#### Start Services

```bash
# Start all services in detached mode
docker-compose up -d

# Or use the Makefile command
make up
```

#### Development Mode with Hot Reload

```bash
# Start with development overrides (hot-reload + pgAdmin)
make up-dev

# This uses docker-compose.dev.yml which:
# - Mounts source code for hot-reloading
# - Enables verbose PostgreSQL logging
# - Starts pgAdmin for database management
```

### Database Configuration

The database is automatically configured when containers start:

```bash
# Run migrations manually (if needed)
make db-migrate

# Seed the database with sample data
make db-seed

# Reset database (drop, recreate, migrate, seed)
make db-reset

# Open Prisma Studio (visual database editor)
make db-studio
```

#### Default Database Credentials

| Setting | Value |
|---------|-------|
| Database | `melt_db` |
| Username | `melt_user` |
| Password | `melt_password` |
| Host | `localhost` (or `melt-postgres` from within Docker) |
| Port | `5432` |

### Mobile App Setup

The mobile app requires Node.js installed locally.

```bash
# Install dependencies
cd melt-mobile
npm install

# Start the Expo development server
npm start

# Or run on specific platform
npm run android
npm run ios      # macOS only
```

### Environment Variables

#### Server Environment (`melt-server/.env`)

```bash
# Server Configuration
PORT=3000
NODE_ENV=development

# Database (Docker uses melt-postgres as hostname)
DATABASE_URL="postgresql://melt_user:melt_password@melt-postgres:5432/melt_db?schema=public"

# JWT (change these in production!)
JWT_SECRET=your-super-secret-jwt-key
JWT_REFRESH_SECRET=your-super-secret-refresh-key
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# CORS (allow mobile dev server)
CORS_ORIGIN=http://localhost:8081,http://localhost:19006,exp://localhost:19000

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_DIR=uploads
```

#### Mobile Environment (`melt-mobile/.env`)

```bash
# API Configuration
API_BASE_URL=http://localhost:3000
API_TIMEOUT=30000

# Socket Configuration
SOCKET_URL=http://localhost:3000

# Environment
NODE_ENV=development
APP_ENV=local

# Expo Configuration
EXPO_PUBLIC_API_URL=http://localhost:3000
EXPO_PUBLIC_SOCKET_URL=http://localhost:3000
```

---

## Available Commands

The project includes a [`Makefile`](Makefile:1) with convenient commands:

### Setup and Installation

| Command | Description |
|---------|-------------|
| `make help` | Display all available commands |
| `make setup` | Initial setup (copy env files, install dependencies) |
| `make install` | Install dependencies for both server and mobile |

### Docker Management

| Command | Description |
|---------|-------------|
| `make up` | Start all services (production mode) |
| `make up-dev` | Start services with development tools (pgAdmin) |
| `make down` | Stop all services |
| `make down-volumes` | Stop and remove volumes (clean slate) |
| `make build` | Rebuild Docker images |
| `make logs` | View logs from all services |
| `make logs-api` | View API server logs only |
| `make logs-db` | View database logs only |

### Database Operations

| Command | Description |
|---------|-------------|
| `make db-migrate` | Run Prisma migrations |
| `make db-seed` | Seed the database with sample data |
| `make db-reset` | Reset database (drop, create, migrate, seed) |
| `make db-studio` | Open Prisma Studio at http://localhost:5555 |
| `make db-shell` | Open PostgreSQL shell |

### Development

| Command | Description |
|---------|-------------|
| `make dev` | Start full development environment (Docker + mobile) |
| `make dev-server` | Start server in development mode (local Node.js) |
| `make dev-mobile` | Start mobile app |

### Utility

| Command | Description |
|---------|-------------|
| `make clean` | Remove all containers, volumes, and images |
| `make status` | Check status of all services |
| `make health` | Check health of all services |
| `make shell-api` | Open shell in API container |

---

## Services Overview

### API Server (`melt-api`)

- **Port**: `3000`
- **Technology**: Node.js 20, Express, TypeScript
- **Features**: REST API, Socket.io for real-time communication
- **Health Check**: http://localhost:3000/health

### PostgreSQL (`melt-postgres`)

- **Port**: `5432`
- **Image**: `postgres:15-alpine`
- **Purpose**: Primary database for application data
- **Volume**: `melt-postgres-data` (persistent storage)

### Redis (`melt-redis`)

- **Port**: `6379`
- **Image**: `redis:7-alpine`
- **Purpose**: Session storage, caching, real-time presence
- **Volume**: `melt-redis-data` (persistent storage)

### pgAdmin (`melt-pgadmin`) - Development Only

- **Port**: `5050`
- **Image**: `dpage/pgadmin4:latest`
- **Purpose**: Web-based PostgreSQL management tool
- **Access**: http://localhost:5050
- **Default Login**: `admin@melt.local` / `admin`

---

## Development Workflow

### Running in Development Mode

```bash
# Option 1: Use the combined command
make dev

# Option 2: Run separately (recommended for better control)
# Terminal 1 - Start Docker services
make up-dev

# Terminal 2 - Start mobile app
make dev-mobile
```

### Viewing Logs

```bash
# All services
make logs

# Specific service
make logs-api    # API server
make logs-db     # PostgreSQL

# Or use docker-compose directly
docker-compose logs -f melt-api
```

### Running Database Migrations

```bash
# After modifying prisma/schema.prisma
make db-migrate

# This runs: npx prisma migrate dev
```

### Accessing pgAdmin

1. Start services with development tools: `make up-dev`
2. Open http://localhost:5050 in your browser
3. Login with credentials from `melt-server/.env.docker`:
   - Email: `admin@melt.local`
   - Password: `admin`
4. The PostgreSQL server is pre-configured in `servers.json`

### Connecting to Database Shell

```bash
# Open PostgreSQL interactive shell
make db-shell

# Run SQL queries
\dt                    # List tables
\d "User"              # Describe User table
SELECT * FROM "User";  # Query users
```

---

## Troubleshooting

### Port Conflicts

**Issue**: `bind: address already in use`

**Solution**: Check what's using the port and stop it, or change ports:

```bash
# Find process using port 3000
lsof -i :3000        # macOS/Linux
netstat -ano | findstr :3000  # Windows

# Change ports in docker-compose.yml or .env files
```

### Database Connection Issues

**Issue**: `Can't reach database server at melt-postgres:5432`

**Solutions**:

1. Ensure database container is running:
   ```bash
   make status
   ```

2. Check database logs:
   ```bash
   make logs-db
   ```

3. Reset the database:
   ```bash
   make down-volumes
   make up
   ```

### Docker Permission Issues

**Issue**: `permission denied while trying to connect to Docker daemon`

**Solutions**:

1. **Linux**: Add your user to the docker group:
   ```bash
   sudo usermod -aG docker $USER
   # Log out and back in
   ```

2. **Windows/macOS**: Ensure Docker Desktop is running

### Mobile App Connection Issues

**Issue**: Mobile app can't connect to API

**Solutions**:

1. **Check API URL**: Ensure `API_BASE_URL` in `melt-mobile/.env` uses your machine's IP:
   ```bash
   # Find your IP address
   ipconfig          # Windows
   ifconfig          # macOS/Linux
   
   # Update melt-mobile/.env
   API_BASE_URL=http://192.168.x.x:3000
   ```

2. **Firewall**: Ensure port 3000 is not blocked by firewall

3. **Same Network**: Ensure mobile device and computer are on the same WiFi network

### Prisma/Migration Issues

**Issue**: Migration failures or schema drift

**Solutions**:

```bash
# Reset database completely
make db-reset

# Or manually:
docker-compose exec melt-api npx prisma migrate reset --force

# Regenerate Prisma client
cd melt-server && npx prisma generate
```

### Container Won't Start

**Issue**: Container exits immediately

**Solutions**:

```bash
# Check logs for errors
make logs

# Rebuild images
make build

# Clean and restart
make clean
make up
```

---

## Project Structure

```
melt-app/
├── Makefile                    # Build automation commands
├── docker-compose.yml          # Base Docker services
├── docker-compose.dev.yml      # Development overrides
├── docs/                       # Documentation
│   ├── 01-database-schema.md
│   ├── 02-openapi-spec.md
│   └── ...
├── melt-server/                # Backend API
│   ├── Dockerfile
│   ├── prisma/
│   │   ├── schema.prisma       # Database schema
│   │   └── seed.ts             # Seed data
│   ├── src/
│   │   ├── index.ts            # Entry point
│   │   ├── config/             # Configuration
│   │   ├── middleware/         # Express middleware
│   │   ├── routes/             # API routes
│   │   └── ...
│   ├── .env.example            # Example environment
│   ├── .env.docker             # Docker environment
│   └── package.json
└── melt-mobile/                # React Native App
    ├── App.tsx                 # Entry point
    ├── app.json                # Expo configuration
    ├── src/
    │   ├── api/                # API client & services
    │   ├── app/                # Expo Router screens
    │   ├── components/         # React components
    │   ├── hooks/              # Custom hooks
    │   ├── stores/             # Zustand state management
    │   ├── theme/              # Styling & theming
    │   └── types/              # TypeScript types
    ├── .env                    # Environment variables
    └── package.json
```

---

## Contributing

1. Create a feature branch: `git checkout -b feature/my-feature`
2. Make your changes
3. Run tests: `npm test` (in respective directories)
4. Commit changes: `git commit -m "Add my feature"`
5. Push to branch: `git push origin feature/my-feature`
6. Create a Pull Request

---

## License

[MIT License](LICENSE)

---

## Support

For issues and questions:

- Check the [documentation](docs/)
- Review [troubleshooting](#troubleshooting) section
- Open an issue on GitHub
