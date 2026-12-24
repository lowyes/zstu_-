"""Project-only API key. Never put the key in a script, URL or log."""
import ctypes as c
from ctypes import wintypes as w
from getpass import getpass
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
STATE = ROOT.parents[1] / "work" if ROOT.parent.name == "outputs" and (ROOT.parents[1] / "work").is_dir() else ROOT / ".local"
SECRET = STATE / "aistore.dpapi"


class Blob(c.Structure):
    _fields_ = [("size", w.DWORD), ("data", c.c_void_p)]


def _dpapi(raw: bytes, encrypt: bool) -> bytes:
    if sys.platform != "win32":
        raise RuntimeError("非 Windows 环境请设置 AISTORE_API_KEY。")
    crypt = c.WinDLL("crypt32", use_last_error=True)
    kernel = c.WinDLL("kernel32", use_last_error=True)
    op = crypt.CryptProtectData if encrypt else crypt.CryptUnprotectData
    op.argtypes = [c.POINTER(Blob), c.c_void_p, c.c_void_p, c.c_void_p,
                   c.c_void_p, w.DWORD, c.POINTER(Blob)]
    op.restype = w.BOOL
    kernel.LocalFree.argtypes = [c.c_void_p]
    kernel.LocalFree.restype = c.c_void_p
    buf = c.create_string_buffer(raw)
    source = Blob(len(raw), c.addressof(buf))
    result = Blob()
    try:
        if not op(c.byref(source), None, None, None, None, 1, c.byref(result)):
            raise c.WinError(c.get_last_error())
        return c.string_at(result.data, result.size)
    finally:
        c.memset(c.addressof(buf), 0, len(raw))
        if result.data:
            c.memset(result.data, 0, result.size)
            kernel.LocalFree(result.data)


def read_key() -> str:
    if SECRET.exists():
        return _dpapi(SECRET.read_bytes(), False).decode("ascii")
    if os.getenv("AISTORE_API_KEY", "").strip():
        return os.environ["AISTORE_API_KEY"].strip()
    raise RuntimeError("请先运行 SetKey.cmd。")


def set_key():
    if not sys.stdin.isatty():
        raise RuntimeError("请在本机终端输入密钥。")
    key = getpass("API Key (hidden): ").strip()
    if len(key) < 12 or not key.isascii() or not key.isprintable() or " " in key:
        raise ValueError("密钥格式有误，原配置未更改。")
    data = key.encode("ascii")
    sealed = _dpapi(data, True)
    if _dpapi(sealed, False) != data:
        raise RuntimeError("Windows 加密验证失败。")
    STATE.mkdir(exist_ok=True, parents=True)
    temp = SECRET.with_suffix(".tmp")
    temp.write_bytes(sealed)
    temp.replace(SECRET)
    print("已使用当前 Windows 用户的 DPAPI 加密保存。")


if __name__ == "__main__":
    if "ocr" in sys.argv:
        SECRET = STATE / "paddleocr.dpapi"
    set_key()


def ocr_key():
    path = STATE / "paddleocr.dpapi"
    if path.exists():
        return _dpapi(path.read_bytes(), False).decode("ascii")
    return os.getenv("PADDLEOCR_TOKEN", "").strip()
