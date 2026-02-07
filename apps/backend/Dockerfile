FROM node:20-alpine AS build
WORKDIR /app

COPY package.json tsconfig.json ./
COPY src ./src
COPY apps/backend ./apps/backend
COPY examples ./examples
COPY tests ./tests

RUN npm install
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

EXPOSE 8787
CMD ["node", "dist/apps/backend/server.js"]
