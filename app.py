from pathlib import Path

import numpy as np
import pandas as pd
from flask import Flask, jsonify, render_template, request
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split


ROOT = Path(__file__).resolve().parent
DATASET = ROOT / "ford.csv"
FEATURES = [
    "year",
    "mileage",
    "tax",
    "mpg",
    "engineSize",
    "model",
    "transmission",
    "fuelType",
]
CATEGORICAL_FEATURES = ["model", "transmission", "fuelType"]


def train_model():
    if not DATASET.is_file():
        raise FileNotFoundError(f"Dataset not found: {DATASET}")

    data = pd.read_csv(DATASET)
    missing_columns = set(FEATURES + ["price"]) - set(data.columns)
    if missing_columns:
        raise ValueError(f"Dataset is missing required columns: {sorted(missing_columns)}")

    features = data[FEATURES]
    target = data["price"]
    encoded_features = pd.get_dummies(
        features, columns=CATEGORICAL_FEATURES, drop_first=True
    ).astype(int)

    x_train, x_test, y_train, y_test = train_test_split(
        encoded_features, target, test_size=0.2, random_state=42
    )
    model = LinearRegression()
    model.fit(x_train, y_train)
    predictions = model.predict(x_test)

    metrics = {
        "r2": float(r2_score(y_test, predictions)),
        "mae": float(mean_absolute_error(y_test, predictions)),
        "rmse": float(np.sqrt(mean_squared_error(y_test, predictions))),
        "training_rows": int(len(x_train)),
        "test_rows": int(len(x_test)),
    }

    categories = {
        "model": sorted(data["model"].dropna().astype(str).str.strip().unique().tolist()),
        "transmission": sorted(data["transmission"].dropna().unique().tolist()),
        "fuelType": sorted(data["fuelType"].dropna().unique().tolist()),
    }

    return data, model, encoded_features.columns, metrics, categories


data, model, feature_columns, metrics, categories = train_model()
app = Flask(__name__)


@app.get("/")
def home():
    return render_template("index.html")


@app.get("/api/summary")
def summary():
    numeric = data[["year", "mileage", "tax", "mpg", "engineSize"]]
    return jsonify(
        {
            "categories": categories,
            "ranges": {
                name: {
                    "min": float(numeric[name].min()),
                    "max": float(numeric[name].max()),
                    "default": float(numeric[name].median()),
                }
                for name in numeric.columns
            },
            "metrics": metrics,
            "vehicle_count": int(len(data)),
            "average_price": float(data["price"].mean()),
        }
    )


@app.post("/api/predict")
def predict():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Please submit valid car details."}), 400

    try:
        row = {
            "year": int(payload["year"]),
            "mileage": int(payload["mileage"]),
            "tax": int(payload["tax"]),
            "mpg": float(payload["mpg"]),
            "engineSize": float(payload["engineSize"]),
            "model": str(payload["model"]).strip(),
            "transmission": str(payload["transmission"]).strip(),
            "fuelType": str(payload["fuelType"]).strip(),
        }
    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "Check that every field has a valid value."}), 400

    numeric_ranges = {
        name: (float(data[name].min()), float(data[name].max()))
        for name in ["year", "mileage", "tax", "mpg", "engineSize"]
    }
    for name, (minimum, maximum) in numeric_ranges.items():
        if not minimum <= row[name] <= maximum:
            return jsonify(
                {"error": f"{name} must be between {minimum:g} and {maximum:g}."}
            ), 400

    if row["model"] not in categories["model"]:
        return jsonify({"error": "Select a Ford model from the list."}), 400
    if row["transmission"] not in categories["transmission"]:
        return jsonify({"error": "Select a transmission from the list."}), 400
    if row["fuelType"] not in categories["fuelType"]:
        return jsonify({"error": "Select a fuel type from the list."}), 400

    original_model = data.loc[
        data["model"].astype(str).str.strip() == row["model"], "model"
    ].iloc[0]
    row["model"] = original_model
    input_features = pd.DataFrame([row], columns=FEATURES)
    encoded_input = pd.get_dummies(input_features, columns=CATEGORICAL_FEATURES)
    encoded_input = encoded_input.reindex(columns=feature_columns, fill_value=0).astype(int)
    price = float(model.predict(encoded_input)[0])

    return jsonify(
        {
            "price": max(0, price),
            "currency": "GBP",
            "model": row["model"].strip(),
            "estimated_range": [
                max(0, price - metrics["mae"]),
                max(0, price + metrics["mae"]),
            ],
        }
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
