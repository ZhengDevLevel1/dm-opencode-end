from pathlib import Path
import re
import shutil
import sys
import zipfile


def main() -> int:
    here = Path(__file__).resolve().parent
    root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else here.parent
    dist = root / "frontend" / "dist"
    out = here / "cloudflare-dist"
    zip_path = here / "cloudflare-dist.zip"

    if not (dist / "index.html").is_file():
        print(f"frontend/dist/index.html not found under {root}; run the frontend build first.", file=sys.stderr)
        return 1

    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(dist, out)

    index_path = out / "index.html"
    html = index_path.read_text(encoding="utf-8")
    pattern = re.compile(r'<script type="module" crossorigin src="(/assets/index-[^"]+\.js)"></script>')
    match = pattern.search(html)
    if not match:
        print("Entry script tag not found in frontend/dist/index.html.", file=sys.stderr)
        return 1
    entry = match.group(1)
    loader = f'''    <script>
      (function () {{
        var started = false;
        var timer = setTimeout(start, 5000);
        function start() {{
          if (started) return;
          started = true;
          clearTimeout(timer);
          var s = document.createElement("script");
          s.type = "module";
          s.crossOrigin = "anonymous";
          s.src = "{entry}";
          document.head.appendChild(s);
        }}
        if (!("serviceWorker" in navigator)) {{
          start();
          return;
        }}
        navigator.serviceWorker
          .register("/sw.js")
          .then(function () {{
            return navigator.serviceWorker.ready;
          }})
          .then(function () {{
            if (navigator.serviceWorker.controller) {{
              start();
              return;
            }}
            navigator.serviceWorker.addEventListener("controllerchange", start, {{ once: true }});
          }})
          .catch(start);
      }})();
    </script>'''
    html = (html[:match.start()] + loader + html[match.end():]).replace("\r\n", "\n").replace("\r", "\n")
    index_path.write_bytes(html.encode("utf-8"))

    if zip_path.exists():
        zip_path.unlink()
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for file in sorted(out.rglob("*")):
            if file.is_file():
                archive.write(file, file.relative_to(out).as_posix())

    print(f"Cloudflare dist updated: {out}")
    print(f"Cloudflare zip updated: {zip_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
