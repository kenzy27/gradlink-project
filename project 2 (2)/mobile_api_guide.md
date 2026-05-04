# GradLink API Guide for Mobile Developers 📱

## 1. Local Network Configuration
Since the API is running locally and offline on the host machine (`port 5000`), the mobile app must point to the correct IP address depending on the testing environment:

*   **iOS Simulator**: `http://127.0.0.1:5000` (Native localhost wrapping works fine).
*   **Android Emulator**: `http://10.0.2.2:5000` (Android Studio uses this special alias to reach the host computer's localhost).
*   **Physical Mobile Device**: Connect both device and PC to the same Wi-Fi. Find the PC's IPv4 address (`ipconfig` on Windows) and use: `http://192.168.x.x:5000`.

## 2. Authentication 🔐
The GradLink API uses **JSON Web Tokens (JWT)**.
1. When a user initially logs in via `/api/auth/login`, the backend responds with a `token` string.
2. For all subsequent requests to protected endpoints, the mobile app **must** include this token in the HTTP Headers as a Bearer string:

```json
Headers: {
  "Authorization": "Bearer eyJhbGciOiJIUzI1NiIs..."
}
```

## 3. Core Endpoints

### 🟢 Auth Module
*   `POST /api/auth/login`
    *   **Body**: `{ "email": "...", "password": "..." }`
    *   **Returns**: `{ success: true, token: "...", user: { ... } }`
*   `POST /api/auth/register`
    *   **Body**: `{ "name": "...", "email": "...", "password": "...", "role": "user" }`
*   `GET /api/auth/me` *(Requires Auth Header)*
    *   **Returns**: Current user data securely decoded from JWT token.

### 📁 CV Integration Module
*   `POST /api/cv/upload` *(Requires Auth Header)*
    *   **Body**: `multipart/form-data` containing a `file` field (.pdf/.docx format).
    *   **Returns**: Full JSON breakdown of parsed skills, generated summary, and experience blocks.
*   `GET /api/cv` *(Requires Auth Header)*
    *   **Returns**: The user's historical saved parsed CV data.

### 💬 AI Chat Module
*   `POST /api/chat/message` *(Requires Auth Header)*
    *   **Body**: `{ "message": "How do I negotiate salary?" }`
    *   **Returns**: The response text generated from the local offline Ollama LLM model.

### 💼 Job Board
*   `GET /api/jobs` *(Requires Auth)*
    *   **Returns**: Active job postings filtered by user's parsed skills.
*   `GET /api/jobs/:id` *(Requires Auth)*
    *   **Returns**: Full job description and recruiter matching algorithms.

## 4. Mobile Offline Consideration
If building an offline-first mobile app (React Native / Flutter), we recommend mirroring the existing web architecture:
1. Wrap API calls in `try/catch` network blocks.
2. If `fetch()` fails due to no network, read previously saved JSON payloads from `AsyncStorage` / `SQLite` to keep the UI active!
