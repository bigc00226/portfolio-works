import numpy as np
import torch

from grading import export, gradcam, model


def test_cam_shape_and_range():
    net = model.build(pretrained=False)
    cam, p = gradcam.GradCAM(net, net.layer4)(torch.randn(2, 3, 160, 160))
    assert cam.shape == (2, 5, 5) and float(cam.min()) >= 0 and float(cam.max()) <= 1


def test_station_cam_equals_gradcam():
    """選果場の PC の CAM（layer4 の特徴 × 全結合の重み）は Grad-CAM と同じ"""
    torch.manual_seed(0)
    net = model.build(pretrained=False).eval()
    x = torch.randn(2, 3, 160, 160)
    cam, p = gradcam.GradCAM(net, net.layer4)(x)
    with torch.no_grad():
        _, feat = export.Grader(net)(x)
    w = net.fc.weight.detach().numpy()
    for i in range(2):
        c = np.maximum(np.tensordot(w[int(p[i].argmax())], feat[i].numpy(), axes=1), 0)
        np.testing.assert_allclose(c / c.max(), cam[i].numpy(), atol=1e-5)
