"""学習（CPU・3 スレッド）：python -m grading.train"""
import argparse
import json
import time
from collections import Counter
from pathlib import Path

import torch
from torch import nn
from torch.utils.data import DataLoader

from . import data, evaluate, model, split

ROOT = Path(__file__).resolve().parents[1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--epochs", type=int, default=5)
    args = ap.parse_args()
    torch.set_num_threads(3)                               # 選果場の PC と同じく CPU 3 スレッド
    torch.manual_seed(0)
    train, val = split.split(data.load_labels(split.TRAIN_DAYS))
    print(split.describe(train, val))
    counts = Counter(r["grade"] for r in train)
    print("  学習の等級  " + "  ".join(f"{g} {counts[g]}" for g in data.GRADES))
    # 等級ごとの重み：数の少ない等級（規格外）の間違いを重く数える
    weight = torch.tensor([len(train) / (len(data.GRADES) * counts[g]) for g in data.GRADES])
    print("  損失の重み  " + "  ".join(f"{g} {w:.2f}" for g, w in zip(data.GRADES, weight.tolist())))
    loss_fn = nn.CrossEntropyLoss(weight=weight)
    net = model.build()
    dl = DataLoader(data.Fruits(train, data.TRAIN_TF), batch_size=32, shuffle=True)
    opt = torch.optim.AdamW([p for p in net.parameters() if p.requires_grad], lr=1e-3, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=1e-3, total_steps=args.epochs * len(dl))
    hist = []
    for ep in range(1, args.epochs + 1):
        t0 = time.time()
        net.train()
        model.freeze_bn(net)
        total, n = 0.0, 0
        for x, y in dl:
            opt.zero_grad()
            loss = loss_fn(net(x), y)
            loss.backward()
            opt.step()
            sched.step()
            total, n = total + loss.item() * len(y), n + len(y)
        r = evaluate.run(net, val)
        hist.append({"epoch": ep, "loss": total / n, "val_acc": r["acc"], "sec": time.time() - t0})
        print(f"エポック {ep}/{args.epochs}  損失 {total / n:.3f}  検証の正解率 {r['acc']:.1%}  （{time.time() - t0:.0f} 秒）", flush=True)
    (ROOT / "models").mkdir(exist_ok=True)
    torch.save(net.state_dict(), ROOT / "models" / "resnet18.pt")
    print(evaluate.show(r, "検証"))
    (ROOT / "reports").mkdir(exist_ok=True)
    json.dump({"history": hist, "val": {k: v for k, v in r.items() if k != "p"}}, open(ROOT / "reports" / "train.json", "w"), ensure_ascii=False, indent=1)
    print("→ models/resnet18.pt")


if __name__ == "__main__":
    main()
