FROM node:24-slim AS build
WORKDIR /src
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM nginx:stable
COPY --from=build /src/dist /usr/share/nginx/html