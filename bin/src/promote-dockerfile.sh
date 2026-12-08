#!/bin/bash
# promote-dockerfile.sh - Dockerfile generators for different project types

generate_dockerfile() {
    local dir="$1"
    local stype="$2"
    local service_name="$3"
    
    # Remove trailing slash if present
    dir="${dir%/}"
    
    # Check if Dockerfile already exists
    if [ -f "$dir/Dockerfile" ]; then
        log_info "Dockerfile already exists for $service_name"
        return 0
    fi
    
    # Detect package manager
    local pkg_manager="npm"
    if [ -f "$dir/pnpm-lock.yaml" ]; then
        pkg_manager="pnpm"
    elif [ -f "$dir/yarn.lock" ]; then
        pkg_manager="yarn"
    fi
    
    local dockerfile_content=""
    
    case "$stype" in
        vite)
            dockerfile_content=$(generate_vite_dockerfile "$service_name" "$pkg_manager")
            ;;
        nestjs)
            dockerfile_content=$(generate_nestjs_dockerfile "$service_name" "$pkg_manager")
            ;;
        nextjs)
            dockerfile_content=$(generate_nextjs_dockerfile "$service_name" "$pkg_manager")
            ;;
        nodejs)
            dockerfile_content=$(generate_nodejs_dockerfile "$service_name" "$pkg_manager")
            ;;
        *)
            log_warning "Unknown service type: $stype"
            return 1
            ;;
    esac
    
    if [ -n "$dockerfile_content" ]; then
        echo "$dockerfile_content" > "$dir/Dockerfile"
        return 0
    fi
    
    return 1
}

generate_vite_dockerfile() {
    local service_name="$1"
    local pkg_manager="$2"
    
    local install_cmd="npm install"
    local runner="npm"
    
    case "$pkg_manager" in
        pnpm)
            install_cmd="pnpm install"
            runner="pnpm"
            ;;
        yarn)
            install_cmd="yarn install"
            runner="yarn"
            ;;
    esac
    
    local pnpm_install=""
    if [ "$pkg_manager" = "pnpm" ]; then
        pnpm_install="RUN npm install -g pnpm"
    fi
    
    cat << EOF
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
$pnpm_install
RUN $install_cmd --frozen-lockfile

# Copy source
COPY . .

# Build
RUN ${runner} run build

# Production stage
FROM nginx:alpine

# Copy built files
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx config
RUN echo 'server { \\
    listen 3000; \\
    server_name localhost; \\
    root /usr/share/nginx/html; \\
    index index.html; \\
    location / { \\
        try_files \$uri \$uri/ /index.html; \\
    } \\
}' > /etc/nginx/conf.d/default.conf

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
EOF
}

generate_nestjs_dockerfile() {
    local service_name="$1"
    local pkg_manager="$2"
    
    local install_cmd="npm install"
    local runner="npm"
    
    case "$pkg_manager" in
        pnpm)
            install_cmd="pnpm install"
            runner="pnpm"
            ;;
        yarn)
            install_cmd="yarn install"
            runner="yarn"
            ;;
    esac
    
    local pnpm_install=""
    if [ "$pkg_manager" = "pnpm" ]; then
        pnpm_install="RUN npm install -g pnpm"
    fi
    
    cat << EOF
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
$pnpm_install
RUN $install_cmd --frozen-lockfile

# Copy source
COPY . .

# Build
RUN ${runner} run build

# Production stage
FROM node:20-alpine

WORKDIR /app

# Copy built files and dependencies
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./

# Copy prisma if exists
COPY --from=builder /app/prisma ./prisma 2>/dev/null || true

EXPOSE 3000

CMD ["node", "dist/main.js"]
EOF
}

generate_nextjs_dockerfile() {
    local service_name="$1"
    local pkg_manager="$2"
    
    cat << EOF
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
RUN npm install --frozen-lockfile

# Copy source
COPY . .

# Build
RUN npm run build

# Production stage
FROM node:20-alpine

WORKDIR /app

ENV NODE_ENV=production

# Copy built files
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/public ./public

EXPOSE 3000

CMD ["npm", "start"]
EOF
}

generate_nodejs_dockerfile() {
    local service_name="$1"
    local pkg_manager="$2"
    
    local install_cmd="npm install"
    local runner="npm"
    
    case "$pkg_manager" in
        pnpm)
            install_cmd="pnpm install"
            runner="pnpm"
            ;;
        yarn)
            install_cmd="yarn install"
            runner="yarn"
            ;;
    esac
    
    local pnpm_install=""
    if [ "$pkg_manager" = "pnpm" ]; then
        pnpm_install="RUN npm install -g pnpm"
    fi
    
    cat << EOF
FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
$pnpm_install
RUN $install_cmd --frozen-lockfile

# Copy source
COPY . .

# Build if build script exists
RUN ${runner} run build 2>/dev/null || true

EXPOSE 3000

CMD ["${runner}", "start"]
EOF
}
