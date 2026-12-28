"""Every check of the cartridge slider's parts, on the parts themselves: what is measured here is what gets printed.

    python3 products/cartridge-slider/next/checks.py [rail]

prints each check's numbers as it finishes. The first one that fails ends it, with its name and its numbers, and exit code 1. The
checks themselves: checks_rail.py.
"""
import json
import sys

from checks_rail import rail_checks

GROUPS = {"rail": rail_checks}


if __name__ == "__main__":
    asked = list(dict.fromkeys(sys.argv[1:])) or list(GROUPS)
    if unknown := [word for word in asked if word not in GROUPS]:
        sys.exit(f"no group {unknown[0]}: there is {', '.join(GROUPS)}")
    for group in asked:
        try:
            GROUPS[group](lambda name, numbers: print(f"{group} {name}: {json.dumps(numbers)}", flush=True))
        except AssertionError as e:
            sys.exit(f"{group}: failed: {e}")
