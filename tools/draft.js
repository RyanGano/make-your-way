// Tracks and publishes a story that is still being made. Used by the weekend story agent
// (agent/STORY-AGENT.md), and works by hand too.
//
//   node tools/draft.js status <id>            what's done, what's left, and the next thing to do
//   node tools/draft.js clock                  exit 0 inside a working window, 1 outside them
//   node tools/draft.js read <id> <passage>    one full route from the start to that passage
//   node tools/draft.js seams <id>             both sides of every choice, for continuity checking
//   node tools/draft.js picture-ok <id> <name> [note]   record that a picture was looked at and is fine
//   node tools/draft.js publish <id>           add a finished story to the site's files (no git)
//
// Where things stand is worked out from the files, not from notes, so a run that is cut off
// can't leave it wrong. A draft is:
//   drafts/<id>/plan.json       every passage: { id, summary, words, to: [ids] , art?, end? }
//   drafts/<id>/progress.json   the few things files can't show: reviews done, pictures approved
//   stories/<id>.txt            the prose, one passage at a time
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { parseStory, readingRange } = require("../story-parser.js");
const { checkShape, checkArt, WPM } = require("./check-stories.js");

const root = path.join(__dirname, "..");
const at = (...p) => path.join(root, ...p);
const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : fallback);
const writeJson = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n");
const hash = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16);

const REVIEWS = {
  plan: "the plan has been reviewed",
  continuity: "every seam has been checked for continuity",
  prose: "the whole text has been proofread",
};

// ---------- the working windows ----------

// Pacific time. The weekend window ends before the weekly credits reset at Sunday 07:00, since
// work after that would eat into the new week. The weeknight ones, used only when
// tools/credit-check.js books a run, end before the other overnight tasks start.
const WINDOWS = [
  { day: "Wed", from: 23 * 60, next: "Thu", to: 3 * 60 + 45 },
  { day: "Thu", from: 23 * 60, next: "Fri", to: 3 * 60 + 45 },
  { day: "Fri", from: 23 * 60, next: "Sat", to: 3 * 60 + 45 },
  { day: "Sat", from: 21 * 60, next: "Sun", to: 6 * 60 + 45 },
];
const WINDOW_TEXT = "Wed, Thu and Fri 23:00 to 03:45, Sat 21:00 to Sun 06:45";

function clock(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now).map((p) => [p.type, p.value]));
  const mins = Number(parts.hour) * 60 + Number(parts.minute);
  let left = 0;
  for (const w of WINDOWS) {
    if (parts.weekday === w.day && mins >= w.from) left = 24 * 60 - mins + w.to;
    if (parts.weekday === w.next && mins < w.to) left = w.to - mins;
  }
  return { open: left > 0, left, label: `${parts.weekday} ${parts.hour}:${parts.minute} Pacific` };
}

// ---------- reading a draft ----------

function load(id) {
  if (!/^[a-z0-9-]+$/.test(id || "")) throw new Error("Give a story id, such as gull-rock");
  const dir = at("drafts", id);
  const storyFile = at("stories", id + ".txt");
  return {
    id, dir, storyFile,
    plan: readJson(path.join(dir, "plan.json"), null),
    progress: readJson(path.join(dir, "progress.json"), {}),
    story: fs.existsSync(storyFile) ? parseStory(id, fs.readFileSync(storyFile, "utf8")) : null,
    published: readJson(at("stories/index.json"), []).some((s) => s.id === id),
    prompts: readJson(at("art/prompts.json")).scenes,
  };
}

// The plan in the shape the parser produces, with target lengths standing in for real ones.
function planAsStory(id, plan) {
  const passages = {};
  for (const p of plan.passages) {
    passages[p.id] = { id: p.id, words: p.words || 0, end: p.end || null, art: p.art || null, choices: (p.to || []).map((to) => ({ to })) };
  }
  const story = { id, meta: plan, passages, order: plan.passages.map((p) => p.id), start: plan.start };
  story.endings = Object.values(passages).filter((p) => p.end);
  story.range = readingRange(story);
  return story;
}

function otherStoriesArt(id) {
  const used = new Set();
  for (const f of fs.readdirSync(at("stories")).filter((f) => f.endsWith(".txt") && f !== id + ".txt")) {
    const s = parseStory(f, fs.readFileSync(at("stories", f), "utf8"));
    for (const name of [s.meta.cover, ...Object.values(s.passages).map((p) => p.art)]) if (name) used.add(name);
  }
  return used;
}

function planProblems(d) {
  const problems = [];
  for (const k of ["title", "genre", "blurb", "cover", "start"]) if (!d.plan[k]) problems.push(`"${k}" is missing`);
  const ids = new Set();
  for (const p of d.plan.passages || []) {
    if (!/^[a-z0-9-]+$/.test(p.id || "")) problems.push(`bad passage id "${p.id}"`);
    if (ids.has(p.id)) problems.push(`"${p.id}" is planned twice`);
    ids.add(p.id);
    if (!p.summary) problems.push(`"${p.id}" has no summary`);
    if (!(p.words > 0)) problems.push(`"${p.id}" has no target length`);
  }
  if (!ids.size) return [...problems, "no passages planned"];
  const story = planAsStory(d.id, d.plan);
  problems.push(...checkShape(story));
  const taken = otherStoriesArt(d.id);
  for (const name of pictures(d.plan)) if (taken.has(name)) problems.push(`picture name "${name}" already belongs to another story`);
  return problems;
}

