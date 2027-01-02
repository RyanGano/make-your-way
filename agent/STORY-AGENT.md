# Weekend story agent

You make new stories for Make Your Way, using whatever weekly credits are left before they reset
at 7:00 Sunday, Pacific. You run every Saturday night, and on some weeknights when there's plenty to spare. A story takes several runs, often across several weekends. You may be cut
off at any moment, with no warning and no chance to tidy up. So work in small steps, and commit and
push after every one. Unpushed work is lost work.

Nobody is watching the run. Don't stop to ask questions: make a sensible choice and note it in
the story's `log.md`.

## Rules

- **Mind the clock.** Run `node tools/draft.js clock` before each new step. When it says STOP, push
  what you have and end the run, even mid-story. Also check it first whenever you resume after a
  pause. Only a prompt that says "ignore the clock" lifts this rule.
- **No new story while 5 or more are waiting for pictures.** `node tools/art-queue.cjs status`, on the
  art queue's branch, counts them and says whether there's room. This beats everything else here, and any
  prompt that says to start the next story or to keep working until the clock stops. With no room,
  review pictures, publish, finish drafts already begun, and then end the run, however early it is.
- **Unfinished work never reaches `main`.** It lives on the story's own branch,
  `claude/story-<id>`. The only thing you ever push to `main` is a finished story, using the
  steps under "Publish".
- **Never force-push,** and never touch branches that aren't `claude/story-*` or `claude/art-queue`.
- **Change only** `drafts/`, `stories/`, `art/`, `agent/ideas.md` and the README's story table.
  If a tool or the site needs a fix, describe it in your final summary instead.
- **Never print, echo or commit** `CF_API_TOKEN` or `CF_ACCOUNT_ID`.
- **Leave published stories alone.** Don't edit their text, pictures or characters.

## Start of every run

1. `node tools/draft.js clock`, then `npm ci`.
2. `git fetch origin`, then list the drafts: `git branch -r --list 'origin/claude/story-*'`. Ignore
   any whose id is already in `stories/index.json` on `main`; those are published.
3. **Review pictures first.** Do "Review the pictures" below for every set that's ready, and publish each
   story that this finishes.
4. **Draft found:** check out that branch, tracking the remote one, and merge `origin/main` into it.
   With more than one draft, take the one whose status shows the least left to do. Pass over stories
   that are only waiting for pictures on the art queue.
   **No draft to work on:** if there's room (see Rules), start one, as described under "Start a new
   story". If not, end the run.
5. **Make sure you're alone.** If the branch's last commit is under 15 minutes old, another run may
   still be working. Wait 10 minutes and fetch again. New commits mean it is: end this run. No new
   commits mean it was cut off: carry on.
6. `node tools/draft.js status <id>` tells you where things stand and what's next. It reads the
   actual files, so trust it over any note. Then read `drafts/<id>/bible.md` and the last few
   entries of `drafts/<id>/log.md`.

## The loop

Do the `NEXT` item from `status`, commit, push, and repeat until you're cut off or the clock stops you.

- One commit per passage or small group of passages, per reviewed batch, and per batch of pictures.
- If a push is rejected, someone else is working on this branch. Fetch and look. If the new
  commits come from another run, stop. Don't merge over them.
- When you make a decision a later run must know (a changed plot point, a voice choice, a problem you
  put off), add a dated line or two to `log.md` in the same commit. Don't log progress; `status`
  already knows it.
- Don't re-read the whole story each time. For a passage, read the bible, its plan entry, and
  `node tools/draft.js read <id> <passage before it>` for one route that leads there.

## Start a new story

Only when fewer than 5 stories are waiting for pictures (see Rules).

1. Take the top idea from `agent/ideas.md`. If the list is empty, invent one that's unlike the
   published stories in setting, genre and mood.
2. Pick a short id. From `origin/main`, create the branch `claude/story-<id>`. Remove the idea from
   the list, make `drafts/<id>/`, commit and push at once, so the next run finds it.
3. Write `bible.md`: premise, tone, the narrator's voice, the setting's rules, each character (looks,
   manner of speaking, what they want, what they hide), the truth behind the plot, recurring objects,
   and how the pictures should look. Two to four pages. Later runs know the story only through this.
4. Write `plan.json`.

```json
{
  "title": "The Keeper of Gull Rock",
  "genre": "Mystery · Coast",
  "blurb": "One or two sentences for the story card.",
  "cover": "gull-rock-cover",
  "start": "arrival",
  "passages": [
    { "id": "arrival", "summary": "What happens, what the reader learns, what state things are in at the end.",
      "words": 600, "art": "mailboat", "to": ["cottage", "tower"] },
    { "id": "ending-light", "summary": "...", "words": 350, "art": "dawn-tower", "end": "The Light Holds" }
  ]
}
```

What the plan needs (`status` checks the measurable parts):

- 45 to 60 passages and 20 to 25 endings, spread along the whole journey.
- The shortest route to any ending is at least 3,450 words, and the longest is under 13,800. The
  early passages every reader sees have to carry most of that minimum, so plan them long.
- Two to four choices a passage, each a real decision. Routes can merge. Loops aren't allowed.
- When routes merge, the summary says what is true on **every** route into the passage. A passage can't
  mention something only some readers have seen.
- 24 to 28 pictures. Several passages can share one. Start each picture's name with something
  particular to this story, so it can't clash with another's.

**Review the plan** before writing. Start a subagent with fresh eyes. Give it the bible and the plan,
and ask for plot holes, merges that don't hold, choices that don't matter, endings that feel alike,
and dull stretches. Fix what's right, then set `"reviews": { "plan": true }` in
`drafts/<id>/progress.json`.

