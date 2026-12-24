FROM node:24-alpine
WORKDIR /app
COPY site/package.json site/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit
COPY site/*.js ./
COPY site/public ./public
USER node
EXPOSE 3291
HEALTHCHECK --interval=30s --timeout=4s CMD wget -qO- http://127.0.0.1:3291/api/health >/dev/null || exit 1
CMD ["node","main.js"]
