# AgriSense AI

**Smarter Farming Through Artificial Intelligence**  
*An Intelligent Agricultural Decision Support System Using Generative AI and Machine Learning*

AgriSense AI is a full-stack agricultural decision-support platform unifying four AI and rule-based modules inside a single responsive dashboard:
1. **Crop Recommendation** (Scikit-learn preprocessing + classifier pipeline via Joblib)
2. **Plant Disease Detection** (TensorFlow/Keras MobileNetV2 transfer learning + foliage pre-screening)
3. **AgriSense Assistant** (Google Gemini API via official `google-genai` SDK with English, Kannada & Hindi support)
4. **Soil & Fertilizer Advisory** (ICAR Soil Health Card & USDA-NRCS threshold rule engine)

---

## Project Structure

```
AgriSense-AI/
├── frontend/               # Next.js 15 App Router, TypeScript, Tailwind CSS, Recharts, Supabase JS
├── backend/                # FastAPI, Pydantic, Scikit-learn, TensorFlow/Keras, Google GenAI, Supabase
├── ml-training/            # Reproducible training & evaluation scripts (crop ML + leaf CNN)
│   ├── crop_recommendation/train_crop_model.py
│   ├── plant_disease/train_disease_model.py
│   └── data/               # User-supplied datasets (gitignored)
├── database/               # PostgreSQL / Supabase SQL migrations & storage RLS policies
├── docs/                   # Architecture and deployment documentation
├── .gitignore
└── README.md
```

---

## Technology Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React, Recharts, Axios, jsPDF, React Markdown
- **Backend:** Python 3.12, FastAPI, Uvicorn, Pydantic, Scikit-learn, TensorFlow/Keras, NumPy, Pandas, Pillow, Joblib, Supabase, `google-genai`
- **Database & Auth:** Supabase PostgreSQL (with Row-Level Security), Supabase Auth, Supabase Storage
- **Generative AI:** Google Gemini API (`google-genai` official SDK)
- **Deployment Targets:** Vercel (frontend), Render (backend)

---

## Exact Dataset Folder Structure

Place externally downloaded datasets in `ml-training/data/` (ignored by Git):

```
ml-training/data/
├── Crop_recommendation.csv           # or crop_recommendation.csv (N,P,K,temperature,humidity,ph,rainfall,label)
└── plant_disease/
    ├── raw/color/<ClassName>/*.JPG   # PlantVillage GitHub clone layout
    # OR
    ├── train/<ClassName>/*.jpg       # Kaggle New Plant Diseases Dataset layout
    └── valid/<ClassName>/*.jpg
```

---

## Dataset Download & Placement Instructions

AgriSense AI **never fabricates datasets, models, or accuracy scores**.

