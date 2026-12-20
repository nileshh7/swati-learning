"""Pack the app for the VPS: python deploy/package.py -> dist/learn.tar.gz

Includes the app, recorded voice and saved progress (no PDF books). Leaves out the Gemini key
(copy it separately), the PC's family password, logs, samples and the download scripts.
"""
import os
import tarfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ["serve.py", "auth.py", "accounts.py", "voice_maker.py", "voice_report.py", "requirements.txt"]
FOLDERS = ["app", "deploy"]
DATA = ["data/profiles.json", "data/progress"]


def skip(name):
    return name.endswith((".tmp", ".pyc")) or "__pycache__" in name


def main():
    os.makedirs(os.path.join(ROOT, "dist"), exist_ok=True)
    out = os.path.join(ROOT, "dist", "learn.tar.gz")
    with tarfile.open(out, "w:gz") as tar:
        for item in FILES + FOLDERS + DATA:
            path = os.path.join(ROOT, item)
            if os.path.exists(path):
                tar.add(path, arcname=item, filter=lambda t: None if skip(t.name) else t)
    print(f"{out}  ({os.path.getsize(out) / 1e6:.0f} MB)")


if __name__ == "__main__":
    main()
