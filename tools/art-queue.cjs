// The list of pictures still to be drawn for unpublished stories, and what became of each one.
// The nightly art agent (agent/ART-AGENT.md) draws from it. The story agent (agent/STORY-AGENT.md)
// adds whole sets to it, reviews them, and takes finished sets off it.
//
//   node tools/art-queue.cjs status [id]                     what's needed, received and approved
//   node tools/art-queue.cjs draw [n]                        draw up to n pictures (30 a day at most)
//   node tools/art-queue.cjs sheet <id> [out.png]            the whole set on one page, for reviewing
//   node tools/art-queue.cjs ok <id> <name ...|--all>        these pictures are right
//   node tools/art-queue.cjs redo <id> <name> "<what's wrong>" ["<new prompt>"]
//   node tools/art-queue.cjs pick <id> <name> <try>          go back to an earlier try, and approve it
//   node tools/art-queue.cjs note <id> <name> "<note>"
//   node tools/art-queue.cjs rethink <id> "<why, and what changes>" [--style "..."] [--model flux|sdxl]
//                                                            start the set again; three trial pictures first
//   node tools/art-queue.cjs go <id>                         the trial worked: draw the rest
//   node tools/art-queue.cjs add <id> --from <story checkout>      put a story's pictures on the list
//   node tools/art-queue.cjs accept <id> --to <story checkout>     copy a finished set over, and drop it
//
// It all lives on the branch claude/art-queue: art-queue/queue.json is the list, art-queue/QUEUE.md
// is the same list for people (rewritten on every change, so never edit it by hand), and
// art-queue/images/<id>/<name>.<try>.webp are the pictures. No git commands are run from here.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const art = require("./gen-art.cjs");

const ROOT = path.join(__dirname, "..");
const PER_DAY = 30; // the free quota is about 80 a day, and is shared with other projects
const TRIAL = 3;
const MAX_WAITING = 5; // with this many stories on the list, no new ones are started

const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + "\n");
const today = (now = new Date()) => now.toISOString().slice(0, 10); // the quota's day is UTC

class Queue {
  constructor(dir = path.join(ROOT, "art-queue")) {
    this.dir = dir;
    this.file = path.join(dir, "queue.json");
    this.data = fs.existsSync(this.file) ? readJson(this.file) : { drawn: {}, sets: {} };
  }
  save() {
    fs.mkdirSync(this.dir, { recursive: true });
    writeJson(this.file, this.data);
    fs.writeFileSync(path.join(this.dir, "QUEUE.md"), this.markdown());
  }
  set(id) {
    const s = this.data.sets[id];
    if (!s) throw new Error(`"${id}" isn't on the list. Sets: ${Object.keys(this.data.sets).join(", ") || "none"}`);
    return s;
  }
  picture(id, name) {
    const p = this.set(id).pictures[name];
    if (!p) throw new Error(`"${id}" has no picture "${name}"`);
    return p;
  }
  image(id, name, n = this.picture(id, name).current) {
    return path.join(this.dir, "images", id, `${name}.${n}.webp`);
  }
  // "needed" → "received" → "ok". A rejected picture goes back to "needed".
  count(id) {
    const c = { needed: 0, received: 0, ok: 0 };
    for (const p of Object.values(this.set(id).pictures)) c[p.status]++;
    return c;
  }
  // In a trial only the first few are wanted until somebody has looked at them.
  wanted(id) {
    const s = this.set(id);
    return Object.keys(s.pictures).filter((n) => s.pictures[n].status === "needed" && (!s.trial || s.trial.includes(n)));
  }
  stage(id) {
    const c = this.count(id), s = this.set(id);
    if (this.wanted(id).length) return s.trial ? "trial being drawn" : "being drawn";
    if (s.trial) return "TRIAL READY TO REVIEW";
    return c.received ? "READY TO REVIEW" : "APPROVED, ready to accept";
  }
  // Sets with the least to do come first, so stories finish one at a time.
  next(n) {
    return Object.keys(this.data.sets)
      .sort((a, b) => this.wanted(a).length - this.wanted(b).length)
      .flatMap((id) => this.wanted(id).map((name) => ({ id, name })))
      .slice(0, n);
  }

