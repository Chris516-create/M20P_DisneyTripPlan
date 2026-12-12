import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Highlight, themes } from "prism-react-renderer";
import ReactMarkdown from "react-markdown";
import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  Clipboard,
  Code2,
  Database,
  ExternalLink,
  Lightbulb,
  Map,
  Menu,
  Minus,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";

// On GitHub Pages the data files sit next to the site; elsewhere (e.g. Figma preview) read them from the repo.
const ON_GITHUB_PAGES = typeof window !== "undefined" && window.location.hostname.endsWith("github.io");
const ASSET_BASE = ON_GITHUB_PAGES
  ? "assets/"
  : "https://raw.githubusercontent.com/Chris516-create/M20P_DisneyTripPlan/main/docs/assets/";
const DOCS_BASE = ON_GITHUB_PAGES
  ? ""
  : "https://raw.githubusercontent.com/Chris516-create/M20P_DisneyTripPlan/main/docs/";
const PAGES = ["About", "Dataset", "Code", "Parks & Findings", "Trip Planner"] as const;
type Page = (typeof PAGES)[number];
type Park = "Magic Kingdom" | "Epcot" | "Hollywood Studios" | "Animal Kingdom";

type SiteData = {
  parks: Park[];
  months: string[];
  expected: Record<Park, (number | null)[]>;
  monthly: Record<Park, number[]>;
  weekday: Record<Park, number[]>;
  weekendVsWeekday: Record<Park, number[]>;
  holidayVsRegular: Record<Park, number[]>;
  calendarHeat: Record<Park, number[][]>;
  yearlyMonthly: Record<Park, Record<string, number[]>>;
  levelByYear: Record<string, number[]>;
  headliner: Record<string, number[]>;
  allMean: Record<string, number[]>;
  popularityRank: Park[];
  topAttractions: Record<
    Park,
    { name: string; wait: number; firstYear: number; trend: Record<string, number> }[]
  >;
  extremes: {
    park: Park;
    "quietest month": string;
    "busiest month": string;
    "quietest month score": number;
    "busiest month score": number;
  }[];
  consistency: Record<string, string | number>[];
  quality: Record<string, number | Record<string, number>>;
};
type CalendarData = { columns: string[]; parks: Park[]; rows: (string | number)[][] };
type CodeStep = {
  title: string;
  text: string;
  cells: { code: string; output: string; images: string[] }[];
};

const parkShort: Record<Park, string> = {
  "Magic Kingdom": "MK",
  Epcot: "EP",
  "Hollywood Studios": "HS",
  "Animal Kingdom": "AK",
};
const parkColor: Record<Park, string> = {
  "Magic Kingdom": "#6B8FD6",
  Epcot: "#B39DDB",
  "Hollywood Studios": "#F29C84",
  "Animal Kingdom": "#7CC9A0",
};
const parkPhoto: Record<Park, string> = {
  "Magic Kingdom":
    "https://commons.wikimedia.org/wiki/Special:FilePath/Cinderella_Castle_at_Magic_Kingdom.jpg?width=900",
  Epcot:
    "https://commons.wikimedia.org/wiki/Special:FilePath/Spaceship_Earth%2C_EPCOT.jpg?width=900",
  "Hollywood Studios":
    "https://commons.wikimedia.org/wiki/Special:FilePath/The_Twilight_Zone_Tower_of_Terror%2C_2024.jpg?width=900",
  "Animal Kingdom":
    "https://commons.wikimedia.org/wiki/Special:FilePath/Tree_of_Life%2C_Disney%27s_Animal_Kingdom.jpg?width=900",
};

const scoreBand = (score: number) =>
  score <= 33
    ? { name: "Low", color: "#9ED9B8", text: "#1F5E43" }
    : score <= 66
      ? { name: "Moderate", color: "#F7D98B", text: "#6B4E00" }
      : { name: "High", color: "#F2A7B8", text: "#8A2742" };

function CrowdLegend() {
  return (
    <div className="crowd-legend" aria-label="Crowd score legend">
      <strong>CROWD SCORE</strong>
      {[["Low · 0–33", 20], ["Moderate · 34–66", 50], ["High · 67–100", 80]].map(
        ([label, value]) => (
          <span
            key={String(label)}
            style={{
              background: scoreBand(Number(value)).color,
              color: scoreBand(Number(value)).text,
            }}
          >
            {label}
          </span>
        ),
      )}
    </div>
  );
}

