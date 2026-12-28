FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

RUN apk add --no-cache su-exec

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY lib.js server.js entrypoint.sh ./
RUN chmod 755 /app/entrypoint.sh && mkdir -p /data/uploads/keys && chown -R node:node /app /data

ENV PORT=8080
ENV DATA_DIR=/data
EXPOSE 8080

USER root
ENTRYPOINT ["/app/entrypoint.sh"]
