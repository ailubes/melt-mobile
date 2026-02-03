# Melt App - Development Makefile
# Provides convenient commands for managing the Docker development environment

# Variables
DOCKER_COMPOSE := docker-compose
DOCKER_COMPOSE_DEV := docker-compose -f docker-compose.yml -f docker-compose.dev.yml
SERVER_DIR := melt-server
MOBILE_DIR := melt-mobile

# Colors for terminal output
BLUE := \033[36m
GREEN := \033[32m
YELLOW := \033[33m
RED := \033[31m
NC := \033[0m # No Color

.PHONY: help setup install up up-dev down down-volumes build logs logs-api logs-db db-migrate db-seed db-reset db-studio db-shell dev dev-server dev-mobile clean status health shell-api

# =============================================================================
# Help
# =============================================================================

help: ## Display available commands
	@echo "$(BLUE)Melt App - Available Commands$(NC)"
	@echo "================================"
	@echo ""
	@echo "$(GREEN)Setup and Installation:$(NC)"
	@echo "  make setup       - Initial setup (copy env files, install dependencies)"
	@echo "  make install     - Install dependencies for both server and mobile"
	@echo ""
	@echo "$(GREEN)Docker Management:$(NC)"
	@echo "  make up          - Start all services (docker-compose up -d)"
	@echo "  make up-dev      - Start services with development tools (pgAdmin)"
	@echo "  make down        - Stop all services"
	@echo "  make down-volumes - Stop and remove volumes (clean slate)"
	@echo "  make build       - Rebuild Docker images"
	@echo "  make logs        - View logs from all services"
	@echo "  make logs-api    - View API server logs only"
	@echo "  make logs-db     - View database logs only"
	@echo ""
	@echo "$(GREEN)Database Operations:$(NC)"
	@echo "  make db-migrate  - Run Prisma migrations"
	@echo "  make db-seed     - Seed the database"
	@echo "  make db-reset    - Reset database (drop, create, migrate, seed)"
	@echo "  make db-studio   - Open Prisma Studio"
	@echo "  make db-shell    - Open PostgreSQL shell"
	@echo ""
	@echo "$(GREEN)Development:$(NC)"
	@echo "  make dev         - Start development environment (docker + mobile)"
	@echo "  make dev-server  - Start server in development mode"
	@echo "  make dev-mobile  - Start mobile app"
	@echo ""
	@echo "$(GREEN)Utility:$(NC)"
	@echo "  make clean       - Remove all containers, volumes, and images"
	@echo "  make status      - Check status of all services"
	@echo "  make health      - Check health of all services"
	@echo "  make shell-api   - Open shell in API container"
	@echo ""

# =============================================================================
# Setup and Installation
# =============================================================================

setup: ## Initial setup (copy env files, install dependencies)
	@echo "$(BLUE)Setting up Melt App...$(NC)"
	@echo "$(YELLOW)Copying environment files...$(NC)"
	@if [ ! -f $(SERVER_DIR)/.env ]; then \
		cp $(SERVER_DIR)/.env.example $(SERVER_DIR)/.env; \
		echo "$(GREEN)Created $(SERVER_DIR)/.env$(NC)"; \
	else \
		echo "$(YELLOW)$(SERVER_DIR)/.env already exists, skipping...$(NC)"; \
	fi
	@if [ ! -f $(MOBILE_DIR)/.env ]; then \
		echo "$(YELLOW)Please create $(MOBILE_DIR)/.env manually$(NC)"; \
	fi
	@echo "$(YELLOW)Installing dependencies...$(NC)"
	@$(MAKE) install
	@echo "$(GREEN)Setup complete!$(NC)"
	@echo "$(YELLOW)Next steps:$(NC)"
	@echo "  1. Update $(SERVER_DIR)/.env with your configuration"
	@echo "  2. Run 'make up' to start the services"

install: ## Install dependencies for both server and mobile
	@echo "$(BLUE)Installing server dependencies...$(NC)"
	@cd $(SERVER_DIR) && npm install
	@echo "$(GREEN)Server dependencies installed!$(NC)"
	@echo "$(BLUE)Installing mobile dependencies...$(NC)"
	@cd $(MOBILE_DIR) && npm install --legacy-peer-deps
	@echo "$(GREEN)Mobile dependencies installed!$(NC)"

# =============================================================================
# Docker Management
# =============================================================================

up: ## Start all services (docker-compose up -d)
	@echo "$(BLUE)Starting all services...$(NC)"
	@$(DOCKER_COMPOSE) up -d
	@echo "$(GREEN)Services started!$(NC)"
	@echo "$(YELLOW)API available at: http://localhost:3000$(NC)"
	@echo "$(YELLOW)PostgreSQL available at: localhost:5432$(NC)"
	@echo "$(YELLOW)Redis available at: localhost:6379$(NC)"

up-dev: ## Start services with development tools (pgAdmin)
	@echo "$(BLUE)Starting services with development tools...$(NC)"
	@$(DOCKER_COMPOSE_DEV) up -d
	@echo "$(GREEN)Services started!$(NC)"
	@echo "$(YELLOW)API available at: http://localhost:3000$(NC)"
	@echo "$(YELLOW)PostgreSQL available at: localhost:5432$(NC)"
	@echo "$(YELLOW)Redis available at: localhost:6379$(NC)"
	@echo "$(YELLOW)pgAdmin available at: http://localhost:5050$(NC)"

down: ## Stop all services
	@echo "$(BLUE)Stopping all services...$(NC)"
	@$(DOCKER_COMPOSE) down
	@echo "$(GREEN)Services stopped!$(NC)"

down-volumes: ## Stop and remove volumes (clean slate)
	@echo "$(RED)Stopping services and removing volumes...$(NC)"
	@$(DOCKER_COMPOSE) down -v
	@echo "$(GREEN)Services stopped and volumes removed!$(NC)"

build: ## Rebuild Docker images
	@echo "$(BLUE)Rebuilding Docker images...$(NC)"
	@$(DOCKER_COMPOSE) build --no-cache
	@echo "$(GREEN)Docker images rebuilt!$(NC)"

logs: ## View logs from all services
	@echo "$(BLUE)Showing logs from all services...$(NC)"
	@$(DOCKER_COMPOSE) logs -f

logs-api: ## View API server logs only
	@echo "$(BLUE)Showing API server logs...$(NC)"
	@$(DOCKER_COMPOSE) logs -f melt-api

logs-db: ## View database logs only
	@echo "$(BLUE)Showing database logs...$(NC)"
	@$(DOCKER_COMPOSE) logs -f melt-postgres

# =============================================================================
# Database Operations
# =============================================================================

db-migrate: ## Run Prisma migrations
	@echo "$(BLUE)Running Prisma migrations...$(NC)"
	@cd $(SERVER_DIR) && npx prisma migrate dev
	@echo "$(GREEN)Migrations complete!$(NC)"

db-seed: ## Seed the database
	@echo "$(BLUE)Seeding the database...$(NC)"
	@cd $(SERVER_DIR) && npx ts-node prisma/seed.ts
	@echo "$(GREEN)Database seeded!$(NC)"

db-reset: ## Reset database (drop, create, migrate, seed)
	@echo "$(RED)Resetting database...$(NC)"
	@cd $(SERVER_DIR) && npx prisma migrate reset --force
	@echo "$(GREEN)Database reset complete!$(NC)"

db-studio: ## Open Prisma Studio
	@echo "$(BLUE)Opening Prisma Studio...$(NC)"
	@cd $(SERVER_DIR) && npx prisma studio &
	@echo "$(GREEN)Prisma Studio opened at http://localhost:5555$(NC)"

db-shell: ## Open PostgreSQL shell
	@echo "$(BLUE)Opening PostgreSQL shell...$(NC)"
	@$(DOCKER_COMPOSE) exec melt-postgres psql -U melt_user -d melt_db

# =============================================================================
# Development
# =============================================================================

dev: ## Start development environment (docker + mobile)
	@echo "$(BLUE)Starting development environment...$(NC)"
	@$(MAKE) up-dev
	@echo "$(GREEN)Docker services started!$(NC)"
	@echo "$(YELLOW)Starting mobile app in new terminal...$(NC)"
	@cd $(MOBILE_DIR) && npm start

dev-server: ## Start server in development mode
	@echo "$(BLUE)Starting server in development mode...$(NC)"
	@cd $(SERVER_DIR) && npm run dev

dev-mobile: ## Start mobile app
	@echo "$(BLUE)Starting mobile app...$(NC)"
	@cd $(MOBILE_DIR) && npm start

# =============================================================================
# Utility
# =============================================================================

clean: ## Remove all containers, volumes, and images
	@echo "$(RED)Cleaning up all Docker resources...$(NC)"
	@$(DOCKER_COMPOSE) down -v --rmi all --remove-orphans
	@docker system prune -f
	@echo "$(GREEN)Cleanup complete!$(NC)"

status: ## Check status of all services
	@echo "$(BLUE)Checking service status...$(NC)"
	@$(DOCKER_COMPOSE) ps

health: ## Check health of all services
	@echo "$(BLUE)Checking health of all services...$(NC)"
	@echo "$(YELLOW)API Health:$(NC)"
	@curl -s http://localhost:3000/health || echo "$(RED)API is not responding$(NC)"
	@echo ""
	@echo "$(YELLOW)PostgreSQL Health:$(NC)"
	@$(DOCKER_COMPOSE) exec -T melt-postgres pg_isready -U melt_user -d melt_db || echo "$(RED)PostgreSQL is not ready$(NC)"
	@echo ""
	@echo "$(YELLOW)Redis Health:$(NC)"
	@$(DOCKER_COMPOSE) exec -T melt-redis redis-cli ping || echo "$(RED)Redis is not responding$(NC)"

shell-api: ## Open shell in API container
	@echo "$(BLUE)Opening shell in API container...$(NC)"
	@$(DOCKER_COMPOSE) exec melt-api sh
