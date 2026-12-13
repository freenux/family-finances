"""在临时数据库上用 playwright-cli 验证资产页，不加载本地 .env。"""
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
SESSION = f"-s=asset-{os.getpid()}"
BILL = """交易时间,交易分类,交易对方,对方账号,商品说明,收/支,金额,收/付款方式,交易状态,交易订单号,商家订单号,备注
2024-07-01 00:00:00,工资,公司,,工资,收入,20000.00,余额,交易成功,test-q3-1,,
2024-07-03 10:10:10,餐饮美食,餐馆,,午饭,支出,99.25,余额,交易成功,test-q3-2,,
2024-07-03 10:11:10,餐饮美食,餐馆,,晚饭,支出,21.45,信用卡,交易成功,test-q3-3,,
"""


def browser(folder, *args):
    result = subprocess.run(["playwright-cli", SESSION, *args], cwd=folder,
                            text=True, stdout=subprocess.PIPE, check=True, timeout=180)
    if "### Error" in result.stdout:
        raise RuntimeError(result.stdout[:1200])
    return result.stdout


def run(folder):
    binary = folder / "server"
    subprocess.run(["go", "build", "-o", binary, "./cmd/server"], cwd=ROOT, check=True)
    (folder / "alipay.csv").write_text(BILL, encoding="gb18030")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        addr = f"127.0.0.1:{sock.getsockname()[1]}"
    env = dict(os.environ, SERVER_ADDR=addr, DATABASE_PATH=str(folder / "test.db"),
               AUTH_KEY="", OPENAI_API_KEY="", SMTP_HOST="")
    log = folder / "server.log"
    with log.open("w") as out:
        server = subprocess.Popen([binary], env=env, cwd=folder, stdout=out, stderr=out)
    try:
        for _ in range(100):
            if server.poll() is not None:
                raise RuntimeError(log.read_text())
            if "msg=listening" in log.read_text():
                break
            time.sleep(0.1)
        else:
            raise RuntimeError("测试服务未就绪")
        browser(folder, "open", f"http://{addr}/assets?period=2024Q3")
        try:
            test = ROOT / "scripts" / "assets_ui.js"
            result = browser(folder, "run-code", f"--filename={test}")
            if '"通过"' not in result.split("### Ran Playwright")[0]:
                raise RuntimeError(result[:1200])
            print("一、二期资产页回归通过")
            test = ROOT / "scripts" / "assets_v3_ui.js"
            result = browser(folder, "run-code", f"--filename={test}")
            if '"通过"' not in result.split("### Ran Playwright")[0]:
                raise RuntimeError(result[:1200])
            print("三期桌面端和手机端测试通过，站外请求为零")
        finally:
            browser(folder, "close")
    finally:
        server.terminate()
        server.wait(timeout=10)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        run(Path(tmp).resolve())
