# AI Mock Interview & Candidate Performance Analysis Platform

Complete full-stack source package.

## Included
- React + TypeScript + Vite + Tailwind CSS frontend
- FastAPI + SQLAlchemy + MySQL backend
- JWT authentication
- Real SMTP email OTP verification
- Password reset OTP
- Candidate profile
- PDF/DOCX resume upload and text extraction
- Job roles, skills and question bank
- Interview creation and adaptive question selection
- Text answer submission
- Optional transformer semantic analysis with safe baseline fallback
- Performance reports
- Strengths, weaknesses, skill gaps and recommendations
- Interview history and analytics
- Admin dashboard, users, questions and interviews
- Browser voice recording/transcript UI
- API error handling
- Seed data
- Basic backend tests
- Docker Compose MySQL

## Important AI note
The answer analyzer uses a pretrained Sentence Transformer only when installed and available. It is NOT custom-trained. If the transformer is unavailable, the application uses a clearly identified deterministic baseline evaluator using concept coverage, answer length and lexical signals. No fabricated model accuracy is claimed.

Speech transcription is intentionally separated from answer scoring. The frontend records audio and can use browser speech recognition where supported; a production deployment can replace this with Whisper or another speech service without changing the interview data model.

## Windows setup

### 1. Database
Either use MySQL 8 locally:
```sql
CREATE DATABASE ai_mock_interview CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

or:
```powershell
docker compose up -d mysql
```

### 2. Backend
```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Edit `.env`.

For local development you can use the Docker MySQL values already shown in `.env.example`.

Start:
```powershell
uvicorn app.main:app --reload
```

API: http://127.0.0.1:8000
Docs: http://127.0.0.1:8000/docs

### 3. Seed data
With the backend virtual environment active:
```powershell
python seed.py
```

This creates job roles, skills, questions and a development admin account from environment variables.

### 4. Frontend
Open another terminal:
```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open http://localhost:5173

## SMTP
For Gmail, use a Google App Password. Do not put your normal Gmail password in the application.

The backend never returns OTP values and does not log them.

## AI
Optional semantic model:
```powershell
pip install sentence-transformers
```
The first use downloads the configured pretrained model. If it cannot load, baseline scoring remains available.

## Production notes
Before production:
- use a strong random JWT secret
- configure HTTPS
- configure a real SMTP provider
- use object storage for resumes
- add Redis-backed rate limiting
- add a dedicated speech-to-text service
- configure reverse proxy/security headers
- run migrations instead of development `create_all`
- use a production process manager
