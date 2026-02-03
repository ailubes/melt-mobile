@echo off
setlocal EnableDelayedExpansion

:: Melt App - Local Development Startup Script for Windows
:: Works on Windows Command Prompt and PowerShell

:: Enable ANSI escape codes for colors
for /f "tokens=*" %%a in ('echo prompt $E ^| cmd') do set "ESC=%%a"

:: Colors for output
set "RED=%ESC%[0;31m"
set "GREEN=%ESC%[0;32m"
set "YELLOW=%ESC%[1;33m"
set "BLUE=%ESC%[0;34m"
set "CYAN=%ESC%[0;36m"
set "NC=%ESC%[0m"
set "BOLD=%ESC%[1m"

:: Script directory and project root
set "SCRIPT_DIR=%~dp0"
set "PROJECT_ROOT=%SCRIPT_DIR%.."
cd /d "%PROJECT_ROOT%"
set "PROJECT_ROOT=%CD%"

:: Track errors
set "ERROR_OCCURRED=0"

:: =============================================================================
:: Helper Functions
:: =============================================================================

goto :main

:print_header
echo.
echo %BOLD%%BLUE%===============================================================%NC%
echo %BOLD%%BLUE%  %~1%NC%
echo %BOLD%%BLUE%===============================================================%NC%
echo.
goto :eof

:print_success
echo %GREEN%[OK] %~1%NC%
goto :eof

:print_error
echo %RED%[ERROR] %~1%NC%
set "ERROR_OCCURRED=1"
goto :eof

:print_warning
echo %YELLOW%[WARNING] %~1%NC%
goto :eof

:print_info
echo %CYAN%[INFO] %~1%NC%
goto :eof

:print_step
echo %BLUE%[--^>] %~1%NC%
goto :eof

:check_command
where %~1 >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    exit /b 0
) else (
    exit /b 1
)
goto :eof

:: =============================================================================
:: Check Prerequisites
:: =============================================================================

:check_prerequisites
call :print_header "Checking Prerequisites"

set "MISSING_DEPS="

:: Check Docker
call :check_command docker
if %ERRORLEVEL% EQU 0 (
    for /f "tokens=*" %%v in ('docker --version 2^>nul') do (
        echo %%v | findstr /r "[0-9]\.[0-9]\.[0-9]" >nul
        if !ERRORLEVEL! EQU 0 (
            call :print_success "Docker found (%%v)"
        ) else (
            call :print_success "Docker found"
        )
    )
) else (
    call :print_error "Docker not found"
    set "MISSING_DEPS=!MISSING_DEPS! Docker"
)

:: Check Docker Compose
call :check_command docker-compose
if %ERRORLEVEL% EQU 0 (
    for /f "tokens=*" %%v in ('docker-compose --version 2^>nul') do (
        call :print_success "Docker Compose found (%%v)"
    )
) else (
    :: Try 'docker compose' (newer versions)
    docker compose version >nul 2>&1
    if !ERRORLEVEL! EQU 0 (
        call :print_success "Docker Compose (plugin) found"
        set "DOCKER_COMPOSE_CMD=docker compose"
    ) else (
        call :print_error "Docker Compose not found"
        set "MISSING_DEPS=!MISSING_DEPS! Docker Compose"
    )
)

if not defined DOCKER_COMPOSE_CMD set "DOCKER_COMPOSE_CMD=docker-compose"

:: Check Node.js
call :check_command node
if %ERRORLEVEL% EQU 0 (
    for /f "tokens=*" %%v in ('node --version 2^>nul') do (
        set "NODE_VERSION=%%v"
        call :print_success "Node.js found (%%v)"

        :: Check if version is at least 18
        echo %%v | findstr /b "v1[8-9]" >nul
        if !ERRORLEVEL! NEQ 0 (
            echo %%v | findstr /b "v[2-9][0-9]" >nul
            if !ERRORLEVEL! NEQ 0 (
                call :print_warning "Node.js %%v is older than recommended (v18+)"
            )
        )
    )
) else (
    call :print_error "Node.js not found"
    set "MISSING_DEPS=!MISSING_DEPS! Node.js (recommended: v18+)"
)

:: Check npm
call :check_command npm
if %ERRORLEVEL% EQU 0 (
    for /f "tokens=*" %%v in ('npm --version 2^>nul') do (
        call :print_success "npm found (v%%v)"
    )
) else (
    call :print_error "npm not found"
    set "MISSING_DEPS=!MISSING_DEPS! npm"
)

