"""日本語 BERT（東北大学 bert-base-japanese-v3・Apache-2.0）に、観点のラベル 12 個を出す層をつける"""
from pathlib import Path

import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer
from transformers.utils import logging

from .labels import LABELS

BASE = "tohoku-nlp/bert-base-japanese-v3"
MODELS = Path(__file__).resolve().parent.parent / "models"
SAVED = MODELS / "bert-aspects"
MAX_LEN = 128          # トークン数の上限（いちばん長いレビューも入る）
torch.set_num_threads(3)   # CPU の 3 コアだけ使う（ほかの作業と分け合う）
logging.set_verbosity_error()
logging.disable_progress_bar()


def tokenizer(name=BASE):
    return AutoTokenizer.from_pretrained(name)


def create():
    """事前学習済みの BERT ＋ 新しい分類の層（12 個のシグモイド：ラベルごとに独立に 0〜1）"""
    return AutoModelForSequenceClassification.from_pretrained(
        BASE, num_labels=len(LABELS), problem_type="multi_label_classification",
        id2label=dict(enumerate(LABELS)), label2id={l: i for i, l in enumerate(LABELS)})


def load(path=SAVED):
    return tokenizer(path), AutoModelForSequenceClassification.from_pretrained(path).eval()


def encode(tok, texts):
    return tok(texts, truncation=True, max_length=MAX_LEN, padding=True, return_tensors="pt")


@torch.no_grad()
def predict(net, tok, texts, batch=32):
    """ラベルごとの確率（長さの近い文をまとめて、詰め物を減らす）"""
    net.eval()
    order = sorted(range(len(texts)), key=lambda i: len(texts[i]))
    out = {}
    for k in range(0, len(order), batch):
        idx = order[k:k + batch]
        p = torch.sigmoid(net(**encode(tok, [texts[i] for i in idx])).logits)
        out.update(zip(idx, p.tolist()))
    return [out[i] for i in range(len(texts))]
