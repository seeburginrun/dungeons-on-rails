FROM node:24-alpine
LABEL org.opencontainers.image.source=https://github.com/seeburginrun/questboard
WORKDIR /app
COPY package.json server.js game.js monsters.json ./
COPY adventures ./adventures
COPY public ./public
COPY licences ./licences
ENV QUESTBOARD_DATA=/data PORT=8770
EXPOSE 8770
VOLUME /data
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8770/healthz || exit 1
CMD ["node", "server.js"]
