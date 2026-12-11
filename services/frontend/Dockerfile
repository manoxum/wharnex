FROM node:22-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund --progress=false
COPY . .
COPY --from=wharnex_appearance . /shared/appearance
ARG VITE_API_URL=
ENV VITE_API_URL=$VITE_API_URL
ARG VITE_WHARNEX_DEVELOPMENT_MODE=false
ENV VITE_WHARNEX_DEVELOPMENT_MODE=$VITE_WHARNEX_DEVELOPMENT_MODE
ARG VITE_WHARNESS_INSTANCE_ID=
ENV VITE_WHARNESS_INSTANCE_ID=$VITE_WHARNESS_INSTANCE_ID
# `npm run build` is `tsc -b && vite build`. The type-check already gates the host build that runs before the images
# (make build-stage), so the image only bundles; repeating tsc here cost ~25 s per change.
RUN npx vite build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
