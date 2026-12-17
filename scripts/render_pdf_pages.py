import argparse
import json
import os
import sys

try:
    import fitz
except Exception as exc:
    print(json.dumps({"error": f"PyMuPDF import failed: {exc}"}))
    sys.exit(1)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf_path")
    parser.add_argument("output_dir")
    parser.add_argument("prefix")
    parser.add_argument("--scale", type=float, default=2.0)
    args = parser.parse_args()

    os.makedirs(args.output_dir, exist_ok=True)

    try:
        doc = fitz.open(args.pdf_path)
    except Exception as exc:
        print(json.dumps({"error": f"Failed to open PDF: {exc}"}))
        return 1

    pages = []
    matrix = fitz.Matrix(args.scale, args.scale)

    try:
        for index, page in enumerate(doc):
            pix = page.get_pixmap(matrix=matrix, alpha=False)
            output_path = os.path.join(args.output_dir, f"{args.prefix}_{index + 1}.png")
            pix.save(output_path)
            pages.append(output_path)
    except Exception as exc:
        print(json.dumps({"error": f"Failed to render PDF pages: {exc}"}))
        return 1
    finally:
        doc.close()

    print(json.dumps({"pages": pages}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
