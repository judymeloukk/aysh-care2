# Production image for Hugging Face Spaces (Docker SDK): one Node process serves the Next.js pages, the Express API
# under /api/v1, Socket.IO and the pg-boss jobs. The database is Neon and files go to Cloudinary; their connection
# strings and the app secrets are Space secrets, passed in as environment variables at run time, never baked in.
FROM node:24-slim

# Prisma's engines need OpenSSL; ca-certificates for TLS to Neon and Cloudinary.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Spaces run the container as user id 1000, which is the image's "node" user.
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

ENV NODE_ENV=production \
  PORT=7860 \
  NEXT_TELEMETRY_DISABLED=1
EXPOSE 7860

# Apply migrations, fill an empty catalogue with the demo data (the seed never touches a filled one), then start.
CMD ["sh", "-c", "npx prisma migrate deploy && npm run db:seed && npm start"]
