"""Generates disney_trip_planner.ipynb (cells only). Run from repo root: python tools/make_notebook.py ."""
import sys, nbformat as nbf

cells = []
def md(s): cells.append(nbf.v4.new_markdown_cell(s.strip("\n")))
def code(s): cells.append(nbf.v4.new_code_cell(s.strip("\n")))

md(r"""
# Planning a Less Crowded Disney World Trip with Python
**Chris Liu · M20P Final Project (Fall 2026, UCLA)**

**Question.** Given a travel window, a trip length, and a set of parks, which dates and park order have the lowest estimated crowd scores — and which attractions should a visitor prioritize?

**Dataset.** *Walt Disney World Wait Times and Crowd Calendar* by chadwambles on Kaggle:
https://www.kaggle.com/datasets/chadwambles/walt-disney-world-wait-times/data
Download the files and place them in a folder named `data/` next to this notebook (the repo already includes them).

**How to run (VS Code).**
1. Install Python 3.10+ and the libraries: `pip install pandas numpy matplotlib`
2. Open this notebook in VS Code, choose a Python kernel, then click **Run All**.
3. The notebook prints tables, shows charts, saves the charts to `docs/assets/`, and exports the data the website uses.
4. To try the planner with your own dates, set `RUN_INTERACTIVE = True` in Section 7 and run that cell.

**Notebook outline.**
1. Setup · 2. Load and clean the data · 3. Define "less crowded" · 4. Crowd patterns (Q1) · 5. Consistency across years (Q2) · 6. Popularity of parks and attractions (Q3) · 7. Trip planner · 8. Export for the website · 9. Conclusions and limitations

*GenAI use: Claude (Anthropic) helped plan the project, draft and debug this code, and build the website. All outputs were checked by running the notebook.*
""")

md("## 1. Setup")
code(r"""
import os
import json
import itertools
from datetime import date, timedelta

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

# ---- File locations ----
DATA_DIR = "data"                                # the Kaggle CSV files
EXPORT_DIR = os.path.join("docs", "assets")      # charts + data for the website
os.makedirs(EXPORT_DIR, exist_ok=True)

# ---- Analysis settings ----
BASELINE_YEARS = [2023, 2024, 2025]   # recent complete, "normal" years
CHECK_YEAR = 2026                     # partial year (Jan-Sep) used only as a check
PARKS = ["Magic Kingdom", "Epcot", "Hollywood Studios", "Animal Kingdom"]
# ---- Macaron colour palette (light blue + light pink lead) ----
MACARON = {"sky": "#BFD9F6", "sky_deep": "#6B8FD6", "pink": "#F7CFE0", "pink_deep": "#E78FB8",
           "lavender": "#B39DDB", "mint": "#7CC9A0", "butter": "#F7D98B", "peach": "#F29C84",
           "cream": "#FFF9F4", "ink": "#2E2A3B"}
PARK_COLORS = {"Magic Kingdom": MACARON["sky_deep"], "Epcot": MACARON["lavender"],
               "Hollywood Studios": MACARON["peach"], "Animal Kingdom": MACARON["mint"]}
# Heatmap colour scale: mint (quiet) -> butter -> peach -> rose (busy)
from matplotlib.colors import LinearSegmentedColormap
MACARON_CMAP = LinearSegmentedColormap.from_list(
    "macaron", ["#DDF2E7", "#C6EAD9", "#F7E7A1", "#F5C9B0", "#F2A7B8", "#D9739A"])
MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
               "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

# Crowd bands used everywhere (definition in Section 3)
LOW_MAX = 33        # 0-33   -> Low
MODERATE_MAX = 66   # 34-66  -> Moderate, 67-100 -> High

from cycler import cycler
plt.rcParams.update({"figure.dpi": 110, "font.size": 11,
                     "figure.facecolor": MACARON["cream"], "axes.facecolor": "white",
                     "savefig.facecolor": MACARON["cream"],
                     "text.color": MACARON["ink"], "axes.labelcolor": MACARON["ink"],
                     "xtick.color": MACARON["ink"], "ytick.color": MACARON["ink"],
                     "axes.edgecolor": "#CFC7D9", "grid.color": "#E9E2EF",
                     "axes.spines.top": False, "axes.spines.right": False,
                     "axes.prop_cycle": cycler(color=[MACARON["sky_deep"], MACARON["pink_deep"], MACARON["mint"],
                                                      MACARON["peach"], MACARON["lavender"], "#E5B94E"])})
print("Setup complete.")
""")