:: Check Git (optional but recommended)
call :check_command git
if %ERRORLEVEL% EQU 0 (
    call :print_success "Git found"
) else (
    call :print_warning "Git not found (optional but recommended)"
)

:: Report missing dependencies
if not "!MISSING_DEPS!"=="" (
    echo.
    call :print_error "Missing prerequisites. Please install:"
    for %%d in (!MISSING_DEPS!) do (
        echo   - %%d
    )
    echo.
    call :print_info "Installation guides:"
    echo   Docker:    https://docs.docker.com/get-docker/
    echo   Node.js:   https://nodejs.org/ ^(LTS version recommended^)
    exit /b 1
)

call :print_success "All prerequisites satisfied!"
echo.
goto :eof

:: =============================================================================
:: Setup Environment Files
:: =============================================================================

:setup_environment
call :print_header "Setting Up Environment Files"

:: Server environment
if not exist "%PROJECT_ROOT%\melt-server\.env" (
    if exist "%PROJECT_ROOT%\melt-server\.env.example" (
        call :print_step "Creating melt-server\.env from .env.example"
        copy "%PROJECT_ROOT%\melt-server\.env.example" "%PROJECT_ROOT%\melt-server\.env" >nul
        call :print_success "Created melt-server\.env"
    ) else (
        call :print_warning "No .env.example found in melt-server"
    )
) else (
    call :print_success "melt-server\.env already exists"
)

:: Server .env.docker (copy from .env.docker if exists)
if not exist "%PROJECT_ROOT%\melt-server\.env.docker" (
    call :print_step "Creating melt-server\.env.docker"
    (
        echo # Docker Environment Variables
        echo # These variables are used by docker-compose files
        echo.
        echo # PostgreSQL Configuration
        echo POSTGRES_DB=melt_db
        echo POSTGRES_USER=melt_user
        echo POSTGRES_PASSWORD=melt_password
        echo POSTGRES_PORT=5432
        echo.
        echo # pgAdmin Configuration ^(development only^)
        echo PGADMIN_EMAIL=admin@melt.local
        echo PGADMIN_PASSWORD=admin
        echo PGADMIN_PORT=5050
        echo.
        echo # Database URL for Prisma
        echo DATABASE_URL=postgresql://melt_user:melt_password@melt-postgres:5432/melt_db?schema=public
        echo.
        echo # Redis Configuration
        echo REDIS_URL=redis://melt-redis:6379
        echo REDIS_HOST=melt-redis
        echo REDIS_PORT=6379
        echo.
        echo # Server Configuration
        echo PORT=3000
        echo NODE_ENV=development
        echo.
        echo # JWT Secrets ^(change these in production!^)
        echo JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
        echo JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-this-in-production
        echo JWT_EXPIRES_IN=15m
        echo JWT_REFRESH_EXPIRES_IN=7d
        echo.
        echo # CORS
        echo CORS_ORIGIN=http://localhost:8081
        echo.
        echo # File Upload
        echo MAX_FILE_SIZE=10485760
        echo UPLOAD_DIR=uploads
    ) > "%PROJECT_ROOT%\melt-server\.env.docker"
    call :print_success "Created melt-server\.env.docker"
) else (
    call :print_success "melt-server\.env.docker already exists"
)

:: Mobile environment
if not exist "%PROJECT_ROOT%\melt-mobile\.env" (
    call :print_step "Creating melt-mobile\.env"
    (
        echo # Melt Mobile App - Environment Configuration
        echo NODE_ENV=development
        echo API_URL=http://localhost:3000
        echo WS_URL=ws://localhost:3000
        echo.
        echo # API Configuration
        echo API_BASE_URL=http://localhost:3000
        echo API_TIMEOUT=30000
        echo.
        echo # Socket Configuration
        echo SOCKET_URL=http://localhost:3000
        echo.
        echo # Environment
        echo APP_ENV=local
        echo.
        echo # Expo Configuration
        echo EXPO_PUBLIC_API_URL=http://localhost:3000
        echo EXPO_PUBLIC_SOCKET_URL=http://localhost:3000
    ) > "%PROJECT_ROOT%\melt-mobile\.env"
    call :print_success "Created melt-mobile\.env"
) else (
    call :print_success "melt-mobile\.env already exists"
)

echo.
goto :eof

:: =============================================================================
:: Install Dependencies
:: =============================================================================

