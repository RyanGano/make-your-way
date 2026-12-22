// Checks stories for broken links, unreachable passages, loops, dead ends,
// scenes with no prompt in art/prompts.json, and reports the shortest and longest reading time.
// Usage: node tools/check-stories.js              every published story (those in stories/index.json)
//        node tools/check-stories.js <id> ...     these stories, published or not
const fs = require("fs");
const path = require("path");
const { parseStory } = require("../story-parser.js");

const root = path.join(__dirname, "..");
const WPM = 230;
const MIN_MINUTES = 15;
const MAX_MINUTES = 60;
const MIN_ENDINGS = 20;

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));

// Problems with the shape of a story: links, dead ends, loops, reachability, length and endings.
// Takes a parsed story, or anything of the same shape (tools/draft.js passes one built from a plan).
function checkShape(story) {
  const problems = [];
  const passages = story.passages;
  if (!passages[story.start]) problems.push(`start passage "${story.start}" missing`);

  for (const p of Object.values(passages)) {
    if (!p.end && !p.choices.length) problems.push(`"${p.id}" has no choices and is not an ending`);
    if (p.end && p.choices.length) problems.push(`"${p.id}" is an ending but has choices`);
    for (const c of p.choices) if (!passages[c.to]) problems.push(`"${p.id}" links to missing "${c.to}"`);
  }

  const seen = new Set(), stack = new Set();
  const visit = (pid, trail) => {
    if (stack.has(pid)) { problems.push(`loop: ${[...trail, pid].join(" → ")}`); return; }
    if (seen.has(pid) || !passages[pid]) return;
    seen.add(pid); stack.add(pid);
    for (const c of passages[pid].choices) visit(c.to, [...trail, pid]);
    stack.delete(pid);
  };
  visit(story.start, []);
  for (const pid of story.order) if (!seen.has(pid)) problems.push(`"${pid}" is unreachable`);

  const lo = story.range.minWords / WPM, hi = story.range.maxWords / WPM;
  if (lo < MIN_MINUTES) problems.push(`shortest path is under ${MIN_MINUTES} minutes (${story.range.minWords} words, needs ${MIN_MINUTES * WPM})`);
  if (hi > MAX_MINUTES) problems.push(`longest path is over ${MAX_MINUTES} minutes (${story.range.maxWords} words, limit ${MAX_MINUTES * WPM})`);
  if (story.endings.length < MIN_ENDINGS) problems.push(`only ${story.endings.length} endings, needs ${MIN_ENDINGS}`);
  return problems;
}

// Every scene needs a prompt so tools/gen-art.cjs can draw it; the image itself may still be pending.
function checkArt(story, prompts) {
  const problems = [];
  if (!(story.meta.cover in prompts)) problems.push(`cover "${story.meta.cover}" has no prompt`);
  for (const p of Object.values(story.passages)) {
    if (p.art && !(p.art in prompts)) problems.push(`"${p.id}" uses art "${p.art}" with no prompt`);
  }
  return problems;
}

function main() {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : readJson("stories/index.json").map((s) => s.id);
  const prompts = readJson("art/prompts.json").scenes;
  const drawn = new Set(readJson("art/index.json"));
  let count = 0;

  for (const id of ids) {
    const story = parseStory(id, fs.readFileSync(path.join(root, "stories", id + ".txt"), "utf8"));
    const passages = story.passages;
    console.log(`\n${story.meta.title} (${id})`);
    const problems = [...checkShape(story), ...checkArt(story, prompts)];
    for (const msg of problems) console.log(`  ✗ ${id}: ${msg}`);
    count += problems.length;

    const { minWords, maxWords } = story.range;
    const total = Object.values(passages).reduce((n, p) => n + p.words, 0);
    const arts = new Set(Object.values(passages).map((p) => p.art).filter(Boolean));
    console.log(`  ${story.order.length} passages, ${story.endings.length} endings, ${arts.size + 1} illustrations (${[...arts, story.meta.cover].filter((a) => drawn.has(a)).length} drawn), ${total} words total`);
    console.log(`  shortest path ${minWords} words (${(minWords / WPM).toFixed(1)} min), longest ${maxWords} words (${(maxWords / WPM).toFixed(1)} min)`);

    // shortest path to each ending, so thin branches are easy to spot
    const toEnding = {};
    const walk = (pid, words, seenHere) => {
      const p = passages[pid];
      if (!p || seenHere.has(pid)) return;
      const w = words + p.words;
      if (p.end) { toEnding[pid] = Math.min(toEnding[pid] ?? Infinity, w); return; }
      for (const c of p.choices) walk(c.to, w, new Set([...seenHere, pid]));
    };
    walk(story.start, 0, new Set());
    for (const e of story.endings) {
      const w = toEnding[e.id];
      console.log(`    ending "${e.end}": shortest route ${w ?? "-"} words (${w ? (w / WPM).toFixed(1) : "-"} min)`);
    }
  }

  console.log(count ? `\n${count} problem(s) found.` : "\nAll stories check out.");
  process.exit(count ? 1 : 0);
}

module.exports = { checkShape, checkArt, WPM };
if (require.main === module) main();