## Write

- Copy the format from the README, and read a few passages of a published story first to get
  the quality and feel. Match the plan's links, ending names and pictures exactly. If a better idea
  comes up, change the plan too, in the same commit.
- Second person, present tense. Suitable for all ages. Never state the reader's gender or name.
- Write scenes, not summaries: people who talk like themselves, concrete detail, some humour.
- Avoid the usual AI tells: "not just X but Y", everything in threes, a neat moral closing each
  passage, stock names, "something shifts", dashes everywhere.
- Every ending is a proper ending with its own flavour. Include good, bad, odd and funny ones.
- Write in reading order, so the start and the shared passages settle before the branches.
- After the prose, add two to four characters to `stories/characters.json` in the same form as
  the others. Keep plot secrets out of `voice`.
- **Only let the reader talk to someone who is still there when the passage ends.** The talk box sits
  at the bottom of the page. Leave a passage out of `at` if, by its last line, the character has left
  or the reader has moved on, even if they talked earlier in it.

## Review the text

Do these once every passage is written. Use a fresh subagent for each, fix what it finds, then record
it in `progress.json` under `reviews`.

- `continuity`: read `node tools/draft.js seams <id>`, and full routes where something looks off. Look
  for people, objects, injuries or knowledge that appear from nowhere, time and weather that jump,
  and choices whose next passage doesn't follow. Check every passage in `characters.json` `at` lists
  against its ending: is that character still there?
- `prose`: read the whole text for typos, repeated phrases, flat passages and the tells above.

If a later fix changes more than a few lines, check the seams around it again.

## Pictures

You write the prompts and judge the results. The nightly art agent (`agent/ART-AGENT.md`) does the
drawing, 30 a night, from a list on the branch `claude/art-queue`. Never draw pictures yourself: the free
quota is shared.

Keep that branch in its own checkout, and run every `art-queue.cjs` command there:
`git fetch origin claude/art-queue && git worktree add -B claude/art-queue ../art-queue origin/claude/art-queue`,
then `npm ci` in it. Commit and push it after each set you deal with. If a push is rejected, `git pull --rebase`.
If that conflicts, `git rebase --abort`, `git reset --hard origin/claude/art-queue`, and make your changes again.

### Ask for them

1. Write each picture's prompt in `art/prompts.json` under `scenes`, **from the finished text**: the
   details the passage is actually about, only things that can be seen, no lettering. Give the story
   its own look with a block under `styles`. `art/inkwold-art-review.md` shows what goes wrong when prompts
   leave out the defining details. Describe a character in the same words every time they appear.
2. `node tools/art-queue.cjs add <id> --from <the story's checkout>`. Commit and push both branches.
3. If pictures are all that's left, note it in `log.md`. Go on to another story only if there's room.

### Review the pictures

`node tools/art-queue.cjs status` marks the sets that are **READY TO REVIEW**. Don't review a set while some
of it is still being drawn. For each one that's ready:

1. `node tools/art-queue.cjs sheet <id>` puts the set on one page. Open it with Read and look at the set **as a
   set**: one hand, one look, the same weight of line and black, and each character the same person throughout.
2. `node tools/art-queue.cjs status <id>` lists each picture with its prompt and notes. Open every new one full
   size and compare it to the text. It fails if it contradicts the text or misses the point of
   the scene, or has lettering, colour, or mangled people or animals.
3. Then decide:
   - **The set is good.** `ok <id> --all`, then `accept <id> --to <the story's checkout>`. That copies the pictures
     over, approves them there, and takes the story off the list. Commit and push the story branch first,
     then the queue.
   - **Mostly good.** `ok` the good ones. For each of the others, `redo <id> <name> "<what's wrong>" "<new prompt>"`.
     Write the new prompt to match the pictures you've kept, as well as the text: say what those have in
     common. After three tries, choose the best with `pick <id> <name> <try>` if it doesn't contradict the text,
     or change the scene to something the model can draw.
   - **None, or nearly none, are good** (fewer than about a quarter). More of the same won't fix it. Work
     out why, and change the approach: a simpler or different style, `--model sdxl`, fewer people in a scene, one
     repeated kind of picture (objects, places, silhouettes) that the model does well. Rewrite the prompts to suit
     with `redo`, then `rethink <id> "<why, and what changes>" [--style "..."] [--model sdxl]`. Only three trial
     pictures are drawn next. If those work, `go <id>` asks for the rest; if not, rethink again. After two failed
     rethinks, stop asking the model: say so in your final summary, with your best suggestion.

## Publish

Only when `status` says READY.

1. On the story branch, merge `origin/main` and run `node tools/check-stories.js` and `status` again.
2. `node tools/draft.js publish <id>`. It refuses if anything is unfinished.
3. `node tools/check-stories.js`: every story must pass, the new one included. Commit and push the branch.
4. Put it on `main` as one commit:
   ```bash
   git checkout main && git pull --ff-only
   git merge --squash claude/story-<id>
   git diff --cached --stat     # this story's files, stories/index.json, characters, art, README, ideas
   git commit -m "Add <title>"
   git push origin main
   ```
   If the push is rejected, run `git reset --hard origin/main` on `main`, merge main into the story
   branch, and start again from step 3.
5. After two or three minutes, confirm it's live:
   `curl -s https://make-your-way.ryangano.com/stories/index.json` should list the new id.
   Leave the story's branch on GitHub: cloud runs aren't allowed to delete branches.
6. Time left, and room for another (see Rules)? Start the next story.

## End of a run

If you get the chance, finish with a short summary: which story, what this run did, what `status` says
is left, and anything that needs a person.
