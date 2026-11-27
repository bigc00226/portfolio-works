"""ラベルの表・Dataset・前処理（水増し）"""
import csv
from pathlib import Path

from PIL import Image
from torch.utils.data import Dataset
from torchvision import transforms as T

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
GRADES = ["秀", "優", "良", "規格外"]
IMG = 160                                                  # モデルに入れる大きさ（カメラの画像は 256）
MEAN, STD = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]   # ImageNet の学習済みの重みに合わせる


def load_labels(days=None):
    with open(DATA / "labels.csv", encoding="utf-8") as fp:
        rows = list(csv.DictReader(fp))
    return [r for r in rows if days is None or r["day"] in days]


TRAIN_TF = T.Compose([
    T.RandomResizedCrop(IMG, scale=(0.75, 1.0), ratio=(0.9, 1.1)),
    T.RandomHorizontalFlip(),
    T.RandomVerticalFlip(),
    T.ColorJitter(brightness=0.15, contrast=0.1),          # 照明の明るさだけ。色相・彩度は変えない（着色が等級の基準）
    T.ToTensor(),
    T.Normalize(MEAN, STD),
])
EVAL_TF = T.Compose([T.Resize(IMG), T.ToTensor(), T.Normalize(MEAN, STD)])


class Fruits(Dataset):
    def __init__(self, rows, tf):
        self.rows, self.tf = rows, tf

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, i):
        r = self.rows[i]
        img = Image.open(DATA / "images" / r["image"]).convert("RGB")
        return self.tf(img), GRADES.index(r["grade"])