md(r"""
## 2. Load and clean the data
Three files are used:
- `calendar_enriched.csv` — one row per park per day (2015-01-01 to 2026-09-30) with the daily crowd score `crowd_level_pct`.
- `ride_stats.csv` — each attraction's yearly average and maximum posted wait (minutes).
- `chained_index.csv` — each park's yearly mean wait across tracked attractions.
""")
code(r"""
calendar = pd.read_csv(os.path.join(DATA_DIR, "calendar_enriched.csv"))
rides = pd.read_csv(os.path.join(DATA_DIR, "ride_stats.csv"))
park_index = pd.read_csv(os.path.join(DATA_DIR, "chained_index.csv"))

print("calendar_enriched:", calendar.shape)
print("ride_stats:       ", rides.shape)
print("chained_index:    ", park_index.shape)
calendar.head()
""")

md("### 2a. Data quality checks")
code(r"""
# Missing values per column (only columns that have any)
missing = calendar.isna().sum()
print("Missing values:\n", missing[missing > 0], "\n")

# Duplicate park-days
dupes = calendar.duplicated(subset=["park_id", "date"]).sum()
print("Duplicate park-days:", dupes)

# Days with a crowd score of exactly 0 can be real quiet days OR closures
zero_days = calendar[calendar["crowd_level_pct"] == 0]
print("Zero-crowd days:", len(zero_days))
print("Zero-crowd days in 2023-2025 with short hours (< 6 h):")
print(zero_days[(zero_days["year"].isin(BASELINE_YEARS)) &
                (zero_days["operating_minutes"] < 360)][["park_name", "date", "operating_minutes"]])
""")

md(r"""
### 2b. Cleaning decisions
- **Dates** are converted to `datetime`, and day-of-month and weekday columns are added.
- **Closure days are removed:** a crowd score of 0 on a day the park was open less than 6 hours is a closure, not a quiet day (for example, all parks closed early for Hurricane Milton on 2024-10-09). Other zero-score days are kept as genuinely quiet days.
- `operating_minutes` is missing for some 2024–2026 rows; it is only used for the closure rule, so those rows are kept.
- **Baseline years are 2023–2025.** 2020–2021 were disrupted by COVID closures and capacity limits, and 2022 was an unusually busy reopening year. January–September 2026 is kept separately as a check.
- **Attractions:** yearly rows only (the `all_time` rows are dropped), average-wait metric only, party-only events (separate-ticket Halloween/Christmas parties) are removed, and attractions listed twice in a year are merged into one row. Archived attractions are kept for trends but excluded from recommendations.
""")
code(r"""
calendar["date"] = pd.to_datetime(calendar["date"])
calendar["day"] = calendar["date"].dt.day
calendar["weekday"] = calendar["date"].dt.day_name()

is_closure = (calendar["crowd_level_pct"] == 0) & (calendar["operating_minutes"] < 360)
calendar_clean = calendar[~is_closure].copy()
print("Removed closure rows:", is_closure.sum())

baseline = calendar_clean[calendar_clean["year"].isin(BASELINE_YEARS)].copy()
check_2026 = calendar_clean[calendar_clean["year"] == CHECK_YEAR].copy()
print("Baseline rows (2023-2025):", len(baseline))
print("2026 check rows (Jan-Sep):", len(check_2026))

# Attractions: yearly average waits, no party-only events
ride_waits = rides[(rides["metric"] == "ride_avg_wait") & (rides["year"] != "all_time")].copy()
ride_waits["year"] = ride_waits["year"].astype(int)
ride_waits = ride_waits[~ride_waits["ride_name"].str.contains("Party")]
# A few attractions appear twice in one year (two IDs, e.g. a virtual-queue entry):
# keep one row per attraction per year with the higher (main-queue) wait
ride_waits = ride_waits.groupby(["park_name", "ride_name", "year"], as_index=False) \
    .agg(minutes=("minutes", "max"), is_archived=("is_archived", "min"))
print("Attraction-year rows:", len(ride_waits))
""")

