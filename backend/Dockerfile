FROM node:18-slim

WORKDIR /workspace

COPY package.json .
RUN npm install --omit=dev

COPY . .

EXPOSE 5000

CMD ["npm", "start"]
