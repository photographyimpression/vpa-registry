FROM node:24-alpine
WORKDIR /app/site
RUN apk add --no-cache font-dejavu fontconfig && fc-cache -f
COPY site/package.json site/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit
COPY site/*.js ./
COPY site/public ./public
COPY public/banner-template.png public/vpa-logo-192.png public/vpa-logo-square.png public/favicon.ico public/favicon-32.png public/apple-touch-icon.png /app/public/
USER node
EXPOSE 3291
HEALTHCHECK --interval=30s --timeout=4s CMD wget -qO- http://127.0.0.1:3291/api/health >/dev/null || exit 1
CMD ["node","main.js"]
