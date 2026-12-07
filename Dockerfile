# syntax=docker/dockerfile:1

# Tahap 1: pasang dependensi produksi saja (tanpa PGlite dan alat uji).
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Tahap 2: image akhir yang dijalankan.
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    TRUST_PROXY=1
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY scripts ./scripts
COPY db ./db
COPY docker-entrypoint.sh ./docker-entrypoint.sh

# Jalan sebagai pengguna non-root bawaan image Node.
RUN chmod +x ./docker-entrypoint.sh
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
