import numpy as np
import pandas as pd

from satei import features


def test_more_km_or_older_is_never_more_expensive(trained, cars):
    """走行距離が増える・年式が古くなるだけで、査定額が上がってはいけない（テストの 30 台で）"""
    up_km = up_year = 0
    for _, car in cars.iterrows():
        km = pd.DataFrame([car] * 31).assign(mileage_km=np.arange(0, 155000, 5000))
        up_km += int((np.diff(trained.predict(features.frame(km))[0]) > 0).sum())
        old = pd.DataFrame([car] * 14).assign(year=np.arange(2012, 2026))
        up_year += int((np.diff(trained.predict(features.frame(old))[0]) < 0).sum())
    assert (up_km, up_year) == (0, 0), f"走行距離が増えて高くなる {up_km} か所・古い年式の方が高い {up_year} か所"
