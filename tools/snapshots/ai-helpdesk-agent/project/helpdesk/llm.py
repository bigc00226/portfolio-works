"""ローカル LLM（llama-cpp-python の OpenAI 互換サーバー）への問い合わせ。出力は JSON スキーマで縛る"""
import json
import os
import time

import httpx

URL = os.environ.get("LLM_URL", "http://127.0.0.1:4832/v1/chat/completions")


def chat(messages, schema, max_tokens=256):
    """→ (JSON の出力, かかった秒数, 生成したトークン数)"""
    t0 = time.perf_counter()
    r = httpx.post(URL, json={"messages": messages, "temperature": 0, "max_tokens": max_tokens,
                              "response_format": {"type": "json_object", "schema": schema}}, timeout=900)
    r.raise_for_status()
    body = r.json()
    tokens = body.get("usage", {}).get("completion_tokens")
    return json.loads(body["choices"][0]["message"]["content"]), time.perf_counter() - t0, tokens
