import numpy as np

from churn.evaluate import recall_at_top


def test_recall_at_top_counts_churners_in_the_top_share():
    y = np.array([1, 0, 0, 1, 0, 0, 0, 0, 0, 1])
    p = np.array([0.9, 0.8, 0.1, 0.2, 0.3, 0.1, 0.1, 0.1, 0.1, 0.7])
    assert recall_at_top(y, p, 0.2) == 1 / 3  # 上位 2 人（0.9・0.8）に解約者は 1 人
    assert recall_at_top(y, p, 0.3) == 2 / 3
