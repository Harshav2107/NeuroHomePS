
"""Isolated, lightweight EEGNet demo trainer for NeuroHome.

This module does not modify production model weights, metadata, or metrics.
"""

from __future__ import annotations

import json
import logging
import random
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score

from backend.config import (
    DEMO_MODELS_DIR,
    DEMO_RESULTS_DIR,
    RuntimeSettings,
    discover_dataset_root,
    load_settings,
)
from backend.models.eegnet import EEGNet
from backend.models.torch_runtime import TORCH_AVAILABLE, torch
from backend.preprocessing.pipeline import preprocess_single_file

logger = logging.getLogger(__name__)

PARTICIPANT_SPLIT = {
    "train": ["Dat_sub1", "Dat_sub2", "Dat_sub3"],
    "validation": ["Dat_sub5"],
    "test": ["Dat_sub6", "Dat_sub10"],
}


def _load_split(
    dataset_root: Path,
    appliance: str,
    participants: list[str],
    settings: RuntimeSettings,
) -> tuple[np.ndarray, np.ndarray]:
    """Load and preprocess the selected participant recordings."""
    all_epochs: list[np.ndarray] = []
    all_labels: list[np.ndarray] = []

    for subject in participants:
        subject_number = subject.replace("Dat_sub", "")

        for recording_number in (10, 11):
            file_path = (
                dataset_root
                / appliance
                / subject
                / f"sub{subject_number}_Training{recording_number}.mat"
            )

            if not file_path.is_file():
                raise FileNotFoundError(
                    f"Demo recording not found: {file_path}"
                )

            blocks, _ = preprocess_single_file(
                file_path,
                appliance,
                settings,
                subject_id=subject,
            )

            for block in blocks:
                valid = block.erp_labels >= 0
                if not np.any(valid):
                    continue

                all_epochs.append(
                    np.asarray(block.epochs[valid], dtype=np.float32)
                )
                all_labels.append(
                    np.asarray(block.erp_labels[valid], dtype=np.int64)
                )

    if not all_epochs:
        raise ValueError(
            f"No valid EEG epochs found for {appliance}."
        )

    x = np.concatenate(all_epochs, axis=0)
    y = np.concatenate(all_labels, axis=0)

    if x.ndim != 3:
        raise ValueError(
            f"Expected EEG shape (epochs, channels, samples); got {x.shape}"
        )

    if set(np.unique(y).tolist()) != {0, 1}:
        raise ValueError(
            "Both non-target (0) and target (1) classes are required."
        )

    return x, y


def _metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    return {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "precision": float(
            precision_score(y_true, y_pred, zero_division=0)
        ),
        "recall": float(
            recall_score(y_true, y_pred, zero_division=0)
        ),
        "f1_score": float(
            f1_score(y_true, y_pred, zero_division=0)
        ),
    }