  markdown() {
    const line = (t) => String(t).replace(/\s*\n\s*/g, " ");
    const out = ["# Pictures to get", "", "Written by `tools/art-queue.cjs`. Don't edit it by hand; see that file for the commands.", ""];
    const ids = Object.keys(this.data.sets);
    out.push("| Story | Stage | Needed | Received | Approved |", "| --- | --- | --- | --- | --- |");
    for (const id of ids) {
      const c = this.count(id);
      out.push(`| ${this.data.sets[id].title} (\`${id}\`) | ${this.stage(id)} | ${c.needed} | ${c.received} | ${c.ok} |`);
    }
    for (const id of ids) {
      const s = this.data.sets[id];
      out.push("", `## ${s.title} (\`${id}\`)`, "", `**Style:** ${line(s.style)}`, "", `**Model:** ${s.model}`, "");
      for (const r of s.history || []) out.push(`**Rethought ${r.date}:** ${line(r.why)}`, "");
      for (const [name, p] of Object.entries(s.pictures)) {
        out.push(`- [${p.status === "needed" ? " " : "x"}] **${name}** (${p.status}${p.tries ? `, try ${p.current}` : ""}): ${line(p.prompt)}`);
        for (const n of p.notes) out.push(`  - ${n.date}${n.try ? `, try ${n.try}` : ""}: ${line(n.text)}`);
      }
    }
    return out.join("\n") + "\n";
  }
}

const addNote = (p, text, now) => p.notes.push({ date: today(now), ...(p.tries && { try: p.current }), text });

// Crops to the site's size. Every style is black on white, so stray colour is taken out here.
async function prepare(raw) {
  const sharp = require("sharp");
  const small = await sharp(raw).resize(64, 64, { fit: "fill" }).removeAlpha().toColourspace("srgb").raw().toBuffer();
  let tint = 0;
  for (let i = 0; i < small.length; i += 3) tint += Math.max(small[i], small[i + 1], small[i + 2]) - Math.min(small[i], small[i + 1], small[i + 2]);
  tint /= small.length / 3;
  const issues = [];
  let img = sharp(raw).resize(art.W, art.H, { fit: "cover", position: "centre" });
  if (tint > 6) {
    img = img.greyscale().normalise();
    issues.push("came out in colour or on tinted paper; made black and white");
  }
  const webp = await img.webp({ quality: 82 }).toBuffer();
  const { channels } = await sharp(webp).greyscale().stats();
  if (channels[0].stdev < 12) issues.push("looks almost blank");
  return { webp, issues };
}

async function draw(q, max, { call = art.callWorkersAi, now = new Date(), log = console.log } = {}) {
  const day = today(now);
  const left = PER_DAY - (q.data.drawn[day] || 0);
  const queue = q.next(Math.min(max, left));
  if (left <= 0) log(`${PER_DAY} pictures have been drawn today already.`);
  else if (!queue.length) log("Nothing needs drawing.");
  let made = 0, failedInARow = 0;
  for (const { id, name } of queue) {
    const s = q.set(id), p = s.pictures[name];
    try {
      const { webp, issues } = await prepare(await call(art.MODELS[s.model], `${s.style} Scene: ${p.prompt}`));
      p.tries = p.current = (p.tries || 0) + 1;
      fs.mkdirSync(path.dirname(q.image(id, name)), { recursive: true });
      fs.writeFileSync(q.image(id, name), webp);
      p.status = "received";
      for (const i of issues) addNote(p, i, now);
      q.data.drawn = { [day]: (q.data.drawn[day] || 0) + 1 };
      made++;
      failedInARow = 0;
      log(`  ✓ ${id}/${name}${issues.length ? ` (${issues.join("; ")})` : ""}`);
    } catch (e) {
      if (e instanceof art.QuotaError) { log("Stopped: today's free quota is used up."); break; }
      if (/^Set CF_/.test(e.message)) throw e;
      const text = `couldn't be drawn: ${String(e.message).slice(0, 200)}`;
      // The same failure night after night only needs saying once.
      if (p.notes.at(-1)?.text !== text) addNote(p, text, now);
      log(`  ✗ ${id}/${name}: ${text}`);
      if (++failedInARow === 3) { log("Stopped: three failures in a row."); break; }
    } finally {
      q.save();
    }
  }
  log(`Drew ${made}.`);
  return made;
}