md(r"""
## 3. What "less crowded" means
The crowd score `crowd_level_pct` (0–100) is **not a visitor count** — the dataset has no attendance numbers. Each park's scores span the full 0–100 range with almost the same distribution, so the score rates **how busy a park was on a day compared with that park's other days in the dataset**.

**Definition used in this project**
- A date is **less crowded** at a park if its **expected crowd score** is lower. The expected score is the average score for the same calendar date (±3 days) across 2023–2025.
- Bands: **Low 0–33 · Moderate 34–66 · High 67–100**.
- A **trip window** is less crowded if the average expected score over its days is lower (ties: lower score on its busiest day).
- Because scores are relative to each park, they are **not** used to say one park is more crowded than another. Parks are compared with **wait times (minutes)** instead.
""")
code(r"""
def crowd_band(score):
    # Convert a 0-100 crowd score into a Low / Moderate / High label
    if score <= LOW_MAX:
        return "Low"
    elif score <= MODERATE_MAX:
        return "Moderate"
    else:
        return "High"

print(calendar_clean.groupby("park_name")["crowd_level_pct"].describe().round(1))
band_share = baseline["crowd_level_pct"].apply(crowd_band).value_counts(normalize=True).round(3)
print("\nShare of 2023-2025 park-days in each band:\n", band_share)
""")

md("## 4. Crowd patterns (Q1): month, weekday, and day of the month")
code(r"""
# Mean crowd score by park and month (2023-2025)
monthly = baseline.pivot_table(index="park_name", columns="month",
                               values="crowd_level_pct", aggfunc="mean").round(1)
monthly = monthly.loc[PARKS]
monthly.columns = MONTH_NAMES
print("Mean crowd score by month (2023-2025):")
monthly
""")
code(r"""
# Mean crowd score by weekday, and weekends vs weekdays
weekday_order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
by_weekday = baseline.pivot_table(index="park_name", columns="weekday",
                                  values="crowd_level_pct", aggfunc="mean").round(1)
by_weekday = by_weekday.loc[PARKS, weekday_order]
print(by_weekday, "\n")

weekend_vs_weekday = baseline.groupby(["park_name", "is_weekend"])["crowd_level_pct"].mean().unstack().round(1)
weekend_vs_weekday.columns = ["Weekday", "Weekend"]
print(weekend_vs_weekday.loc[PARKS], "\n")

holiday_vs_regular = baseline.groupby(["park_name", "is_holiday"])["crowd_level_pct"].mean().unstack().round(1)
holiday_vs_regular.columns = ["Regular day", "Holiday"]
print(holiday_vs_regular.loc[PARKS])
""")
code(r"""
# Mean crowd score for every calendar day (month x day) at each park
daily_tables = {}
for park in PARKS:
    park_rows = baseline[baseline["park_name"] == park]
    daily_tables[park] = park_rows.pivot_table(index="month", columns="day",
                                               values="crowd_level_pct", aggfunc="mean")

# Least and most crowded month, and least / most crowded day of each month
summary_rows = []
for park in PARKS:
    month_means = monthly.loc[park]
    summary_rows.append({"park": park,
                         "quietest month": month_means.idxmin(),
                         "busiest month": month_means.idxmax(),
                         "quietest month score": month_means.min(),
                         "busiest month score": month_means.max()})
extremes = pd.DataFrame(summary_rows).set_index("park")
print(extremes, "\n")

day_extremes = []
for park in PARKS:
    table = daily_tables[park]
    for m in range(1, 13):
        row = table.loc[m].dropna()
        day_extremes.append({"park": park, "month": MONTH_NAMES[m - 1],
                             "least crowded day": int(row.idxmin()), "score (low)": round(row.min(), 1),
                             "most crowded day": int(row.idxmax()), "score (high)": round(row.max(), 1)})
day_extremes = pd.DataFrame(day_extremes)
day_extremes[day_extremes["park"] == "Magic Kingdom"]
""")
code(r"""
# Heatmap 1: park x month
fig, ax = plt.subplots(figsize=(11, 3.4))
im = ax.imshow(monthly.values, cmap=MACARON_CMAP, vmin=20, vmax=80, aspect="auto")
ax.set_xticks(range(12)); ax.set_xticklabels(MONTH_NAMES)
ax.set_yticks(range(len(PARKS))); ax.set_yticklabels(PARKS)
for i in range(len(PARKS)):
    for j in range(12):
        ax.text(j, i, f"{monthly.values[i, j]:.0f}", ha="center", va="center", fontsize=10)
ax.set_title("Mean crowd score by park and month (2023-2025)")
fig.colorbar(im, ax=ax, label="Crowd score (0-100)")
plt.tight_layout()
plt.savefig(os.path.join(EXPORT_DIR, "heatmap_park_month.png"), dpi=150)
plt.show()
""")
code(r"""
# Heatmap 2: calendar (month x day of month) for each park
fig, axes = plt.subplots(4, 1, figsize=(12, 15))
plt.subplots_adjust(hspace=0.4)
for ax, park in zip(axes, PARKS):
    table = daily_tables[park].reindex(columns=range(1, 32))
    im = ax.imshow(table.values, cmap=MACARON_CMAP, vmin=0, vmax=100, aspect="auto")
    ax.set_title(f"{park}: mean crowd score for each calendar day (2023-2025)", loc="left")
    ax.set_yticks(range(12)); ax.set_yticklabels(MONTH_NAMES)
    ax.set_xticks(range(0, 31, 2)); ax.set_xticklabels(range(1, 32, 2))
fig.colorbar(im, ax=axes, label="Crowd score (0-100)", shrink=0.6)
plt.savefig(os.path.join(EXPORT_DIR, "heatmap_calendar.png"), dpi=130, bbox_inches="tight")
plt.show()
""")