def run_demo_training(
    appliance: str = "AirConditioner",
    epochs: int = 3,
    seed: int = 42,
) -> dict[str, Any]:
    """Train a small EEGNet demo without touching production artifacts."""

    if not TORCH_AVAILABLE or torch is None:
        raise RuntimeError(
            "PyTorch is unavailable. Demo training requires PyTorch."
        )

    if appliance != "AirConditioner":
        raise ValueError(
            "The initial demo trainer currently supports AirConditioner only."
        )

    if not 1 <= epochs <= 3:
        raise ValueError("Demo training is limited to 1–3 epochs.")

    dataset_root = discover_dataset_root()
    if dataset_root is None or not Path(dataset_root).is_dir():
        raise FileNotFoundError(
            "Dataset root does not exist. Install the validated demo "
            "recordings before starting demo training."
        )

    dataset_root = Path(dataset_root)
    settings = load_settings()

    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)

    device = torch.device("cpu")

    logger.info("Loading demo training participants.")
    x_train, y_train = _load_split(
        dataset_root, appliance, PARTICIPANT_SPLIT["train"], settings
    )
    x_val, y_val = _load_split(
        dataset_root, appliance, PARTICIPANT_SPLIT["validation"], settings
    )
    x_test, y_test = _load_split(
        dataset_root, appliance, PARTICIPANT_SPLIT["test"], settings
    )

    if x_train.shape[1:] != x_val.shape[1:] or x_train.shape[1:] != x_test.shape[1:]:
        raise ValueError("EEG channel/sample dimensions differ between splits.")

    n_channels = int(x_train.shape[1])
    n_samples = int(x_train.shape[2])

    model = EEGNet(
        n_channels=n_channels,
        n_samples=n_samples,
        n_classes=2,
    ).to(device)

    train_tensor = torch.from_numpy(x_train).float()
    label_tensor = torch.from_numpy(y_train).long()

    generator = torch.Generator()
    generator.manual_seed(seed)

    loader = torch.utils.data.DataLoader(
        torch.utils.data.TensorDataset(train_tensor, label_tensor),
        batch_size=16,
        shuffle=True,
        generator=generator,
    )

    counts = np.bincount(y_train, minlength=2).astype(np.float32)
    weights = counts.sum() / (2.0 * np.maximum(counts, 1.0))
    class_weights = torch.tensor(weights, dtype=torch.float32)

    criterion = torch.nn.CrossEntropyLoss(weight=class_weights)
    optimizer = torch.optim.Adam(
        model.parameters(),
        lr=0.001,
        weight_decay=1e-4,
    )

    val_x = torch.from_numpy(x_val).float().to(device)
    best_state = None
    best_val_loss = float("inf")
    history: list[dict[str, float]] = []

    for epoch in range(epochs):
        model.train()
        batch_losses: list[float] = []

        for batch_x, batch_y in loader:
            batch_x = batch_x.to(device)
            batch_y = batch_y.to(device)

            optimizer.zero_grad()
            logits = model(batch_x)
            loss = criterion(logits, batch_y)
            loss.backward()
            optimizer.step()

            batch_losses.append(float(loss.item()))

        model.eval()
        with torch.no_grad():
            val_logits = model(val_x)
            val_loss = float(
                criterion(
                    val_logits,
                    torch.from_numpy(y_val).long().to(device),
                ).item()
            )

        train_loss = float(np.mean(batch_losses))
        history.append({
            "epoch": float(epoch + 1),
            "train_loss": train_loss,
            "validation_loss": val_loss,
        })

        logger.info(
            "Demo epoch %d/%d: train_loss=%.4f validation_loss=%.4f",
            epoch + 1,
            epochs,
            train_loss,
            val_loss,
        )

        if val_loss < best_val_loss:
            best_val_loss = val_loss
            best_state = {
                key: value.detach().cpu().clone()
                for key, value in model.state_dict().items()
            }

    if best_state is None:
        raise RuntimeError("Demo training did not produce a model checkpoint.")

    model.load_state_dict(best_state)
    model.eval()

    with torch.no_grad():
        test_logits = model(
            torch.from_numpy(x_test).float().to(device)
        )
        test_predictions = test_logits.argmax(dim=1).cpu().numpy()

    test_metrics = _metrics(y_test, test_predictions)

    DEMO_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    DEMO_RESULTS_DIR.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    model_name = f"demo_eegnet_{appliance}_{timestamp}.pt"
    result_name = f"demo_eegnet_{appliance}_{timestamp}.json"

    model_path = DEMO_MODELS_DIR / model_name
    result_path = DEMO_RESULTS_DIR / result_name

    torch.save(
        {
            "model_state_dict": best_state,
            "model_name": "eegnet",
            "appliance": appliance,
            "n_channels": n_channels,
            "n_samples": n_samples,
            "n_classes": 2,
            "demo_only": True,
        },
        model_path,
    )

    result = {
        "status": "completed",
        "demo_only": True,
        "appliance": appliance,
        "model": "eegnet",
        "epochs_requested": epochs,
        "best_validation_loss": best_val_loss,
        "history": history,
        "test_metrics": test_metrics,
        "sample_counts": {
            "train": int(len(y_train)),
            "validation": int(len(y_val)),
            "test": int(len(y_test)),
        },
        "class_counts": {
            "train": np.bincount(y_train, minlength=2).tolist(),
            "validation": np.bincount(y_val, minlength=2).tolist(),
            "test": np.bincount(y_test, minlength=2).tolist(),
        },
        "participant_split": PARTICIPANT_SPLIT,
        "model_file": model_name,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "note": (
            "Small demonstration split using separate participants. "
            "Metrics are illustrative and are not a full research benchmark."
        ),
    }

    result_path.write_text(
        json.dumps(result, indent=2),
        encoding="utf-8",
    )

    return result