function add(q, id, from) {
  if (q.data.sets[id]) throw new Error(`"${id}" is already on the list`);
  const plan = readJson(path.join(from, "drafts", id, "plan.json"));
  const prompts = readJson(path.join(from, "art", "prompts.json"));
  const names = [...new Set([plan.cover, ...plan.passages.map((p) => p.art)].filter(Boolean))]
    .filter((n) => !fs.existsSync(path.join(from, "art", n + ".webp")));
  const missing = names.filter((n) => !prompts.scenes[n]);
  if (missing.length) throw new Error(`No prompt yet for: ${missing.join(", ")}`);
  if (!names.length) throw new Error(`"${id}" has all its pictures`);
  q.data.sets[id] = {
    title: plan.title, style: prompts.styles?.[id] || prompts.style, model: "flux",
    pictures: Object.fromEntries(names.map((n) => [n, { status: "needed", prompt: prompts.scenes[n], notes: [] }])),
  };
}

function ok(q, id, names) {
  const s = q.set(id);
  const list = names[0] === "--all" ? Object.keys(s.pictures).filter((n) => s.pictures[n].status === "received") : names;
  for (const n of list) {
    const p = q.picture(id, n);
    if (p.status === "needed") throw new Error(`"${n}" hasn't been drawn`);
    p.status = "ok";
  }
}

function redo(q, id, name, why, prompt, now) {
  if (!why) throw new Error("Say what's wrong with it");
  const p = q.picture(id, name);
  addNote(p, `redraw: ${why}`, now);
  if (prompt) p.prompt = prompt;
  p.status = "needed";
}

function pick(q, id, name, n) {
  const p = q.picture(id, name);
  if (!fs.existsSync(q.image(id, name, n))) throw new Error(`"${name}" has no try ${n}`);
  p.current = Number(n);
  p.status = "ok";
}

function rethink(q, id, why, { style, model } = {}, now) {
  const s = q.set(id);
  if (!why) throw new Error("Say why, and what changes");
  if (model && !art.MODELS[model]) throw new Error(`Unknown model "${model}"`);
  (s.history ||= []).push({ date: today(now), why, style: s.style, model: s.model });
  if (style) s.style = style;
  if (model) s.model = model;
  for (const p of Object.values(s.pictures)) p.status = "needed";
  s.trial = Object.keys(s.pictures).slice(0, TRIAL);
}

function accept(q, id, to) {
  const s = q.set(id), names = Object.keys(s.pictures);
  const not = names.filter((n) => s.pictures[n].status !== "ok");
  if (not.length) throw new Error(`Not approved yet: ${not.join(", ")}`);
  if (!fs.existsSync(path.join(to, "drafts", id, "plan.json"))) throw new Error(`${to} isn't a checkout of claude/story-${id}`);
  // The story keeps the prompts and style that really made its pictures.
  const file = path.join(to, "art", "prompts.json"), prompts = readJson(file);
  for (const n of names) {
    fs.copyFileSync(q.image(id, n), path.join(to, "art", n + ".webp"));
    prompts.scenes[n] = s.pictures[n].prompt;
  }
  if (s.style !== prompts.style) (prompts.styles ||= {})[id] = s.style;
  writeJson(file, prompts);
  const run = (...args) => execFileSync(process.execPath, args, { cwd: to, stdio: "pipe" });
  run("tools/gen-art.cjs", "--thumbs");
  for (const n of names) run("tools/draft.js", "picture-ok", id, n);
  delete q.data.sets[id];
  fs.rmSync(path.join(q.dir, "images", id), { recursive: true, force: true });
}

