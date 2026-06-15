FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy built application
COPY dist ./dist

# Create data directory
RUN mkdir -p data

# Health check
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:' + (process.env.PORT || 3013) + '/health', (res) => { if (res.statusCode !== 200) throw new Error(res.statusCode) })"

EXPOSE 3013

CMD ["node", "dist/index.js"]