function DoodleHero() {
  return (
    <svg
      className="hero-doodle"
      viewBox="0 0 600 430"
      role="img"
      aria-label="Doodle map with palms, balloons and a castle"
    >
      <path className="dashed-path" d="M52 340c75-91 116-8 190-85s139 19 254-82" />
      <g className="float-slow">
        <path
          fill="#F7CFE0"
          stroke="currentColor"
          strokeWidth="4"
          d="M442 56c-31 0-41 49-2 65l-4 14 17-12c37-11 30-67-11-67Z"
        />
        <path d="M447 125c14 36-18 65 3 98" fill="none" stroke="currentColor" strokeWidth="3" />
      </g>
      <g
        transform="translate(220 120)"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinejoin="round"
      >
        <path
          fill="#D9CCF5"
          d="M54 203V93l39-30 39 30v110M15 203v-69l39-31v100M132 203v-100l41 31v69"
        />
        <path fill="#BFD9F6" d="m82 65 11-52 12 52M42 109l12-45 12 45m95 2 12-46 12 71" />
        <path fill="#FFF9F4" d="M77 203v-46c0-27 32-27 32 0v46" />
      </g>
      <g transform="translate(38 222)" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
        <path
          d="M55 113c-3-50 7-76 28-101M73 25c-27-22-42 2-39 4m43-4c2-29 28-24 30-17m-32 22c28-18 47 3 47 3"
          fill="none"
        />
        <path fill="#C6EAD9" d="M25 113h79l-10 20H34Z" />
      </g>
      {[
        [66, 71],
        [153, 160],
        [504, 276],
        [535, 93],
      ].map(([x, y], i) => (
        <path
          key={i}
          className="spark"
          transform={`translate(${x} ${y})`}
          fill="#F7E7A1"
          stroke="currentColor"
          strokeWidth="3"
          d="m0-15 5 10 11 5-11 5-5 10-5-10-11-5 11-5Z"
        />
      ))}
      <circle cx="509" cy="180" r="8" fill="#F2A7B8" stroke="currentColor" strokeWidth="3" />
      <circle cx="174" cy="341" r="8" fill="#BFD9F6" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

function Header({ page, setPage }: { page: Page; setPage: (p: Page) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <header>
      <button className="brand" onClick={() => setPage("About")}>
        <span className="brand-mark">
          <span aria-hidden="true">✦</span>
        </span>
        <span>Less Crowded Disney</span>
      </button>
      <button className="menu-button" aria-label="Open menu" onClick={() => setOpen(!open)}>
        {open ? <X /> : <Menu />}
      </button>
      <nav className={open ? "open" : ""}>
        {PAGES.map((item) => (
          <button
            key={item}
            className={page === item ? "active" : ""}
            onClick={() => {
              setPage(item);
              setOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            {item}
          </button>
        ))}
      </nav>
      <button className="header-cta" onClick={() => setPage("Trip Planner")}>
        PLAN A TRIP <ArrowRight size={18} />
      </button>
    </header>
  );
}

function PageIntro({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return (
    <div className="page-intro">
      <div className="eyebrow">
        <Sparkles size={17} /> {eyebrow}
      </div>
      <h1>{title}</h1>
      <p>{copy}</p>
    </div>
  );
}

function About({ go }: { go: (p: Page) => void }) {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <Sparkles size={17} /> A DATA-BACKED PARK GUIDE
          </div>
          <h1>
            PLAN A LESS CROWDED
            <br /><span>DISNEY WORLD TRIP</span>
          </h1>
          <p>
            Given a travel window, a trip length and the parks you want to see, which dates and park
            order have the lowest expected crowds, and which attractions should you ride first?
          </p>
          <div className="button-row">
            <button className="primary-button" onClick={() => go("Trip Planner")}>
              PLAN MY TRIP <ArrowRight />
            </button>
            <button className="outline-button" onClick={() => go("Parks & Findings")}>
              SEE THE FINDINGS
            </button>
          </div>
        </div>
        <div className="hero-art">
          <DoodleHero />
          <span className="tape-note">DATA → PLAN → PLAY</span>
        </div>
      </section>
      <section className="about-stats">
        {[["16,682", "DAILY PARK RECORDS"], ["4", "PARKS"], ["2015–2026", "HISTORY"], ["2023–2025", "BASELINE"]].map(
          ([value, label], i) => (
            <article key={label} className={`stat-sticker s${i}`}>
              <b>{value}</b><span>{label}</span>
            </article>
          ),
        )}
      </section>
      <section className="why-section">
        <div className="eyebrow"><Lightbulb size={17} /> WHY IT MATTERS</div>
        <h2>TIME IN LINE IS TIME OFF THE MAP.</h2>
        <p>Crowds decide how much of a short, expensive trip is spent waiting. Better dates and a smarter park order can turn those hours back into experiences.</p>
      </section>
      <section className="cream-section">
        <div className="section-heading">
          <span>OUR COMPASS</span>
          <h2>THREE QUESTIONS GUIDE THE WAY</h2>
        </div>
        <div className="question-grid">
          {[
            [
              "01",
              "Patterns by date",
              "How do crowds change by month, weekday and day of month?",
            ],
            [
              "02",
              "Consistency",
              "Do 2023–2025 patterns hold when checked against partial 2026?",
            ],
            [
              "03",
              "Popularity over time",
              "How have parks and their most popular attractions changed?",
            ],
          ].map(([n, t, c], i) => (
            <article key={n} className={`question-card c${i}`}>
              <b>{n}</b>
              <h3>{t}</h3>
              <p>{c}</p>
              <span className="doodle-line" />
            </article>
          ))}
        </div>
      </section>
      <section className="definition">
        <div className="score-orbit">
          <b>0</b>
          <span>
            RELATIVE
            <br />
            CROWD SCORE
          </span>
          <b>100</b>
        </div>
        <div>
          <div className="eyebrow">
            <Lightbulb size={17} /> READ THIS FIRST
          </div>
          <h2>A SCORE, NOT A HEAD COUNT</h2>
          <p>
            The crowd score is a <strong>0–100 relative measure for each park</strong>. A 70 means
            that day was busier than most days at that same park—not that 70% of capacity was
            reached. A date is “less crowded” when its expected score—the 2023–2025 average for the
            same calendar date, smoothed ±3 days—is lower. Parks are compared using wait times, not
            crowd scores.
          </p>
          <CrowdLegend />
          <div className="band-shares"><span><b>~35%</b> of days are Low</span><span><b>~40%</b> Moderate</span><span><b>~25%</b> High</span></div>
        </div>
      </section>
      <section className="explore-section">
        <div className="section-heading"><span>CHOOSE A PATH</span><h2>EXPLORE THE PROJECT</h2></div>
        <div className="explore-grid">
          {[
            ["Dataset", Database, "Inspect all 16,682 rows"],
            ["Code", Code2, "Walk through the notebook"],
            ["Parks & Findings", BarChart3, "Explore the big patterns"],
            ["Trip Planner", CalendarDays, "Build your quietest plan"],
          ].map(([label, Icon, copy]) => (
            <button key={String(label)} onClick={() => go(label as Page)}>
              <Icon /><h3>{String(label)}</h3><p>{String(copy)}</p><ArrowRight />
            </button>
          ))}
        </div>
        <article className="genai-note"><Sparkles /><div><h3>HOW THE PROJECT WAS MADE</h3><p>The analysis was written in Python with pandas and Matplotlib in a Jupyter notebook. Claude by Anthropic was used as a GenAI assistant; every result was checked by running the code.</p></div></article>
      </section>
    </>
  );
}

function Dataset({ site, calendar }: { site: SiteData; calendar: CalendarData }) {
  const [query, setQuery] = useState("");
  const [park, setPark] = useState("All parks");
  const [year, setYear] = useState("All years");
  const [month, setMonth] = useState("All months");
  const [band, setBand] = useState("All bands");
  const [holidays, setHolidays] = useState(false);
  const [sort, setSort] = useState({ index: 0, asc: true });
  const [scrollTop, setScrollTop] = useState(0);
  const rows = useMemo(() => {
    const q = query.toLowerCase();
    return calendar.rows
      .filter((r) => park === "All parks" || calendar.parks[Number(r[1])] === park)
      .filter((r) => year === "All years" || String(r[0]).startsWith(year))
      .filter((r) => month === "All months" || Number(String(r[0]).slice(5, 7)) === Number(month))
      .filter((r) => band === "All bands" || scoreBand(Number(r[3])).name === band)
      .filter((r) => !holidays || Number(r[5]) === 1)
      .filter((r) => !q || String(r[0]).includes(q))
      .sort((a, b) => {
        const x = a[sort.index],
          y = b[sort.index];
        return (
          (typeof x === "number" && typeof y === "number"
            ? x - y
            : String(x).localeCompare(String(y))) * (sort.asc ? 1 : -1)
        );
      });
  }, [calendar, query, park, year, month, band, holidays, sort]);
  const histogram = useMemo(() => {
    const totals = calendar.parks.map((_, i) => calendar.rows.filter((r) => Number(r[1]) === i).length);
    const bins = Array.from({ length: 10 }, (_, i) => ({ range: `${i * 10}–${i * 10 + 9}` })) as {
      range: string;
      [key: string]: number | string;
    }[];
    calendar.rows.forEach((r) => {
      const p = calendar.parks[Number(r[1])];
      const bin = bins[Math.min(9, Math.floor(Number(r[3]) / 10))];
      bin[p] = Number(bin[p] || 0) + 100 / totals[Number(r[1])];
    });
    return bins;
  }, [calendar]);
  const yearly = (site.levelByYear.years as number[]).map((y, i) => ({
    year: y,
    ...Object.fromEntries(site.parks.map((p) => [p, site.levelByYear[p][i]])),
  }));
  const startRow = Math.max(0, Math.floor(scrollTop / 48) - 3);
  const visibleRows = rows.slice(startRow, startRow + 18);
  const displayColumns = ["Date", "Day", "Park", "Crowd score", "Band", "vs. year avg", "Open hours", "Flags"];
  const setSortIndex = (index: number) => {
    const sourceIndex = [0, 2, 1, 3, 3, 4, 8, 5][index];
    setSort({ index: sourceIndex, asc: sort.index === sourceIndex ? !sort.asc : true });
  };
  return (
    <main className="page-shell">
      <PageIntro
        eyebrow="CHADWAMBLES · KAGGLE"
        title="WALT DISNEY WORLD WAIT TIMES & CROWD CALENDAR"
        copy="A long-running daily history of park crowd levels, operating context, and posted attraction waits."
      />
      <div className="center-action"><a className="primary-button" href="https://www.kaggle.com/datasets/chadwambles/walt-disney-world-wait-times/data" target="_blank" rel="noreferrer">OPEN ON KAGGLE <ExternalLink /></a></div>
      <div className="stats-strip">
        {[
          [String(site.quality.rows).replace(/\B(?=(\d{3})+(?!\d))/g, ","), "RAW PARK-DAYS"],
          [String(site.quality.duplicates), "DUPLICATES"],
          [String(site.quality.missingOperatingMinutes), "MISSING PARK HOURS"],
          [String(site.quality.zeroDays), "ZERO-SCORE DAYS"],
          [String(site.quality.closuresRemoved), "CLOSURES REMOVED"],
          [String(site.quality.baselineRows), "BASELINE ROWS"],
        ].map(([v, l]) => (
          <div key={l}>
            <b>{v}</b>
            <span>{l}</span>
          </div>
        ))}
      </div>
      <section className="panel">
        <div className="panel-title">
          <div>
            <span>DATA EXPLORER</span>
            <h2>ALL OBSERVATIONS</h2>
          </div>
          <strong className="live-count">{rows.length.toLocaleString()} ROWS</strong>
        </div>
        <div className="filter-grid">
          <label className="search-field">
              <Search size={18} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search date…"
              />
          </label>
          <select value={park} onChange={(e) => setPark(e.target.value)}><option>All parks</option>{calendar.parks.map((p) => <option key={p}>{p}</option>)}</select>
          <select value={year} onChange={(e) => setYear(e.target.value)}><option>All years</option>{Array.from({length:12},(_,i)=>2015+i).map(y=><option key={y}>{y}</option>)}</select>
          <select value={month} onChange={(e) => setMonth(e.target.value)}><option>All months</option>{site.months.map((m,i)=><option value={i+1} key={m}>{m}</option>)}</select>
          <select value={band} onChange={(e) => setBand(e.target.value)}><option>All bands</option><option>Low</option><option>Moderate</option><option>High</option></select>
          <label className="check-filter"><input type="checkbox" checked={holidays} onChange={(e)=>setHolidays(e.target.checked)} /> Holidays only</label>
        </div>
        <div className="table-wrap virtual-table" onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
          <table>
            <thead>
              <tr>
                {displayColumns.map((c, i) => (
                  <th key={c} onClick={() => setSortIndex(i)}>
                    {c} <ChevronDown size={13} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {startRow > 0 && <tr className="virtual-spacer"><td colSpan={8} style={{height:startRow*48}} /></tr>}
              {visibleRows.map((r, i) => {
                const score = Number(r[3]), open = Number(r[8]), p = calendar.parks[Number(r[1])];
                const flags = [Number(r[5]) && "Holiday", Number(r[6]) && "Event", Number(r[7]) && "Rain", score === 0 && open < 360 && "Closure"].filter(Boolean);
                return <tr key={`${r[0]}-${r[1]}-${i}`}>
                  <td>{r[0]}</td><td>{r[2]}</td>
                  <td><span className="park-dot" style={{background:parkColor[p]}} />{p}</td>
                  <td><span className="mini-score"><i style={{width:`${score}%`,background:scoreBand(score).color}} />{score}</span></td>
                  <td><span className="score-pill" style={{background:scoreBand(score).color,color:scoreBand(score).text}}>{scoreBand(score).name}</span></td>
                  <td>{Number(r[4]).toFixed(2)}×</td>
                  <td>{open < 0 ? "Missing" : `${(open/60).toFixed(1)}h`}</td>
                  <td className="flag-cell">{flags.length ? flags.map(f=><span key={String(f)}>{f}</span>) : "—"}</td>
                </tr>
              })}
              {startRow + visibleRows.length < rows.length && <tr className="virtual-spacer"><td colSpan={8} style={{height:(rows.length-startRow-visibleRows.length)*48}} /></tr>}
            </tbody>
          </table>
        </div>
        <CrowdLegend />
      </section>
      <div className="two-col">
        <section className="panel chart-panel">
          <div className="panel-title">
            <div>
              <span>DISTRIBUTION</span>
              <h2>SCORE HISTOGRAM</h2>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={330}>
            <BarChart data={histogram}>
              <CartesianGrid strokeDasharray="3 5" vertical={false} />
              <XAxis dataKey="range" />
              <YAxis unit="%" /><Tooltip formatter={(v)=>`${Number(v).toFixed(1)}%`} /><Legend />
              {site.parks.map(p=><Bar key={p} dataKey={p} fill={parkColor[p]} radius={[4,4,0,0]} />)}
            </BarChart>
          </ResponsiveContainer>
          <CrowdLegend />
        </section>
        <section className="panel chart-panel">
          <div className="panel-title">
            <div><span>LONG VIEW</span><h2>MEAN SCORE BY YEAR</h2></div>
          </div>
          <ResponsiveContainer width="100%" height={330}><LineChart data={yearly}><CartesianGrid strokeDasharray="3 5" vertical={false}/><ReferenceArea x1={2020} x2={2021} fill="#EADCCB" label="COVID"/><XAxis dataKey="year"/><YAxis domain={[0,100]}/><Tooltip/><Legend/>{site.parks.map(p=><Line key={p} dataKey={p} stroke={parkColor[p]} strokeWidth={3}/>)}</LineChart></ResponsiveContainer>
          <p className="chart-note">2023–2025 is the recent complete, post-reopening baseline. Partial 2026 is kept as an out-of-sample pattern check.</p><CrowdLegend />
        </section>
      </div>
      <section className="panel">
        <div className="panel-title"><div><span>VARIABLE DICTIONARY</span><h2>WHAT EACH FIELD MEANS</h2></div></div>
        <div className="dictionary-grid">
          {[
            ["calendar_rows", "crowd_level_pct", "Relative daily crowd score", "Calendar + planner"],
            ["calendar_rows", "crowd_rel_to_year", "Day score ÷ that year’s mean", "Trend context"],
            ["calendar_rows", "operating_minutes", "Scheduled minutes open; −1 missing", "Closure checks"],
            ["calendar_rows", "holiday / event / rain", "Daily context flags", "Pattern checks"],
            ["site_data", "expected", "Smoothed baseline by 2024 day-of-year", "Trip planner"],
            ["site_data", "topAttractions", "2025 waits and yearly trends", "Ride priorities"],
          ].map(r=><div className="dictionary-row" key={r[1]}>{r.map((x,i)=><span key={x}><b>{["FILE","VARIABLE","MEANING","USED FOR"][i]}</b>{x}</span>)}</div>)}
        </div>
      </section>
      <section className="cleaning-section"><div className="section-heading"><span>FROM RAW TO READY</span><h2>SIX CLEANING STEPS</h2></div><div className="cleaning-grid">{[
        "Convert dates and derive calendar fields","Remove 3 closure days, including Hurricane Milton · Oct 9, 2024","Keep genuine zero-crowd quiet days","Use 2023–2025 as the baseline","Tidy attraction years, waits, party events and duplicates","Never recommend attractions that were closed",
      ].map((x,i)=><article key={x}><b>{i+1}</b><p>{x}</p></article>)}</div></section>
      <section className="panel quality">
        <div className="panel-title"><div><span>PRECISION</span><h2>STRENGTHS VS WEAKNESSES</h2></div></div>
        <div className="pros-cons"><div><h3><Check /> Strengths</h3>{["Complete daily coverage with no duplicates","11+ years of history","Based on posted wait times","Holiday, event and rain flags","Consistent 0–100 scale per park"].map(x=><p key={x}>{x}</p>)}</div><div><h3><AlertTriangle /> Watch-outs</h3>{["Not a visitor count; formula undocumented","Relative—not absolute—across parks","Posted waits can be inflated; no Lightning Lane","Tracked attractions change by year","2026 is partial; history is not a forecast"].map(x=><p key={x}>{x}</p>)}</div></div>
      </section>
    </main>
  );
}

function CodePage({ steps }: { steps: CodeStep[] }) {
  const initialStep = Math.min(steps.length - 1, Math.max(0, Number(location.hash.match(/step-(\d+)/)?.[1] || 1) - 1));
  const [step, setStepState] = useState(initialStep);
  const [copied, setCopied] = useState<number | null>(null);
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  const [zoom, setZoom] = useState<string | null>(null);
  const current = steps[step];
  const setStep = (next: number) => {
    const safe = Math.max(0, Math.min(steps.length - 1, next));
    setStepState(safe);
    history.replaceState(null, "", `#step-${safe + 1}`);
  };
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") setStep(step - 1);
      if (event.key === "ArrowRight") setStep(step + 1);
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [step]);
  const copy = (code: string, index: number) =>
    navigator.clipboard.writeText(code).then(() => {
      setCopied(index);
      setTimeout(() => setCopied(null), 1400);
    });
  return (
    <main className="page-shell">
      <PageIntro
        eyebrow="OPEN THE NOTEBOOK"
        title="PYTHON, STEP BY STEP"
        copy="Walk through the analysis exactly as it was built. Copy a cell, inspect its output, or jump between sections."
      />
      <div className="center-action"><a className="outline-button" href="https://github.com/Chris516-create/M20P_DisneyTripPlan" target="_blank" rel="noreferrer">VIEW NOTEBOOK ON GITHUB <ExternalLink /></a></div>
      <div className="notebook-layout">
        <aside className="step-list">
          <span>NOTEBOOK MAP</span>
          {steps.map((s, i) => (
            <button key={s.title} className={i === step ? "active" : ""} onClick={() => setStep(i)}>
              <b>{String(i + 1).padStart(2, "0")}</b>
              {s.title.replace(/^\d+\.\s*/, "")}
            </button>
          ))}
        </aside>
        <section className="notebook">
          <div className="notebook-top">
            <div>
              <span>
                SECTION {step + 1} OF {steps.length}
              </span>
              <h2>{current.title}</h2>
            </div>
            <Code2 size={35} />
          </div>
          {current.text && <ReactMarkdown className="markdown-copy">{current.text}</ReactMarkdown>}
          {current.cells.map((cell, i) => (
            <article className="code-cell" key={i}>
              <div className="cell-bar">
                <span>PYTHON · CELL {i + 1}</span>
                <div><button onClick={() => setCollapsed({...collapsed,[i]:!collapsed[i]})}>{collapsed[i] ? "EXPAND" : "COLLAPSE"}</button><button onClick={() => copy(cell.code, i)}>
                  {copied === i ? <Check /> : <Clipboard />}
                  {copied === i ? "COPIED" : "COPY"}
                </button></div>
              </div>
              {!collapsed[i] && <Highlight theme={themes.vsDark} code={cell.code} language="python">
                {({ className, style, tokens, getLineProps, getTokenProps }) => (
                  <pre className={className} style={style}>{tokens.map((line, lineIndex) => <div key={lineIndex} {...getLineProps({line})}><span className="line-number">{lineIndex + 1}</span>{line.map((token,tokenIndex)=><span key={tokenIndex} {...getTokenProps({token})}/>)}</div>)}</pre>
                )}
              </Highlight>}
              {cell.output && (
                <div className="cell-output">
                  <b>OUTPUT</b>
                  <pre>{cell.output}</pre>
                </div>
              )}
              {cell.images?.map((img) => (
                <img
                  className="code-image"
                  key={img}
                  src={img.startsWith("http") ? img : DOCS_BASE + img}
                  alt="Analysis output chart"
                  onClick={()=>setZoom(img.startsWith("http") ? img : DOCS_BASE + img)}
                />
              ))}
            </article>
          ))}
          <div className="notebook-nav">
            <button disabled={!step} onClick={() => setStep(step - 1)}>
              <ArrowLeft /> PREVIOUS
            </button>
            <span>
              {step + 1} / {steps.length}
            </span>
            <button disabled={step === steps.length - 1} onClick={() => setStep(step + 1)}>
              NEXT <ArrowRight />
            </button>
          </div>
        </section>
      </div>
      {zoom && <button className="image-modal" onClick={()=>setZoom(null)} aria-label="Close image zoom"><X /><img src={zoom} alt="Zoomed notebook chart" /></button>}
    </main>
  );
}

function Findings({ site }: { site: SiteData }) {
  const [heatPark, setHeatPark] = useState<Park>("Magic Kingdom");
  const [linePark, setLinePark] = useState<Park>("Magic Kingdom");
  const [waitMode, setWaitMode] = useState<"headliner" | "allMean">("headliner");
  const yearData = site.months.map((month, i) => ({
    month,
    ...Object.fromEntries(
      Object.entries(site.yearlyMonthly[linePark]).map(([y, vals]) => [y, vals[i]]),
    ),
  }));
  const trendData = (site.levelByYear.years as number[]).map((year, i) => ({
    year,
    ...Object.fromEntries(site.parks.map(p=>[p,site[waitMode][p][i]])),
  }));
  const comparisonData = site.parks.map(p=>({park:parkShort[p], weekday:site.weekendVsWeekday[p][0], weekend:site.weekendVsWeekday[p][1], regular:site.holidayVsRegular[p][0], holiday:site.holidayVsRegular[p][1]}));
  const findings = [
    ["YEAR-END PEAK", "Every park", "Dec 26–Jan 5", "~75–95; Presidents’ Day week is next"],
    ["QUIETEST STRETCH", "Every park", "Late Aug–Sep", "~15–25; early-to-mid December is also quiet"],
    ["WEEKENDS BARELY MATTER", "Calendar effect", "0–9 pts", "Seasons swing much more: 30–70 points"],
    ["PATTERNS REPEAT", "2026 check", "r = .76–.95", "2023–2025 seasonality holds at every park"],
    ["POST-REOPENING EASE", "Long view", "2022 → 2025", "Crowd scores fell from the reopening peak"],
    ["NEW RIDES DRIVE DEMAND", "Wait-time signal", "2017–2022", "Headliner waits jump after major openings"],
  ];
  return (
    <main className="page-shell">
      <PageIntro
        eyebrow="THE BIG REVEAL"
        title="PARKS & FINDINGS"
        copy="The strongest patterns, from seasonality to wait-time shifts—plus a closer look at every park."
      />
      <div className="finding-grid">
        {findings.map(([t, k, v, d], i) => (
          <article key={t} className={`finding-card f${i}`}>
            <span>{k}</span>
            <b>{v}</b>
            <h3>{t}</h3>
            <p>{d}</p>
          </article>
        ))}
      </div>
      <section className="panel heat-section">
        <div className="panel-title">
          <div>
            <span>EXPLORE THE CALENDAR</span>
            <h2>MONTH × DAY HEATMAP</h2>
          </div>
          <ParkSelect value={heatPark} onChange={setHeatPark} parks={site.parks} />
        </div>
        <div className="heatmap">
          <div />
          {Array.from({ length: 31 }, (_, i) => (
            <b key={i}>{i + 1}</b>
          ))}
          {site.calendarHeat[heatPark].flatMap((month, mi) => [
            <strong key={`m${mi}`}>{site.months[mi]}</strong>,
            ...Array.from({ length: 31 }, (_, di) => {
              const value = month[di];
              return (
                <span
                  key={`${mi}-${di}`}
                  className="heat-cell"
                  title={`${heatPark} · ${site.months[mi]} ${di + 1}: ${value ?? "No data"}${value == null ? "" : ` · ${scoreBand(value).name}`}`}
                  style={{
                    background: value == null ? "#eee" : scoreBand(value).color,
                    opacity: value == null ? 0.4 : 0.55 + value / 220,
                  }}
                >
                  {value != null && <i>{Math.round(value)}</i>}
                </span>
              );
            }),
          ])}
        </div>
        <div className="heat-key">
          <span>QUIETER</span>
          <i style={{ background: "#C6EAD9" }} />
          <i style={{ background: "#F7E7A1" }} />
          <i style={{ background: "#F2A7B8" }} />
          <span>BUSIER</span>
        </div>
        <CrowdLegend />
      </section>
      <section className="panel">
        <div className="panel-title"><div><span>SEASON AT A GLANCE</span><h2>PARK × MONTH</h2></div></div>
        <div className="month-grid"><div />{site.months.map(m=><b key={m}>{m}</b>)}{site.parks.flatMap(p=>[<strong key={p}>{parkShort[p]}</strong>,...site.monthly[p].map((v,i)=><span key={`${p}-${i}`} style={{background:scoreBand(v).color,color:scoreBand(v).text}} title={`${p} · ${site.months[i]}: ${v}`}>{v.toFixed(1)}</span>)])}</div><CrowdLegend />
      </section>
      <div className="two-col">
        <section className="panel chart-panel"><div className="panel-title"><div><span>DAY TYPE</span><h2>WEEKDAY VS WEEKEND</h2></div></div><ResponsiveContainer width="100%" height={300}><BarChart data={comparisonData}><CartesianGrid strokeDasharray="3 5" vertical={false}/><XAxis dataKey="park"/><YAxis domain={[0,100]}/><Tooltip/><Legend/><Bar dataKey="weekday" fill="#6B8FD6"/><Bar dataKey="weekend" fill="#E78FB8"/></BarChart></ResponsiveContainer><CrowdLegend /></section>
        <section className="panel chart-panel"><div className="panel-title"><div><span>CALENDAR EFFECT</span><h2>REGULAR VS HOLIDAY</h2></div></div><ResponsiveContainer width="100%" height={300}><BarChart data={comparisonData}><CartesianGrid strokeDasharray="3 5" vertical={false}/><XAxis dataKey="park"/><YAxis domain={[0,100]}/><Tooltip/><Legend/><Bar dataKey="regular" fill="#7CC9A0"/><Bar dataKey="holiday" fill="#F29C84"/></BarChart></ResponsiveContainer><CrowdLegend /></section>
      </div>
      <div className="two-col">
        <section className="panel chart-panel">
          <div className="panel-title">
            <div>
              <span>SEASONALITY</span>
              <h2>YEARS COMPARED</h2>
            </div>
            <ParkSelect value={linePark} onChange={setLinePark} parks={site.parks} />
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={yearData}>
              <CartesianGrid strokeDasharray="3 5" vertical={false} />
              <XAxis dataKey="month" />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Legend />
              {["2023", "2024", "2025", "2026"].map((y, i) => (
                <Line
                  key={y}
                  dataKey={y}
                  stroke={["#76A9EA", "#9B86D7", "#73BE9D", "#ED8BA5"][i]}
                  strokeWidth={3}
                  dot={{ r: 3 }}
                  strokeDasharray={y==="2026" ? "8 6" : undefined}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </section>
        <section className="panel chart-panel">
          <div className="panel-title">
            <div>
              <span>PARK POPULARITY</span>
              <h2>WAIT TRENDS OVER TIME</h2>
            </div>
            <div className="chart-toggle"><button className={waitMode==="headliner"?"active":""} onClick={()=>setWaitMode("headliner")}>TOP 5</button><button className={waitMode==="allMean"?"active":""} onClick={()=>setWaitMode("allMean")}>ALL RIDES</button></div>
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 5" vertical={false} />
              <XAxis dataKey="year" />
              <YAxis />
              <Tooltip />
              <Legend />
              <ReferenceArea x1={2020} x2={2021} fill="#EADCCB" label="COVID"/>
              {site.parks.map(p=><Line key={p} dataKey={p} stroke={parkColor[p]} strokeWidth={3}/>)}
            </LineChart>
          </ResponsiveContainer>
        </section>
      </div>
      <section className="park-section">
        <div className="section-heading">
          <span>FOUR DESTINATIONS</span>
          <h2>THE PARK FIELD GUIDE</h2>
        </div>
        <div className="park-grid">
          {site.parks.map((park) => (
            <article className="park-card" key={park}>
              <div className="park-photo">
                <img src={parkPhoto[park]} alt={`${park} landmark`} />
                <span>{parkShort[park]}</span>
                <small>Photo: Jedi94, Wikimedia Commons</small>
              </div>
              <div className="park-card-body">
                <h3>{park}</h3>
                <div className="park-extremes">{(()=>{const x=site.extremes.find(e=>e.park===park)!;return <><span>QUIETEST <b>{x["quietest month"]}</b></span><span>BUSIEST <b>{x["busiest month"]}</b></span></>})()}</div>
                <p>TOP 5 ATTRACTIONS · AVERAGE WAIT</p>
                <ol>
                  {site.topAttractions[park].map((a, i) => (
                    <li key={a.name}>
                      <b>{i + 1}</b>
                      <span>{a.name}<small>In data since {a.firstYear}</small><i style={{width:`${Math.min(100,a.wait)}%`,background:parkColor[park]}} /></span>
                      <strong>{a.wait}m</strong>
                    </li>
                  ))}
                </ol>
                <ResponsiveContainer width="100%" height={190}><LineChart data={Array.from(new Set(site.topAttractions[park].flatMap(a=>Object.keys(a.trend)))).sort().map(year=>({year,...Object.fromEntries(site.topAttractions[park].map(a=>[a.name,a.trend[year]]))}))}><XAxis dataKey="year" tick={{fontSize:10}}/><YAxis tick={{fontSize:10}}/><Tooltip/>{site.topAttractions[park].map((a,i)=><Line key={a.name} dataKey={a.name} stroke={["#6B8FD6","#E78FB8","#7CC9A0","#F29C84","#B39DDB"][i]} dot={false} strokeWidth={2}/>)}</LineChart></ResponsiveContainer>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

function ParkSelect({
  value,
  onChange,
  parks,
}: {
  value: Park;
  onChange: (p: Park) => void;
  parks: Park[];
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as Park)}>
      {parks.map((p) => (
        <option key={p}>{p}</option>
      ))}
    </select>
  );
}

type PlanDay = { date: Date; park: Park; score: number };
type Plan = { days: PlanDay[]; average: number; max: number; total: number };
const dateString = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n));
const dayIndex = (d: Date) =>
  Math.round((Date.UTC(2024, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(2024, 0, 1)) / 86400000) +
  1;

function assignments(parks: Park[], n: number) {
  const out: Park[][] = [];
  const walk = (arr: Park[]) => {
    if (arr.length === n) {
      if (parks.every((p) => arr.includes(p))) out.push(arr);
      return;
    }
    parks.forEach((p) => walk([...arr, p]));
  };
  walk([]);
  return out;
}

function rankPlans(
  site: SiteData,
  parks: Park[],
  start: Date,
  end: Date,
  days: number,
): Plan[] {
  if (end < start || days < parks.length) return [];
  const combos = assignments(parks, days);
  const windows: Plan[] = [];
  for (let offset = 0; addDays(start, offset + days - 1) <= end; offset++) {
    const dates = Array.from({ length: days }, (_, i) => addDays(start, offset + i));
    let best: Plan | null = null;
    combos.forEach((combo) => {
      const list = dates.map((date, i) => ({
        date,
        park: combo[i],
        score: site.expected[combo[i]][dayIndex(date)] ?? 50,
      }));
      const sum = list.reduce((total, d) => total + d.score, 0);
      const candidate = { days: list, average: Math.round((sum / days) * 10) / 10, max: Math.max(...list.map(d=>d.score)), total:sum };
      if (!best || sum < best.total || (sum === best.total && candidate.max < best.max)) best = candidate;
    });
    if (best) windows.push(best);
  }
  return windows.sort((a,b)=>a.total-b.total || a.max-b.max).slice(0,3);
}

function rankLeastPlans(site: SiteData, start: Date, end: Date, days: number): Plan[] {
  const plans: Plan[] = [];
  for(let offset=0;addDays(start,offset+days-1)<=end;offset++){
    const list=Array.from({length:days},(_,i)=>{
      const date=addDays(start,offset+i);
      return site.parks.map(park=>({date,park,score:site.expected[park][dayIndex(date)]??50})).sort((a,b)=>a.score-b.score)[0];
    });
    const sum=list.reduce((a,d)=>a+d.score,0);
    plans.push({days:list,average:Math.round(sum/days*10)/10,max:Math.max(...list.map(d=>d.score)),total:sum});
  }
  return plans.sort((a,b)=>a.total-b.total||a.max-b.max).slice(0,3);
}

function dateRangeLabel(plan:Plan){
  const a=plan.days[0].date,b=plan.days.at(-1)!.date;
  const first=a.toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
  const last=b.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
  return `${first} – ${last}`;
}

function PlanResult({title,plans,site,chartData,chartParks}:{title:string;plans:Plan[];site:SiteData;chartData:Record<string,string|number>[];chartParks:Park[]}) {
  const plan=plans[0];
  if(!plan) return null;
  return <section className="result-block">
    <div className="result-head"><div><span>{title}</span><h2>{dateRangeLabel(plan)}</h2><p>{plan.days.length} consecutive park days</p></div><div className="average-score" style={{background:scoreBand(plan.average).color,color:scoreBand(plan.average).text}}><b>{plan.average.toFixed(1)}</b><span>{scoreBand(plan.average).name} · AVG</span></div></div>
    <div className="postcards">{plan.days.map((d,i)=><article key={i} className="postcard"><div className="ticket-park" style={{background:parkColor[d.park]}}>{d.park}</div><div className="postcard-top"><span>DAY {i+1} · {d.date.toLocaleDateString("en-US",{weekday:"short",timeZone:"UTC"})}</span><b style={{background:scoreBand(d.score).color,color:scoreBand(d.score).text}}>{d.score.toFixed(1)} · {scoreBand(d.score).name}</b></div><time>{d.date.toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"})}</time><p>RIDE EARLY OR LATE</p><ol>{site.topAttractions[d.park].slice(0,3).map(a=><li key={a.name}><span>{a.name}</span><b>{a.wait}m</b></li>)}</ol></article>)}</div>
    <div className="other-windows"><h3>OTHER GOOD WINDOWS</h3>{plans.slice(1).map((p,i)=><article key={i}><b>{i+2}</b><span><strong>{dateRangeLabel(p)}</strong>{p.days.map(d=>parkShort[d.park]).join(" → ")}</span><em style={{background:scoreBand(p.average).color}}>{p.average.toFixed(1)}</em></article>)}</div>
    <div className="window-chart"><h3>EVERY DATE IN YOUR TRAVEL WINDOW</h3><ResponsiveContainer width="100%" height={300}><LineChart data={chartData}><ReferenceArea y1={0} y2={33} fill="#9ED9B8" fillOpacity={.18}/><ReferenceArea y1={34} y2={66} fill="#F7D98B" fillOpacity={.15}/><ReferenceArea y1={67} y2={100} fill="#F2A7B8" fillOpacity={.14}/><ReferenceArea x1={dateString(plan.days[0].date).slice(5)} x2={dateString(plan.days.at(-1)!.date).slice(5)} fill="#E78FB8" fillOpacity={.18}/><CartesianGrid strokeDasharray="3 5" vertical={false}/><XAxis dataKey="date"/><YAxis domain={[0,100]}/><Tooltip/><Legend/>{chartParks.map(p=><Line key={p} dataKey={p} stroke={parkColor[p]} strokeWidth={3} dot={false}/>)}</LineChart></ResponsiveContainer></div><CrowdLegend />
  </section>;
}

function TripPlanner({ site }: { site: SiteData }) {
  const [selected, setSelected] = useState<Park[]>(["Hollywood Studios", "Animal Kingdom"]);
  const [start, setStart] = useState("2026-12-12");
  const [end, setEnd] = useState("2027-01-02");
  const [days, setDays] = useState(4);
  const [submitted, setSubmitted] = useState({selected:["Hollywood Studios","Animal Kingdom"] as Park[],start:"2026-12-12",end:"2027-01-02",days:4});
  const startDate=new Date(`${start}T00:00:00Z`),endDate=new Date(`${end}T00:00:00Z`);
  const windowDays=Math.floor((endDate.getTime()-startDate.getTime())/86400000)+1;
  const error=endDate<startDate?"Your end date must come after your start date.":windowDays>180?"Please keep the travel window to 180 days or fewer.":selected.length>days?"Add park days so every selected park can appear at least once.":days>windowDays?"Your trip is longer than the travel window.":"";
  const results=useMemo(()=>{
    const s=new Date(`${submitted.start}T00:00:00Z`),e=new Date(`${submitted.end}T00:00:00Z`);
    if(submitted.selected.length) return {main:rankPlans(site,submitted.selected,s,e,submitted.days),popular:[],least:[]};
    return {main:[],popular:rankPlans(site,site.popularityRank.slice(0,Math.min(submitted.days,4)),s,e,submitted.days),least:rankLeastPlans(site,s,e,submitted.days)};
  },[site,submitted]);
  const chartParks=submitted.selected.length?submitted.selected:site.parks;
  const chartData=useMemo(()=>{
    const a=new Date(`${submitted.start}T00:00:00Z`),b=new Date(`${submitted.end}T00:00:00Z`),out:Record<string,string|number>[]=[];
    for(let i=0;addDays(a,i)<=b;i++){const d=addDays(a,i);out.push({date:dateString(d).slice(5),...Object.fromEntries(chartParks.map(p=>[p,site.expected[p][dayIndex(d)]??50]))});}
    return out;
  },[site,submitted,chartParks.join("|")]);
  const toggle = (p: Park) =>
    setSelected(selected.includes(p) ? selected.filter((x) => x !== p) : [...selected, p]);
  const applyExample=(parks:Park[],a:string,b:string,n:number)=>{setSelected(parks);setStart(a);setEnd(b);setDays(n);setSubmitted({selected:parks,start:a,end:b,days:n});};
  return (
    <main className="page-shell planner-shell">
      <PageIntro
        eyebrow="YOUR QUIET-DAY COMPASS"
        title="BUILD A CALMER TRIP"
        copy="Choose your boundaries. The planner tests every valid date window and park assignment, then surfaces the lowest average crowd score."
      />
      <div className="example-row">
        <button onClick={()=>applyExample(["Animal Kingdom","Hollywood Studios"],"2026-12-12","2027-01-02",4)}>WINTER BREAK</button>
        <button onClick={()=>applyExample(["Magic Kingdom"],"2027-03-01","2027-03-31",2)}>SPRING</button>
        <button onClick={()=>applyExample([],"2027-06-01","2027-06-30",3)}>SUMMER · NO PREFERENCE</button>
        <button onClick={()=>applyExample(site.parks,"2027-10-01","2027-11-30",5)}>ALL FOUR PARKS</button>
      </div>
      <section className="planner-panel">
        <div className="planner-form">
          <div className="form-step">
            <b>1</b>
            <div>
              <label>CHOOSE PARKS</label>
              <span>None selected = no preference</span>
            </div>
          </div>
          <div className="park-picks">
            {site.parks.map((p) => (
              <button
                key={p}
                onClick={() => toggle(p)}
                className={selected.includes(p) ? "selected" : ""}
              >
                <i style={{ background: parkColor[p] }}>{parkShort[p]}</i>
                <span>{p}</span>
                {selected.includes(p) && <Check />}
              </button>
            ))}
          </div>
          <div className="form-step">
            <b>2</b>
            <div>
              <label>SET YOUR DATE RANGE</label>
              <span>We’ll test every possible window</span>
            </div>
          </div>
          <div className="date-row">
            <label>
              EARLIEST START
              <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <span>→</span>
            <label>
              LATEST END
              <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </div>
          <div className="form-step">
            <b>3</b>
            <div>
              <label>TRIP LENGTH</label>
              <span>Between 1 and 7 park days</span>
            </div>
          </div>
          <div className="day-stepper"><button onClick={()=>setDays(Math.max(1,days-1))}><Minus/></button><b>{days}</b><span>{days===1?"PARK DAY":"PARK DAYS"}</span><button onClick={()=>setDays(Math.min(7,days+1))}><Plus/></button></div>
          {error&&<p className="validation"><AlertTriangle/>{error}</p>}
          <button className="primary-button planner-submit" disabled={!!error} onClick={()=>setSubmitted({selected,start,end,days})}>FIND MY QUIETEST DATES <Sparkles/></button>
        </div>
        <div className="plan-result">
          {submitted.selected.length?<PlanResult title={submitted.selected.length===1?`BEST DATES FOR ${submitted.selected[0].toUpperCase()}`:"BEST DATES & PARK ORDER"} plans={results.main} site={site} chartData={chartData} chartParks={chartParks}/>:<><PlanResult title="MOST POPULAR PLAN" plans={results.popular} site={site} chartData={chartData} chartParks={chartParks}/><PlanResult title="LEAST CROWDED PLAN" plans={results.least} site={site} chartData={chartData} chartParks={chartParks}/></>}
        </div>
      </section>
      <section className="how-card"><Lightbulb/><div><h2>HOW IT WORKS</h2><p>For every possible consecutive date window, the planner tries every valid park order. Every selected park must appear at least once. It ranks each window by the lowest average score, then by the lowest single-day maximum.</p><strong>These are historical estimates—not guarantees or live forecasts.</strong></div></section>
    </main>
  );
}

function Footer() {
  return (
    <footer>
      <div><div className="brand"><span className="brand-mark">✦</span><span>Less Crowded Disney</span></div><p>Planning a Less Crowded Disney World Trip with Python · Chris Liu · M20P, UCLA Fall 2026</p></div>
      <div className="footer-links"><a href="https://www.kaggle.com/datasets/chadwambles/walt-disney-world-wait-times/data" target="_blank" rel="noreferrer">Kaggle dataset ↗</a><a href="https://github.com/Chris516-create/M20P_DisneyTripPlan" target="_blank" rel="noreferrer">GitHub repo ↗</a></div>
      <span>Independent student project, not affiliated with Disney. Recommendations are historical estimates, not forecasts.</span>
    </footer>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>("About");
  const [data, setData] = useState<{
    site: SiteData;
    calendar: CalendarData;
    code: CodeStep[];
  } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    Promise.all([
      fetch(ASSET_BASE + "site_data.json").then((r) => r.json()),
      fetch(ASSET_BASE + "calendar_rows.json").then((r) => r.json()),
      fetch(ASSET_BASE + "code_steps.json").then((r) => r.json()),
    ])
      .then(([site, calendar, code]) => setData({ site, calendar, code }))
      .catch(() => setError(true));
  }, []);
  return (
    <>
      <Header page={page} setPage={setPage} />
      {error ? (
        <div className="loading">
          <Database />
          <h1>DATA COULDN’T LOAD</h1>
          <p>Check your connection and refresh to try again.</p>
        </div>
      ) : !data ? (
        <div className="loading">
          <div className="loader" />
          <h1>UNPACKING THE DATA…</h1>
          <p>16,682 park-days are coming right up.</p>
        </div>
      ) : (
        <>
          {page === "About" && <About go={setPage} />}
          {page === "Dataset" && <Dataset site={data.site} calendar={data.calendar} />}
          {page === "Code" && <CodePage steps={data.code} />}
          {page === "Parks & Findings" && <Findings site={data.site} />}
          {page === "Trip Planner" && <TripPlanner site={data.site} />}
        </>
      )}
      <Footer />
    </>
  );
}
