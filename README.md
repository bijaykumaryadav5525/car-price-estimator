# FordPrice

A local Ford used-car price estimator built from the `ford.csv` dataset.
It trains the notebook's one-hot-encoded linear regression model when the
server starts and serves a browser interface for price estimates.

## GUI preview

![FordPrice estimator showing a sample price estimate](screenshots/fordprice_gui.png)

## Run locally

From this folder, install the Python dependencies and start the app:

```powershell
python -m pip install -r requirements.txt
python app.py
```

Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your browser. The app
uses the local dataset and binds to your own computer only.
Set the mileage with the slider or type an exact value in the miles field.

The model is evaluated on a held-out 20% test set (random state 42). The
estimate's displayed range uses the test-set mean absolute error as a guide,
not as a guarantee of sale price.

## Dataset screenshots

Generated from the Ford listings in `ford.csv`:

- [Price distribution](screenshots/price_distribution.png)
- [Numeric feature correlation heatmap](screenshots/correlation_heatmap.png)
- [Price vs mileage](screenshots/price_vs_mileage.png)
- [Price by Ford model](screenshots/price_by_model.png)
- [Price by transmission](screenshots/price_by_transmission.png)
- [Price by fuel type](screenshots/price_by_fuel_type.png)
- [Price by engine size](screenshots/price_by_engine_size.png)