md("## 5. Consistency across years (Q2)")
code(r"""
# Monthly mean crowd score for each year, including 2026 as a check
yearly_monthly = calendar_clean[calendar_clean["year"].isin(BASELINE_YEARS + [CHECK_YEAR])] \
    .groupby(["park_name", "year", "month"])["crowd_level_pct"].mean().round(1)

year_styles = {2023: (MACARON["pink_deep"], "-"), 2024: (MACARON["lavender"], "-"),
               2025: (MACARON["sky_deep"], "-"), 2026: (MACARON["peach"], "--")}

fig, axes = plt.subplots(2, 2, figsize=(12, 8), sharey=True)
for ax, park in zip(axes.flat, PARKS):
    for year, (color, style) in year_styles.items():
        series = yearly_monthly.loc[park, year]
        ax.plot(series.index, series.values, style, color=color, marker="o", lw=2, label=str(year))
    ax.set_title(park)
    ax.set_xticks(range(1, 13)); ax.set_xticklabels([m[0] for m in MONTH_NAMES])
    ax.set_ylim(0, 100); ax.grid(axis="y", alpha=0.3)
axes[0, 0].set_ylabel("Mean crowd score"); axes[1, 0].set_ylabel("Mean crowd score")
axes[0, 0].legend(title="Year", ncol=4, fontsize=9)
fig.suptitle("Monthly crowd pattern by year (2026 = Jan-Sep check)")
plt.tight_layout()
plt.savefig(os.path.join(EXPORT_DIR, "consistency_lines.png"), dpi=150)
plt.show()
""")
code(r"""
# Do the 3 quietest and 3 busiest months stay the same each year? (set intersection)
consistency_rows = []
for park in PARKS:
    quiet_sets, busy_sets = [], []
    for year in BASELINE_YEARS:
        months = yearly_monthly.loc[park, year].sort_values()
        quiet_sets.append(set(months.index[:3]))
        busy_sets.append(set(months.index[-3:]))
    quiet_common = set.intersection(*quiet_sets)
    busy_common = set.intersection(*busy_sets)

    # 2026 check: how closely do Jan-Sep 2026 monthly scores follow the 2023-2025 average?
    base_avg = monthly.loc[park].values[:9]
    scores_2026 = yearly_monthly.loc[park, CHECK_YEAR].reindex(range(1, 10)).values
    corr_2026 = np.corrcoef(base_avg, scores_2026)[0, 1]

    consistency_rows.append({
        "park": park,
        "quiet in all 3 years": ", ".join(MONTH_NAMES[m - 1] for m in sorted(quiet_common)) or "none",
        "busy in all 3 years": ", ".join(MONTH_NAMES[m - 1] for m in sorted(busy_common)) or "none",
        "2026 vs baseline (correlation)": round(corr_2026, 2)})
consistency = pd.DataFrame(consistency_rows).set_index("park")
consistency
""")
code(r"""
# Overall level by year: crowds have been falling since the 2022 reopening peak
level_by_year = calendar_clean.groupby(["year", "park_name"])["crowd_level_pct"].mean().unstack()[PARKS].round(1)
level_by_year.loc[2019:]
""")