:install_dependencies
call :print_header "Installing Dependencies"

:: Server dependencies
call :print_step "Installing server dependencies..."
cd /d "%PROJECT_ROOT%\melt-server"
if not exist "node_modules" (
    call npm install
    if !ERRORLEVEL! NEQ 0 (
        call :print_error "Failed to install server dependencies"
        exit /b 1
    )
    call :print_success "Server dependencies installed"
) else (
    call :print_info "Server node_modules already exists, skipping npm install"
    call :print_info "Run 'npm install' manually in melt-server if you need to update dependencies"
)

:: Mobile dependencies
call :print_step "Installing mobile dependencies..."
cd /d "%PROJECT_ROOT%\melt-mobile"
if not exist "node_modules" (
    call npm install --legacy-peer-deps
    if !ERRORLEVEL! NEQ 0 (
        call :print_error "Failed to install mobile dependencies"
        exit /b 1
    )
    call :print_success "Mobile dependencies installed"
) else (
    call :print_info "Mobile node_modules already exists, skipping npm install"
    call :print_info "Run 'npm install --legacy-peer-deps' manually in melt-mobile if you need to update dependencies"
)

cd /d "%PROJECT_ROOT%"
echo.
goto :eof

:: =============================================================================
:: Start Docker Services
:: =============================================================================

:start_docker_services
call :print_header "Starting Docker Services"

:: Stop any existing containers
call :print_step "Stopping any existing containers..."
%DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml down --remove-orphans >nul 2>&1
call :print_success "Existing containers stopped"

:: Build and start services
call :print_step "Building and starting services..."
%DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml up -d --build
if %ERRORLEVEL% NEQ 0 (
    call :print_error "Failed to start Docker services"
    exit /b 1
)

call :print_success "Docker services started"
echo.
goto :eof

:: =============================================================================
:: Wait for Services to be Healthy
:: =============================================================================

:wait_for_services
call :print_header "Waiting for Services to be Ready"

set "MAX_ATTEMPTS=30"
set "ATTEMPT=0"

:: Wait for PostgreSQL
call :print_step "Waiting for PostgreSQL..."
:wait_postgres
if %ATTEMPT% GEQ %MAX_ATTEMPTS% goto :postgres_timeout
%DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml ps | findstr "postgres" | findstr "healthy\|Up" >nul
if %ERRORLEVEL% EQU 0 (
    call :print_success "PostgreSQL is ready"
    goto :postgres_done
)
set /a ATTEMPT+=1
<nul set /p ".=.">nul
timeout /t 2 /nobreak >nul
goto :wait_postgres

:postgres_timeout
call :print_error "PostgreSQL failed to start within 60 seconds"
call :print_info "Check logs with: %DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml logs melt-postgres"
exit /b 1

:postgres_done
echo.

:: Wait for API Server
set "ATTEMPT=0"
call :print_step "Waiting for API Server..."
:wait_api
if %ATTEMPT% GEQ %MAX_ATTEMPTS% goto :api_timeout

:: Try to connect to the health endpoint
powershell -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:3000/health' -TimeoutSec 2 -ErrorAction Stop; exit 0 } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    call :print_success "API Server is ready"
    goto :api_done
)

:: Fallback: check if container is running
%DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml ps | findstr "api\|server" | findstr "Up" >nul
if %ERRORLEVEL% EQU 0 (
    call :print_success "API Server container is running"
    goto :api_done
)

set /a ATTEMPT+=1
<nul set /p ".=.">nul
timeout /t 2 /nobreak >nul
goto :wait_api

:api_timeout
call :print_warning "API Server may not be fully ready yet"
call :print_info "You can check logs with: %DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml logs melt-api"

:api_done
echo.

:: Additional wait for services to fully initialize
call :print_step "Waiting for services to stabilize..."
timeout /t 3 /nobreak >nul

echo.
goto :eof

:: =============================================================================
:: Run Database Migrations
:: =============================================================================

:run_migrations
call :print_header "Running Database Migrations"

cd /d "%PROJECT_ROOT%\melt-server"

:: Generate Prisma client
call :print_step "Generating Prisma client..."
call npx prisma generate
if %ERRORLEVEL% NEQ 0 (
    call :print_error "Failed to generate Prisma client"
    exit /b 1
)
call :print_success "Prisma client generated"

