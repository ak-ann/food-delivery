
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci
COPY . .

ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=$VITE_API_URL

ARG VITE_MONGO_API_URL=http://localhost:3001/mongo
ENV VITE_MONGO_API_URL=$VITE_MONGO_API_URL

ARG VITE_SOCKET_POSTGRES_URL=http://localhost:3000
ENV VITE_SOCKET_POSTGRES_URL=$VITE_SOCKET_POSTGRES_URL

ARG VITE_SOCKET_MONGO_URL=http://localhost:3001
ENV VITE_SOCKET_MONGO_URL=$VITE_SOCKET_MONGO_URL

RUN npm run build
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
