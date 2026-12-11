# /// script
# requires-python = ">=3.11,<3.15"
# dependencies = ["pillow==13.0.0", "pillow-heif==1.9.0", "rawpy==0.28.0"]
# ///
"""Build local JPEG previews for the blog and the Obsidian vault."""

import io
import json
import plistlib
import sys
import tempfile
import zlib
from pathlib import Path

import pillow_heif
import rawpy
from PIL import Image, ImageOps

pillow_heif.register_heif_opener()
MARKER = b"Le1sure7 blog photo preview"
FORMATS = (".jpg", ".jpeg", ".heic", ".heif", ".dng")
MAX_EDGE = 2400


def open_photo(path):
    if path.suffix.lower() != ".dng":
        with Image.open(path) as image:
            return ImageOps.exif_transpose(image)

    with rawpy.imread(str(path)) as raw:
        # Apple ProRAW includes a full-size rendered JPEG, often with a P3 profile.
        try:
            thumb = raw.extract_thumb()
            if thumb.format == rawpy.ThumbFormat.JPEG:
                with Image.open(io.BytesIO(thumb.data)) as image:
                    if max(image.size) >= min(MAX_EDGE, max(raw.sizes.width, raw.sizes.height)):
                        if 274 not in image.getexif():
                            image.getexif()[274] = {3: 3, 5: 8, 6: 6}.get(raw.sizes.flip, 1)
                        return ImageOps.exif_transpose(image)
        except (rawpy.LibRawNoThumbnailError, rawpy.LibRawUnsupportedThumbnailError, OSError):
            pass
        return Image.fromarray(raw.postprocess(use_camera_wb=True))


def apply_sidecar(image, path):
    # Apple's proprietary effects cannot be reproduced reliably outside Photos.
    try:
        data = plistlib.loads(path.read_bytes())["adjustmentData"]
        payload = zlib.decompressobj(-15).decompress(data, 4 * 1024 * 1024)
        edits = json.loads(payload)["adjustments"]
        pending = []
        for edit in edits:
            if not edit.get("enabled", True):
                continue
            name = edit["identifier"]
            if name == "Crop":
                s = edit["settings"]
                x, y, w, h = (s[k] for k in ("xOrigin", "yOrigin", "width", "height"))
                if (not any(s.get(k) for k in ("pitch", "yaw", "straightenAngle", "rotation")) and
                        0 <= x < x + w <= image.width and 0 <= y < y + h <= image.height):
                    image = image.crop((x, image.height - y - h, x + w, image.height - y))
                    continue
            pending.append(name)
        if pending:
            print(f"{path}: 未应用 {', '.join(pending)}，可放入同名 JPG 成片")
    except (ValueError, TypeError, KeyError, AttributeError, zlib.error, plistlib.InvalidFileException):
        print(f"{path}: 无法识别编辑信息，使用原片")
    return image


def build(files):
    source = next((files[ext] for ext in FORMATS if ext in files), None)
    sidecar = files.get(".aae")
    if not source:
        raise ValueError(f"{sidecar}: 缺少同名照片")
    target = source.with_suffix(".preview.jpg")
    if target.exists():
        with Image.open(target) as old:
            if old.info.get("comment") != MARKER:
                raise ValueError(f"{target}: 已存在非本工具生成的文件，跳过")

    image = open_photo(source)
    if sidecar and source.suffix.lower() not in (".jpg", ".jpeg"):
        image = apply_sidecar(image, sidecar)
    image.thumbnail((MAX_EDGE, MAX_EDGE), Image.Resampling.LANCZOS)
    profile = image.info.get("icc_profile")
    image = image.convert("RGB")
    image.info.clear()  # Do not publish EXIF, GPS or the original thumbnail.
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as temp:
        temp_path = Path(temp.name)
    try:
        image.save(temp_path, "JPEG", quality=90, optimize=True, icc_profile=profile, comment=MARKER)
        temp_path.replace(target)
    finally:
        temp_path.unlink(missing_ok=True)
    print(f"{source} -> {target.name} ({image.width}x{image.height})")


def build_groups(paths):
    groups = {}
    for path in sorted(paths):
        ext = path.suffix.lower()
        if ext in (*FORMATS, ".aae") and path.is_file():
            groups.setdefault(path.with_suffix(""), {})[ext] = path
    failed = False
    for files in groups.values():
        if files.keys() & {".heic", ".heif", ".dng", ".aae"}:
            try:
                build(files)
            except Exception as error:
                print(f"{next(iter(files.values()))}: {error}", file=sys.stderr)
                failed = True
    return int(failed)


if __name__ == "__main__":
    if sys.argv[1:] == ["--vault-files"]:
        # Obsidian supplies only changed groups, relative to the vault working directory.
        root = Path.cwd().resolve()
        paths = [Path(name) for name in json.load(sys.stdin.buffer)]
        if any(path.is_absolute() or not path.resolve().is_relative_to(root) for path in paths):
            sys.exit("照片必须位于当前笔记库中")
        sys.exit(build_groups(paths))
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "media")
    if not root.is_dir():
        sys.exit(f"目录不存在: {root}")
    sys.exit(build_groups(root.rglob("*")))