md(r"""
## 6. Popularity of parks and attractions (Q3)
The dataset has no attendance counts, so **wait time (minutes)** measures demand. Two park-level measures are used:
- **Headliner wait:** the average of each park's top-5 attraction waits in a year (what visitors queue for).
- **All-attraction mean wait** from `chained_index.csv`. This is diluted for Magic Kingdom, which tracks about 35–40 attractions, many with short lines.
""")
code(r"""
headliner = ride_waits.groupby(["park_name", "year"])["minutes"] \
    .apply(lambda waits: waits.nlargest(5).mean()).unstack(0)[PARKS].round(1)
all_mean = park_index.pivot_table(index="year", columns="park_name",
                                  values="mean_wait_all_tracked")[PARKS].round(1)

fig, axes = plt.subplots(1, 2, figsize=(13, 4.5), sharex=True)
for park in PARKS:
    axes[0].plot(headliner.index, headliner[park], marker="o", lw=2.2, color=PARK_COLORS[park], label=park)
    axes[1].plot(all_mean.index, all_mean[park], marker="o", lw=2.2, color=PARK_COLORS[park], label=park)
axes[0].set_title("Headliner wait: mean of top-5 attraction waits")
axes[1].set_title("Mean wait across all tracked attractions")
for ax in axes:
    ax.set_ylabel("Minutes"); ax.grid(axis="y", alpha=0.3)
    ax.axvspan(2019.5, 2021.5, color=MACARON["sky"], alpha=0.35)   # COVID years
axes[0].legend(fontsize=9)
plt.tight_layout()
plt.savefig(os.path.join(EXPORT_DIR, "park_popularity.png"), dpi=150)
plt.show()

print("Headliner wait (minutes):\n", headliner.loc[2017:])
""")
code(r"""
# Top attractions per park (by 2025 average wait, still operating) and their trends
CURRENT_YEAR = 2025
operating = ride_waits[ride_waits["is_archived"] == 0]
top_attractions = {}
for park in PARKS:
    current = operating[(operating["park_name"] == park) & (operating["year"] == CURRENT_YEAR)]
    top_attractions[park] = current.nlargest(5, "minutes")[["ride_name", "minutes"]].values.tolist()
    print(f"{park}:")
    for name, minutes in top_attractions[park]:
        first_year = ride_waits[ride_waits["ride_name"] == name]["year"].min()
        print(f"   {minutes:>3} min  {name}  (in data since {first_year})")

fig, axes = plt.subplots(2, 2, figsize=(13, 8.5))
for ax, park in zip(axes.flat, PARKS):
    for name, _ in top_attractions[park]:
        trend = ride_waits[ride_waits["ride_name"] == name].sort_values("year")
        ax.plot(trend["year"], trend["minutes"], marker="o", lw=2, label=name[:32])
    ax.set_title(park); ax.set_ylabel("Avg posted wait (min)"); ax.grid(axis="y", alpha=0.3)
    ax.legend(fontsize=7.5)
plt.suptitle("Yearly average wait of each park's top 5 attractions (2025 ranking)")
plt.tight_layout()
plt.savefig(os.path.join(EXPORT_DIR, "attraction_trends.png"), dpi=150)
plt.show()
""")