const pictures = (plan) => [...new Set([plan.cover, ...(plan.passages || []).map((p) => p.art)].filter(Boolean))];
const some = (list, n = 8) => list.slice(0, n).join(", ") + (list.length > n ? `, and ${list.length - n} more` : "");

// Everything still to do, in the order to do it. An empty list means the story can be published.
function remaining(d) {
  const { plan, story, progress } = d;
  const todo = [];
  const add = (stage, text) => todo.push({ stage, text });
  if (!plan) return [{ stage: "plan", text: `Write drafts/${d.id}/bible.md, then drafts/${d.id}/plan.json` }];
  for (const p of planProblems(d)) add("plan", `Fix the plan: ${p}`);
  if (!progress.reviews?.plan) add("plan", "Review the plan");

  const written = story?.passages || {};
  const unwritten = plan.passages.filter((p) => !written[p.id]?.words).map((p) => p.id);
  if (unwritten.length) add("write", `Write ${unwritten.length} of ${plan.passages.length} passages. Next: ${some(unwritten)}`);
  for (const k of ["title", "genre", "blurb", "cover", "start"]) {
    if (story && story.meta[k] !== plan[k]) add("write", `"${k}:" at the top of the story file doesn't match the plan`);
  }
  for (const id of story?.order || []) {
    const p = written[id], planned = plan.passages.find((x) => x.id === id);
    if (story.order.indexOf(id) !== story.order.lastIndexOf(id)) add("write", `"${id}" is in the story file twice`);
    if (!planned) { add("write", `"${id}" is written but not in the plan`); continue; }
    if (!p.words) continue;
    const links = (a) => [...a].sort().join(", ");
    if (links(p.choices.map((c) => c.to)) !== links(planned.to || [])) add("write", `"${id}" leads to [${links(p.choices.map((c) => c.to))}] but the plan says [${links(planned.to || [])}]`);
    if ((p.end || null) !== (planned.end || null)) add("write", `"${id}" has a different ending name from the plan`);
    if ((p.art || null) !== (planned.art || null)) add("write", `"${id}" has a different picture from the plan`);
  }
  if (story && !unwritten.length) for (const p of checkShape(story)) add("write", `Fix the story: ${p}`);

  const cast = readJson(at("stories/characters.json"))[d.id] || {};
  if (!Object.keys(cast).length) add("cast", `Add this story's characters to stories/characters.json`);
  for (const [key, who] of Object.entries(cast)) {
    for (const f of ["name", "role", "voice"]) if (!who[f]) add("cast", `Character "${key}" has no ${f}`);
    if (!who.always && !who.at?.length) add("cast", `Character "${key}" can't be reached anywhere`);
    for (const id of who.at || []) if (!plan.passages.some((p) => p.id === id)) add("cast", `Character "${key}" is placed in missing passage "${id}"`);
  }

  for (const [key, text] of Object.entries(REVIEWS)) {
    if (key !== "plan" && !progress.reviews?.[key]) add("review", `Not yet recorded: ${text}`);
  }

  const names = pictures(plan);
  const file = (n) => at("art", n + ".webp");
  const noPrompt = names.filter((n) => !(n in d.prompts));
  const undrawn = names.filter((n) => n in d.prompts && !fs.existsSync(file(n)));
  const unseen = names.filter((n) => fs.existsSync(file(n)) && progress.pictures?.[n]?.hash !== hash(file(n)));
  if (noPrompt.length) add("art", `Write prompts for ${noPrompt.length} of ${names.length} pictures: ${some(noPrompt)}`);
  if (undrawn.length) add("art", `Get ${undrawn.length} of ${names.length} pictures through the art queue (tools/art-queue.cjs): ${some(undrawn)}`);
  if (unseen.length) add("art", `Look at ${unseen.length} drawn pictures and approve or redraw them: ${some(unseen)}`);
  if (story && !unwritten.length && !noPrompt.length) for (const p of checkArt(story, d.prompts)) add("art", p);
  const listed = new Set(readJson(at("art/index.json")));
  const loose = names.filter((n) => fs.existsSync(file(n)) && (!listed.has(n) || !fs.existsSync(at("art/thumbs", n + ".webp"))));
  if (loose.length) add("art", `Run "node tools/gen-art.cjs --thumbs": ${some(loose)} not listed or without a small copy`);
  return todo;
}

// ---------- commands ----------

