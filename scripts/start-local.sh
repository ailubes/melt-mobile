#!/usr/bin/env bash

# Melt App - Local Development Startup Script
# POSIX-compliant startup script for macOS, Linux, and Git Bash on Windows

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color
BOLD='\033[1m'

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

# Helper functions
print_header() {
    echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════════${NC}"
    echo -e "${BOLD}${BLUE}  $1${NC}"
    echo -e "${BOLD}${BLUE}═══════════════════════════════════════════════════════════════${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

print_info() {
    echo -e "${CYAN}ℹ $1${NC}"
}

print_step() {
    echo -e "${BLUE}→ $1${NC}"
}

# Check if a command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
check_prerequisites() {
    print_header "Checking Prerequisites"
    
    local missing_deps=()
    
    # Check Docker
    if command_exists docker; then
        local docker_version
        docker_version=$(docker --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
        print_success "Docker found (version ${docker_version})"
    else
        print_error "Docker not found"
        missing_deps+=("Docker")
    fi
    
    # Check Docker Compose
    if command_exists docker-compose; then
        local compose_version
        compose_version=$(docker-compose --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
        print_success "Docker Compose found (version ${compose_version})"
    else
        print_error "Docker Compose not found"
        missing_deps+=("Docker Compose")
    fi
    
    # Check Node.js
    if command_exists node; then
        local node_version
        node_version=$(node --version | sed 's/v//')
        print_success "Node.js found (version ${node_version})"
        
        # Check if version is at least 18
        local major_version
        major_version=$(echo "$node_version" | cut -d. -f1)
        if [ "$major_version" -lt 18 ]; then
            print_warning "Node.js version ${node_version} is older than recommended (18+)"
        fi
    else
        print_error "Node.js not found"
        missing_deps+=("Node.js (recommended: v18+)")
    fi
    
    # Check npm
    if command_exists npm; then
        local npm_version
        npm_version=$(npm --version)
        print_success "npm found (version ${npm_version})"
    else
        print_error "npm not found"
        missing_deps+=("npm")
    fi
    
    # Check Git Bash on Windows
    if [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" || "$OSTYPE" == "win32" ]]; then
        print_info "Running on Windows (Git Bash)"
    fi
    
    if [ ${#missing_deps[@]} -ne 0 ]; then
        echo ""
        print_error "Missing prerequisites. Please install:"
        for dep in "${missing_deps[@]}"; do
            echo "  - ${dep}"
        done
        echo ""
        print_info "Installation guides:"
        echo "  Docker: https://docs.docker.com/get-docker/"
        echo "  Node.js: https://nodejs.org/ (LTS version recommended)"
        exit 1
    fi
    
    print_success "All prerequisites satisfied!"
    echo ""
}

# Setup environment files
setup_environment() {
    print_header "Setting Up Environment Files"
    
    # Server environment
    if [ ! -f "${PROJECT_ROOT}/melt-server/.env" ]; then
        if [ -f "${PROJECT_ROOT}/melt-server/.env.example" ]; then
            print_step "Creating melt-server/.env from .env.example"
            cp "${PROJECT_ROOT}/melt-server/.env.example" "${PROJECT_ROOT}/melt-server/.env"
            print_success "Created melt-server/.env"
        else
            print_warning "No .env.example found in melt-server"
        fi
    else
        print_success "melt-server/.env already exists"
    fi
    
    # Mobile environment
    if [ ! -f "${PROJECT_ROOT}/melt-mobile/.env" ]; then
        print_step "Creating melt-mobile/.env"
        cat > "${PROJECT_ROOT}/melt-mobile/.env" << EOF
# Melt Mobile App - Environment Configuration
NODE_ENV=development
API_URL=http://localhost:3000
WS_URL=ws://localhost:3000
EOF
        print_success "Created melt-mobile/.env"
    else
        print_success "melt-mobile/.env already exists"
    fi
    
    echo ""
}

# Install dependencies
install_dependencies() {
    print_header "Installing Dependencies"
    
    # Server dependencies
    print_step "Installing server dependencies..."
    cd "${PROJECT_ROOT}/melt-server"
    if [ ! -d "node_modules" ]; then
        npm install
        print_success "Server dependencies installed"
    else
        print_info "Server node_modules already exists, skipping npm install"
        print_info "Run 'npm install' manually in melt-server if you need to update dependencies"
    fi
    
    # Mobile dependencies
    print_step "Installing mobile dependencies..."
    cd "${PROJECT_ROOT}/melt-mobile"
    if [ ! -d "node_modules" ]; then
        npm install --legacy-peer-deps
        print_success "Mobile dependencies installed"
    else
        print_info "Mobile node_modules already exists, skipping npm install"
        print_info "Run 'npm install --legacy-peer-deps' manually in melt-mobile if you need to update dependencies"
    fi
    
    cd "${PROJECT_ROOT}"
    echo ""
}

# Start Docker services
start_docker_services() {
    print_header "Starting Docker Services"
    
    # Stop any existing containers
    print_step "Stopping any existing containers..."
    docker-compose -f docker-compose.yml -f docker-compose.dev.yml down --remove-orphans 2>/dev/null || true
    
    # Build and start services
    print_step "Building and starting services..."
    docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
    
    print_success "Docker services started"
    echo ""
}

# Wait for services to be healthy
wait_for_services() {
    print_header "Waiting for Services to be Ready"
    
    local max_attempts=30
    local attempt=0
    
    print_step "Waiting for PostgreSQL..."
    while [ $attempt -lt $max_attempts ]; do
        if docker-compose -f docker-compose.yml -f docker-compose.dev.yml ps | grep -q "postgres.*healthy\|Up"; then
            print_success "PostgreSQL is ready"
            break
        fi
        attempt=$((attempt + 1))
        echo -n "."
        sleep 2
    done
    
    if [ $attempt -eq $max_attempts ]; then
        print_error "PostgreSQL failed to start within 60 seconds"
        print_info "Check logs with: docker-compose -f docker-compose.yml -f docker-compose.dev.yml logs melt-postgres"
        exit 1
    fi
    
    attempt=0
    print_step "Waiting for API Server..."
    while [ $attempt -lt $max_attempts ]; do
        if curl -s http://localhost:3000/health >/dev/null 2>&1 || \
           docker-compose -f docker-compose.yml -f docker-compose.dev.yml ps | grep -q "melt-api.*Up"; then
            print_success "API Server is ready"
            break
        fi
        attempt=$((attempt + 1))
        echo -n "."
        sleep 2
    done
    
    if [ $attempt -eq $max_attempts ]; then
        print_warning "API Server may not be fully ready yet"
        print_info "You can check logs with: docker-compose -f docker-compose.yml -f docker-compose.dev.yml logs melt-api"
    fi
    
    # Additional wait for services to fully initialize
    print_step "Waiting for services to stabilize..."
    sleep 3
    
    echo ""
}

# Run database migrations
run_migrations() {
    print_header "Running Database Migrations"
    
    cd "${PROJECT_ROOT}/melt-server"
    
    # Generate Prisma client
    print_step "Generating Prisma client..."
    npx prisma generate
    print_success "Prisma client generated"
    
    # Run migrations
    print_step "Running database migrations..."
    npx prisma migrate dev --name init --skip-generate || npx prisma migrate deploy
    print_success "Database migrations completed"
    
    cd "${PROJECT_ROOT}"
    echo ""
}

# Seed database
seed_database() {
    print_header "Database Seeding"
    
    read -p "Would you like to seed the database with sample data? (y/N): " -n 1 -r
    echo
    
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        print_step "Seeding database..."
        cd "${PROJECT_ROOT}/melt-server"
        npx prisma db seed || npx ts-node prisma/seed.ts
        cd "${PROJECT_ROOT}"
        print_success "Database seeded successfully"
    else
        print_info "Skipping database seeding"
    fi
    
    echo ""
}

# Display final status and information
display_status() {
    print_header "Melt App - Development Environment Ready!"
    
    echo ""
    echo -e "${BOLD}${CYAN}Service URLs:${NC}"
    echo "  🌐 API Server:    http://localhost:3000"
    echo "  📱 Mobile App:    npx expo start (from melt-mobile directory)"
    echo "  🗄️  PostgreSQL:    localhost:5432"
    echo "  🔧 pgAdmin:       http://localhost:5050 (if configured)"
    
    echo ""
    echo -e "${BOLD}${CYAN}Default Credentials:${NC}"
    echo "  Database: melt_user / melt_password"
    echo "  (Check melt-server/.env for actual credentials)"
    
    echo ""
    echo -e "${BOLD}${CYAN}Useful Commands:${NC}"
    echo "  View logs:        docker-compose -f docker-compose.yml -f docker-compose.dev.yml logs -f"
    echo "  Stop services:    docker-compose -f docker-compose.yml -f docker-compose.dev.yml down"
    echo "  Restart server:   docker-compose -f docker-compose.yml -f docker-compose.dev.yml restart melt-api"
    echo "  Reset DB:         docker-compose -f docker-compose.yml -f docker-compose.dev.yml down -v"
    
    echo ""
    echo -e "${BOLD}${CYAN}Next Steps:${NC}"
    echo "  1. Start the mobile app:"
    echo "     cd melt-mobile && npx expo start"
    echo ""
    echo "  2. Open the mobile app on:"
    echo "     - iOS Simulator (press 'i' in Expo CLI)"
    echo "     - Android Emulator (press 'a' in Expo CLI)"
    echo "     - Physical device (scan QR code with Expo Go app)"
    echo ""
    echo "  3. API documentation will be available at:"
    echo "     http://localhost:3000/api/docs"
    
    echo ""
    echo -e "${BOLD}${GREEN}Happy coding! 🚀${NC}"
    echo ""
}

# Error handler
error_handler() {
    print_error "An error occurred on line $1"
    print_info "Check the output above for more details"
    exit 1
}

# Set up error handling
trap 'error_handler $LINENO' ERR

# Main execution
main() {
    echo -e "${BOLD}${BLUE}"
    cat << "EOF"
    __  _______  ________  ______
   /  |/  / __ \/_  __/ / / / __ \
  / /|_/ / / / / / / / / / / / / /
 / /  / / /_/ / / / / /_/ / /_/ /
/_/  /_/_____/ /_/  \____/\____/

EOF
    echo -e "${NC}"
    
    print_header "Local Development Setup"
    print_info "Project root: ${PROJECT_ROOT}"
    echo ""
    
    # Run all setup steps
    check_prerequisites
    setup_environment
    install_dependencies
    start_docker_services
    wait_for_services
    run_migrations
    seed_database
    display_status
}

# Run main function
main "$@"