### Module 1: Crop Recommendation Dataset
- **Source:** [Kaggle Crop Recommendation Dataset](https://www.kaggle.com/datasets/atharvaingle/crop-recommendation-dataset)
- Download `Crop_recommendation.csv` and place it at:
  `ml-training/data/Crop_recommendation.csv`

### Module 2: Plant Disease Dataset
- **Option A — GitHub:** [spMohanty/PlantVillage-Dataset](https://github.com/spMohanty/PlantVillage-Dataset)
  ```powershell
  git clone https://github.com/spMohanty/PlantVillage-Dataset.git ml-training\data\plant_disease
  ```
- **Option B — Kaggle:** [vipoooool/new-plant-diseases-dataset](https://www.kaggle.com/datasets/vipoooool/new-plant-diseases-dataset)
  Extract into `ml-training/data/plant_disease/`. `train_disease_model.py` automatically handles `raw/color/`, `train/` + `valid/`, and `train/` + `val/` + `test/` layouts without data leakage.

---

## Backend & TensorFlow Setup (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install --default-timeout=180 -r requirements.txt
Copy-Item .env.example .env
```

---

## ML & CNN Model Training Commands

Run from `AgriSense-AI/` using `backend\.venv\Scripts\python.exe`:

### 1. Train & Evaluate Crop Recommendation Model
```powershell
.\backend\.venv\Scripts\python.exe ml-training\crop_recommendation\train_crop_model.py
```
Expected outputs:
- `backend/models/crop_recommendation_model.joblib`
- `backend/models/crop_model_metadata.json`

### 2. Train & Evaluate MobileNetV2 Plant Disease Model
```powershell
.\backend\.venv\Scripts\python.exe ml-training\plant_disease\train_disease_model.py --epochs 12 --fine-tune-epochs 6
```
Expected outputs:
- `backend/models/plant_disease_mobilenetv2.keras`
- `backend/models/disease_class_labels.json`
- `backend/models/disease_model_metadata.json`

---

## Environment Variables Setup

### `backend/.env`
- `CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000`
- `GEMINI_API_KEY=` (required for AgriSense Assistant replies)
- `GEMINI_MODEL=gemini-3.5-flash-lite`
- `SUPABASE_URL=` (your Supabase Project URL)
- `SUPABASE_KEY=` / `SUPABASE_ANON_KEY=` (your Supabase anon public key)
- `SUPABASE_SERVICE_ROLE_KEY=` (optional; never expose in frontend)
- `CROP_MODEL_PATH=models/crop_recommendation_model.joblib`
- `CROP_METADATA_PATH=models/crop_model_metadata.json`
- `DISEASE_MODEL_PATH=models/plant_disease_mobilenetv2.keras`
- `DISEASE_LABELS_PATH=models/disease_class_labels.json`
- `DISEASE_METADATA_PATH=models/disease_model_metadata.json`
- `MAX_IMAGE_SIZE_MB=5`
- `DISEASE_CONFIDENCE_THRESHOLD=0.60`
- `ALLOW_GUEST_INFERENCE=true`

### `frontend/.env.local`
- `NEXT_PUBLIC_SITE_URL=http://localhost:3000` (set to `https://agrisenseai-red.vercel.app` in Vercel Production)
- `NEXT_PUBLIC_API_URL=http://localhost:8000` (set to your live Render backend HTTPS URL in Vercel Production)
- `NEXT_PUBLIC_SUPABASE_URL=`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=`

---

## Supabase & Gemini Configuration

### Supabase Setup
1. Create a project at https://supabase.com.
2. Run `database/schema.sql` (or `database/migrations/001_initial_schema.sql` and `002_storage_policies.sql`) in the Supabase SQL Editor.
3. Under **Authentication → URL Configuration**:
   - **Site URL:** `https://agrisenseai-red.vercel.app`
   - **Redirect URLs:**
     - `https://agrisenseai-red.vercel.app/auth/callback`
     - `https://agrisenseai-red.vercel.app/auth/confirm`
     - `http://localhost:3000/auth/callback` (development)
     - `http://localhost:3000/auth/confirm` (development)
4. Under **Authentication → Email Templates** (for reliable mobile/cross-device verification without PKCE verifier mismatch), use `token_hash`:
   - **Confirm signup:** `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&redirect_to={{ .RedirectTo }}`
   - **Reset password:** `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&redirect_to={{ .RedirectTo }}`
5. Add `SUPABASE_URL` and `SUPABASE_KEY` (or `SUPABASE_ANON_KEY`) to `backend/.env`, and `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to `frontend/.env.local`.

### Gemini API Setup
1. Create an API key in Google AI Studio.
2. Set `GEMINI_API_KEY` in `backend/.env` (kept strictly server-side).

---

## Running the Application

### Start Backend (FastAPI)
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
Open interactive Swagger docs at `http://localhost:8000/docs`.

### Start Frontend (Next.js)
```powershell
cd frontend
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev
```
Open `http://localhost:3000`.

---

## API Endpoints & Testing

| Method | Endpoint | Behavior |
|---|---|---|
| `GET` | `/api/health` | Service status, model availability, and Gemini/Supabase readiness |
| `POST` | `/api/crop/predict` | Crop prediction (`200`) or honest `503 CROP_MODEL_UNAVAILABLE` if untrained |
| `POST` | `/api/disease/predict` | Image validation (`400/413/415`), foliage check, CNN screening (`200`) or `503 DISEASE_MODEL_UNAVAILABLE` |
| `POST` | `/api/chat` | Gemini farming assistant (`en`, `kn`, `hi`) with honest key/quota/timeout messages |
| `POST` | `/api/soil/analyze` | ICAR & USDA-NRCS reference-based soil & fertilizer advisory |
| `GET` | `/api/history` | Authenticated user history (`401` if unauthenticated) |

### Run Tests
```powershell
# Backend API tests
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend production build & type/lint checks
cd frontend
npm.cmd run build
```

---

## Troubleshooting

- **`npm.ps1 cannot be loaded` on Windows PowerShell:** Use `npm.cmd` and `npx.cmd` instead of `npm` / `npx`.
- **HTTP `503` on `/api/crop/predict` or `/api/disease/predict`:** The trained model files (`crop_recommendation_model.joblib` or `plant_disease_mobilenetv2.keras`) have not been generated yet. Download the corresponding dataset and run the training script above.
- **Pip network read timeout installing TensorFlow:** Pass `--default-timeout=180` to `pip install`.
- **Gemini returns unconfigured/error notice:** Verify `GEMINI_API_KEY` in `backend/.env` and restart `uvicorn`.
- **401 on `/api/history`:** Sign in via `/auth` (with Supabase configured) so the frontend attaches a valid Supabase Bearer JWT.