function status(id) {
  const d = load(id);
  if (d.published) return console.log(`${id} is already published.`);
  const todo = remaining(d);
  console.log(`${d.plan?.title || id} (${id})`);
  if (d.plan) {
    const written = Object.values(d.story?.passages || {}).filter((p) => p.words);
    const names = pictures(d.plan);
    console.log(`  passages written: ${written.length} of ${d.plan.passages.length} (${written.reduce((n, p) => n + p.words, 0)} words)`);
    console.log(`  pictures drawn:   ${names.filter((n) => fs.existsSync(at("art", n + ".webp"))).length} of ${names.length}`);
  }
  const t = clock();
  console.log(`  clock:            ${t.label}, ${t.open ? `${t.left} minutes left in the window` : "OUTSIDE the working windows"}`);
  if (!todo.length) return console.log(`\nREADY: node tools/draft.js publish ${id}`);
  console.log(`\nNEXT: ${todo[0].text}\n\nEverything left:`);
  for (const x of todo) console.log(`  [${x.stage}] ${x.text}`);
}

function needStory(id) {
  const d = load(id);
  if (!d.story) throw new Error(`stories/${id}.txt doesn't exist yet`);
  return d.story;
}

function routeTo(story, target) {
  const queue = [[story.start]], seen = new Set();
  while (queue.length) {
    const route = queue.shift(), last = route.at(-1);
    if (last === target) return route;
    if (seen.has(last)) continue;
    seen.add(last);
    for (const c of story.passages[last]?.choices || []) queue.push([...route, c.to]);
  }
  throw new Error(`No written route to "${target}"`);
}

function read(id, target) {
  const story = needStory(id), route = routeTo(story, target);
  if (!story.passages[target]) throw new Error(`"${target}" isn't written yet`);
  route.forEach((pid, i) => {
    const p = story.passages[pid];
    console.log(`\n## ${pid}\n\n${p.paragraphs.join("\n\n")}`);
    if (p.end) console.log(`\n[end: ${p.end}]`);
    for (const c of p.choices) console.log(`${c.to === route[i + 1] ? ">>" : " >"} ${c.text} -> ${c.to}`);
  });
}

function seams(id) {
  const story = needStory(id);
  for (const p of Object.values(story.passages)) {
    for (const c of p.choices) {
      const next = story.passages[c.to];
      console.log(`\n=== ${p.id} -> ${c.to}\n...${p.paragraphs.slice(-2).join("\n")}\n  > ${c.text}\n${next?.paragraphs.slice(0, 2).join("\n") || "(not written yet)"}`);
    }
  }
}

function pictureOk(id, name, note) {
  const d = load(id), file = at("art", name + ".webp");
  if (!d.plan || !pictures(d.plan).includes(name)) throw new Error(`"${name}" isn't one of this story's pictures`);
  if (!fs.existsSync(file)) throw new Error(`"${name}" hasn't been drawn`);
  // Keyed to the file's contents, so redrawing a picture means looking at it again.
  (d.progress.pictures ||= {})[name] = { hash: hash(file), ...(note && { note }) };
  writeJson(path.join(d.dir, "progress.json"), d.progress);
  console.log(`Approved ${name}.`);
}

function publish(id) {
  const d = load(id);
  if (d.published) throw new Error(`${id} is already published`);
  const todo = remaining(d);
  if (todo.length) throw new Error(`Not finished:\n${todo.map((x) => `  [${x.stage}] ${x.text}`).join("\n")}`);

  const { minWords, maxWords } = d.story.range;
  const row = `| ${d.plan.title} | ${d.plan.genre.replace(/ · /g, ", ")} | ${Math.round(minWords / WPM)}–${Math.round(maxWords / WPM)} min | ${d.story.endings.length} |`;
  const readme = fs.readFileSync(at("README.md"), "utf8");
  const eol = readme.includes("\r\n") ? "\r\n" : "\n";
  const lines = readme.split(/\r?\n/);
  const head = lines.findIndex((l) => l.startsWith("| Story |"));
  if (head < 0) throw new Error("Couldn't find the stories table in README.md");
  let end = head;
  while (lines[end]?.startsWith("|")) end++;
  lines.splice(end, 0, row);

  const index = readJson(at("stories/index.json"));
  fs.writeFileSync(at("stories/index.json"), `[\n${[...index, { id }].map((s) => `  { "id": ${JSON.stringify(s.id)} }`).join(",\n")}\n]\n`);
  fs.writeFileSync(at("README.md"), lines.join(eol));
  fs.rmSync(d.dir, { recursive: true });
  console.log(`Added ${id} to stories/index.json and README.md, and removed drafts/${id}.`);
}

function main([command, id, ...rest]) {
  if (command === "status") return status(id);
  if (command === "read") return read(id, rest[0]);
  if (command === "seams") return seams(id);
  if (command === "picture-ok") return pictureOk(id, rest[0], rest.slice(1).join(" "));
  if (command === "publish") return publish(id);
  if (command === "clock") {
    const t = clock();
    console.log(t.open ? `OK: ${t.label}, ${t.left} minutes left.` : `STOP: ${t.label} is outside the working windows (${WINDOW_TEXT}).`);
    process.exitCode = t.open ? 0 : 1;
    return;
  }
  throw new Error("Usage: node tools/draft.js status|clock|read|seams|picture-ok|publish ... (see the top of the file)");
}

module.exports = { clock, load, remaining };
if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
