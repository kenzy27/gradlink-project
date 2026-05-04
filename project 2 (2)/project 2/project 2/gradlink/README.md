# 🚀 GradLink — AI-Powered Career Growth Platform

GradLink is a comprehensive career readiness platform for computer science students and graduates. It uses AI to analyze CVs, identify skill gaps, and recommend personalized learning paths to help users become job-ready.

## ✨ Features

- **CV Analysis Engine**: Upload PDF/DOCX resumes for instant analysis of skills, experience, and format.
- **Career Readiness Score**: Get a quantified score (0-100%) based on market data.
- **Skill Gap Intelligence**: Identify missing critical skills for your specific career track.
- **Personalized Learning Paths**: Curated course recommendations to close skill gaps.
- **AI CV Enhancement**: Auto-rewrite bullet points and summaries for ATS optimization.
- **Growth Tracking**: Gamified XP system, levels, and badges to track progress.
- **AI Career Advisor**: Chatbot for career guidance and interview prep.

## 🛠️ Tech Stack

- **Frontend**: React, Vite, Framer Motion, Recharts, Lucide Icons
- **Backend**: Node.js, Express, MongoDB (local)
- **Auth**: JWT (JSON Web Tokens), bcrypt
- **AI**: Custom NLP engine (rule-based) + local Ollama/Gemma models
- **Storage**: Local MongoDB

## 🚀 Getting Started

### Prerequisites
- Node.js (v16+)
- MongoDB running locally
- Ollama running locally

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/gradlink.git
   cd gradlink
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   Create a `.env` file in the root directory:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/gradlink
   JWT_SECRET=your_secret_key
   AI_PROVIDER=ollama
   OLLAMA_URL=http://localhost:11434
   CLIENT_URL=http://localhost:5173
   ```

4. **Install local AI model**
   ```bash
   ollama pull gemma3:1b
   npm run setup:ollama
   ```

5. **Configure OTP email delivery**
   ```env
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password
   ```

6. **Seed Database** (Populate career tracks)
   ```bash
   npm run seed
   ```

7. **Run the App** (Concurrent Frontend + Backend)
   ```bash
   npm run dev:full
   ```

   - Frontend: `http://localhost:5173`
   - Backend: `http://localhost:5000`

## 📂 Project Structure

```
gradlink/
├── server/                 # Express Backend
│   ├── config/             # DB connection
│   ├── middleware/         # Auth, Uploads
│   ├── models/             # Mongoose Schemas (User, Track, Analysis)
│   ├── routes/             # API Routes
│   ├── services/           # AI & Business Logic
│   └── seed.js             # Database Seeder
├── src/                    # React Frontend
│   ├── components/         # Reusable UI components
│   ├── context/            # Global State (AppContext)
│   ├── layouts/            # Dashboard Layouts
│   ├── pages/              # Application Pages
│   └── services/           # API Client
└── public/                 # Static Assets
```

## 🔒 Security
- Passwords hashed with `bcryptjs`
- JWT authentication with HTTP-only cookies support (in production)
- Input validation and sanitization
- Environment variable protection

## 🤝 Contribution
1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request