md(r"""
## 7. Trip planner
**Inputs:** the parks to visit (or no preference), a start and end date, and the number of consecutive park days.

**Logic**
1. **Expected score** for a park on a date = average 2023–2025 score for that calendar date, smoothed over ±3 days (a 7-day rolling mean). This keeps holiday peaks such as Christmas week.
2. **Windows:** every run of N consecutive days inside the travel window is tested.
3. **Park assignment:** inside a window, `itertools.product` lists every way to put the chosen parks on the days. Only assignments where **every chosen park gets at least one day** are kept; the one with the lowest total expected score wins, so extra days go to whichever park is quieter.
4. **Ranking:** windows are sorted by mean expected score (ties: lower busiest-day score).
5. **Three cases:** one park · several parks · no preference. With no preference the planner returns a *most popular* plan (the parks with the longest headliner waits, each visited once) and a *least crowded* plan (each day goes to whichever park is quietest for itself that day; parks may repeat).
""")
code(r"""
REFERENCE_YEAR = 2024   # a leap year, so Feb 29 has a slot

def day_of_year(d):
    # Position of a month/day in the reference year (1-366), so 2027 dates map onto 2023-2025 history
    return date(REFERENCE_YEAR, d.month, d.day).timetuple().tm_yday

def build_expected_scores(rows, window=7):
    # Returns {park: list of 367 values} where index = day of year (index 0 unused)
    expected = {}
    rows = rows.copy()
    rows["doy"] = rows["date"].apply(lambda d: day_of_year(d))
    for park in PARKS:
        means = rows[rows["park_name"] == park].groupby("doy")["crowd_level_pct"].mean()
        means = means.reindex(range(1, 367)).interpolate()
        # wrap the year around so late-December and early-January smooth together
        padded = pd.concat([means.iloc[-3:], means, means.iloc[:3]])
        smooth = padded.rolling(window, center=True).mean().iloc[3:-3]
        expected[park] = [None] + smooth.round(1).tolist()
    return expected

expected_scores = build_expected_scores(baseline)

def expected_score(park, d):
    return expected_scores[park][day_of_year(d)]

print("Example - Animal Kingdom expected score:")
for d in [date(2026, 12, 14), date(2026, 12, 28)]:
    s = expected_score("Animal Kingdom", d)
    print(f"   {d}: {s} ({crowd_band(s)})")
""")
code(r"""
# Park popularity ranking (headliner wait in the latest full year) and top attractions to recommend
popularity_rank = headliner.loc[CURRENT_YEAR].sort_values(ascending=False).index.tolist()
print("Most popular parks by headliner wait in 2025:", popularity_rank)

def top_attractions_for(park, n=3):
    return [name for name, minutes in top_attractions[park][:n]]
""")
code(r"""
def best_assignment(days, parks):
    # Try every way to place the chosen parks on the days; every park must appear at least once
    best = None
    for assignment in itertools.product(parks, repeat=len(days)):
        if set(assignment) != set(parks):
            continue
        scores = [expected_score(p, d) for p, d in zip(assignment, days)]
        key = (sum(scores), max(scores))
        if best is None or key < best[0]:
            best = (key, assignment, scores)
    return best


def plan_trip(parks, start, end, n_days, top_k=3):
    # Rank every n_days-long window between start and end; return the top_k plans
    if n_days < len(parks):
        raise ValueError("Choose at least as many days as parks.")
    total_days = (end - start).days + 1
    if n_days > total_days:
        raise ValueError("The trip is longer than the travel window.")

    plans = []
    for offset in range(total_days - n_days + 1):
        days = [start + timedelta(days=offset + i) for i in range(n_days)]
        (_, _), assignment, scores = best_assignment(days, parks)
        plans.append({"days": days, "parks": list(assignment), "scores": scores,
                      "mean": round(sum(scores) / n_days, 1), "max": max(scores)})
    plans = sorted(plans, key=lambda plan: (plan["mean"], plan["max"]))
    return plans[:top_k]


def recommend(parks, start, end, n_days):
    # Handles the three cases: one park, several parks, or no preference (parks = [])
    if len(parks) == 1:
        return {"Best dates for " + parks[0]: plan_trip(parks, start, end, n_days)}
    elif len(parks) > 1:
        return {"Best dates and park order": plan_trip(parks, start, end, n_days)}
    else:
        # Most popular: the top parks by headliner wait, each visited at least once
        k = min(n_days, len(PARKS))
        popular = plan_trip(popularity_rank[:k], start, end, n_days, top_k=1)
        # Least crowded: any park may be used (or repeated); each day goes to the park
        # that is quietest for itself on that date
        quietest = least_crowded_plan(start, end, n_days)
        return {"Most popular plan": popular, "Least crowded plan": quietest}


def least_crowded_plan(start, end, n_days):
    plans = []
    for offset in range((end - start).days + 1 - n_days + 1):
        days = [start + timedelta(days=offset + i) for i in range(n_days)]
        chosen = [min(PARKS, key=lambda p: expected_score(p, d)) for d in days]
        scores = [expected_score(p, d) for p, d in zip(chosen, days)]
        plans.append({"days": days, "parks": chosen, "scores": scores,
                      "mean": round(sum(scores) / n_days, 1), "max": max(scores)})
    return sorted(plans, key=lambda plan: (plan["mean"], plan["max"]))[:1]


def print_plans(result):
    for title, plans in result.items():
        print(f"\n=== {title} ===")
        for rank, plan in enumerate(plans, start=1):
            print(f"Option {rank}: {plan['days'][0]:%b %d} - {plan['days'][-1]:%b %d, %Y}   "
                  f"mean score {plan['mean']} ({crowd_band(plan['mean'])})")
            if rank == 1:
                for d, park, score in zip(plan["days"], plan["parks"], plan["scores"]):
                    print(f"   {d:%a %b %d}  {park:<18} {score:5.1f} {crowd_band(score):<9}"
                          f"  ride: {', '.join(top_attractions_for(park, 2))}")
""")
code(r"""
# Case 1 - one park
print_plans(recommend(["Magic Kingdom"], date(2027, 3, 1), date(2027, 3, 31), 2))
""")
code(r"""
# Case 2 - several parks (the abstract's example: winter break, 4 days, two parks)
print_plans(recommend(["Animal Kingdom", "Hollywood Studios"], date(2026, 12, 12), date(2027, 1, 2), 4))
""")
code(r"""
# Case 3 - no park preference
print_plans(recommend([], date(2027, 6, 1), date(2027, 6, 30), 3))
""")
code(r"""
# Try your own trip: set RUN_INTERACTIVE = True and run this cell
RUN_INTERACTIVE = False

if RUN_INTERACTIVE:
    print("Parks:", ", ".join(f"{i + 1}={p}" for i, p in enumerate(PARKS)))
    choice = input("Park numbers separated by commas (blank = no preference): ").strip()
    chosen = [PARKS[int(x) - 1] for x in choice.split(",") if x.strip()] if choice else []
    start = date.fromisoformat(input("Start date (YYYY-MM-DD): ").strip())
    end = date.fromisoformat(input("End date (YYYY-MM-DD): ").strip())
    n_days = int(input("Number of consecutive park days: ").strip())
    print_plans(recommend(chosen, start, end, n_days))
""")

