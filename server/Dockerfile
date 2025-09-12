FROM node:20-alpine
WORKDIR /usr/src/app
COPY package.json package-lock.json* ./
RUN npm ci --production
COPY index.js ../mcp_docs ./
ENV PORT=3000
EXPOSE 3000
CMD ["node", "index.js"]
