FROM node:24-alpine
WORKDIR /app
COPY package.json server.js ./
COPY public ./public
# /data must be a Coolify persistent volume, or registrations are lost on every redeploy.
RUN mkdir -p /data && chown node:node /data
ENV NODE_ENV=production PORT=3000 DB_FILE=/data/registrations.db
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "server.js"]
