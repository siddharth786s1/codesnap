FROM node:16-alpine

WORKDIR /app

# Copy package.json and package-lock.json files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the application code
COPY . .

# Set environment variables based on .env file or override with build args
ARG NODE_ENV=production
ENV NODE_ENV=$NODE_ENV

# Expose the service port
EXPOSE 3001

# Start the application
CMD ["npm", "start"]
