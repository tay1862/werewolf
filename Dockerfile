FROM node:20-alpine AS frontend-build
WORKDIR /build/client
COPY client/package.json ./
RUN npm install
COPY client/ ./
RUN npm run build

FROM node:20-alpine
WORKDIR /app

COPY server/package.json ./server/
RUN cd server && npm install --omit=dev

COPY server/ ./server/
COPY --from=frontend-build /build/client/dist ./client/dist

RUN mkdir -p /app/uploads /app/data /app/cards

COPY alphaWolf.png bodyguard.png cupid.png doctor.png drunk.png fool.png hunter.png mayor.png seer.png tanner.png villager.png werewolf.png witch.png ./cards/

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "server/index.js"]
