# node-api/Dockerfile
# Multi-arch Node.js runtime image for the analyze API
FROM node:20-alpine

WORKDIR /app

# Install dependencies without needing a local package.json
# This keeps the image reproducible even if built standalone
RUN npm init -y \
 && npm install express multer dotenv node-fetch@2 form-data cors \
 && npm cache clean --force

# Copy source files
COPY server.js ./
COPY scoreEngine.js ./

# Expose port
ENV PORT=8080
EXPOSE 8080

# Environment variables (override via runtime .env or -e flags)
# LT_BASE_URL=http://host.docker.internal:3000/api/lt
# WHISPER_API_URL= # optional
# OPENAI_API_KEY=   # optional
# VOSK_MODEL_PATH=  # optional
# GENTLE_URL=       # optional
# MFA_DATA_DIR=     # optional

CMD ["node", "server.js"]
