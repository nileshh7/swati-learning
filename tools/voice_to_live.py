"""Takes Mithu's recordings from this PC to the live server, right after a deploy (docs/voice.md). She then hears
the voice the parent heard on the PC, at once: nothing has to be recorded or checked again there.

    PYTHONUTF8=1 python tools/voice_to_live.py         only says what would be copied
    PYTHONUTF8=1 python tools/voice_to_live.py --go    copies

Copied are the lines of all lessons (tools/voice_lines.mjs) that the live server has no recording of, and the ones
whose recording here was listened to and found right (tools/voice_check.py) while the live server has another one
that nobody checked. Never the letter sounds ("kuh"): the live server has the good ones (phonics_voice.py).
Nothing is deleted there, and its list of recordings from before is kept in data/voice-index-before.json.
"""
import base64
import hashlib
import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, ROOT)
import voice_maker as vm  # noqa: E402

SSH = ["ssh", "-i", os.path.expanduser("~/.ssh/krushiflow_studio_setup_ed25519"), "-o", "IdentitiesOnly=yes",
       "-o", "ConnectTimeout=12", "root@187.127.163.210"]

# These two run on the live server, as the app's own user, in its folder.
START = """
import hashlib, io, json, os, sys, tarfile
sys.path.insert(0, '.')
import voice_maker as vm
at = lambda f: os.path.join(vm.VOICE_DIR, f)
stamp = lambda f: int(os.path.getmtime(at(f)))
CHECKED = at('checked.json')
"""
LOOK = START + """
index, fine = vm._read(vm.INDEX, {}), vm._read(CHECKED, {})
there = {line: f for line, f in index.items() if os.path.exists(at(f))}
print(json.dumps({'sums': {line: hashlib.sha1(open(at(f), 'rb').read()).hexdigest() for line, f in there.items()},
                  'right': [line for line, f in there.items() if fine.get(line) == stamp(f)],
                  'waiting': len(vm._read(vm.QUEUE, []))}))
"""
TAKE = START + """
pack = tarfile.open(fileobj=io.BytesIO(sys.stdin.buffer.read()))
todo = json.load(pack.extractfile('todo.json'))
for line, name in todo['new'].items():
    mp3 = pack.extractfile(name).read()
    assert vm.file_for(line, mp3) == name, line    # whole, and really this line's
    with open(at(name), 'wb') as f:
        f.write(mp3)
with vm._lock:
    index = vm._read(vm.INDEX, None)
    assert index and not vm._read(vm.QUEUE, []), 'the server is recording: try again later'
    vm._write(os.path.join('data', 'voice-index-before.json'), index)
    index.update(todo['new'])
    vm._write(vm.INDEX, index)
fine = vm._read(CHECKED, {})
fine.update({line: stamp(index[line]) for line in todo['right'] if line in index})
vm._write(CHECKED, fine)
print(json.dumps({'listed': len(index), 'right': len(fine)}))
"""


def on_live(code, data=b""):
    packed = base64.b64encode(code.encode()).decode()
    cmd = f"cd /srv/learn && runuser -u learn -- .venv/bin/python -c \"import base64; exec(base64.b64decode('{packed}'))\""
    r = subprocess.run([*SSH, cmd], input=data, capture_output=True)
    if r.returncode:
        sys.exit("The live server says: " + r.stderr.decode(errors="replace").strip()[-600:])
    return json.loads(r.stdout)


def lesson_lines():
    with tempfile.TemporaryDirectory() as d:
        path = os.path.join(d, "lines.txt")
        subprocess.run(["node", "tools/voice_lines.mjs", path], check=True, capture_output=True)
        with open(path, encoding="utf-8") as f:
            return [vm.normalise(x) for x in f if x.strip()]


if __name__ == "__main__":
    index, fine = vm._read(vm.INDEX, {}), vm._read(os.path.join(vm.VOICE_DIR, "checked.json"), {})
    live = on_live(LOOK)
    live_right = set(live["right"])
    new, right, mp3s, not_here = {}, [], {}, []
    for line in lesson_lines():
        if line.lower() in vm.PHONICS:
            continue
        if line not in index:
            not_here.append(line)
            continue
        path = os.path.join(vm.VOICE_DIR, index[line])
        with open(path, "rb") as f:
            mp3 = f.read()
        ok = fine.get(line) == int(os.path.getmtime(path))   # listened to, and right
        same = live["sums"].get(line) == hashlib.sha1(mp3).hexdigest()
        if line not in live["sums"] or (ok and not same and line not in live_right):
            new[line] = vm.file_for(line, mp3)
            mp3s[new[line]] = mp3
        if ok and (line in new or same) and line not in live_right:
            right.append(line)
    print(f"{len(new)} recordings to copy ({sum(map(len, mp3s.values())) / 1e6:.1f} MB): "
          f"{sum(x not in live['sums'] for x in new)} new there, {sum(x in live['sums'] for x in new)} better than the one there")
    if not_here:
        print(f"{len(not_here)} lines have no recording on this PC either: open the game here first, or queue them (docs/voice.md)")
    if "--go" not in sys.argv or not (new or right):
        sys.exit()
    if live["waiting"]:
        sys.exit(f"The live server is recording {live['waiting']} lines now: try again when it is done.")
    out = io.BytesIO()
    with tarfile.open(fileobj=out, mode="w") as pack:
        todo = json.dumps({"new": new, "right": right}, ensure_ascii=False).encode()
        for name, data in [("todo.json", todo), *mp3s.items()]:
            info = tarfile.TarInfo(name)
            info.size = len(data)
            pack.addfile(info, io.BytesIO(data))
    done = on_live(TAKE, out.getvalue())
    after = on_live(LOOK)["sums"]
    bad = [x for x, name in new.items() if after.get(x) != hashlib.sha1(mp3s[name]).hexdigest()]
    print(f"copied: the live server lists {done['listed']} recordings now, {done['right']} of them known as right")
    print("PROBLEM, not there: " + "; ".join(bad[:5]) if bad else "all of them are there")
