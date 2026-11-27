import pytest

from satei import data, features, split
from satei.model import PriceModel


@pytest.fixture(scope="session")
def listings():
    return data.load()


@pytest.fixture(scope="session")
def test_set(listings):
    return split.split(listings)[1]


@pytest.fixture(scope="session")
def trained(listings):
    """学習の部分だけで学習したモデル（本番と同じ手順）"""
    train, _ = split.split(listings)
    fit, valid = split.split(train, seed=1)
    return PriceModel().fit(features.frame(fit), features.target(fit), features.frame(valid), features.target(valid))


@pytest.fixture(scope="session")
def cars(test_set):
    return test_set.sample(30, random_state=0)
