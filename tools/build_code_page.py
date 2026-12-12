"""Builds docs/assets/code_steps.js for the website's Code page from the executed notebook.

Run from the repo root after running the notebook:  python tools/build_code_page.py
Each "## " markdown heading in the notebook becomes one step; the code cells under it,
their printed output and their charts are shown on the page.
"""
import base64
import json
import os

NOTEBOOK = "disney_trip_planner.ipynb"
OUT_DIR = os.path.join("docs", "assets")
MAX_OUTPUT_LINES = 40

with open(NOTEBOOK, encoding="utf-8") as f:
    notebook = json.load(f)

steps = []
image_count = 0
for cell in notebook["cells"]:
    source = "".join(cell["source"])
    if cell["cell_type"] == "markdown":
        if source.startswith("## "):
            title, _, body = source[3:].partition("\n")
            steps.append({"title": title.strip(), "text": body.strip(), "cells": []})
        elif steps:
            steps[-1]["text"] += "\n\n" + source.strip()
        continue
    if not steps:
        continue

    text_out, images = [], []
    for output in cell.get("outputs", []):
        data = output.get("data", {})
        if output.get("output_type") == "stream":
            text_out.append("".join(output["text"]))
        elif "image/png" in data:
            image_count += 1
            name = f"nb_output_{image_count}.png"
            with open(os.path.join(OUT_DIR, name), "wb") as img:
                img.write(base64.b64decode(data["image/png"]))
            images.append("assets/" + name)
        elif "text/plain" in data:
            text_out.append("".join(data["text/plain"]))
    lines = "\n".join(text_out).rstrip().split("\n")
    if len(lines) > MAX_OUTPUT_LINES:
        lines = lines[:MAX_OUTPUT_LINES] + ["... (output shortened)"]
    steps[-1]["cells"].append({"code": source, "output": "\n".join(lines).strip(), "images": images})

with open(os.path.join(OUT_DIR, "code_steps.js"), "w", encoding="utf-8") as f:
    f.write("window.CODE_STEPS = " + json.dumps(steps) + ";\n")
with open(os.path.join(OUT_DIR, "code_steps.json"), "w", encoding="utf-8") as f:
    json.dump(steps, f)
print(f"Wrote {len(steps)} steps and {image_count} images.")
