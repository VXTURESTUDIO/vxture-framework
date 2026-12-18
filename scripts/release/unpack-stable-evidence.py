"""Copy only bounded stable evidence files into the private workflow workspace."""

import pathlib
import re
import stat
import sys
import zipfile

MAX_SIZE = 32 * 1024 * 1024
FILE = re.compile(
    r"acceptance\.json|acceptance/[A-Za-z0-9][A-Za-z0-9_.-]*\.(?:json|txt|png|pdf)|"
    r"accepted-packages/vxturestudio-(?:app|ai)-framework(?:-server)?-\d+\.\d+\.\d+\.tgz",
    re.ASCII,
)

try:
    output = pathlib.Path(sys.argv[2])
    with zipfile.ZipFile(sys.argv[1]) as bundle:
        entries = bundle.infolist()
        names = {item.filename for item in entries}
        if len(entries) != len(names) or len(entries) > 128 or sum(item.file_size for item in entries) > MAX_SIZE:
            raise ValueError()
        if "acceptance.json" not in names:
            raise ValueError()
        for item in entries:
            if stat.S_ISLNK(item.external_attr >> 16) or not FILE.fullmatch(item.filename):
                raise ValueError()
        for item in entries:
            target = output / item.filename
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as handle:
                handle.write(bundle.read(item))
except (IndexError, OSError, ValueError, RuntimeError, zipfile.BadZipFile):
    sys.exit("Invalid stable evidence bundle.")