md("## 8. Export for the website\nThe website reads these files, so the site shows exactly the numbers produced here.")
code(r"""
def clean(value):
    # Make numpy / pandas values JSON-friendly
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating, float)):
        return None if np.isnan(value) else round(float(value), 1)
    return value

site = {
    "parks": PARKS, "parkColors": PARK_COLORS, "months": MONTH_NAMES,
    "bands": {"lowMax": LOW_MAX, "moderateMax": MODERATE_MAX},
    "expected": expected_scores,
    "monthly": {p: [clean(v) for v in monthly.loc[p]] for p in PARKS},
    "weekday": {p: [clean(v) for v in by_weekday.loc[p]] for p in PARKS},
    "weekendVsWeekday": {p: [clean(v) for v in weekend_vs_weekday.loc[p]] for p in PARKS},
    "holidayVsRegular": {p: [clean(v) for v in holiday_vs_regular.loc[p]] for p in PARKS},
    "calendarHeat": {p: [[clean(v) for v in daily_tables[p].reindex(columns=range(1, 32)).loc[m]]
                         for m in range(1, 13)] for p in PARKS},
    "yearlyMonthly": {p: {str(y): [clean(v) for v in yearly_monthly.loc[p, y].reindex(range(1, 13))]
                          for y in BASELINE_YEARS + [CHECK_YEAR]} for p in PARKS},
    "consistency": consistency.reset_index().to_dict(orient="records"),
    "extremes": extremes.reset_index().to_dict(orient="records"),
    "dayExtremes": day_extremes.to_dict(orient="records"),
    "levelByYear": {"years": level_by_year.index.tolist(),
                    **{p: [clean(v) for v in level_by_year[p]] for p in PARKS}},
    "headliner": {"years": headliner.index.tolist(), **{p: [clean(v) for v in headliner[p]] for p in PARKS}},
    "allMean": {"years": all_mean.index.tolist(), **{p: [clean(v) for v in all_mean[p]] for p in PARKS}},
    "popularityRank": popularity_rank,
    "topAttractions": {p: [{"name": n, "wait": int(w),
                            "firstYear": int(ride_waits[ride_waits["ride_name"] == n]["year"].min()),
                            "trend": {str(int(y)): int(m) for y, m in
                                      ride_waits[ride_waits["ride_name"] == n][["year", "minutes"]].values}}
                           for n, w in top_attractions[p]] for p in PARKS},
    "quality": {"rows": int(len(calendar)), "parkDays2015to2026": int(len(calendar_clean)),
                "duplicates": int(dupes), "zeroDays": int(len(zero_days)),
                "closuresRemoved": int(is_closure.sum()),
                "missingOperatingMinutes": int(calendar["operating_minutes"].isna().sum()),
                "baselineRows": int(len(baseline)), "checkRows": int(len(check_2026)),
                "bandShare": {k: float(v) for k, v in band_share.items()}},
}
with open(os.path.join(EXPORT_DIR, "site_data.js"), "w") as f:
    f.write("window.SITE_DATA = " + json.dumps(site) + ";\n")
with open(os.path.join(EXPORT_DIR, "site_data.json"), "w") as f:     # same data as plain JSON
    json.dump(site, f)

# Full daily table for the website's scrollable data viewer
rows = calendar[["date", "park_name", "weekday", "crowd_level_pct", "crowd_rel_to_year",
                 "is_holiday", "has_special_event", "is_rainy", "operating_minutes"]].copy()
rows["date"] = rows["date"].dt.strftime("%Y-%m-%d")
rows["operating_minutes"] = rows["operating_minutes"].fillna(-1).astype(int)
park_code = {p: i for i, p in enumerate(PARKS)}
compact = [[r.date, park_code[r.park_name], r.weekday[:3], int(r.crowd_level_pct), round(r.crowd_rel_to_year, 2),
            int(r.is_holiday), int(r.has_special_event), int(r.is_rainy), int(r.operating_minutes)]
           for r in rows.itertuples()]
with open(os.path.join(EXPORT_DIR, "calendar_rows.js"), "w") as f:
    f.write("window.CALENDAR_ROWS = " + json.dumps(compact, separators=(",", ":")) + ";\n")
with open(os.path.join(EXPORT_DIR, "calendar_rows.json"), "w") as f:
    json.dump({"columns": ["date", "park_index", "weekday", "crowd_level_pct", "crowd_rel_to_year",
                           "is_holiday", "has_special_event", "is_rainy", "operating_minutes"],
               "parks": PARKS, "rows": compact}, f, separators=(",", ":"))
print("Exported website data to", EXPORT_DIR)
""")

