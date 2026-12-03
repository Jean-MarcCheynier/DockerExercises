FROM node:24-alpine AS build-env
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:stable-alpine-perl AS production-env
COPY --from=build-env /app/build/client /usr/share/nginx/html
EXPOSE 80
