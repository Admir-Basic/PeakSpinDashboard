# PeakSpin dashboard (produkcija). Gradi se na serveru (../backend/deploy/docker-compose.yml).
FROM node:22-bookworm-slim
RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
ENV NODE_ENV=production
EXPOSE 3100
CMD ["pnpm", "start"]