md(r"""
## 9. Conclusions and limitations
**Conclusions** (numbers in the tables above)
- Crowds follow a clear calendar: Christmas to New Year (about Dec 26 – Jan 5) and Presidents' Day week in mid-February are the busiest at every park. Late August to early September is the quietest (Epcot is also quiet in early July), and early-to-mid December is quiet before the holiday rush.
- Weekday versus weekend differences (about 0–9 points) are smaller than seasonal and holiday swings (30–70 points), so the planner uses calendar dates rather than weekdays.
- The quietest and busiest months repeat across 2023–2025, and the partial 2026 data follows the same pattern.
- Overall crowd scores have fallen since the 2022 reopening peak.
- Headliner waits track new attraction openings (Animal Kingdom after Pandora in 2017, Hollywood Studios after Toy Story Land and Star Wars: Galaxy's Edge in 2018–2019, Epcot after Guardians of the Galaxy in 2022).

**Limitations**
- The crowd score is relative to each park and is not a visitor count; the dataset has no attendance data, and its exact formula is not documented.
- Recommendations are historical estimates, not forecasts. New attractions, events, prices, and school calendars can shift future crowds.
- 2026 covers only January–September. The number of tracked attractions changes from year to year, which affects park-level mean waits.
""")

nb = nbf.v4.new_notebook()
nb["cells"] = cells
nb["metadata"] = {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
                  "language_info": {"name": "python"}}
out = sys.argv[1] + "/disney_trip_planner.ipynb"
nbf.write(nb, out)
print("wrote", out)
