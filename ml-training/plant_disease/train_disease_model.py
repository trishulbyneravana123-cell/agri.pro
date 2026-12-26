"""
AgriSense AI — Module 2: Plant Disease Detection CNN Training Pipeline (MobileNetV2 Transfer Learning)

Supports multiple dataset layouts automatically:
  1) Complete pre-split train/ + val/ (or valid/) + test/ with matching class sets.
  2) Complete train/ + val/ (or valid/) with matching class sets and no test/ (splits val 50/50 by leaf group).
  3) Single class-folder layout (e.g., PlantVillage raw/color) OR incomplete valid/ folder (like partial extractions
     where train/ has all classes and valid/ has fewer): performs a leakage-free group-aware 70/15/15 split by
     original leaf ID so augmented siblings of the same leaf never cross between train, val, and test.

Outputs into --output-dir (default: backend/models/):
  - plant_disease_mobilenetv2.keras
  - disease_class_labels.json
  - disease_model_metadata.json (actual held-out evaluation metrics, classification report, confusion matrix)
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)


IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
AUG_SUFFIX_RE = re.compile(r"(_\d+deg.*|_flip.*|_new\d+deg.*)$", re.IGNORECASE)


def parse_args() -> argparse.Namespace:
    root = Path(__file__).resolve().parents[2]
    candidates = [
        root / "ml-training" / "data" / "plant_disease",
        root.parent / "ml-training" / "data" / "New Plant Diseases Dataset(Augmented)",
        root.parent / "ml-training" / "data" / "plant_disease",
    ]
    default_dataset = next((p for p in candidates if p.exists()), candidates[0])
    default_output = root / "backend" / "models"

    parser = argparse.ArgumentParser(description="Train MobileNetV2 Plant Disease Detection model.")
    parser.add_argument("--dataset-dir", type=Path, default=default_dataset, help="Dataset root directory.")
    parser.add_argument("--output-dir", type=Path, default=default_output, help="Output directory for model artifacts.")
    parser.add_argument("--image-size", type=int, default=224, help="Input image spatial size (default: 224).")
    parser.add_argument("--batch-size", type=int, default=32, help="Batch size (default: 32; CPU-friendly).")
    parser.add_argument("--epochs", type=int, default=8, help="Initial transfer-learning epochs (default: 8).")
    parser.add_argument("--fine-tune-epochs", type=int, default=4, help="Fine-tuning epochs (default: 4).")
    parser.add_argument(
        "--max-groups-per-class",
        type=int,
        default=None,
        help="Optional cap on unique leaf groups per class (1 representative image/group) for CPU budgets.",
    )
    parser.add_argument("--seed", type=int, default=42, help="Random seed.")
    parser.add_argument("--version", type=str, default="mobilenetv2-1.0.0", help="Model version label.")
    return parser.parse_args()


def _leaf_group_id(path: Path) -> str:
    """Extract original leaf identifier before augmentation suffixes so siblings stay in the same split."""
    stem = path.stem
    if "___" in stem:
        return stem.split("___", 1)[0]
    return AUG_SUFFIX_RE.sub("", stem)


def _pick_representative(files: List[Path]) -> Path:
    """Prefer the un-augmented original file (shortest filename without deg/flip suffix) when sampling 1 per group."""
    return min(files, key=lambda p: (1 if AUG_SUFFIX_RE.search(p.stem) else 0, len(p.name), p.name))


def _resolve_root(dataset_dir: Path) -> Path:
    if (dataset_dir / "raw" / "color").is_dir():
        return dataset_dir / "raw" / "color"
    nested = dataset_dir / "New Plant Diseases Dataset(Augmented)"
    if nested.is_dir():
        return nested
    return dataset_dir


def _collect_dir_samples(directory: Path, class_to_idx: Dict[str, int]) -> List[Tuple[str, int]]:
    samples: List[Tuple[str, int]] = []
    for class_name, idx in class_to_idx.items():
        cdir = directory / class_name
        if not cdir.is_dir():
            continue
        for f in sorted(cdir.iterdir()):
            if f.is_file() and f.suffix.lower() in IMAGE_EXTENSIONS:
                samples.append((str(f), idx))
    return samples


def build_leakage_free_splits(
    dataset_dir: Path,
    seed: int,
    max_groups_per_class: Optional[int],
) -> Tuple[List[str], List[Tuple[str, int]], List[Tuple[str, int]], List[Tuple[str, int]], str]:
    root = _resolve_root(dataset_dir)
    train_dir = root / "train"
    val_dir = root / "val" if (root / "val").is_dir() else root / "valid"
    test_dir = root / "test"

    rng = random.Random(seed)

    # Case 1: Pre-split train / val / test with matching class folders
    if train_dir.is_dir() and val_dir.is_dir() and test_dir.is_dir():
        train_classes = sorted([p.name for p in train_dir.iterdir() if p.is_dir()])
        val_classes = sorted([p.name for p in val_dir.iterdir() if p.is_dir()])
        test_classes = sorted([p.name for p in test_dir.iterdir() if p.is_dir()])
        if train_classes and train_classes == val_classes == test_classes:
            c2i = {name: i for i, name in enumerate(train_classes)}
            return (
                train_classes,
                _collect_dir_samples(train_dir, c2i),
                _collect_dir_samples(val_dir, c2i),
                _collect_dir_samples(test_dir, c2i),
                "pre-split train/val/test",
            )

    # Case 2: Source directory is train_dir (if valid_dir is incomplete or absent) or raw class folders
    source_dir = train_dir if train_dir.is_dir() else root
    class_dirs = sorted(
        [
            p
            for p in source_dir.iterdir()
            if p.is_dir() and p.name not in {"train", "val", "valid", "test", "_splits"}
        ],
        key=lambda p: p.name,
    )
    if len(class_dirs) < 2:
        raise FileNotFoundError(f"Expected >=2 class directories inside '{source_dir}'.")

    # Check if Case 2b: valid_dir exists and matches ALL train classes AND has no leaf overlap
    if train_dir.is_dir() and val_dir.is_dir():
        train_names = [p.name for p in class_dirs]
        val_names = sorted([p.name for p in val_dir.iterdir() if p.is_dir()])
        if train_names == val_names:
            train_groups = {
                _leaf_group_id(f)
                for c in class_dirs
                for f in c.iterdir()
                if f.is_file() and f.suffix.lower() in IMAGE_EXTENSIONS
            }
            val_groups = {
                _leaf_group_id(f)
                for c in val_dir.iterdir()
                if c.is_dir()
                for f in c.iterdir()
                if f.is_file() and f.suffix.lower() in IMAGE_EXTENSIONS
            }
            if not (train_groups & val_groups):
                c2i = {name: i for i, name in enumerate(train_names)}
                train_samples = _collect_dir_samples(train_dir, c2i)
                val_samples: List[Tuple[str, int]] = []
                test_samples: List[Tuple[str, int]] = []
                for name, idx in c2i.items():
                    groups: Dict[str, List[Path]] = defaultdict(list)
                    for f in (val_dir / name).iterdir():
                        if f.is_file() and f.suffix.lower() in IMAGE_EXTENSIONS:
                            groups[_leaf_group_id(f)].append(f)
                    g_keys = sorted(groups.keys())
                    rng.shuffle(g_keys)
                    mid = max(1, len(g_keys) // 2)
                    for k in g_keys[:mid]:
                        for p in groups[k]:
                            val_samples.append((str(p), idx))
                    for k in g_keys[mid:]:
                        for p in groups[k]:
                            test_samples.append((str(p), idx))
                return train_names, train_samples, val_samples, test_samples, "train + group-split valid/test"
        else:
            print(
                f"[INFO] Ignoring incomplete validation folder ({len(val_names)} classes vs {len(train_names)} "
                "in train); performing leakage-free group split across all classes."
            )

    # Case 3: Leakage-free 70/15/15 group split by original leaf ID across all classes
    class_names = [p.name for p in class_dirs]
    c2i = {name: i for i, name in enumerate(class_names)}
    train_samples = []
    val_samples = []
    test_samples = []

    for cdir in class_dirs:
        idx = c2i[cdir.name]
        groups: Dict[str, List[Path]] = defaultdict(list)
        for f in cdir.iterdir():
            if f.is_file() and f.suffix.lower() in IMAGE_EXTENSIONS:
                groups[_leaf_group_id(f)].append(f)

        group_keys = sorted(groups.keys())
        if len(group_keys) < 10:
            raise ValueError(f"Class '{cdir.name}' has too few unique leaf groups ({len(group_keys)}).")
        rng.shuffle(group_keys)

        if max_groups_per_class is not None and len(group_keys) > max_groups_per_class:
            group_keys = group_keys[:max_groups_per_class]

        n_groups = len(group_keys)
        n_train = max(1, int(0.70 * n_groups))
        n_val = max(1, int(0.15 * n_groups))

        train_keys = group_keys[:n_train]
        val_keys = group_keys[n_train : n_train + n_val]
        test_keys = group_keys[n_train + n_val :]

        for k in train_keys:
            if max_groups_per_class is not None:
                train_samples.append((str(_pick_representative(groups[k])), idx))
            else:
                for p in groups[k]:
                    train_samples.append((str(p), idx))
        for k in val_keys:
            if max_groups_per_class is not None:
                val_samples.append((str(_pick_representative(groups[k])), idx))
            else:
                for p in groups[k]:
                    val_samples.append((str(p), idx))
        for k in test_keys:
            if max_groups_per_class is not None:
                test_samples.append((str(_pick_representative(groups[k])), idx))
            else:
                for p in groups[k]:
                    test_samples.append((str(p), idx))

    rng.shuffle(train_samples)
    mode = (
        f"leakage-free 70/15/15 group split (1 representative/leaf, max {max_groups_per_class} groups/class)"
        if max_groups_per_class is not None
        else "leakage-free 70/15/15 group split (all images)"
    )
    return class_names, train_samples, val_samples, test_samples, mode


def make_tf_dataset(
    samples: List[Tuple[str, int]],
    image_size: int,
    batch_size: int,
    shuffle: bool,
    augment: bool,
    seed: int,
):
    import tensorflow as tf

    paths = [s[0] for s in samples]
    labels = [s[1] for s in samples]

    ds = tf.data.Dataset.from_tensor_slices((paths, labels))
    if shuffle:
        ds = ds.shuffle(buffer_size=len(samples), seed=seed, reshuffle_each_iteration=True)

    data_augmentation = tf.keras.Sequential(
        [
            tf.keras.layers.RandomFlip("horizontal_and_vertical"),
            tf.keras.layers.RandomRotation(0.15),
            tf.keras.layers.RandomZoom(0.15),
            tf.keras.layers.RandomContrast(0.1),
        ],
        name="leaf_augmentation",
    )

    def load_and_preprocess(path, label):
        raw = tf.io.read_file(path)
        img = tf.image.decode_image(raw, channels=3, expand_animations=False)
        img.set_shape([None, None, 3])
        img = tf.image.resize(img, [image_size, image_size], method="bilinear")
        img = tf.cast(img, tf.float32)
        return img, label

    ds = ds.map(load_and_preprocess, num_parallel_calls=tf.data.AUTOTUNE)
    ds = ds.batch(batch_size)

    if augment:
        def augment_and_scale(images, batch_labels):
            images = data_augmentation(images, training=True)
            images = tf.keras.applications.mobilenet_v2.preprocess_input(images)
            return images, batch_labels

        ds = ds.map(augment_and_scale, num_parallel_calls=tf.data.AUTOTUNE)
    else:
        def scale_only(images, batch_labels):
            images = tf.keras.applications.mobilenet_v2.preprocess_input(images)
            return images, batch_labels

        ds = ds.map(scale_only, num_parallel_calls=tf.data.AUTOTUNE)

    return ds.prefetch(tf.data.AUTOTUNE)


def main() -> int:
    args = parse_args()

    if not args.dataset_dir.exists():
        print(
            f"[ERROR] Plant disease dataset directory not found at: {args.dataset_dir}\n"
            "AgriSense AI does NOT generate synthetic leaf images or fabricated metrics.",
            file=sys.stderr,
        )
        return 1

    try:
        import tensorflow as tf
    except ImportError:
        print("[ERROR] TensorFlow is required to run plant disease CNN training.", file=sys.stderr)
        return 1

    tf.keras.utils.set_random_seed(args.seed)
    gpus = tf.config.list_physical_devices("GPU")
    device_mode = f"GPU ({len(gpus)})" if gpus else "CPU-only"
    print(f"[INFO] TensorFlow {tf.__version__} running on {device_mode}, batch_size={args.batch_size}")

    class_names, train_samples, val_samples, test_samples, split_mode = build_leakage_free_splits(
        args.dataset_dir, args.seed, args.max_groups_per_class
    )
    num_classes = len(class_names)
    print(
        f"[INFO] Split strategy: {split_mode}\n"
        f"[INFO] Classes: {num_classes} | Train: {len(train_samples)} | Val: {len(val_samples)} | Test: {len(test_samples)}"
    )

    train_ds = make_tf_dataset(
        train_samples, args.image_size, args.batch_size, shuffle=True, augment=True, seed=args.seed
    )
    val_ds = make_tf_dataset(
        val_samples, args.image_size, args.batch_size, shuffle=False, augment=False, seed=args.seed
    )
    test_ds = make_tf_dataset(
        test_samples, args.image_size, args.batch_size, shuffle=False, augment=False, seed=args.seed
    )

    base_model = tf.keras.applications.MobileNetV2(
        input_shape=(args.image_size, args.image_size, 3),
        include_top=False,
        weights="imagenet",
    )
    base_model.trainable = False

    inputs = tf.keras.Input(shape=(args.image_size, args.image_size, 3))
    x = base_model(inputs, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.3)(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax")(x)

    model = tf.keras.Model(inputs, outputs, name="agrisense_mobilenetv2")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    checkpoint_path = args.output_dir / "plant_disease_mobilenetv2.keras"
    callbacks = [
        tf.keras.callbacks.ModelCheckpoint(
            filepath=str(checkpoint_path),
            monitor="val_accuracy",
            mode="max",
            save_best_only=True,
            verbose=1,
        ),
        tf.keras.callbacks.EarlyStopping(
            monitor="val_loss", patience=3, restore_best_weights=True, verbose=1
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.5, patience=2, verbose=1
        ),
    ]

    print(f"Phase 1: Transfer learning head training ({num_classes} classes, {args.epochs} epochs max)...")
    model.fit(train_ds, validation_data=val_ds, epochs=args.epochs, callbacks=callbacks)

    if args.fine_tune_epochs > 0:
        print(f"Phase 2: Fine-tuning top 30 MobileNetV2 layers ({args.fine_tune_epochs} epochs max)...")
        base_model.trainable = True
        for layer in base_model.layers[:-30]:
            layer.trainable = False

        model.compile(
            optimizer=tf.keras.optimizers.Adam(learning_rate=1e-4),
            loss="sparse_categorical_crossentropy",
            metrics=["accuracy"],
        )
        model.fit(train_ds, validation_data=val_ds, epochs=args.fine_tune_epochs, callbacks=callbacks)

    best_model = tf.keras.models.load_model(checkpoint_path)

    print("Evaluating best checkpoint on held-out test set...")
    y_true: List[int] = []
    y_pred: List[int] = []
    for batch_images, batch_labels in test_ds:
        probs = best_model.predict(batch_images, verbose=0)
        y_true.extend(batch_labels.numpy().tolist())
        y_pred.extend(np.argmax(probs, axis=1).tolist())

    cm = confusion_matrix(y_true, y_pred).tolist()
    report: Dict[str, object] = classification_report(
        y_true, y_pred, target_names=class_names, output_dict=True, zero_division=0
    )

    test_metrics = {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision_weighted": round(float(precision_score(y_true, y_pred, average="weighted", zero_division=0)), 4),
        "recall_weighted": round(float(recall_score(y_true, y_pred, average="weighted", zero_division=0)), 4),
        "f1_weighted": round(float(f1_score(y_true, y_pred, average="weighted", zero_division=0)), 4),
        "f1_macro": round(float(f1_score(y_true, y_pred, average="macro", zero_division=0)), 4),
    }
    print(f"Held-out Test Metrics: {test_metrics}")

    labels_path = args.output_dir / "disease_class_labels.json"
    label_mapping = {str(idx): name for idx, name in enumerate(class_names)}
    labels_path.write_text(json.dumps(label_mapping, indent=2), encoding="utf-8")

    metadata_path = args.output_dir / "disease_model_metadata.json"
    metadata = {
        "model_version": args.version,
        "architecture": "MobileNetV2 (ImageNet transfer learning)",
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "device_mode": device_mode,
        "split_strategy": split_mode,
        "image_size": args.image_size,
        "num_classes": num_classes,
        "class_names": class_names,
        "train_samples": len(train_samples),
        "val_samples": len(val_samples),
        "test_samples": len(y_true),
        "test_metrics": test_metrics,
        "confusion_matrix": cm,
        "classification_report": report,
    }
    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    print(f"Saved Keras model to: {checkpoint_path}")
    print(f"Saved class labels to: {labels_path}")
    print(f"Saved evaluation metadata to: {metadata_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
