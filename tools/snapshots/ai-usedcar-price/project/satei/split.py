"""学習とテストの分け方：同じ車（車台番号）は、必ず学習かテストのどちらか一方に入れる"""
from sklearn.model_selection import GroupShuffleSplit


def split(df, test_size=0.2, seed=0):
    tr, te = next(GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=seed).split(df, groups=df.car_id))
    return df.iloc[tr], df.iloc[te]
