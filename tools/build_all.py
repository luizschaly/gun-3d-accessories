"""Rebuild every product from its generator, in the order the generators depend on each other, then tidy up.

    python3 tools/build_all.py          (about 8 min on 4 cores)

Order: the cartridge inserts first (trays, centre cassettes and rail columns, then their split halves, then the foam
deck variant, which reuses their geometry and supports); then the cartridge slider (both drawers), which sizes its holes
from the inserts' config; the pocket can, which checks every caliber's parts as it goes (its rounds stand in the
inserts' and the slider's seats); the cartridge sorter's parts (its recorded pours are not remade: that takes minutes,
products/cartridge-sorter/simulation/record.py); last the calibration plate, cut from the inserts and sliders. After the generators:

    products/*/generator/custom.py   the numbers of the trays, the sliders and the can that the viewer's Custom size goes by, and the sliders' kit (custom.json, kit.gz). The slider's limits are not measured again: that takes
                           three hours (tools/check.py says when it is due)
    tools/letters.py       the letters that the viewer's Custom size cuts into its parts
    tools/print_3mf.py     the print-ready 3MF files, one per print, from the STL files
    tools/viewer_meshes.py the viewer's small copies (the generators skip it while this runs)
    tools/estimates.py     warn about slicer estimates whose file changed
    tools/pages.py         the website's numbers, its navbar on every page, and the docs' search
    tools/stamp.py         the pages' links carry the fingerprints of the files in site/, viewer/ and print/
    tools/check.py         every file a config.json names exists, and what the two above write is up to date

The generators need manifold3d, trimesh, numpy, matplotlib and mujoco, and print_3mf.py deflate (products/cartridge-inserts/generator/requirements.txt).
A rebuild with nothing changed leaves `git status` clean. Stops at the first step that fails.
"""
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GENERATORS = ["products/cartridge-inserts/generator/build.py", "products/cartridge-inserts/generator/split.py",
              "products/cartridge-inserts/generator/build_foam.py", "products/cartridge-slider/generator/build.py",
              "products/pocket-can/generator/build.py", "products/cartridge-sorter/generator/build.py",
              "calibration/build.py"]
CUSTOM = [f"products/{name}/generator/custom.py" for name in ("cartridge-inserts", "cartridge-slider", "pocket-can")]
AFTER = ["tools/letters.py", "tools/print_3mf.py", "tools/viewer_meshes.py --now", "tools/estimates.py", "tools/pages.py", "tools/stamp.py", "tools/check.py"]


def run(step, env):
    t0 = time.time()
    print(f"== {step}", flush=True)
    script, *args = step.split()
    script = ROOT / script
    r = subprocess.run([sys.executable, str(script), *args], cwd=script.parent.parent if "generator" in script.parts else ROOT,
                       env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    tail = r.stdout.strip().splitlines()[-20 if r.returncode else -3:]
    print("\n".join("   " + line for line in tail), f"\n   ({time.time() - t0:.0f} s, exit {r.returncode})", flush=True)
    return r.returncode


def main(args):
    env = {**os.environ, "BUILD_ALL": "1"}
    warned = 0
    for step in GENERATORS + CUSTOM + AFTER:
        code = run(step, env)
        if code and step.endswith("estimates.py"):
            warned = 1                       # out-of-date estimates are a warning: slice those parts again
        elif code:
            print(f"stopped: {step} failed")
            return 1
    print("done" + (": some slicer estimates are out of date (tools/estimates.py lists them)" if warned else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
