FROM node:24-alpine
LABEL org.opencontainers.image.source=https://github.com/seeburginrun/dungeons-on-rails
WORKDIR /app
COPY LICENSE ./
COPY package.json server.js safe.js accounts.js ai.js open5e.js game.js monsters.js monsters.json magic.json monster-about.json ./
COPY adventures ./adventures
COPY public ./public
COPY art ./art
COPY licences ./licences
ENV DOR_DATA=/data PORT=8770
EXPOSE 8770
VOLUME /data
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8770/healthz || exit 1
CMD ["node", "server.js"]
