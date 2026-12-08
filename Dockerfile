FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --include=dev --include=optional
COPY . .
ARG BUILD_ID=local-vps
RUN NEXT_PUBLIC_AGHSAN_BUILD_ID="$BUILD_ID" node_modules/.bin/vite build --config vite.vps.config.ts

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production AGHSAN_DATA_DIR=/data
RUN install -d -o node -g node -m 0750 /data && touch /data/.keep && chown node:node /data/.keep
COPY --from=build /app/package.json /app/
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/dist /app/dist
COPY --from=build /app/drizzle /app/drizzle
COPY --from=build /app/deploy/vps /app/deploy/vps
USER node
EXPOSE 3000
CMD ["node", "deploy/vps/start.mjs"]
