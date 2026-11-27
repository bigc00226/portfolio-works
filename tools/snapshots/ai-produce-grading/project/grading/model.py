"""ResNet18（torchvision・ImageNet で学習済みの重み）の転移学習"""
import torch
from torch import nn
from torchvision import models

from .data import GRADES


def build(pretrained=True):
    m = models.resnet18(weights=models.ResNet18_Weights.IMAGENET1K_V1 if pretrained else None)
    m.fc = nn.Linear(m.fc.in_features, len(GRADES))        # 最後の層を 4 等級に付け替える
    for part in (m.conv1, m.bn1, m.layer1, m.layer2):      # 前半（線・色・模様）は固定し、後半と最後の層を学習
        for p in part.parameters():
            p.requires_grad = False
    return m


def freeze_bn(m):
    """固定した前半の BatchNorm は ImageNet の統計のまま（train() で更新しない）"""
    for part in (m.bn1, m.layer1, m.layer2):
        part.eval()


def load(path):
    m = build(pretrained=False)
    m.load_state_dict(torch.load(path, map_location="cpu", weights_only=True))
    return m.eval()
