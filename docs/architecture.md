# AgriSense AI — System Architecture & Deployment Notes

## High-Level Architecture

```
[Next.js 15 App Router (Vercel)]
   ├── Supabase Auth & PostgreSQL Client (RLS-enforced user records)
   └── Axios REST Client (Bearer JWT attached automatically)
            │
            ▼
[FastAPI Backend (Render)]
   ├── /api/health          → Integration & model readiness status
   ├── /api/crop/predict    → Joblib Scikit-learn classifier inference
   ├── /api/disease/predict → PIL validation + foliage pre-screen + MobileNetV2 Keras inference
   ├── /api/chat            → Official google-genai SDK + agricultural system prompt
   ├── /api/soil/analyze    → ICAR & USDA-NRCS configurable soil rule engine
   └── /api/history         → Authenticated Supabase PostgREST aggregation
```

## Render Backend Deployment
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Environment Variables:** `CORS_ORIGINS`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ALLOW_GUEST_INFERENCE`

## Vercel Frontend Deployment
- **Root Directory:** `frontend`
- **Framework Preset:** Next.js
- **Environment Variables:** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
