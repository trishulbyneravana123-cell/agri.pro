"""
AgriSense AI — Module 1: Crop Recommendation Model Training Pipeline

Trains and compares Random Forest, Decision Tree, and K-Nearest Neighbors classifiers
on a properly sourced agricultural Crop Recommendation CSV dataset, selects the
highest-performing model on the held-out test set, and exports the winning model
plus evaluation metadata via Joblib.

Expected dataset columns:
  N, P, K, temperature, humidity, ph, rainfall, label
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier


REQUIRED_COLUMNS = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall", "label"]
FEATURE_COLUMNS = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]


def parse_args() -> argparse.Namespace:
    root = Path(__file__).resolve().parents[2]
    data_dir = root / "ml-training" / "data"
    default_dataset = data_dir / "Crop_recommendation.csv"
    if not default_dataset.exists() and (data_dir / "crop_recommendation.csv").exists():
        default_dataset = data_dir / "crop_recommendation.csv"
    default_output = root / "backend" / "models"

    parser = argparse.ArgumentParser(description="Train and evaluate AgriSense AI Crop Recommendation models.")
    parser.add_argument("--dataset", type=Path, default=default_dataset, help="Path to Crop Recommendation CSV.")
    parser.add_argument("--output-dir", type=Path, default=default_output, help="Directory for saved artifacts.")
    parser.add_argument("--test-size", type=float, default=0.2, help="Held-out test split fraction (default: 0.2).")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility.")
    parser.add_argument("--version", type=str, default="1.0.0", help="Model artifact semantic version.")
    return parser.parse_args()


def evaluate_candidate(
    name: str,
    estimator: Any,
    x_train: pd.DataFrame,
    y_train: pd.Series,
    x_test: pd.DataFrame,
    y_test: pd.Series,
    seed: int,
) -> Dict[str, Any]:
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=seed)
    cv_scores = cross_val_score(estimator, x_train, y_train, cv=cv, scoring="accuracy")

    estimator.fit(x_train, y_train)
    preds = estimator.predict(x_test)

    metrics = {
        "cv_train_accuracy_mean": round(float(cv_scores.mean()), 4),
        "cv_train_accuracy_std": round(float(cv_scores.std()), 4),
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "precision_weighted": round(float(precision_score(y_test, preds, average="weighted", zero_division=0)), 4),
        "recall_weighted": round(float(recall_score(y_test, preds, average="weighted", zero_division=0)), 4),
        "f1_weighted": round(float(f1_score(y_test, preds, average="weighted", zero_division=0)), 4),
        "f1_macro": round(float(f1_score(y_test, preds, average="macro", zero_division=0)), 4),
    }

    return {
        "name": name,
        "estimator": estimator,
        "metrics": metrics,
        "confusion_matrix": confusion_matrix(y_test, preds).tolist(),
        "classification_report": classification_report(y_test, preds, output_dict=True, zero_division=0),
    }


def main() -> int:
    args = parse_args()

    if not args.dataset.exists():
        print(
            f"[ERROR] Dataset file not found at: {args.dataset}\n"
            "AgriSense AI does NOT generate synthetic datasets or fabricated accuracy scores.\n"
            "Download a verified Crop Recommendation dataset CSV with columns:\n"
            "  N, P, K, temperature, humidity, ph, rainfall, label\n"
            f"and save it to '{args.dataset}' (or pass --dataset <path>).",
            file=sys.stderr,
        )
        return 1

    df = pd.read_csv(args.dataset)
    missing_cols = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing_cols:
        print(f"[ERROR] Dataset is missing required columns: {missing_cols}", file=sys.stderr)
        return 1

    df = df.dropna(subset=REQUIRED_COLUMNS).copy()
    if len(df) < 50:
        print("[ERROR] Dataset contains too few valid rows after dropping missing values.", file=sys.stderr)
        return 1

    x = df[FEATURE_COLUMNS]
    y = df["label"].astype(str)

    x_train, x_test, y_train, y_test = train_test_split(
        x, y, test_size=args.test_size, stratify=y, random_state=args.seed
    )

    candidates = [
        (
            "Random Forest Classifier",
            Pipeline(
                [
                    ("imputer", SimpleImputer(strategy="median")),
                    (
                        "rf",
                        RandomForestClassifier(
                            n_estimators=200, max_depth=None, random_state=args.seed, n_jobs=-1
                        ),
                    ),
                ]
            ),
        ),
        (
            "Decision Tree Classifier",
            Pipeline(
                [
                    ("imputer", SimpleImputer(strategy="median")),
                    ("dt", DecisionTreeClassifier(random_state=args.seed)),
                ]
            ),
        ),
        (
            "KNN Classifier (StandardScaler + K=5)",
            Pipeline(
                [
                    ("imputer", SimpleImputer(strategy="median")),
                    ("scaler", StandardScaler()),
                    ("knn", KNeighborsClassifier(n_neighbors=5, weights="distance")),
                ]
            ),
        ),
    ]

    results = []
    for name, est in candidates:
        print(f"Training and evaluating: {name}...")
        res = evaluate_candidate(name, est, x_train, y_train, x_test, y_test, args.seed)
        results.append(res)
        print(
            f"  -> Held-out Accuracy: {res['metrics']['accuracy']:.4f} | "
            f"F1 (macro): {res['metrics']['f1_macro']:.4f} | "
            f"CV Train Acc: {res['metrics']['cv_train_accuracy_mean']:.4f}"
        )

    # Select best model strictly from held-out evaluation (F1 macro, tie-broken by accuracy)
    best = max(results, key=lambda r: (r["metrics"]["f1_macro"], r["metrics"]["accuracy"]))
    print(f"\nSelected Best Model (Held-Out Test Evaluation): {best['name']}")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    model_file = args.output_dir / "crop_recommendation_model.joblib"
    metadata_file = args.output_dir / "crop_model_metadata.json"

    joblib.dump(best["estimator"], model_file)

    metadata = {
        "model_version": args.version,
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset_path": str(args.dataset.name),
        "total_samples": int(len(df)),
        "train_samples": int(len(x_train)),
        "test_samples": int(len(x_test)),
        "features": FEATURE_COLUMNS,
        "classes": sorted(y.unique().tolist()),
        "selected_model_name": best["name"],
        "selected_model_metrics": best["metrics"],
        "comparison": {item["name"]: item["metrics"] for item in results},
        "selected_confusion_matrix": best["confusion_matrix"],
    }
    metadata_file.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    print(f"Saved model to: {model_file}")
    print(f"Saved metadata to: {metadata_file}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