async function sheet(q, id, out) {
  const sharp = require("sharp");
  const s = q.set(id), names = Object.keys(s.pictures).filter((n) => s.pictures[n].tries);
  if (!names.length) throw new Error(`Nothing has been drawn for "${id}"`);
  const cols = 4, w = 450, h = 300, label = 26;
  const tiles = await Promise.all(names.flatMap((n, i) => {
    const left = (i % cols) * w, top = Math.floor(i / cols) * (h + label);
    const text = `<svg width="${w}" height="${label}"><text x="6" y="19" font-family="sans-serif" font-size="16">${n} (${s.pictures[n].status})</text></svg>`;
    return [
      sharp(q.image(id, n)).resize(w - 6, h - 6).toBuffer().then((input) => ({ input, left, top })),
      { input: Buffer.from(text), left, top: top + h - 4 },
    ];
  }));
  await sharp({ create: { width: cols * w, height: Math.ceil(names.length / cols) * (h + label), channels: 3, background: "#ddd" } })
    .composite(tiles).png().toFile(out);
}

function flag(args, name) {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, 2)[1];
}

async function main([command, ...args]) {
  const q = new Queue();
  const from = flag(args, "--from"), to = flag(args, "--to"), style = flag(args, "--style"), model = flag(args, "--model");
  const [id, name, ...rest] = args;
  switch (command) {
    case "status": {
      const ids = id ? [id] : Object.keys(q.data.sets);
      for (const i of ids) {
        const c = q.count(i);
        console.log(`${i.padEnd(14)} ${q.stage(i)}: ${c.needed} needed, ${c.received} received, ${c.ok} approved`);
        if (id) for (const [n, p] of Object.entries(q.set(i).pictures)) {
          console.log(`\n${n}: ${p.status}, ${p.tries || 0} tries${p.tries ? `, ${path.relative(ROOT, q.image(i, n))}` : ""}\n  ${p.prompt}`);
          for (const x of p.notes) console.log(`  - ${x.date}${x.try ? `, try ${x.try}` : ""}: ${x.text}`);
        }
      }
      const waiting = Object.keys(q.data.sets).length;
      console.log(`\nStories waiting for pictures: ${waiting}. ${waiting >= MAX_WAITING ? `NO ROOM: don't start a new story (the limit is ${MAX_WAITING}).` : "There's room to start a new story."}`);
      console.log(`Drawn today (UTC): ${q.data.drawn[today()] || 0} of ${PER_DAY}`);
      return;
    }
    case "sheet": {
      const out = path.resolve(name || path.join(require("os").tmpdir(), `${id}-sheet.png`));
      await sheet(q, id, out);
      return console.log(out);
    }
    case "draw": {
      art.loadDotEnv(path.join(ROOT, ".env"));
      art.loadDotEnv(process.env.MYW_ENV_FILE && path.resolve(ROOT, process.env.MYW_ENV_FILE));
      const n = id === undefined ? PER_DAY : Number(id);
      if (!Number.isInteger(n) || n < 1) throw new Error("draw takes a number of pictures");
      await draw(q, n);
      return;
    }
    case "add": if (!from) throw new Error("Say --from <story checkout>"); add(q, id, path.resolve(from)); break;
    case "accept": if (!to) throw new Error("Say --to <story checkout>"); accept(q, id, path.resolve(to)); break;
    case "ok": if (!name) throw new Error("Name the pictures, or --all"); ok(q, id, [name, ...rest]); break;
    case "redo": redo(q, id, name, rest[0], rest[1]); break;
    case "pick": pick(q, id, name, rest[0]); break;
    case "note": addNote(q.picture(id, name), rest.join(" ")); break;
    case "rethink": rethink(q, id, name, { style, model }); break;
    case "go": delete q.set(id).trial; break;
    default: throw new Error("Usage: node tools/art-queue.cjs status|draw|sheet|ok|redo|pick|note|rethink|go|add|accept ... (see the top of the file)");
  }
  q.save();
  console.log(command === "accept" ? `Copied ${id}'s pictures over and took it off the list.` : `${id}: ${q.stage(id)}`);
}

module.exports = { Queue, draw, add, ok, redo, pick, rethink, accept, sheet };
if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
