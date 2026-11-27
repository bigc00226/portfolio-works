"""ローカル LLM のサーバー（llama-cpp-python の OpenAI 互換サーバー、127.0.0.1:4832）

    python scripts/serve_llm.py

モデル：Qwen3-4B（Apache-2.0）の Q4_K_M（GGUF・約 2.5 GB）。CPU だけ、4 スレッド、文脈 3,072 トークン。1 つだけ読み込む
"""
import ctypes
import os

import sklearn  # noqa: F401  この PC には OpenMP の vcomp140.dll がない → scikit-learn の wheel に同梱のものを先に読み込む
import uvicorn
from llama_cpp.server.app import create_app
from llama_cpp.server.settings import ModelSettings, ServerSettings

MODEL = os.environ.get("LLM_MODEL", "models/Qwen3-4B-Q4_K_M.gguf")


class MemoryStatus(ctypes.Structure):
    _fields_ = [("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong)] + [
        (n, ctypes.c_ulonglong) for n in ("total", "avail", "totalPage", "availPage", "totalVirtual", "availVirtual", "ext")]


def free_gb():
    m = MemoryStatus()
    m.dwLength = ctypes.sizeof(m)
    ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
    return m.avail / 2**30


size = os.path.getsize(MODEL) / 2**30
print(f"空きメモリ {free_gb():.1f} GB ／ モデル {size:.1f} GB（{os.path.basename(MODEL)}）", flush=True)
if free_gb() < size + 0.8:  # 文脈（KV キャッシュ）と計算用に約 0.8 GB
    raise SystemExit("メモリが足りないので読み込まない")
app = create_app(server_settings=ServerSettings(host="127.0.0.1", port=4832),
                 model_settings=[ModelSettings(model=MODEL, model_alias="qwen3-4b", n_ctx=3072, n_threads=4, n_batch=256)])

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=4832)
