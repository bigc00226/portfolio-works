import torch
from torchvision.ops import box_iou, nms

from counter import count


def test_overlapping_washers_are_not_merged():
    """半分ほど重なって置かれたワッシャー 2 個（枠の IoU 0.4 ほど）は、NMS で 1 個にまとめない"""
    boxes = torch.tensor([[100.0, 100.0, 111.0, 111.0], [104.0, 102.0, 115.0, 113.0]])
    assert 0.3 < box_iou(boxes[:1], boxes[1:]).item() < 0.5
    assert len(nms(boxes, torch.tensor([0.9, 0.8]), count.IOU)) == 2


def test_compare_with_the_set():
    r = count.compare([6, 6, 11, 3], {"bolt": 6, "nut": 6, "washer": 12, "spring": 3})
    assert r == {"diff": {"bolt": 0, "nut": 0, "washer": -1, "spring": 0}, "ok": False}
