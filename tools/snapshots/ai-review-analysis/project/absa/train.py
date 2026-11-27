"""追加学習（ファインチューニング）：python -m absa.train"""
import json
import math
import random
import time

import torch
import torch.nn.functional as F
from transformers import get_linear_schedule_with_warmup

from . import data, metrics
from . import model as M
from .labels import LABELS, to_vector

EPOCHS, BATCH, LR, LR_HEAD = 3, 4, 5e-5, 1e-3
POS_WEIGHT = 3.0       # ラベルありの例は少ないので、見逃しの損失を 3 倍に


def batches(rows, tok, seed):
    """長さの近いレビューを同じバッチに（詰め物が減って速い）。バッチの順番は毎回シャッフル"""
    rows = sorted(rows, key=lambda r: len(r.text))
    chunks = [rows[i:i + BATCH] for i in range(0, len(rows), BATCH)]
    random.Random(seed).shuffle(chunks)
    for c in chunks:
        yield M.encode(tok, [r.text for r in c]), torch.tensor([to_vector(r.labels) for r in c])


def main():
    torch.manual_seed(0)
    train, valid, _ = data.split(data.load())
    tok, net = M.tokenizer(), M.create()
    net.bert.embeddings.word_embeddings.weight.requires_grad_(False)   # 語彙の埋め込みは固定（データが少ないので）
    head = [p for n, p in net.named_parameters() if n.startswith("classifier")]
    body = [p for n, p in net.named_parameters() if p.requires_grad and not n.startswith("classifier")]
    opt = torch.optim.AdamW([{"params": body, "lr": LR}, {"params": head, "lr": LR_HEAD}], weight_decay=0.01)  # 新しい層は大きめの学習率
    pw = torch.full((len(LABELS),), POS_WEIGHT)
    steps = EPOCHS * math.ceil(len(train) / BATCH)
    sched = get_linear_schedule_with_warmup(opt, steps // 10, steps)
    print(f"学習 {len(train)} 件・検証 {len(valid)} 件  max_length {M.MAX_LEN}  バッチ {BATCH} × {steps // EPOCHS} ステップ × {EPOCHS} エポック", flush=True)
    t_all = time.time()
    for ep in range(1, EPOCHS + 1):
        net.train()
        t0, total = time.time(), 0.0
        for x, y in batches(train, tok, seed=ep):
            loss = F.binary_cross_entropy_with_logits(net(**x).logits, y, pos_weight=pw)  # 12 個のシグモイドの交差エントロピー
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
            sched.step()
            opt.zero_grad()
            total += loss.item() * len(y)
        p = M.predict(net, tok, [r.text for r in valid])
        f = metrics.f1(*metrics.counts([r.labels for r in valid], metrics.decide(p, 0.5)))
        print(f"エポック {ep}  loss {total / len(train):.4f}  検証の F1 {f:.3f}（しきい値 0.5）  {time.time() - t0:.0f} 秒", flush=True)
    net.save_pretrained(M.SAVED)
    tok.save_pretrained(M.SAVED)
    info = {"base": M.BASE, "max_length": M.MAX_LEN, "epochs": EPOCHS, "train": len(train), "seconds": round(time.time() - t_all)}
    (M.SAVED / "train.json").write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"保存 models/bert-aspects  （学習 {info['seconds'] // 60} 分 {info['seconds'] % 60} 秒）")


if __name__ == "__main__":
    main()
