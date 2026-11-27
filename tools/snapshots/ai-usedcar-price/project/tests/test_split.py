from satei import data, split


def test_same_car_never_in_train_and_test():
    train, test = split.split(data.load())
    both = set(train.car_id) & set(test.car_id)
    assert not both, f"{len(both):,} 台の車が学習とテストの両方にある"
