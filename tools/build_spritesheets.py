from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]


@dataclass(frozen=True)
class SheetSpec:
    source: Path
    output: Path
    columns: int
    rows: int
    frame_width: int
    frame_height: int
    max_width: int
    max_height: int
    anchor: str = "center"


def crop_visible(cell: Image.Image, padding: int = 8) -> Image.Image:
    alpha = cell.getchannel("A")
    bbox = alpha.getbbox()
    if bbox is None:
        return cell

    left = max(0, bbox[0] - padding)
    top = max(0, bbox[1] - padding)
    right = min(cell.width, bbox[2] + padding)
    bottom = min(cell.height, bbox[3] + padding)
    return cell.crop((left, top, right, bottom))


def fit_frame(sprite: Image.Image, spec: SheetSpec) -> Image.Image:
    scale = min(spec.max_width / sprite.width, spec.max_height / sprite.height, 1)
    width = max(1, round(sprite.width * scale))
    height = max(1, round(sprite.height * scale))
    resized = sprite.resize((width, height), Image.Resampling.NEAREST)

    frame = Image.new("RGBA", (spec.frame_width, spec.frame_height), (0, 0, 0, 0))
    x = (spec.frame_width - width) // 2
    if spec.anchor == "bottom":
        y = spec.frame_height - height - 6
    else:
        y = (spec.frame_height - height) // 2
    frame.alpha_composite(resized, (x, y))
    return frame


def build_sheet(spec: SheetSpec) -> None:
    source = Image.open(spec.source).convert("RGBA")
    sheet = Image.new(
        "RGBA",
        (spec.columns * spec.frame_width, spec.rows * spec.frame_height),
        (0, 0, 0, 0),
    )

    for row in range(spec.rows):
        for column in range(spec.columns):
            left = round(column * source.width / spec.columns)
            top = round(row * source.height / spec.rows)
            right = round((column + 1) * source.width / spec.columns)
            bottom = round((row + 1) * source.height / spec.rows)

            cell = source.crop((left, top, right, bottom))
            sprite = crop_visible(cell)
            frame = fit_frame(sprite, spec)
            sheet.alpha_composite(frame, (column * spec.frame_width, row * spec.frame_height))

    spec.output.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(spec.output)
    print(f"Wrote {spec.output.relative_to(ROOT)}")


def main() -> None:
    build_sheet(
        SheetSpec(
            source=ROOT / "public/assets/generated/machinamon-eggs-alpha.png",
            output=ROOT / "public/assets/sprites/eggs.png",
            columns=4,
            rows=5,
            frame_width=128,
            frame_height=128,
            max_width=112,
            max_height=116,
            anchor="bottom",
        )
    )
    build_sheet(
        SheetSpec(
            source=ROOT / "public/assets/generated/rivetot-alpha.png",
            output=ROOT / "public/assets/sprites/rivetot.png",
            columns=4,
            rows=3,
            frame_width=192,
            frame_height=144,
            max_width=178,
            max_height=132,
            anchor="bottom",
        )
    )


if __name__ == "__main__":
    main()
