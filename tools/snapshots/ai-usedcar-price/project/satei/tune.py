"""Optuna でパラメーターを選ぶ：python -m satei.tune --trials 25（models/params.json に保存）"""
import argparse
import json
import time

import lightgbm as lgb
import numpy as np
import optuna
from sklearn.model_selection import GroupKFold

from . import data, features, split
from .model import BASE, ROOT


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--trials", type=int, default=25)
    a = ap.parse_args(argv)
    train, _ = split.split(data.load())  # テストは使わない
    X, y, cars = features.frame(train), features.target(train), train.car_id

    def objective(trial):
        p = {
            "num_leaves": trial.suggest_int("num_leaves", 15, 127, log=True),
            "learning_rate": trial.suggest_float("learning_rate", 0.02, 0.2, log=True),
            "min_child_samples": trial.suggest_int("min_child_samples", 10, 100, log=True),
            "colsample_bytree": trial.suggest_float("colsample_bytree", 0.5, 1.0),
            "reg_lambda": trial.suggest_float("reg_lambda", 1e-3, 10.0, log=True),
        }
        errors = []
        for tr, va in GroupKFold(n_splits=3).split(X, y, groups=cars):  # 同じ車は同じ側に
            m = lgb.LGBMRegressor(**{**BASE, **p}).fit(X.iloc[tr], y.iloc[tr])
            errors.append(np.mean(np.abs(np.exp(m.predict(X.iloc[va]) - y.iloc[va]) - 1)))
        return float(np.mean(errors))

    t0 = time.time()
    optuna.logging.set_verbosity(optuna.logging.WARNING)
    study = optuna.create_study(direction="minimize", sampler=optuna.samplers.TPESampler(seed=0))

    def report(study, trial):
        print(f"  試行 {trial.number + 1:>2}/{a.trials}  MAPE {trial.value:.2%}  最良 {study.best_value:.2%}")

    study.optimize(objective, n_trials=a.trials, callbacks=[report])
    best = {k: round(v, 4) if isinstance(v, float) else v for k, v in study.best_params.items()}
    print(f"最良（試行 {study.best_trial.number + 1}）MAPE {study.best_value:.2%}  {best}  {time.time() - t0:.0f} 秒")
    (ROOT / "models").mkdir(exist_ok=True)
    (ROOT / "models" / "params.json").write_text(json.dumps(best, indent=1), "utf-8")


if __name__ == "__main__":
    main()
