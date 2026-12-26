# AgriSense AI — ML & Deep Learning Training Guide

AgriSense AI keeps model training strictly honest: **no synthetic data or fabricated metrics are generated.**

## 1. Crop Recommendation (`crop_recommendation/train_crop_model.py`)

### Recommended Dataset Source
- **Kaggle Crop Recommendation Dataset:** https://www.kaggle.com/datasets/atharvaingle/crop-recommendation-dataset

### Dataset Preparation
1. Download `Crop_recommendation.csv` (columns: `N, P, K, temperature, humidity, ph, rainfall, label`).
   - With Kaggle CLI:
     ```bash
     kaggle datasets download -d atharvaingle/crop-recommendation-dataset -p ml-training/data --unzip
     ```
2. Ensure the CSV is placed at `ml-training/data/Crop_recommendation.csv` (or `ml-training/data/crop_recommendation.csv`).

### Training Command
```bash
python ml-training/crop_recommendation/train_crop_model.py
```

The script:
- Performs a stratified 80/20 train/test split (`seed=42`).
- Evaluates **Random Forest**, **Decision Tree**, and **KNN (StandardScaler + K=5)** using 5-fold CV and held-out test metrics.
- Selects the highest-performing model on the held-out test set.
- Saves `backend/models/crop_recommendation_model.joblib` and `backend/models/crop_model_metadata.json`.

---

## 2. Plant Disease Detection (`plant_disease/train_disease_model.py`)

### Recommended Dataset Sources
- **PlantVillage GitHub Repository:** https://github.com/spMohanty/PlantVillage-Dataset
- **Kaggle New Plant Diseases Dataset:** https://www.kaggle.com/datasets/vipoooool/new-plant-diseases-dataset

### Dataset Preparation
Choose one of the following:
- **Option A (PlantVillage GitHub):**
  ```bash
  git clone https://github.com/spMohanty/PlantVillage-Dataset.git ml-training/data/plant_disease
  ```
  `train_disease_model.py` automatically detects `raw/color/<ClassName>` and creates a deterministic 70/15/15 train/val/test split.
- **Option B (Kaggle New Plant Diseases Dataset):**
  ```bash
  kaggle datasets download -d vipoooool/new-plant-diseases-dataset -p ml-training/data/plant_disease --unzip
  ```
  `train_disease_model.py` automatically detects `train/` + `valid/` and splits `valid/` 50/50 into validation and held-out test sets.

### Training Command
```bash
python ml-training/plant_disease/train_disease_model.py --epochs 12 --fine-tune-epochs 6
```

The script outputs into `backend/models/`:
- `plant_disease_mobilenetv2.keras`
- `disease_class_labels.json`
- `disease_model_metadata.json` (accuracy, precision, recall, F1-score, confusion matrix)
