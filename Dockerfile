# Production image (built by Railway from this file): one Node process serves the Next.js pages, the Express API
# under /api/v1, Socket.IO and the pg-boss jobs. The database is Neon and files go to Cloudinary; their connection
# strings and the app secrets are service variables, passed in as environment variables at run time, never baked in.
FROM node:24-slim

# Prisma's engines need OpenSSL; ca-certificates for TLS to Neon and Cloudinary.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Run as the image's unprivileged "node" user.
WORKDIR /app
RUN chown node:node /app
USER node

# Placeholder connection string for `prisma generate` and `next build` only: neither connects to a database, and it
# is not kept in the image's environment.
ARG BUILD_DB=postgresql://build:build@localhost:5432/build

COPY --chown=node:node package.json package-lock.json prisma.config.ts ./
COPY --chown=node:node prisma ./prisma
RUN DATABASE_URL=$BUILD_DB npm ci --include=dev

COPY --chown=node:node . .
RUN DATABASE_URL=$BUILD_DB NEXT_TELEMETRY_DISABLED=1 npm run build

# Railway sets PORT at run time; 3000 is the default for a plain `docker run`.
ENV NODE_ENV=production \
  PORT=3000 \
  NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000

# Apply migrations, fill an empty catalogue with the demo data (the seed never touches a filled one), then start.
CMD ["sh", "-c", "npx prisma migrate deploy && npm run db:seed && npm start"]
