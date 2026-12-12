# M20P_DisneyTripPlan
Planning a less crowded Walt Disney World trip with Python. **Chris Liu · M20P Final Project (UCLA, Fall 2026)**

**Website:** https://chris516-create.github.io/M20P_DisneyTripPlan/

Given a travel window, a trip length and a set of parks, which dates and park order have the lowest expected crowd scores, and which attractions should a visitor prioritize? The project analyzes historical crowd and wait-time data in a Jupyter notebook, then publishes the results and an interactive trip planner as a website.

## Dataset
*Walt Disney World Wait Times and Crowd Calendar* by chadwambles on Kaggle:
https://www.kaggle.com/datasets/chadwambles/walt-disney-world-wait-times/data

The CSV files are in `data/`. To download them yourself, get them from the Kaggle page above and put them in a folder named `data/` next to the notebook.

| File | Used for |
| --- | --- |
| `calendar_enriched.csv` | Daily crowd score (`crowd_level_pct`, 0–100) for each park, 2015-01-01 to 2026-09-30 |
| `ride_stats.csv` | Yearly average / maximum posted wait for each attraction |
| `chained_index.csv` | Yearly mean wait across tracked attractions for each park |

## How to run the code (VS Code)
1. Install Python 3.10+ and the libraries:
   ```
   pip install -r requirements.txt
   ```
2. Open the repository folder in VS Code and open `disney_trip_planner.ipynb`.
3. Choose a Python kernel (top right), then click **Run All**.
4. The notebook prints the tables, shows the charts, saves the charts to `docs/assets/`, and exports the data the website uses.
5. To plan your own trip inside the notebook, set `RUN_INTERACTIVE = True` in Section 7 and run that cell.

To refresh the website's Code page data after changing the notebook: `python tools/build_code_page.py`.

## How the website is built
The site was designed in Figma Make and its source is in `website/` (React + Vite + Recharts). It reads the JSON files the notebook exports to `docs/assets/`. To rebuild it after changing the design:
```
cd website
npm install
npx vite build --base=./
cp -r dist/* ../docs/
```
GitHub Pages serves the `docs/` folder (Settings → Pages → Deploy from a branch → `main` / `docs`).

## What "less crowded" means
The crowd score is **not a visitor count**; it rates how busy a park was on a day compared with that park's other days. A date is less crowded if its **expected score** (the 2023–2025 average for the same calendar date, ±3 days) is lower. Bands: Low 0–33, Moderate 34–66, High 67–100. Parks are compared with wait times, not crowd scores.

## Repository layout
```
disney_trip_planner.ipynb   the documented analysis notebook (main submission code)
data/                       Kaggle CSV files
docs/                       the built website (GitHub Pages): About, Dataset, Code, Parks & Findings, Trip Planner
docs/assets/                charts and data exported by the notebook, plus the site's built JS/CSS
website/                    website source code (Figma Make export, React + Vite)
tools/build_code_page.py    builds the website's Code page from the notebook
tools/make_notebook.py      script that generated the notebook's cells
```

## GenAI use
Claude (Anthropic) was used to help plan the project, write and debug the Python code, and build the website; the final site design was generated with Figma Make. All results were checked by running the notebook from start to finish.

Independent student project, not affiliated with or endorsed by Disney. Park photos are from Wikimedia Commons and credited on the site.
