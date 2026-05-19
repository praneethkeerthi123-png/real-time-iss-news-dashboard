# Real-Time ISS & News Dashboard

A modern React + Vite dashboard for tracking the International Space Station, browsing space news, viewing charts, and chatting with a dashboard-only assistant.

## Features

- Live ISS map with Leaflet
- ISS latitude, longitude, speed, altitude, and path history
- People currently in space
- Latest spaceflight news cards
- News search, sorting, refresh, and localStorage cache
- Recharts speed and news distribution charts
- Floating chatbot that only answers from dashboard data
- Dark/light mode with localStorage persistence.
- Responsive glassmorphism UI with loading and toast states

## Run Locally

```bash
npm install
npm run dev
```

## Environment Variables

Create a `.env` file from `.env.example`:

```bash
VITE_NEWS_API_KEY=your_newsapi_key_here
VITE_AI_TOKEN=your_huggingface_token_here
```

Never commit the real `.env` file.

## Build

```bash
npm run build
```
