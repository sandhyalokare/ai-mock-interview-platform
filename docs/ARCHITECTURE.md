# Architecture

React/Vite frontend -> FastAPI REST API -> service layer -> SQLAlchemy/MySQL.

AI answer evaluation is isolated in `backend/app/services/analysis.py`.
The default application remains runnable without a transformer. Installing
`sentence-transformers` activates semantic embedding analysis using a
pretrained model. This is not a custom-trained model.

The database includes the requested major domains: users, OTP/reset tokens,
candidate profiles, resumes, job roles, skills, questions, concepts,
interviews, answers, analyses, reports, gaps, recommendations, refresh
tokens, notifications and audit logs.