:: Run migrations
call :print_step "Running database migrations..."
call npx prisma migrate deploy
if %ERRORLEVEL% NEQ 0 (
    call :print_warning "Migrate deploy failed, trying migrate dev..."
    call npx prisma migrate dev --name init --skip-generate
    if !ERRORLEVEL! NEQ 0 (
        call :print_error "Failed to run database migrations"
        exit /b 1
    )
)
call :print_success "Database migrations completed"

cd /d "%PROJECT_ROOT%"
echo.
goto :eof

:: =============================================================================
:: Seed Database
:: =============================================================================

:seed_database
call :print_header "Database Seeding"

set /p SEED_RESPONSE="Would you like to seed the database with sample data? (y/N): "

if /i "!SEED_RESPONSE!"=="y" (
    call :print_step "Seeding database..."
    cd /d "%PROJECT_ROOT%\melt-server"

    :: Try prisma db seed first
    call npx prisma db seed
    if %ERRORLEVEL% NEQ 0 (
        call :print_info "Prisma db seed failed, trying direct ts-node execution..."
        call npx ts-node prisma/seed.ts
        if !ERRORLEVEL! NEQ 0 (
            call :print_warning "Database seeding failed, but this is optional"
        ) else (
            call :print_success "Database seeded successfully"
        )
    ) else (
        call :print_success "Database seeded successfully"
    )

    cd /d "%PROJECT_ROOT%"
) else (
    call :print_info "Skipping database seeding"
)

echo.
goto :eof

:: =============================================================================
:: Display Status and Next Steps
:: =============================================================================

:display_status
call :print_header "Melt App - Development Environment Ready!"

echo.
echo %BOLD%%CYAN%Service URLs:%NC%
echo   API Server:    http://localhost:3000
echo   Mobile App:    npx expo start ^(from melt-mobile directory^)
echo   PostgreSQL:    localhost:5432
echo   pgAdmin:       http://localhost:5050 ^(if configured^)

echo.
echo %BOLD%%CYAN%Default Credentials:%NC%
echo   Database: melt_user / melt_password
echo   pgAdmin:  admin@melt.local / admin
echo   ^(Check melt-server/.env.docker for actual credentials^)

echo.
echo %BOLD%%CYAN%Useful Commands:%NC%
echo   View logs:        %DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml logs -f
echo   Stop services:    %DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml down
echo   Restart server:   %DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml restart melt-api
echo   Reset DB:         %DOCKER_COMPOSE_CMD% -f docker-compose.yml -f docker-compose.dev.yml down -v

echo.
echo %BOLD%%CYAN%Next Steps:%NC%
echo   1. Start the mobile app:
echo      cd melt-mobile ^&^& npx expo start
echo.
echo   2. Open the mobile app on:
echo      - iOS Simulator ^(press 'i' in Expo CLI^)
echo      - Android Emulator ^(press 'a' in Expo CLI^)
echo      - Physical device ^(scan QR code with Expo Go app^)
echo.
echo   3. API documentation will be available at:
echo      http://localhost:3000/api/docs

echo.
echo %BOLD%%GREEN%Happy coding!%NC%
echo.
goto :eof

:: =============================================================================
:: Error Handler
:: =============================================================================

:error_handler
call :print_error "An error occurred during setup"
call :print_info "Check the output above for more details"
exit /b 1

:: =============================================================================
:: Main Execution
:: =============================================================================

:main
echo.
echo %BOLD%%BLUE%
echo     __  _______  ________  ______
echo    /  ^|/  / __ \/_  __/ / / / __ \
echo   / /^|_/ / / / / / / / / / / / / /
echo  / /  / / /_/ / / / / /_/ / /_/ /
echo /_/  /_/_____/ /_/  \____/\____/
echo %NC%
echo.

call :print_header "Local Development Setup"
call :print_info "Project root: %PROJECT_ROOT%"
echo.

:: Run all setup steps
call :check_prerequisites
if %ERRORLEVEL% NEQ 0 goto :error_handler

call :setup_environment
if %ERRORLEVEL% NEQ 0 goto :error_handler

call :install_dependencies
if %ERRORLEVEL% NEQ 0 goto :error_handler

call :start_docker_services
if %ERRORLEVEL% NEQ 0 goto :error_handler

call :wait_for_services
if %ERRORLEVEL% NEQ 0 goto :error_handler

call :run_migrations
if %ERRORLEVEL% NEQ 0 goto :error_handler

call :seed_database
if %ERRORLEVEL% NEQ 0 goto :error_handler

call :display_status

endlocal
exit /b 0
