"""Installs the app on the running Android emulator and uses it like a person would.

It covers what only exists in the Android app: starting without the internet, the save screen, the back button, and
data that is still there after a restart. Needs adb. Run by .github/workflows/apps.yml.

    python3 android/try-app.py Just-Tracker.apk
"""

import pathlib
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ElementTree

APP = "io.github.nelite1.justtracker"
PICTURES = pathlib.Path("pictures")
# Between the bar on top and the tabs at the bottom of a 1080 x 2400 screen. What is scrolled away is reported too, with
# a place at the edge, and a tap there would hit the bar.
PAGE = range(280, 2140)


def adb(*command, check=True):
    done = subprocess.run(["adb", *command], capture_output=True, timeout=120)
    if check and done.returncode:
        raise RuntimeError(f"adb {' '.join(command)}: {done.stderr.decode()}")
    return done.stdout


def picture(name):
    PICTURES.mkdir(exist_ok=True)
    (PICTURES / f"{name}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def on_screen():
    """Everything with a text: [(text, x, y of its middle)]."""
    adb("shell", "uiautomator", "dump", "/sdcard/screen.xml", check=False)
    try:
        root = ElementTree.fromstring(adb("exec-out", "cat", "/sdcard/screen.xml", check=False))
    except ElementTree.ParseError:
        return []
    found = []
    for node in root.iter("node"):
        left, top, right, bottom = map(int, re.findall(r"-?\d+", node.get("bounds")))
        for text in {node.get("text"), node.get("content-desc")} - {"", None}:
            found.append((text.strip(), (left + right) // 2, (top + bottom) // 2))
    return found


def wait_for_others(screen):
    """A slow emulator says that its own home screen isn't responding, on top of the app. Not hidden for our app."""
    frozen = [shown for shown, *_ in screen if "isn't responding" in shown and "Just-Tracker" not in shown]
    for shown, x, y in screen:
        if frozen and shown == "Wait":
            adb("shell", "input", "tap", str(x), str(y))
            time.sleep(2)
            return True
    return False


def find(text, seconds=40, scroll=False):
    """Waits for a text. With `scroll` it also looks further down the page."""
    end = time.time() + seconds
    while time.time() < end:
        screen = on_screen()
        if wait_for_others(screen):
            continue
        for shown, x, y in screen:
            if shown.lower() == text.lower() and (not scroll or y in PAGE):
                return x, y
        if scroll:
            adb("shell", "input", "swipe", "540", "1500", "540", "900", "300")
            time.sleep(1)  # the page glides on for a moment, and a tap would miss
        time.sleep(1)
    picture("problem")
    raise SystemExit(f"Not found: {text}\nOn the screen: {[shown for shown, *_ in on_screen()]}")


def tap(text, **options):
    x, y = find(text, **options)
    adb("shell", "input", "tap", str(x), str(y))


def start():
    adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity")


adb("install", "-r", sys.argv[1])
adb("shell", "svc", "wifi", "disable")
adb("shell", "svc", "data", "disable")

start()
find("Start fresh", seconds=90)
picture("1-welcome")
tap("Your name")
time.sleep(2)
adb("shell", "input", "text", "Tester")
adb("shell", "input", "keyevent", "ENTER")
find("Add goal", scroll=True)
picture("2-plan")

tap("Profile")
tap("Save file", scroll=True)
time.sleep(3)
picture("3-save")
tap("Save")
time.sleep(3)
saved = adb("shell", "cat /sdcard/Download/just-tracker*.json").decode()
assert '"Tester"' in saved, f"The saved file is not right: {saved[:200]}"
print("Saved a file with the save screen")

tap("Save file", scroll=True)
find("Saved. Your older file was replaced.")
again = adb("shell", "cat /sdcard/Download/just-tracker*.json").decode()
files = adb("shell", "ls /sdcard/Download/").decode().split()
assert len(files) == 1, f"The older file was not replaced: {files}"
assert again != saved and again.count('"savedAt"') == 1, "The file still has its older content"
picture("3-replaced")
print("Saving again replaced the file")

find("About this app", scroll=True)
picture("4-about")
adb("shell", "input", "keyevent", "BACK")
find("Add goal", scroll=True)
print("Back goes to the page before")

adb("shell", "am", "force-stop", APP)
start()
tap("Profile", seconds=60)
find("Tester")
picture("5-after-restart")
print("The data is still there after a restart")
