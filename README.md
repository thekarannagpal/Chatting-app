# Message Aap Real-Time Chat Application

A high-performance, premium, real-time chat application built using a **React** frontend and a **Node.js + Express + Socket.io** backend. It features persistent chat history using **SQLite** (with a fallback local JSON database) and a modern, responsive, glassmorphic UI.

---

## Features

- **Instant Messaging**: Seamless, zero-latency messages sent and received via Socket.io.
- **Persistent History**: Chat logs are saved to a local SQLite database (`chat.db`) and retrieved automatically on page reload.
- **Express REST APIs**: Backed by secure endpoints for history retrieval and REST-based message posting.
- **Glassmorphism UI**: Beautiful styling utilizing Google Fonts (Outfit & Inter), rich gradients, glowing inputs, custom animated indicators, and responsive views.
- **Online Members List**: Real-time listing of active chat room users with pulsing green connection signals.
- **Typing Indicator**: Dynamic status notifications ("Alice is typing...") when users compose messages.
- **Connection Diagnostics**: Color-coded, real-time status signals (Connected/Connecting).

---

## Project Structure

```text
company_submission/
├── backend/
│   ├── chat.db            # SQLite Database (generated on startup)
│   ├── db.js              # Database helper (SQLite + JSON Fallback)
│   ├── server.js          # Express app & Socket.io server
│   └── package.json       # Backend configuration
├── frontend/
│   ├── src/
│   │   ├── App.css        # Premium Vanilla CSS styles
│   │   ├── App.jsx        # Core React component
│   │   └── main.jsx       # Entry point
│   ├── index.html         # Frontend template
│   └── package.json       # Frontend configuration
└── README.md              # Documentation
```

---

## Setup & Running the Application

### Prerequisites
- **Node.js** (v18.0.0 or higher recommended)
- **npm** (v9.0.0 or higher recommended)

---

### Step 1: Run the Backend Server

1. Open a terminal and navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Install the backend dependencies:
   ```bash
   npm install
   ```
3. Start the backend in development mode (runs with `nodemon` hot reloading):
   ```bash
   npm run dev
   ```
   *The server will initialize and run on: **`http://localhost:5000`***

---

### Step 2: Run the Frontend Server

1. Open a new terminal window/tab and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install the frontend dependencies:
   ```bash
   npm install
   ```
3. Start the Vite React development server:
   ```bash
   npm run dev
   ```
   *The client dev server will spin up, typically on: **`http://localhost:5173`***

---

## Environment Variables

By default, the application runs on standard preset ports. You can customize them using environment variables:

### Backend
Create a `.env` file in the `backend/` directory:
```env
PORT=5000
```

---

## Live Deployment

The frontend application is deployed and accessible live at:
👉 **[https://chatting-app-indol-pi.vercel.app/](https://chatting-app-indol-pi.vercel.app/)**

---

## Design Decisions

1. **SQLite Database with Automatic JSON Fallback**: 
   To provide robust persistence, SQLite was integrated. However, since compiled node modules (like `sqlite3`) can sometimes fail to compile on specific platforms or native systems without proper build tools, `db.js` is built with a wrapper that catches import errors and gracefully falls back to a locally written `messages.json` file. This guarantees that the server will launch successfully under any OS environment.
2. **Vanilla CSS Design System**:
   We eschewed template utility-class frameworks to build a highly optimized, fully controlled, premium glassmorphism interface. This allows smooth custom keyframes, complex bouncing dot styling for the typing indicator, scrollbar modifications, and viewport transition animations.
3. **Socket.io + HTTP Hybrid**:
   - Initial messages load quickly using a standard REST API fetch (`GET /api/messages`).
   - Chat events, messages, typing statuses, and online listings are managed exclusively over socket rooms for lightning-fast delivery.
   - A REST API (`POST /api/messages`) is provided as an alternative entry point, which safely redirects incoming posts to the Socket server, broadcasting them globally in real-time.

---

## Assumptions Made

- **Single Global Room**: The chat application connects all active users to a single global room (`# global-chat`).
- **No Password Authentication**: Users join by inputting a unique username. Session state is retained locally inside `localStorage` for automatic reconnection, and cleared upon logging out.
- **Username Length**: Usernames are validated on the login screen to be non-empty and limited to 18 characters to maintain clean visual limits in the client UI.
