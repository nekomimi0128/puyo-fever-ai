(function (Scratch) {
'use strict';
/*
 * v12b-GPT: v12-GPT + opponent 1P-format board/queue prediction and
 * two-stage move fallbacks.
 * - Read opponent board as the same 160-character currentboard format as 1P
 *   (legacy clouddata / 144-character opponent segments remain supported).
 * - Read opponent current/next/next-next tsumo using the normal queue format.
 * - Shallow-search up to three opponent pieces for reachable fire threats.
 * - Recover from empty root generation and invalid/empty final ranking with
 *   independent legal-placement fallback paths.
 * v12-GPT: v11i-GPT + priority ojama digging, Fever success-fire NG,
 * safe weak-ojama absorption, and 15-chain-seed emergency relief.
 * - Single-chain digs that erase landed ojama receive a height-sensitive bonus.
 * - If a live one-move Fever success exists, sub-requirement fire roots are NG.
 * - Successful Fever fires are terminal at every seed level; build lines may
 *   still continue until they actually fire.
 * - Small, safely receivable Fever-field warnings are positively valued.
 * - At a dangerous 15-chain seed, search tracks moves since the last fire;
 *   delayed relief fires are rewarded and continued non-firing is penalised.
 * v11i-GPT: physical incoming-ojama simulation and hard NG filtering.
 * - Every root move now applies the actual residual incoming ojama after its
 *   own fire; a clear that only partially offsets the warning receives the
 *   remainder on the post-clear board. One falling batch is capped at 30.
 * - An incoming drop that leaves either choke cell (3,12)/(4,12) occupied
 *   is a hard NG candidate, filtered before beam search. If every root is
 *   hard NG, retain only the least-dangerous emergency choice rather than
 *   stopping or silently restoring every forbidden option.
 * - Normal-mode Fever gauge gain follows Muse v11f's per-chain-step warning
 *   test: a step earns +1 only while warning remains before that step.
 * - Preserve the v11h build-vs-fire NG rule and dekapuyo (x,d) output.
 * v11h-GPT: v11g-GPT base; NG move-point filtering + dekapuyo (x,d) rotation-count output.
 * v11e-GPT (provisional merge): GPT v11d search/evaluation core retained;
 * Muse v11e field-based discF + mainline floor and engine-faithful axis
 * 3/4 coordinate definitions adopted. GPT v11d central-column row-11
 * placement guard is deliberately retained. GPT hot-path optimizations
 * (resolve, potential1, tail/structure evaluation) remain unchanged.
 */
/*
 * v11d-GPT: central-column death-row placement guard.
 * - Columns 3/4 may rest only through row 11; placing any puyo in row 12
 *   is rejected before chain resolution, even if that puyo could clear.
 * - Other columns retain the existing row-12 placement limit.
 * - The shared humanReachable() check applies to root, beam, EV-extension,
 *   and fallback placements. Post-resolution isDead() remains as a safeguard.
 * - Preserves the prior fire-discipline behavior and engine axis 3/4 support.
 */
/*
 * GPT-v11.1 fire-discipline correction (carried forward):
 * - Normal play keeps full voluntary-fire discipline; height-based
 *   relaxation must not leak into the normal-board evaluator.
 * - Fever play relaxes sub-requirement fire penalties from the actual
 *   choke-column height (columns 3/4), where stacking can cause death.
 */
/*
 * v10m structural-evaluation revision: replace Map/Set-based tail-link
 * analysis with compact support-graph accounting; score bridges and
 * supported upper groups by real vertical support/load contacts and
 * multi-column stability. Search budget and move-generation rules are
 * intentionally unchanged.
 */
/*
 * Puyo Puyo Fever 1P AI v10m — TurboWarp custom extension.
 * (Extension id / block interface intentionally unchanged from v4 —
 * the Scratch bridge references them. v6 = v5's internal changes —
 * ama-transfer items 1–3 plus a plan-scoped eval cache — with the
 * operative search budget merged from the v4w experiment: work
 * units, not wall clock. See the work-unit budget block below.)
 * v7 = v6 + ONE change (fix 1 from the seed-635199033 diagnosis):
 * death terminal propagation. The beam no longer expands states
 * whose board isDead (dead boards are terminal), and a root whose
 * resulting board isDead is pinned to DEATH_VALUE — never updated
 * by descendant values. Pre-fix, a dead root's descendants could
 * "resurrect" (a deeper clear reopens the choke cell) and that
 * impossible line's value won the cross-depth fallback comparison
 * over a live firing root. Shipped default budget: 450k work
 * units (PLAN_BUDGET_MS 187.5). Nothing else differs from v6.
 *  1. Remain-structure + trigger-room (get_chi) terms reusing
 *     potential1's best-trigger resolve (ama §3.6).
 *  2. potential2: bounded multi-drop quiescence — completes an
 *     existing 2/3-group with at most 2 dropped puyos, key puyos
 *     charged (ama §3.1). TUNE-gated (TUNE.pot2); default set by A/B.
 *  3. Expected-value root selection over futures sampled from the
 *     visible queue's own shapes/colours (the character's tsuno
 *     distribution as realised in this match), top roots only
 *     (ama §3.2, reduced form). TUNE-gated (TUNE.ev); default set
 *     by A/B / budget measurement.
 * v9 = v8 + waste-fire discipline (Hakuho live verdict 2026-12-11:
 * too many wasteful clears). In a quiet position (no warning ojama
 * incoming, not fever) firing 1-2 chains earns an explicit penalty
 * on top of the existing shaping, in both the beam (fireGeneric)
 * and the root value. Exempt: all-clear / near-all-clear fires,
 * fires that erase ojama (digging out), and emergency fires when
 * the choke columns are already high. Offset fires are exempt by
 * construction (quiet means nothing incoming). Fever seed fires
 * are untouched. A finishing 2-chain against a dying opponent
 * cannot be judged: the bridge does not pass the opponent board.
 * Fever's own verified score/bonus/rate tables are untouched.
 * v10 = v9 + opponent-board evaluation (Hakuho 2026-12-11: solo
 * modes must not evaluate the opponent; two-player mode only).
 * The bridge now also passes OS_2p_clouddata (OPPBOARD) and
 * PUYO_GAMEMODE (GAMEMODE). Opponent evaluation is active only
 * when GAMEMODE is exactly 'vs'; every other mode keeps v9
 * behaviour bit-for-bit. Uses: a dying opponent exempts 1-2
 * chain finishing fires from the waste penalty and earns a kill
 * bonus at the root; an opponent holding a big chain potential
 * slightly rewards early harassment fires. Opponent board format
 * (Hakuho): clouddata chars 109-252, 144 chars, 2 chars per cell
 * (colour + connection), 6 cols x 12 rows, row-major from the
 * bottom-left (matches the opponent-board drawing blocks).
 * Colour 0 empty, 1-5 colour puyo, >=6 ojama.
 * v10b = v10 lightened + two Hakuho directives (2026-12-11):
 * thinking time was too long; against a dying opponent aim for a
 * 2-chain same-colour double erase as the finisher; avoid torn
 * (chigiri) placements because they land slowly. Lightening, same
 * evaluation otherwise: root potential of the current board is
 * computed once per plan instead of once per root; opponent
 * evaluation is cached across plan calls while the opponent board
 * is unchanged and its potential scan stops at the threat
 * threshold (pot >= 8 is all the root logic reads); heightsOf
 * scans top-down; board signatures use fromCharCode.apply.
 * Default budget 450k -> 360k work units (PLAN_BUDGET_MS
 * 187.5 -> 150),
 * wall-clock runaway guard 500 -> 400 ms.
 * v10d (Hakuho live verdict on v10c, 2026-12-11): fires were
 * mostly 4-8 chains, none >= 10; a 1-chain is only acceptable as
 * digging (ojama erase / choke-column relief / composite
 * emergency), never merely because it was the best-looking move.
 * Waste penalties for quiet 1/2-chain fires are roughly doubled,
 * choke relief counts as digging, and the quiet fire target
 * rises 10 -> 11 with stronger shaping in root and beam, so
 * mid chains are held and built instead of fired early. Fever:
 * low seeds were fired at requirement instead of extended —
 * over-requirement chains now earn an extension bonus (stronger
 * at low req) in root and beam instead of the old over-fire
 * penalty, beam fever success is valued comparably to root
 * success so a build-then-extend line can beat firing now, and
 * firing well below the board potential / below a reachable
 * extension while fever time remains is penalised.
 * v10g (Hakuho 2026-12-12): chain value above firepower value.
 * Fire value was chains^2*60 + capped gen*5; in tokoton the
 * firepower term (and margin logic generally) must not make a
 * short chain look worth firing. Chain term rises to chains^2*100
 * and the gen/firepower term only counts when it can actually
 * hurt the opponent: incoming ojama to offset, or an opponent
 * who is dying / threatening (vs mode). Quiet solo fires are
 * valued by chains alone. Fever fire terminalisation now only
 * applies to seeds of 9+ chains (Hakuho 2026-12-12): low seeds
 * keep searching for extension lines past a fireable move.
 * v10h (Hakuho live verdict on v10g, 2026-12-12): after one big
 * chain the AI fires 1-2 chains and caps at 6-7 — the second
 * chain is not built; a 5-chain fever seed is not extended to
 * 8-9 either. Causes found in code: (1) beam selection was pure
 * rank order, so descendants of an already-fired root (acc carries
 * the whole fire value) filled all 90 beam slots and build lines
 * — second-chain construction, fever extension — were pruned
 * before they could fire. Beam selection now caps states per
 * root, preserving line diversity. (2) The remain-field tail
 * value (the second chain's seed) was weighted 0.25 of its
 * already-small scale; it now counts in full. (3) A 1-chain
 * leaving <=6 cells was waste-exempt as near-all-clear cleanup,
 * so post-big-fire remains were tidied away instead of built on;
 * the exemption now needs >=2 chains (actual all-clear still
 * exempt). (4) Fever low-seed extension bonus/hold discount
 * raised (target: 5-seed extended to 8-9).
 * v10i (Hakuho 2026-12-12): a visible 5-chain was fired as if
 * optimal although the quiet arithmetic is negative. Instrumented
 * self-play (elapsed=400, 3 games): 68/78 mid-chain (3-7) fires
 * were at spawnH >= 8, where the root target dropped to pot and
 * the penalty scaled by 0.15, so firing at pot was penalty-free.
 * Root discipline now keeps target 11 with a height-graded factor
 * (1 / 0.5 / 0.3 / 0.15 at spawnH <8 / 8 / 9 / 10+) and gains the
 * beam's mid-chain term; beam exemption unchanged (v10d survival).
 * Also adds a debug breakdown: last plan's evaluation lines via
 * the 'debugline' reporter into a TurboWarp list (AIデバッグ);
 * plan's "x,d" return is unchanged.
 * v10l (ChatGPT optimization pass): remove per-chain Set allocations from
 * resolve() and per-trigger Set allocations from potential1(). These are
 * hot paths called repeatedly by beam evaluation. Group membership is
 * disjoint, so erase cells can be processed directly; ojama neighbours
 * are deduplicated with a fixed-size marker array. Search scoring, caps,
 * work-unit budget, tsumo handling, and extension interface are unchanged.
 * v10j (Hakuho real-device debug log 2026-12-12, v10i, max 8):
 * pot stagnated at 5-7 while spawnH climbed to 8-11, then forced
 * fires/digs. All-clear aim is explicitly kept (Hakuho: firing a
 * 5-chain for all-clear approach is fine). Cause in eval: pot
 * convex only above 7 (120) so extending pot 5->8 was worth little
 * more than vc/group shaping, and height penalties were trivial
 * (choke >8: -16/step) so tall low-pot boards were not priced.
 * Changes: pot convex starts above 5 at 160 (pot8 +1440, pot10
 * +4000), and a height-vs-pot deficit penalty prices spawnH>=8
 * boards whose pot lags height by >2. Main-line 7-9 chain fires
 * keep a discipline floor when tall and no longer get the
 * emergency bonus (digs <7 and >=10 keep it). Danger is no longer
 * spawnH alone (Hakuho hypothesis): dangerOf uses all column
 * heights — safe tall boards (avg<=6.5, >=3 low columns) keep
 * full pot value and spawnH8-level discipline; only crowded tall
 * boards (avg>=7 or <=1 low column, or spawnH>=12) are dangerous.
 * Debug list unchanged.
 * v10k (Hakuho 2026-12-12): choke-column evaluation only in fever.
 * Normal play no longer relaxes discipline / grants emergency bonus /
 * prices danger from columns 3-4 alone (pro play-learning: choke 8-9
 * is the normal height of a big build); normal danger, discipline
 * factor, absorb cap and dig exemption use the whole column-height
 * distribution (average, low-column count, max). Fever board eval
 * keeps the choke-column terms exactly. Also chain-tail rework:
 * tail links are weighted by support-group size and stacking depth
 * (a staircase of supported groups is a real tail extension, flat
 * piles are not), potential1 breaks chain ties by remainTail, and
 * remainTail/chi weights rise. All-clear aim unchanged.
 * Big-chain structure (Hakuho's four elements): foundation =
 * gtrScore (existing), chain tail = tailLinkValue (above),
 * turnaround + upper/sandwich = structureValue (new): a bridging
 * middle layer carrying the chain from foundation level upward
 * (compact multi-contact bridges score more), and groups sandwiched
 * between different colours / supported second-floor groups.
 * Absorb/counter balance (Hakuho 2026-12-11): when the opponent
 * holds a big chain potential (threat), prefer offset/counter
 * fires and only absorb within a safely non-lethal range — the
 * absorb gate tightens (spawn height and cap fraction) and the
 * absorb bonus halves, while offset and harassment bonuses rise.
 * v10f (Hakuho live verdict on v10d/v10e, 2026-12-12): tokoton
 * (no warnings) still averaged 5-7 chains with none >= 8, and
 * fever seeds were not extended. Two causes found in code:
 * (1) Fire value included gen*5 with gen = score/rate; the rate
 * falls 120 -> 1 as a match runs long, so late in a tokoton run
 * any mid-chain fire's gen term exploded and swamped the fixed
 * quiet-shaping penalties (bench never saw it: elapsed pinned 0,
 * rate 120). Gen-derived value terms are now capped, so the
 * discipline scale is rate-invariant. (2) Fever-fired terminal
 * states were still expanded in the main beam (only extendLine
 * skipped them), so firing a seed immediately kept accruing
 * invented post-fire value and no build-then-extend line could
 * beat it. Terminal states are now carried through the beam
 * unexpanded. The fever hold discount also no longer requires
 * potential1 to already exceed the fire (a seed board's potential
 * is normally exactly req, so the old gate almost never fired).
 *
 * All heavy work (engine-faithful simulation + beam search + evaluation)
 * lives here in JavaScript. The Scratch side is a thin bridge in the AI
 * sprite: once per tsuno it serializes the game state into the `plan`
 * reporter and writes the returned "x,d" into A2_最良x / A2_最良d.
 *
 * Engine model (derived from the simulator's own blocks / audit):
 *  - Board: 160 cells, index = y*8 + x (y 0..19 bottom-up, x 0..7).
 *    x=0 and x=7 are walls (1), row y=0 is the floor (1).
 *    Playable: x 1..6, y 1..19. Values: 0 empty, 2..5 colors, 7 ojama.
 *  - Choke cells: (3,12) and (4,12) — board indices 99 and 100.
 *  - Tsuno: 4-char code (digits are cell colors, 0 = no cell) + axis
 *    ('1','2','t','n'); placement = axis column px (1..6) + rotation d (0..3),
 *    resolved through the engine's 2x2 shape table (SHAPES below).
 *  - Chain resolution: groups of >=4 same color (4-connected) clear;
 *    adjacent ojama are swept. Score per step =
 *      10 * erased * max(1, chainBonus[step] + sum(groupBonus) + colorBonus)
 *    Generated ojama = floor(score / rate).
 *  - Fever: gauge +1 per chain step while warnings remain, 7 = entry;
 *    seed success at >= required chains (or all-clear); time gain while in
 *    fever is chain-proportional: clamp(chains-2,0,15)/13*6.5 (+5 all-clear).
 */

// ---------------------------------------------------------------- constants
const OJAMA = 7;
const DEATH_IDX_A = 12 * 8 + 3; // (col 3, row 12)
const DEATH_IDX_B = 12 * 8 + 4; // (col 4, row 12)

// Group-size bonus, indexed by group size (engine list, 1-based item = size,
// clamped to the last entry). size 4 -> 0, 5 -> 2, 6 -> 3, 7 -> 4, 8 -> 5,
// 9 -> 6, 10 -> 7, >=11 -> 10.
const GROUP_BONUS_LIST = [0, 0, 0, 0, 2, 3, 4, 5, 6, 7, 10, 10, 10, 10, 10, 10, 10, 10, 10];
function groupBonus(size) {
  const s = Math.min(size, GROUP_BONUS_LIST.length);
  return GROUP_BONUS_LIST[s - 1];
}
// Color-count bonus, indexed by number of colors cleared in the step.
const COLOR_BONUS_LIST = [0, 3, 6, 12, 24];
function colorBonus(nColors) {
  if (nColors < 1) return 0;
  return COLOR_BONUS_LIST[Math.min(nColors, COLOR_BONUS_LIST.length) - 1];
}

// Shape table: SHAPES[axisIndex][d] = [[dx,dy] x4] for code digits k=1..4.
// Existing internal indices for 1/2/t/n are kept stable; engine types 3/4
// are appended so all six engine axis types can be parsed without changing
// any previously supported shape.
const SHAPES = [
  // axis '1'
  [
    [[0, 0], [0, 1], [1, 0], [1, 1]],
    [[0, 0], [1, 0], [0, -1], [1, -1]],
    [[0, 0], [0, -1], [-1, 0], [-1, -1]],
    [[0, 0], [-1, 0], [0, 1], [-1, 1]],
  ],
  // axis '2'
  [
    [[0, 1], [0, 0], [1, 1], [1, 0]],
    [[1, 0], [0, 0], [1, -1], [0, -1]],
    [[0, -1], [0, 0], [-1, -1], [-1, 0]],
    [[-1, 0], [0, 0], [-1, 1], [0, 1]],
  ],
  // axis 't' (2x2 rotation-axis-free special piece)
  [
    [[0, 0], [0, 1], [1, 0], [1, 1]],
    [[1, 1], [0, 1], [1, 0], [0, 0]],
    [[1, 0], [1, 1], [0, 0], [0, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1]],
  ],
  // axis 'n' (no rotation — dekapuyo)
  [
    [[0, 0], [0, 1], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [1, 0], [1, 1]],
  ],
  // axis '3' (pivot = cell 3 at puyo_x+1; d=1 overlaps, engine quirk)
  [
    [[2, -1], [2, 0], [1, 0], [1, -1]],
    [[1, -1], [1, -1], [1, 0], [1, 0]],
    [[0, 1], [0, 0], [1, 0], [1, 1]],
    [[2, 1], [1, 1], [1, 0], [2, 0]],
  ],
  // axis '4' (pivot = cell 4 at puyo_x+1; d=1 overlaps, engine quirk)
  [
    [[2, -1], [2, 0], [1, -1], [1, 0]],
    [[1, -1], [1, -1], [1, 0], [1, 0]],
    [[0, 1], [0, 0], [1, 1], [1, 0]],
    [[2, 1], [1, 1], [2, 0], [1, 0]],
  ],
];
const AXIS_INDEX = { '1': 0, '2': 1, 't': 2, 'n': 3, '3': 4, '4': 5 };

// Search tuning.
const PLAN_BUDGET_MS = 187.5;    // reference budget (ms) the work budget is calibrated from; 187.5 * 2400 = 450,000 units (v10d: the v10b cut to 360k measurably cost chains/survival in same-seed bench — max 10/9/5, 869 moves vs 12/9/12, 1162 moves at 450k — so the budget cut is reverted; memoisation/cache lightening stays)
const BEAM_WIDTH = 90;           // beam width per depth
const MAX_PIECES = 8;            // current + up to 7 from the queue
const DEATH_VALUE = -1000000;
// Optional experiment overrides (used by the Node tuning harness only;
// absent in TurboWarp, where the defaults apply).
const TUNE = (typeof globalThis !== 'undefined' && globalThis.__PUYO_TUNE) || {};

// ------------------------------------------------------- work-unit budget
// Merged from ai_ext_v4w.js: the search budget is counted in WORK
// UNITS, not wall-clock milliseconds. The wall-clock variant (v4/v5)
// sets a Date.now() deadline; under CPU contention (a browser tab
// during an online match, a loaded VM) the process is descheduled
// while the clock keeps running, so the deadline burned budget the
// search never got to spend and strength collapsed (paired 100-game
// held-out: >=10 chains 53 -> 20). Counting work instead makes the
// amount of search — and therefore the strength — independent of
// scheduling load. A generous wall-clock cap remains purely as a
// runaway guard.
// Units are charged for every high-variance operation, all drawn
// from the one plan-wide pool (WORK_LEFT):
//   - beam / EV-extension node expansion (placement + resolve +
//     fire evaluation): COST_EXPANSION
//   - evalBoardFull computation (cache misses only — a hit reuses an
//     already-paid result): COST_EVAL
//   - potential1 trigger resolve: COST_POT_RESOLVE
//   - potential2 completion resolve: COST_POT2_RESOLVE (pot2 has no
//     pool of its own; its 12-try cap bounds one call to <= 12
//     charges, so the plan total stays bounded by the single budget)
//   - threshold-3 virtual-chain resolve inside evalBoardFull:
//     COST_VC_RESOLVE
// WORK_PER_MS converts the ms-denominated budget (st.budgetMs /
// TUNE.budgetMs / PLAN_BUDGET_MS) into units. Calibration (measured
// on the 170 captured states, bench_work/measure_units.mjs): a full
// unbounded search spends avg ~1.01M units ≈ ~426 CPU-ms, i.e.
// ~2380 units per CPU-ms; descheduling inflates wall time but not
// CPU time, so the CPU-based ratio is load-independent. 2400
// units/ms makes a 125 ms budget ≈ 300k units. The shipped v7
// default is 187.5 ms ≈ 450k units (30-game shuffled bench:
// >=8 chains 29/30, >=10 23/30, avg plan ~158 ms — accepted by
// Hakuho 2026-12-10).
const WORK_PER_MS = 2400;
const WALL_CAP_MS = 400;         // runaway guard only, not the budget
const COST_EXPANSION = 40;
const COST_EVAL = 100;
const COST_POT_RESOLVE = 60;
const COST_POT2_RESOLVE = 60;
const COST_VC_RESOLVE = 40;

// Work units remaining in the planFromState call currently running,
// and its wall-clock runaway guard. potential1 / potential2 /
// evalBoardFull consult WORK_LEFT so a single expensive evaluation
// degrades gracefully near the budget instead of overrunning it:
// out of work, potential1 returns its best-so-far, potential2 keeps
// its best completion, and the threshold-3 virtual-chain resolve is
// skipped. Both are Infinity whenever no search is running (direct
// calls, unit tests) = unchanged behavior.
let WORK_LEFT = Infinity;
let WALL_DEADLINE = Infinity;

// Plan-call-scoped eval cache (ama §3.3, reduced form): board
// signature -> evalBoardFull result. evalBoardFull is the planner's
// most expensive unit and the same board is re-evaluated across
// depths and across the root/beam boundary within one plan call.
// Active only while planFromState runs (null otherwise); the chain
// table is fixed within a call, so cached results stay exact.
let EVAL_CACHE = null;

// v10i debug log (Hakuho request): evaluation breakdown of the most
// recent plan, one short line per entry, read back through the
// 'debugline' reporter into a TurboWarp list. Purely observational:
// nothing in the search reads it, and plan's "x,d" return is unchanged.
let LAST_DEBUG_LINES = [];
function getDebugLines() { return LAST_DEBUG_LINES.slice(); }
function boardSig(b) {
  return String.fromCharCode.apply(null, b);
}

// v5 feature gates. TUNE overrides win; the defaults below are the
// shipped settings, set from shuffled-seed A/B measurements
// (paired 20-game set, seed base 1088124952 — see v5_work/ab_*.log).
const POT2_DEFAULT_ON = true;  // A/B verdict: ON (§3.1: >=10 6->8, max 11->12 over item-1-only)
const EV_DEFAULT_ON = false;   // A/B verdict: harness-only (§3.2: no additive gain over pot2, E ~= C)
function pot2Enabled() { return TUNE.pot2 != null ? !!Number(TUNE.pot2) : POT2_DEFAULT_ON; }
function evEnabled() { return TUNE.ev != null ? !!Number(TUNE.ev) : EV_DEFAULT_ON; }

// ------------------------------------------------------------------ parsing
function parseBoard(str) {
  const raw = String(str == null ? '' : str).replace(/\s+/g, '');
  let digits = '';
  if (raw.length === 160) {
    // Position-preserving: unknown glyphs become empty cells instead of
    // being stripped (stripping would shift every subsequent cell).
    for (let i = 0; i < 160; i++) {
      const ch = raw[i];
      digits += (ch >= '0' && ch <= '7') ? ch : '0';
    }
  } else {
    digits = raw.replace(/[^0-7]/g, '');
    if (digits.length > 160) digits = digits.slice(0, 160);
    // A short string most plausibly lost its top rows; pad them empty
    // rather than failing the whole plan (a failed plan makes the
    // bridge fall back to a constant move).
    if (digits.length >= 96 && digits.length < 160) digits = digits.padEnd(160, '0');
    if (digits.length !== 160) return null;
  }
  const b = new Uint8Array(160);
  for (let i = 0; i < 160; i++) b[i] = digits.charCodeAt(i) - 48;
  return b;
}

function parseInts(str) {
  const m = String(str == null ? '' : str).match(/\d+/g);
  return m ? m.map(Number) : [];
}

// Decode a Charactor_連鎖倍率 entry exactly like the engine's 解凍:
// numbers are the maximal digit runs in order; the table is then padded
// to 124 entries with 699 (normal) or 455 (fever).
function decodeBonus(str, fever) {
  const nums = parseInts(str);
  const pad = fever ? 455 : 699;
  while (nums.length < 124) nums.push(pad);
  return nums;
}

function rateAt(rates, elapsedSec) {
  let idx = Math.ceil((elapsedSec - 192) / 16) + 1;
  if (idx < 1) idx = 1;
  if (idx > 16) idx = 16;
  let r = rates[idx - 1];
  if (r == null || !(r >= 1)) r = 120;
  return r;
}

function parseQueue(str) {
  const out = [];
  const parts = String(str == null ? '' : str).split(';');
  for (const part of parts) {
    const t = part.trim();
    if (!t) continue;
    const kv = t.split(',');
    const code = (kv[0] || '').replace(/[^0-9]/g, '');
    const axis = (kv[1] || '1').trim().toLowerCase();
    if (code.length === 4 && AXIS_INDEX[axis] !== undefined) {
      // Optional third field is the starting currentboard color (2..5)
      // for a big puyo: "1111,n,3". Existing "code,axis" queues remain
      // valid; the game's 1111/n default starts at color 2.
      const rawColor = Number(kv[2]);
      const initialColor = axis === 'n'
        ? (Number.isInteger(rawColor) && rawColor >= 2 && rawColor <= 5 ? rawColor : 2)
        : null;
      out.push({ code, axis, initialColor });
    }
  }
  return out.slice(0, MAX_PIECES);
}

// ------------------------------------------------------------------- board
function heightsOf(b) {
  const h = new Int32Array(8);
  for (let x = 1; x <= 6; x++) {
    let top = 0;
    for (let y = 19; y >= 1; y--) if (b[y * 8 + x] !== 0) { top = y; break; }
    h[x] = top;
  }
  return h;
}

function isDead(b) {
  return b[DEATH_IDX_A] !== 0 || b[DEATH_IDX_B] !== 0;
}

function gravity(b) {
  for (let x = 1; x <= 6; x++) {
    let write = 1;
    for (let y = 1; y <= 19; y++) {
      const v = b[y * 8 + x];
      if (v !== 0) {
        if (write !== y) {
          b[write * 8 + x] = v;
          b[y * 8 + x] = 0;
        }
        write++;
      }
    }
  }
}

// All same-color connected groups (colors 2..5) with size >= minSize.
// Returns [{color, cells:[idx,...]}].
function findGroups(b, minSize) {
  const seen = new Uint8Array(160);
  const groups = [];
  const stack = [];
  for (let y = 1; y <= 19; y++) {
    for (let x = 1; x <= 6; x++) {
      const idx = y * 8 + x;
      const v = b[idx];
      if (v < 2 || v > 5 || seen[idx]) continue;
      const cells = [];
      stack.length = 0;
      stack.push(idx);
      seen[idx] = 1;
      while (stack.length) {
        const c = stack.pop();
        cells.push(c);
        const cx = c & 7;
        const cy = (c >> 3);
        if (cx > 1 && b[c - 1] === v && !seen[c - 1]) { seen[c - 1] = 1; stack.push(c - 1); }
        if (cx < 6 && b[c + 1] === v && !seen[c + 1]) { seen[c + 1] = 1; stack.push(c + 1); }
        if (cy > 1 && b[c - 8] === v && !seen[c - 8]) { seen[c - 8] = 1; stack.push(c - 8); }
        if (cy < 19 && b[c + 8] === v && !seen[c + 8]) { seen[c + 8] = 1; stack.push(c + 8); }
      }
      if (cells.length >= minSize) groups.push({ color: v, cells });
      else {
        // mark visited anyway (already done via seen)
      }
    }
  }
  return groups;
}

// Full chain resolution. minGroup is 4 in real play; 3 for potential eval.
// Returns {board, chains, score, erasedOjama, allClear, steps:[{erased,score}]}.
function resolve(boardIn, chainTable, minGroup) {
  const b = boardIn.slice();
  let chains = 0;
  let score = 0;
  let erasedOjama = 0;
  const steps = [];
  while (true) {
    const groups = findGroups(b, minGroup);
    if (groups.length === 0) break;
    chains++;
    let erased = 0;
    let gBonus = 0;
    let colorMask = 0;
    // findGroups() returns disjoint connected components, so no Set is
    // needed to deduplicate the puyos being erased.
    const eraseCells = [];
    for (const g of groups) {
      erased += g.cells.length;
      gBonus += groupBonus(g.cells.length);
      colorMask |= 1 << g.color;
      for (const c of g.cells) eraseCells.push(c);
    }
    // There are only four puyo colours (2..5).
    let colorCount = 0;
    for (let bits = colorMask; bits; bits &= bits - 1) colorCount++;
    let mult = chainTable[Math.min(chains, chainTable.length) - 1] + gBonus + colorBonus(colorCount);
    if (mult < 1) mult = 1;
    const stepScore = 10 * erased * mult;
    score += stepScore;
    steps.push({ erased, score: stepScore, groups: groups.length, colors: colorCount });
    // Mark adjacent ojama in a fixed-size array to avoid allocating a Set
    // on every chain step. Each cell is visited at most once here.
    const ojMark = new Uint8Array(160);
    const ojCells = [];
    for (const c of eraseCells) {
      const cx = c & 7;
      const cy = c >> 3;
      let n;
      if (cx > 1 && b[(n = c - 1)] === OJAMA && !ojMark[n]) { ojMark[n] = 1; ojCells.push(n); }
      if (cx < 6 && b[(n = c + 1)] === OJAMA && !ojMark[n]) { ojMark[n] = 1; ojCells.push(n); }
      if (cy > 1 && b[(n = c - 8)] === OJAMA && !ojMark[n]) { ojMark[n] = 1; ojCells.push(n); }
      if (cy < 19 && b[(n = c + 8)] === OJAMA && !ojMark[n]) { ojMark[n] = 1; ojCells.push(n); }
    }
    erasedOjama += ojCells.length;
    for (const c of eraseCells) b[c] = 0;
    for (const c of ojCells) b[c] = 0;
    gravity(b);
  }
  let allClear = true;
  for (let y = 1; y <= 19 && allClear; y++) {
    for (let x = 1; x <= 6; x++) {
      if (b[y * 8 + x] !== 0) { allClear = false; break; }
    }
  }
  let erasedTotal = 0;
  for (const s of steps) erasedTotal += s.erased;
  return { board: b, chains, score, erasedOjama, allClear, steps, erasedTotal };
}

// Big-puyo color advances once for EVERY rotation key, regardless of
// whether that key rotates clockwise or counterclockwise. For axis n, d in
// the public (x,d) output is therefore the rotation-key count (0..3), not a
// geometric orientation. SHAPES[n] is invariant across d; color changes.
function bigPuyoColor(initialColor, rotations) {
  const start = Number(initialColor);
  const base = Number.isInteger(start) && start >= 2 && start <= 5 ? start : 2;
  const steps = ((Math.trunc(Number(rotations) || 0) % 4) + 4) % 4;
  return 2 + ((base - 2 + steps) % 4);
}

// Cells a tsuno would occupy (before gravity), or null if any cell would
// leave the playable columns. Each cell: {col, dy, color}.
function pieceCells(code, axis, px, d, initialColor) {
  const ai = AXIS_INDEX[axis];
  if (ai === undefined) return null;
  const shape = SHAPES[ai][d & 3];
  const isBigPuyo = axis === 'n' && code === '1111';
  const bigColor = isBigPuyo ? bigPuyoColor(initialColor, d) : null;
  const cells = [];
  for (let k = 0; k < 4; k++) {
    const digit = code.charCodeAt(k) - 48;
    if (!(digit > 0)) continue;
    const col = px + shape[k][0];
    if (col < 1 || col > 6) return null;
    cells.push({ col, dy: shape[k][1], color: isBigPuyo ? bigColor : digit });
  }
  if (cells.length === 0) return null;
  return cells;
}

// Apply placement cells to a board copy; null if a cell would exceed row 19.
function applyCells(board, cells, preH) {
  const h = preH || heightsOf(board);
  const byCol = new Map();
  for (const c of cells) {
    if (!byCol.has(c.col)) byCol.set(c.col, []);
    byCol.get(c.col).push(c);
  }
  const nb = board.slice();
  for (const [col, list] of byCol) {
    list.sort((a, z) => a.dy - z.dy);
    let y = h[col];
    for (const c of list) {
      y++;
      if (y > 19) return null;
      nb[y * 8 + col] = c.color;
    }
  }
  return nb;
}

// All distinct placements of a piece on a board:
// [{px, d, cells, placed}] with duplicate landed boards removed.
// Dedup runs AFTER the reachability check and keys on the landed
// cells (column, rank within the column, colour) — the dy offsets
// themselves do not matter, since applyCells stacks cells
// consecutively. Keying on dy instead returned the same landed
// board twice for 3-same pieces (wasted search budget), and dedup
// before reachability dropped legal same-colour-pair moves whose
// first-found (px, d) snagged while another (px, d) landing on the
// same cells was reachable (special-tsuno audit, 2026-12-10).
function placements(board, piece) {
  const out = [];
  const seen = new Set();
  const h = heightsOf(board);
  for (let px = 1; px <= 6; px++) {
    for (let d = 0; d < 4; d++) {
      const cells = pieceCells(piece.code, piece.axis, px, d, piece.initialColor);
      if (!cells) continue;
      const placed = applyCells(board, cells, h);
      if (!placed) continue;
      if (!humanReachable(board, cells, px, h)) continue;
      const byCol = new Map();
      for (const c of cells) {
        if (!byCol.has(c.col)) byCol.set(c.col, []);
        byCol.get(c.col).push(c);
      }
      const parts = [];
      for (const [col, list] of byCol) {
        list.sort((a, z) => a.dy - z.dy);
        for (let i = 0; i < list.length; i++) parts.push(col + ':' + i + ':' + list[i].color);
      }
      const sig = parts.sort().join('|');
      if (seen.has(sig)) continue;
      seen.add(sig);
      // Torn (chigiri) amount: how far the piece's parts separate
      // vertically when landing. For each occupied column the rigid
      // landing base is h[col] + 1 - (lowest dy in that column);
      // if the bases differ across columns the piece tears, and the
      // lower part keeps falling after the upper part rests — slow
      // to place (Hakuho 2026-12-11: avoid torn placements).
      let torn = 0;
      if (byCol.size > 1) {
        let lo = Infinity, hi = -Infinity;
        for (const [col, list] of byCol) {
          let minDy = Infinity;
          for (const c of list) if (c.dy < minDy) minDy = c.dy;
          const base = h[col] + 1 - minDy;
          if (base < lo) lo = base;
          if (base > hi) hi = base;
        }
        torn = hi - lo;
      }
      out.push({ px, d, cells, placed, torn });
    }
  }
  return out;
}

// ------------------------------------------------------- human reachability
// The AI operates the piece the way a human does (Hakuho's rule):
//  1. Nothing may come to rest above row 12. In columns 3/4, row 12 itself
//     is the death row, so those columns are limited to row 11.
//  2. No snagging: the piece spawns with its axis over column 3 and is
//     slid sideways in its final orientation before dropping. While
//     sliding, the piece's lowest cell skims row 13 (the corridor just
//     above the row-12 resting cap), with the rest of the piece stacked
//     above it in shape order. If any column the piece crosses (other
//     than the column a cell finally drops onto) has a stack reaching
//     that cell's transit row, the piece catches on the protrusion and
//     the placement is impossible.
// Both rules apply to the root move and to every future piece in the
// beam: a human has to perform every placement.
const MAX_REST_ROW = 12;
const MAX_REST_ROW_DEATH = 11; // columns 3/4: row 12 is immediate top-out
const TRANSIT_ROW = 13;
const SPAWN_AXIS_COL = 3;

function humanReachable(board, cells, px, preH) {
  const h = preH || heightsOf(board);
  // resting rows, mirroring applyCells' stacking order
  const byCol = new Map();
  for (const c of cells) {
    if (!byCol.has(c.col)) byCol.set(c.col, []);
    byCol.get(c.col).push(c);
  }
  for (const list of byCol.values()) {
    list.sort((a, z) => a.dy - z.dy);
  }
  let minDy = Infinity;
  for (const c of cells) if (c.dy < minDy) minDy = c.dy;
  for (const [col, list] of byCol) {
    let y = h[col];
    const maxRestRow = (col === 3 || col === 4) ? MAX_REST_ROW_DEATH : MAX_REST_ROW;
    for (const c of list) {
      y++;
      if (y > maxRestRow) return false; // rule 1: never place into the death row
    }
  }
  // rule 2: horizontal transit from the spawn position
  for (const c of cells) {
    const startCol = SPAWN_AXIS_COL + (c.col - px);
    const endCol = c.col;
    if (startCol === endCol) continue;
    const transitRow = TRANSIT_ROW + (c.dy - minDy);
    const lo = Math.min(startCol, endCol);
    const hi = Math.max(startCol, endCol);
    for (let col = lo; col <= hi; col++) {
      if (col === endCol || col < 1 || col > 6) continue;
      if (h[col] >= transitRow) return false;
    }
  }
  return true;
}

// Key-input sequence corresponding to the public (px, d) plan. For axis n,
// d is the number of rotation key presses; either direction advances color.
// Key-input sequence the sb3 bridge performs for a planned (px, d):
// ROTATE FIRST at the spawn column, then slide in the final
// orientation, then drop. Order matters at the walls: a 3-puyo
// (axis '2') at d=0 spans px..px+1, so px=6 is unreachable until
// it has rotated to d=2/3 (spanning px-1..px) — sliding first
// hangs forever at px=5 (Hakuho 2026-12-12). Rotation key follows
// the bridge convention: d=1 uses the +1 key once; d=2/3 use the
// -1 key until puyo_d matches. Returns ai_key bit strings.
function keySequence(px, d) {
  const seq = [];
  const dd = ((d % 4) + 4) % 4;
  if (dd === 1) seq.push('00000100');
  else for (let i = 0; i < dd; i++) seq.push('00001000');
  const dx = px - SPAWN_AXIS_COL;
  for (let i = 0; i < Math.abs(dx); i++) seq.push(dx < 0 ? '00010000' : '00100000');
  seq.push('01000000'); // drop
  return seq;
}


// Ojama drop exactly as the engine/AI model: floor(n/6) full rows on every
// column, remainder one each to the tallest columns (ties: lowest column).
function dropOjama(board, n) {
  const b = board.slice();
  // The game drops at most 30 ojama in one batch (five full rows).
  const amount = Math.min(30, Math.max(0, Math.floor(Number(n) || 0)));
  if (!(amount > 0)) return b;
  const h = heightsOf(b);
  const full = Math.floor(amount / 6);
  const rem = amount - full * 6;
  for (let x = 1; x <= 6; x++) {
    for (let i = 0; i < full; i++) {
      if (h[x] < 19) { h[x]++; b[h[x] * 8 + x] = OJAMA; }
    }
  }
  const used = new Set();
  for (let i = 0; i < rem; i++) {
    let best = -1;
    let bestX = 0;
    for (let x = 1; x <= 6; x++) {
      if (used.has(x)) continue;
      if (h[x] > best) { best = h[x]; bestX = x; }
    }
    if (bestX === 0) break;
    used.add(bestX);
    if (h[bestX] < 19) { h[bestX]++; b[h[bestX] * 8 + bestX] = OJAMA; }
  }
  return b;
}

// ------------------------------------------------------------- GTR template
// GTR foundation templates (Hakuho's spec). CANONICAL form (the basic
// form, from Hakuho's in-game example), left side, columns 1-3:
//   y3: A B C     A (fire color): (1,2),(1,3),(2,2) — three connected;
//   y2: A A B       trigger drops A on column 1 (lands at (1,4))
//   y1: B B C     B: (1,1),(2,1),(2,3),(3,2) — after A clears, (2,3)
//                 falls to (2,2) and B completes as (1,1),(2,1),(2,2),
//                 (3,2) for chain 2. The remaining cells (3,1),(3,3)
//                 are WILDCARDS: anything (any color, ojama) may sit
//                 there — with one hard exception: a wildcard holding
//                 a color that completes a group of >= 4 with an
//                 adjacent foundation group (A or B) makes the shape
//                 self-erasing, and it earns no template credit.
// The earlier bare form (A at (1,1),(1,2),(2,1); B at (2,2),(2,3),(3,1);
// trigger at (1,3)) is kept as a lower-weight variant; its filler
// cells (3,2),(3,3) are wildcards under the same rule. Both forms are
// mirrored to the right side. Scoring: per matched core cell (A cells
// weigh most), a completion bonus when the firing core (A+B) is fully
// present, a trigger-ready bonus when the trigger column's height
// equals the template's, minus the wildcard-instability penalty.
const GTR_TEMPLATES = [
  { // canonical, left
    a: [[1, 2], [1, 3], [2, 2]], b: [[1, 1], [2, 1], [2, 3], [3, 2]], wild: [[3, 1], [3, 3]],
    forbidBHard: [[3, 1]], forbidBSoft: [[3, 3]],
    trigCol: 1, trigHeight: 3, scale: 1.0,
  },
  { // canonical, right (mirror)
    a: [[6, 2], [6, 3], [5, 2]], b: [[6, 1], [5, 1], [5, 3], [4, 2]], wild: [[4, 1], [4, 3]],
    forbidBHard: [[4, 1]], forbidBSoft: [[4, 3]],
    trigCol: 6, trigHeight: 3, scale: 1.0,
  },
  { // bare variant, left
    a: [[1, 1], [2, 1], [1, 2]], b: [[3, 1], [2, 2], [2, 3]], wild: [[3, 2], [3, 3]],
    trigCol: 1, trigHeight: 2, scale: 0.65,
  },
  { // bare variant, right (mirror)
    a: [[6, 1], [5, 1], [6, 2]], b: [[4, 1], [5, 2], [5, 3]], wild: [[4, 2], [4, 3]],
    trigCol: 6, trigHeight: 2, scale: 0.65,
  },
];

function gtrScore(board) {
  const h = heightsOf(board);
  let best = 0;
  for (const t of GTR_TEMPLATES) {
    for (let A = 2; A <= 5; A++) {
      let aMatch = 0;
      for (const [x, y] of t.a) if (board[y * 8 + x] === A) aMatch++;
      if (aMatch < 2) continue;
      for (let B = 2; B <= 5; B++) {
        if (B === A) continue;
        let bMatch = 0;
        for (const [x, y] of t.b) if (board[y * 8 + x] === B) bMatch++;
        if (aMatch + bMatch < 4) continue;
        let core = aMatch * 70 + bMatch * 60;
        // The two B-forbidden wildcard slots fail differently (Hakuho):
        //  - (3,1) = B: self-erasure — it completes B's base group to 4
        //    and the foundation erases itself. A stability /
        //    impossibility issue: no credit (hard rule below).
        //  - (3,3) = B: no erasure, but the GTR form can no longer be
        //    maintained — shape integrity breaks. A shape-credit
        //    issue: per-cell credit remains, but the completion and
        //    trigger-ready bonuses are void.
        let shapeBroken = false;
        if (t.forbidBSoft) {
          for (const [x, y] of t.forbidBSoft) {
            if (board[y * 8 + x] === B) { shapeBroken = true; break; }
          }
        }
        if (!shapeBroken) {
          if (aMatch === t.a.length && bMatch === t.b.length) core += 250;
          if (h[t.trigCol] === t.trigHeight) core += 200;
        }
        // Wildcard stability (Hakuho's rule): a wildcard cell may hold
        // anything EXCEPT a color that completes a group of >= 4 with
        // an adjacent foundation group. E.g. in the canonical form the
        // wildcard (3,1) touches B's base (2,1) and (3,2); if (3,1)
        // were B, the connected B group (1,1),(2,1),(3,1),(3,2) would
        // reach 4 and the foundation would erase itself — such a shape
        // is not a stable GTR and earns NO credit for this assignment.
        // (In real play the state cannot even persist: the group would
        // already have cleared.) The check is the true connected
        // component of the wildcard cell's color on the actual board.
        let unstable = false;
        // Explicit hard forbidden (Hakuho): the canonical (3,1) slot
        // with B — self-erasure, encoded explicitly, not just via the
        // generic connectivity check below.
        if (t.forbidBHard) {
          for (const [x, y] of t.forbidBHard) {
            if (board[y * 8 + x] === B) { unstable = true; break; }
          }
        }
        for (const [x, y] of t.wild) {
          if (unstable) break;
          const v = board[y * 8 + x];
          if (v !== A && v !== B) continue;
          const cells = v === A ? t.a : t.b;
          const templ = new Set(cells.map(([cx, cy]) => cy * 8 + cx));
          // flood the connected component of color v through this cell
          const start = y * 8 + x;
          const seenW = new Set([start]);
          const stackW = [start];
          let touchesFoundation = false;
          while (stackW.length) {
            const c = stackW.pop();
            if (templ.has(c)) touchesFoundation = true;
            const cx = c & 7;
            const cy = c >> 3;
            const nbs = [c - 1, c + 1, c - 8, c + 8];
            for (const n of nbs) {
              if (n < 8 || n >= 160 || seenW.has(n)) continue;
              const nx = n & 7;
              if (nx < 1 || nx > 6) continue;
              if (board[n] !== v) continue;
              seenW.add(n);
              stackW.push(n);
            }
          }
          if (touchesFoundation && seenW.size >= 4) { unstable = true; break; }
        }
        if (unstable) continue;
        const s = core * t.scale;
        if (s > best) best = s;
      }
    }
  }
  return best;
}

// --------------------------------------------------------------- evaluation
function virtualChains(board, chainTable) {
  return resolve(board, chainTable, 3).chains;
}

// Chain-tail link value of a board, on the same scale as evalBoardFull's
// tail term: a group of size 2-3 resting directly on a different group is
// a cascade link (full credit for a 3-group, partial for a 2-group).
// Used by evalBoardFull (current board) and by the ama §3.6 remain term
// (the board a trigger leaves behind).
function tailLinkValue(board, groupsIn) {
  const groups = groupsIn || findGroups(board, 2);
  const count = groups.length;
  const cellGroup = new Int16Array(160);
  cellGroup.fill(-1);
  for (let gi = 0; gi < count; gi++) {
    const cells = groups[gi].cells;
    for (let j = 0; j < cells.length; j++) cellGroup[cells[j]] = gi;
  }

  // A stable board can contain many small components. Keep the support
  // graph in compact arrays instead of allocating a Map and a Set for
  // every component. An edge upper -> lower exists only at a real
  // vertical contact, i.e. where gravity can create a cascade after the
  // lower component disappears.
  const supportContacts = new Uint8Array(count);
  const w3 = TUNE.tailW != null ? TUNE.tailW : 180;
  const w2 = TUNE.tail2W != null ? TUNE.tail2W : 70;
  let value = 0;

  for (let gi = 0; gi < count; gi++) {
    const g = groups[gi];
    const size = g.cells.length;
    if (size < 2 || size > 3) continue;
    let bestFactor = 0;
    let contacts = 0;
    let columns = 0;
    for (let j = 0; j < g.cells.length; j++) {
      const c = g.cells[j];
      if ((c >> 3) <= 1) continue;
      const below = cellGroup[c - 8];
      if (below < 0 || below === gi) continue;
      const supportSize = groups[below].cells.length;
      // A 3-group is one matching puyo from clearing. A 2-group is a
      // weaker latent support; >=4 should not normally persist, but is
      // retained as a strong support for malformed/intermediate boards.
      const factor = supportSize === 3 ? 1 : supportSize >= 4 ? 0.8 : 0.48;
      if (factor > bestFactor) bestFactor = factor;
      contacts++;
      const colBit = 1 << (c & 7);
      if (!(columns & colBit)) columns |= colBit;
    }
    if (!contacts) continue;
    let columnCount = 0;
    for (let bits = columns; bits; bits &= bits - 1) columnCount++;
    const base = size === 3 ? w3 : w2;
    // Multi-column support is more reliable than a single corner touch:
    // it is less likely to be an accidental pile and more likely to
    // produce a useful drop when the lower group clears.
    const contactBonus = 1 + 0.10 * Math.min(2, contacts - 1)
      + 0.12 * Math.min(2, columnCount - 1);
    value += base * bestFactor * contactBonus;
    supportContacts[gi] = contacts;
  }

  // Reward a short, connected cascade staircase. Depth is computed
  // lazily; a visiting marker prevents cycles in interlocked layouts.
  const depthMemo = new Int8Array(count);
  depthMemo.fill(-1);
  const visiting = new Uint8Array(count);
  function depthOf(gi) {
    if (depthMemo[gi] >= 0) return depthMemo[gi];
    if (visiting[gi]) return 0;
    visiting[gi] = 1;
    let best = 0;
    const cells = groups[gi].cells;
    for (let j = 0; j < cells.length; j++) {
      const c = cells[j];
      if ((c >> 3) <= 1) continue;
      const below = cellGroup[c - 8];
      if (below < 0 || below === gi) continue;
      const n = groups[below].cells.length;
      if (n >= 2 && n <= 3) {
        const d = depthOf(below) + 1;
        if (d > best) best = d;
      } else if (best < 1) best = 1;
    }
    visiting[gi] = 0;
    depthMemo[gi] = best;
    return best;
  }
  for (let gi = 0; gi < count; gi++) {
    const size = groups[gi].cells.length;
    if (size < 2 || size > 3 || !supportContacts[gi]) continue;
    const d = depthOf(gi);
    if (d >= 2) value += (size === 3 ? 75 : 28) * (d - 1) * (d - 1);
  }
  return Math.min(value, TUNE.tailCap != null ? TUNE.tailCap : 1600);
}

// Structure score for large-chain construction. Unlike a raw count of
// vertical neighbours, this distinguishes a genuine supported bridge
// from a one-cell pile: support/load contacts are counted by columns,
// and only 2/3-groups participate (singletons are not chain structure).
function structureValue(board, groupsIn) {
  const groups = groupsIn || findGroups(board, 2);
  const count = groups.length;
  const cellGroup = new Int16Array(160);
  cellGroup.fill(-1);
  for (let gi = 0; gi < count; gi++) {
    const cells = groups[gi].cells;
    for (let j = 0; j < cells.length; j++) cellGroup[cells[j]] = gi;
  }

  let turnaround = 0;
  let upper = 0;
  for (let gi = 0; gi < count; gi++) {
    const g = groups[gi];
    const size = g.cells.length;
    if (size < 2 || size > 3) continue;
    let belowContacts = 0;
    let aboveContacts = 0;
    let belowCols = 0;
    let aboveCols = 0;
    let minY = 99;
    let supportReady = false;
    let loadReady = false;

    for (let j = 0; j < g.cells.length; j++) {
      const c = g.cells[j];
      const y = c >> 3;
      const x = c & 7;
      if (y < minY) minY = y;
      if (y > 1) {
        const b = cellGroup[c - 8];
        if (b >= 0 && b !== gi) {
          belowContacts++;
          belowCols |= 1 << x;
          if (groups[b].cells.length === 3) supportReady = true;
        }
      }
      if (y < 19) {
        const a = cellGroup[c + 8];
        if (a >= 0 && a !== gi) {
          aboveContacts++;
          aboveCols |= 1 << x;
          if (groups[a].cells.length === 2 || groups[a].cells.length === 3) loadReady = true;
        }
      }
    }
    if (!belowContacts) continue;

    let bc = 0, ac = 0;
    for (let bits = belowCols; bits; bits &= bits - 1) bc++;
    for (let bits = aboveCols; bits; bits &= bits - 1) ac++;
    const is3 = size === 3;

    if (aboveContacts) {
      // A bridge has a support below and a load above. Multi-column
      // contact earns more because the structure is less fragile.
      const base = is3 ? 105 : 45;
      const supportBonus = supportReady ? 30 : 0;
      const loadBonus = loadReady ? 15 : 0;
      const widthBonus = 18 * Math.min(2, Math.max(0, bc - 1))
        + 12 * Math.min(2, Math.max(0, ac - 1));
      turnaround += base + supportBonus + loadBonus + widthBonus;
      // Count the bridge as upper structure too, but at a reduced rate
      // to avoid paying twice for the exact same vertical contacts.
      upper += is3 ? 55 : 22;
    } else if (minY >= 7) {
      // A supported second-floor group is useful only when the support
      // is close to completion; otherwise it is mostly excess height.
      const base = is3 ? 48 : 18;
      upper += base + (supportReady ? 24 : 0)
        + 8 * Math.min(2, Math.max(0, bc - 1));
    }
  }
  return {
    turnaround: Math.min(turnaround, TUNE.turnCap != null ? TUNE.turnCap : 650),
    upper: Math.min(upper, TUNE.upperCap != null ? TUNE.upperCap : 700),
  };
}

// ama's get_chi: room to stretch a chain tail beside the trigger
// column — the number of consecutive columns on both sides whose
// height is at or below the trigger column's height (measured on the
// board with the trigger puyo placed, before resolution).
function chiRoom(boardWithTrigger, trigCol) {
  const h = heightsOf(boardWithTrigger);
  const th = h[trigCol];
  let chi = 0;
  for (let x = trigCol - 1; x >= 1; x--) { if (h[x] <= th) chi++; else break; }
  for (let x = trigCol + 1; x <= 6; x++) { if (h[x] <= th) chi++; else break; }
  return chi;
}

// Real chain potential: the largest real (threshold-4) chain that a single
// dropped puyo can set off, over all (column, color) drops. A drop can only
// start a chain if the group it completes through its resting cell reaches
// >= 4, so full resolves are run only for drops passing that local test.
// Returns {pot, erased, remainTail, chi} — erased = puyo erased by the
// best trigger; remainTail / chi describe that trigger's aftermath
// (ama §3.6): the chain-tail link value of the post-resolve board and
// the tail-extension room beside the trigger column.
function potential1(board, chainTable, stopAt) {
  // Out of work, potential is unaffordable: report none.
  if (WORK_LEFT <= 0) {
    return { pot: 0, erased: 0, remainTail: 0, chi: 0 };
  }
  const groups = findGroups(board, 1);
  const sizeOf = new Int32Array(160);
  const idOf = new Int32Array(160).fill(-1);
  groups.forEach((g, gi) => {
    for (const c of g.cells) { sizeOf[c] = g.cells.length; idOf[c] = gi; }
  });
  const h = heightsOf(board);
  let best = 0;
  let bestErased = 0;
  let bestRemainTail = 0;
  let bestChi = 0;
  let tried = 0;
  for (let x = 1; x <= 6; x++) {
    if (h[x] >= 19) continue;
    const rest = (h[x] + 1) * 8 + x;
    for (let color = 2; color <= 5; color++) {
      // connected same-color count through the resting cell
      let total = 1;
      // At most four neighbours: track their component IDs in scalars
      // instead of allocating a Set for every (column, colour) test.
      let g0 = -1, g1 = -1, g2 = -1, g3 = -1;
      const n0 = rest - 1, n1 = rest + 1, n2 = rest - 8, n3 = rest + 8;
      for (let k = 0; k < 4; k++) {
        const n = k === 0 ? n0 : k === 1 ? n1 : k === 2 ? n2 : n3;
        if (n < 8 || n >= 160) continue;
        const nx = n & 7;
        if (nx < 1 || nx > 6 || board[n] !== color) continue;
        const gi = idOf[n];
        if (gi < 0) { total++; continue; }
        if (gi === g0 || gi === g1 || gi === g2 || gi === g3) continue;
        if (g0 < 0) g0 = gi;
        else if (g1 < 0) g1 = gi;
        else if (g2 < 0) g2 = gi;
        else g3 = gi;
        total += sizeOf[n];
      }
      if (total < 4) continue;
      if (++tried > 16) return { pot: best, erased: bestErased, remainTail: bestRemainTail, chi: bestChi }; // pathological-board cap
      // Work bail: a single trigger resolve on a chain-ready board can
      // cost tens of ms; charge it up front and stop starting new ones
      // when the work budget is spent, keeping the best found so far.
      if (WORK_LEFT <= 0) {
        return { pot: best, erased: bestErased, remainTail: bestRemainTail, chi: bestChi };
      }
      if (WORK_LEFT !== Infinity) WORK_LEFT -= COST_POT_RESOLVE;
      const nb = board.slice();
      nb[rest] = color;
      const res = resolve(nb, chainTable, 4);
      if (res.chains > best || (res.chains === best && best > 0)) {
        // ama §3.6: score what the trigger leaves behind, not just the
        // chain itself — remain-field links (the seed of the next
        // chain) and the room beside the trigger to grow a tail.
        // v10k: chain-count ties are broken by remainTail (previously
        // the first trigger found won, so a same-chain trigger leaving
        // a real tail scored the same as one leaving rubble).
        const rt = tailLinkValue(res.board);
        if (res.chains > best || rt > bestRemainTail) {
          best = res.chains;
          if (stopAt != null && best >= stopAt) return { pot: best, erased: res.erasedTotal, remainTail: 0, chi: 0 };
          bestErased = res.erasedTotal;
          bestRemainTail = rt;
          bestChi = chiRoom(nb, x);
        }
      }
      // NOTE: a 2-puyo (pair) trigger variant was tried and measured
      // WORSE (reach10 4/8 -> 1/8 over matched seeds): crediting every
      // board with its perfect-pair potential overvalues structures
      // the actual queue may never complete, and the extra resolves
      // cost beam depth. The GTR template term covers the important
      // pair-trigger case (the GTR) specifically instead.
    }
  }
  return { pot: best, erased: bestErased, remainTail: bestRemainTail, chi: bestChi };
}

// Bounded multi-drop quiescence (ama §3.1): what chain can a few
// perfect puyos trigger, if they may only COMPLETE AN EXISTING GROUP
// through the top cell of one of its columns? Groups of size 3 need
// 1 drop, size 2 need 2 (drop cap 2). The key puyos spent are charged
// against the credited chain (eff = chains - drops * keyCost), and
// completions are ranked by eff, then by the remain field's tail
// links. This is deliberately NOT the removed pair-trigger potential:
// that credited any board with the best chain any arbitrary pair
// dropped anywhere could start — no anchoring to existing structure,
// no cost for the puyos consumed.
// Returns {chains, drops, eff, remainTail} (zeros when nothing fires).
function potential2(board, chainTable) {
  const zero = { chains: 0, drops: 0, eff: 0, remainTail: 0 };
  if (WORK_LEFT <= 0) return zero;
  const keyCost = TUNE.pot2KeyCost != null ? TUNE.pot2KeyCost : 0.5;
  const groups = findGroups(board, 2);
  const h = heightsOf(board);
  let best = zero;
  let tried = 0;
  for (const g of groups) {
    if (g.cells.length !== 2 && g.cells.length !== 3) continue;
    const need = 4 - g.cells.length;
    // Candidate columns: columns where this group's own cell is the
    // column top — only there does a dropped puyo land directly on
    // the group and complete it through its top cell.
    const cols = new Set();
    for (const c of g.cells) {
      const x = c & 7;
      if (h[x] === (c >> 3)) cols.add(x);
    }
    for (const x of cols) {
      if (h[x] + need > 19) continue;
      if (++tried > 12) return best; // bounded, like potential1's cap
      // Work bail, charged like potential1's resolves: pot2 draws
      // from the same plan-wide pool (no sub-budget of its own), so
      // this check + charge is all that keeps its spend inside the
      // total.
      if (WORK_LEFT <= 0) return best;
      if (WORK_LEFT !== Infinity) WORK_LEFT -= COST_POT2_RESOLVE;
      const nb = board.slice();
      for (let i = 1; i <= need; i++) nb[(h[x] + i) * 8 + x] = g.color;
      const res = resolve(nb, chainTable, 4);
      if (res.chains <= 0) continue;
      const eff = res.chains - need * keyCost;
      const rt = tailLinkValue(res.board);
      if (eff > best.eff || (eff === best.eff && rt > best.remainTail)) {
        best = { chains: res.chains, drops: need, eff, remainTail: rt };
      }
    }
  }
  return best;
}

// Whole-field height distribution (v10k, Hakuho: choke-column
// evaluation only in fever). Normal play judges danger from all six
// columns: average height, how many columns are still low (<=7, room
// to build), and the tallest column. Pro play-learning (2026-12-12):
// choke columns at 8-9 with pot 8-12 is a normal big build, so
// columns 3-4 alone must not relax discipline or price danger.
// crowded: the field as a whole is filling up. Normal-mode fire
// discipline is not scaled by this height summary; emergency relief is
// handled by the explicit crowded/danger checks in normalRootValue.
function fieldOf(board) {
  const h = heightsOf(board);
  let total = 0, lowCols = 0, maxH = 0, highCols = 0;
  for (let x = 1; x <= 6; x++) {
    total += h[x];
    if (h[x] <= 7) lowCols++;
    if (h[x] >= 10) highCols++;
    if (h[x] > maxH) maxH = h[x];
  }
  const avgH = total / 6;
  const crowded = avgH >= 8.5 || (avgH >= 7.5 && lowCols <= 1)
    || (maxH >= 12 && avgH >= 7) || highCols >= 4;
  const roomy = avgH <= 7 && lowCols >= 2;
  let discF = avgH <= 7 ? 1 : avgH <= 7.8 ? 0.7 : avgH <= 8.5 ? 0.45 : 0.15;
  if (lowCols >= 3 && avgH < 9) discF = Math.max(discF, 0.7);
  if (lowCols === 0) discF = Math.min(discF, 0.3);
  return { h, avgH, lowCols, maxH, highCols, crowded, roomy, discF,
           spawnH: Math.max(h[3], h[4]) };
}

function mainlineDiscF(discF, res, oppDying) {
  if (res.chains >= 5 && res.chains < 10 && !res.allClear
      && res.erasedOjama === 0 && !oppDying) {
    return Math.max(discF, TUNE.mainlineDiscFloor != null ? TUNE.mainlineDiscFloor : 0.4);
  }
  return discF;
}



// Static board evaluation (higher = better). Mirrors the v2/v3 evaluation
// terms (connectivity, buried seeds, height shape, ojama) plus the
// threshold-3 virtual-chain potential used by v3.
// Returns {value, vc} so callers can reuse the virtual-chain count.
function evalBoardFull(board, chainTable, fever) {
  let cacheKey = null;
  if (EVAL_CACHE) {
    cacheKey = (fever ? 'F' : 'N') + boardSig(board);
    const hit = EVAL_CACHE.get(cacheKey);
    if (hit) return hit;
  }
  const out = evalBoardFullUncached(board, chainTable, fever);
  if (EVAL_CACHE) EVAL_CACHE.set(cacheKey, out);
  return out;
}

function evalBoardFullUncached(board, chainTable, fever) {
  // Per-computation work charge. Charged here, not in the caching
  // wrapper: a cache hit reuses an already-paid result and is free.
  if (WORK_LEFT !== Infinity) WORK_LEFT -= COST_EVAL;
  if (isDead(board)) return { value: DEATH_VALUE, vc: 0, pot: 0, spawnH: 19 };
  const h = heightsOf(board);
  let v = 0;
  const spawnH = Math.max(h[3], h[4]);
  // v10k: choke-column danger only in fever (Hakuho). Fever keeps
  // the v10j choke terms; normal play prices danger from the whole
  // column distribution (fieldOf) — choke 8-9 alone is a normal
  // big-build height and must not discount the potential.
  const field = fieldOf(board);
  const dangerous = fever
    ? (spawnH >= 12 || (spawnH >= 10 && (field.avgH >= 7 || field.lowCols <= 1)))
    : field.crowded;
  const safeTall = fever
    ? (spawnH >= 9 && field.avgH <= 6.5 && field.lowCols >= 3)
    : field.roomy;
  const potScale = dangerous ? 0.4 : 1;
  // Real potential (one perfect trigger puyo) is the primary term: the
  // threshold-3 virtual count alone wildly overrates boards of loose
  // 3-groups that never convert (vc 14 boards firing 1-chains).
  const potInfo = potential1(board, chainTable);
  const pot = potInfo.pot;
  v += pot * (TUNE.potW != null ? TUNE.potW : 650) * potScale;
  // Convex top end: a 12-13 chain is worth far more than two 6-7 chains
  // (chain-bonus table grows steeply), so potential compounds.
  // v10j: convex starts above 5 (was 7, weight 120) — in Hakuho's
  // real-device log pot stagnated at 5-7 because extending it was
  // worth little more than vc/group shaping.
  if (pot > 5) v += (pot - 5) * (pot - 5) * (TUNE.potConvexW != null ? TUNE.potConvexW : 160) * potScale;
  // v10j height-vs-pot deficit: a tall board whose potential lags
  // its choke height is filling up without growing the chain; it
  // ends in forced mid fires/digs (log: spawnH 8-11 at pot 5-7).
  // Legit big builds (pot close to height) are not priced.
  if (fever) {
    if (spawnH >= 8) {
      const deficit = spawnH - pot;
      if (deficit > 2) v -= (deficit - 2) * (TUNE.deficitW != null ? TUNE.deficitW : 300) * (safeTall ? 0.5 : 1);
    }
  } else if (field.avgH >= 6) {
    // Normal: fill level (average height + 2) lagging potential.
    // A pro pot-10 board sits at avgH ~8.1 (no deficit); pot 5 at
    // avgH 7 is filling without growing and is priced.
    const deficit = (field.avgH + 2) - pot;
    if (deficit > 2) v -= (deficit - 2) * (TUNE.deficitW != null ? TUNE.deficitW : 300) * (safeTall ? 0.5 : 1);
  }
  v += potInfo.erased * (TUNE.potErasedW != null ? TUNE.potErasedW : 6);
  // ama §3.6 (v5 item 1): the best trigger's aftermath — remain-field
  // tail links (seed of the next chain; in Fever, of the next seed
  // level) and the tail-extension room beside the trigger column.
  // Both reuse work potential1 already paid for. Small shaping
  // weights; TUNE.remainTailW / TUNE.chiW = 0 disables for A/B.
  v += potInfo.remainTail * (TUNE.remainTailW != null ? TUNE.remainTailW : 1.5); // v10k: remain tail weighted up (was 1)
  v += potInfo.chi * (TUNE.chiW != null ? TUNE.chiW : 30); // v10k: tail-extension room (was 12)
  // ama §3.1 (v5 item 2): bounded multi-drop quiescence. Only the
  // excess over potential1 is credited, at potential1's rate, and
  // potential2's eff already charges the key puyos consumed — so a
  // board is never credited twice for the same chain, and a 2-drop
  // completion must clear a higher bar than a ready trigger.
  if (pot2Enabled()) {
    const p2 = potential2(board, chainTable);
    if (p2.eff > pot) {
      v += (p2.eff - pot) * (TUNE.potW != null ? TUNE.potW : 650) * potScale * (TUNE.pot2W != null ? TUNE.pot2W : 1);
      v += p2.remainTail * (TUNE.remainTailW != null ? TUNE.remainTailW : 1) * 0.5;
    }
  }
  // Out of work, skip the threshold-3 virtual resolve — on
  // chain-ready boards it is the most expensive single eval term — and
  // let the real potential stand in for the vc slot.
  let vc;
  let vcErased = 0;
  if (WORK_LEFT <= 0) {
    vc = pot;
  } else {
    if (WORK_LEFT !== Infinity) WORK_LEFT -= COST_VC_RESOLVE;
    const vcRes = resolve(board, chainTable, 3);
    vc = vcRes.chains;
    vcErased = vcRes.erasedTotal;
  }
  v += vc * (TUNE.vcW != null ? TUNE.vcW : 150)
    * ((fever ? (spawnH >= 9 && !safeTall) : dangerous) ? 0.35 : 1);
  v += vcErased * (TUNE.erasedW != null ? TUNE.erasedW : 4); // bigger linked structure = more real potential
  if (dangerous) {
    // Fever: choke-zone pressure. Normal: whole-field crowding.
    v -= fever ? (spawnH - 9) * 150
      : Math.max(0, field.avgH - 7.5) * 600 + Math.max(0, field.maxH - 11) * 150;
  }
  // connectivity + group inventory (single pass over groups of size >= 2)
  const groups = findGroups(board, 2);
  const bigGroupCells = new Set();
  for (const g of groups) {
    if (g.cells.length === 2) v += 6;
    else if (g.cells.length === 3) v += 30;
    if (g.cells.length >= 3) for (const c of g.cells) bigGroupCells.add(c);
  }
  // Chain-tail links （連鎖尾）: see tailLinkValue — support-weighted,
  // depth-aware (v10k).
  v += tailLinkValue(board, groups);
  const struct = structureValue(board, groups);
  v += struct.turnaround + struct.upper;
  // GTR foundation template (partial credit for near-miss shapes).
  v += gtrScore(board) * (TUNE.gtrW != null ? TUNE.gtrW : 1);
  // buried seeds: small group with a different color directly above
  for (const g of groups) {
    if (g.cells.length > 2) continue;
    for (const c of g.cells) {
      const cy = c >> 3;
      if (cy < 19) {
        const above = board[c + 8];
        if (above >= 2 && above <= 5 && above !== g.color) v -= 3;
      }
    }
  }
  // height shape
  let total = 0;
  let maxH = 0;
  for (let x = 1; x <= 6; x++) { total += h[x]; if (h[x] > maxH) maxH = h[x]; }
  v -= total * 2;
  for (let x = 1; x <= 5; x++) v -= Math.abs(h[x] - h[x + 1]) * 3;
  if (fever) {
    for (const x of [3, 4]) if (h[x] > 8) v -= (h[x] - 8) * 16;
  } else {
    for (let x = 1; x <= 6; x++) if (h[x] > 10) v -= (h[x] - 10) * 16;
  }
  if (maxH > 10) v -= (maxH - 10) * 22;
  // Fallen ojama carries no penalty of its own (Hakuho, 2026-12-10:
  // leeway evaluation applies only to warning/incoming ojama). It still
  // counts toward column height above. Only the diggable bonus remains:
  // ojama adjacent to a group of >= 3 is one clear away from being swept.
  for (let y = 1; y <= 19; y++) {
    for (let x = 1; x <= 6; x++) {
      const idx = y * 8 + x;
      if (board[idx] !== OJAMA) continue;
      let dig = false;
      if (x > 1 && bigGroupCells.has(idx - 1)) dig = true;
      if (x < 6 && bigGroupCells.has(idx + 1)) dig = true;
      if (y > 1 && bigGroupCells.has(idx - 8)) dig = true;
      if (y < 19 && bigGroupCells.has(idx + 8)) dig = true;
      if (dig) v += 5;
    }
  }
  return { value: v, vc, pot, spawnH, avgH: field.avgH, lowCols: field.lowCols, maxH: field.maxH, dangerous };
}

function evalBoard(board, chainTable, fever) {
  return evalBoardFull(board, chainTable, fever).value;
}

// All-clear aiming (Hakuho, 2026-12-10): value fires by how close
// they leave the board to empty, in normal state too and more
// strongly in fever (fever all-clear also adds seconds and raises
// the seed requirement by +2, so it is worth somewhat more there).
// Actual all-clear: 4000 normal / 6000 fever (a bit stronger, not
// an order of magnitude). Near-clear shaping: remaining cells r in
// 1..16 after the fire earn (16 - r) * 90 normal (max 1350 at r=1,
// about two chains of potential at 650/chain) or (16 - r) * 140 in
// fever. v9 (Hakuho 2026-12-11: fever all-clear never aimed at):
// the v8 gate (shaping only when the seed requirement was met)
// was too strict — most fever fires that could set up an
// all-clear are sub-requirement, so the aim term never fired.
// Now fever shaping is wider and much stronger (Hakuho: all-clear
// value may be very strong), BUT only when the all-clear is
// reachable within 3 moves (depth <= 2 from the root): aiming
// further out in fever gets you killed. Beyond 3 moves the fever
// shaping drops to a faint hint (x0.1). Actual all-clear stays
// strong at any depth — it is real, not a plan. The graded
// seed-waste penalty still applies on top.
function allClearAimValue(res, fever, req, depth) {
  if (res.chains <= 0) return 0;
  const near = depth == null || depth <= 2; // within 3 moves incl. root
  if (res.allClear) return fever ? 12000 : 6000;
  let r = 0;
  for (let y = 1; y <= 19; y++) {
    for (let x = 1; x <= 6; x++) if (res.board[y * 8 + x] !== 0) r++;
  }
  if (r === 0) return fever ? 12000 : 6000; // empty board is an all-clear even if the flag was not set
  if (fever) {
    if (r > 20) return 0;
    const base = (20 - r) * 400;
    if (!near) return base * 0.1;
    return (req != null && res.chains < req) ? base * 0.7 : base;
  }
  if (r > 16) return 0;
  return (16 - r) * 140;
}


// ------------------------------------------------------- opponent board
// Parse OS_2p_clouddata into the internal 160-cell board. Accepts
// either the full clouddata string (>=252 chars; board segment is
// chars 109-252) or the bare 144-char segment. Internal colours are
// 2..5, so opponent colours 1..4 map to 2..5 and the 5th colour maps
// to 6 (inert for findGroups, which only groups 2..5 — potential is
// approximate when the opponent uses 5 colours). Ojama (>=6) -> 7.
// The connection digit is ignored: heights/potential only need colour.
function parseOppBoard(str) {
  const raw = String(str == null ? '' : str).replace(/\s+/g, '');
  // v12b: the preferred input is exactly the same 160-character board
  // serialization as 1P (20 rows x 8 columns, values 0..7). Keep the
  // older clouddata and bare 144-character paths for existing projects.
  if (raw.length === 160) return parseBoard(raw);
  let seg = null;
  if (raw.length >= 252) seg = raw.slice(108, 252);
  else if (raw.length === 144) seg = raw;
  else return null;
  const b = new Uint8Array(160);
  for (let y = 0; y < 20; y++) { b[y * 8 + 0] = 1; b[y * 8 + 7] = 1; }
  for (let x = 0; x < 8; x++) b[x] = 1;
  let filled = 0;
  for (let i = 0; i < 72; i++) {
    const c = seg.charCodeAt(i * 2) - 48;
    if (!(c >= 1 && c <= 9)) continue;
    const x = (i % 6) + 1;
    const y = Math.floor(i / 6) + 1;
    b[y * 8 + x] = c >= 6 ? OJAMA : (c === 5 ? 6 : c + 1);
    filled++;
  }
  if (!filled) return null; // empty/garbage segment: no opponent to read
  return b;
}

// Opponent danger/threat summary. dying: choke columns (3/4) nearly
// full, so a small ojama drop finishes them. threat: opponent holds
// a big real chain potential (potential1, same measure as own board).
// Cheap board-shape ranking used only to retain diverse opponent lines in
// the 3-piece threat probe. Triples are especially important: one matching
// puyo can turn them into an immediate clear. Field height is a safety cost.
function opponentBuildRank(board) {
  const groups = findGroups(board, 2);
  let groupScore = 0;
  for (const g of groups) {
    const n = g.cells.length;
    groupScore += n >= 3 ? 150 + (n - 3) * 24 : 34;
  }
  const h = heightsOf(board);
  let total = 0, maxH = 0;
  for (let x = 1; x <= 6; x++) { total += h[x]; if (h[x] > maxH) maxH = h[x]; }
  const chokeH = Math.max(h[3], h[4]);
  return groupScore - total * 8 - maxH * 12 - chokeH * 28;
}

// Use the opponent's actual current/next/next-next pieces to test whether a
// meaningful fire is reachable within the visible queue. Intermediate moves
// must remain non-firing; a fire ends that candidate line. The deliberately
// narrow beam and node cap keep this diagnostic inexpensive.
function evalOpponentQueue(board, queue, chainTable) {
  const q = Array.isArray(queue) ? queue.slice(0, 3) : [];
  let bestFireChains = 0;
  let bestFireDepth = 0;
  let expanded = 0;
  const nodeCap = 420;
  const beamWidth = 8;
  let beam = [{ board }];
  for (let depth = 0; depth < q.length && beam.length; depth++) {
    const next = new Map();
    let capped = false;
    for (const state of beam) {
      for (const pl of placements(state.board, q[depth])) {
        if (expanded >= nodeCap || Date.now() > WALL_DEADLINE) { capped = true; break; }
        expanded++;
        if (WORK_LEFT !== Infinity) {
          if (WORK_LEFT < COST_EXPANSION) { capped = true; break; }
          WORK_LEFT -= COST_EXPANSION;
        }
        const res = resolve(pl.placed, chainTable, 4);
        if (res.chains > bestFireChains) {
          bestFireChains = res.chains;
          bestFireDepth = depth + 1;
        }
        // Keep only non-firing boards for a later visible piece.
        if (res.chains === 0 && depth + 1 < q.length) {
          const sig = boardSig(res.board);
          if (!next.has(sig)) next.set(sig, { board: res.board });
        }
      }
      if (capped) break;
    }
    if (next.size === 0 || capped) break;
    const ranked = Array.from(next.values());
    for (const item of ranked) item.quickRank = opponentBuildRank(item.board);
    ranked.sort((a, b) => b.quickRank - a.quickRank);
    beam = ranked.slice(0, beamWidth);
  }
  return { chains: bestFireChains, inMoves: bestFireDepth, nodes: expanded };
}

// Opponent danger/threat summary. Board danger comes from choke columns;
// threat comes from either a large static potential or an actual fire found
// in the opponent's visible three-piece queue.
function evalOpponent(board, chainTable, queue) {
  if (!board) return null;
  const h = heightsOf(board);
  const chokeH = Math.max(h[3], h[4]);
  let total = 0, maxH = 0;
  for (let x = 1; x <= 6; x++) { total += h[x]; if (h[x] > maxH) maxH = h[x]; }
  const avgH = total / 6;
  let filled = 0;
  for (let i = 0; i < 160; i++) if (board[i] >= 2) filled++;
  // pot >= 8 (threat) is impossible on a sparse board, and the scan
  // can stop as soon as threat is proven: nothing reads pot beyond boolean.
  const pot = (chainTable && filled >= 32) ? potential1(board, chainTable, 8).pot : 0;
  const queued = evalOpponentQueue(board, queue, chainTable);
  return {
    chokeH, avgH, maxH, pot,
    queueFireChains: queued.chains,
    queueFireDepth: queued.inMoves,
    queueNodes: queued.nodes,
    dying: chokeH >= 10 || (chokeH >= 9 && avgH >= 7),
    threat: pot >= 8 || queued.chains >= 4,
  };
}

// Opponent evaluation cache: board AND visible queue must match. A queue
// change can materially change reachable-fire timing while the board stays
// identical, so board-only memoization is insufficient from v12b onward.
let OPP_EVAL_CACHE = null;
function oppEvalCached(board, chainTable, queue) {
  const qSig = (Array.isArray(queue) ? queue.slice(0, 3) : [])
    .map(p => [p.code, p.axis, p.initialColor == null ? '' : p.initialColor].join(','))
    .join(';');
  const sig = boardSig(board) + '#' + qSig + '#' + (chainTable || []).slice(0, 8).join(',');
  if (OPP_EVAL_CACHE && OPP_EVAL_CACHE.sig === sig) return OPP_EVAL_CACHE.ev;
  const ev = evalOpponent(board, chainTable, queue);
  OPP_EVAL_CACHE = { sig, ev };
  return ev;
}

// Finishing fire shape (Hakuho 2026-12-11): against a dying
// opponent, a 2-chain whose one step erases two groups of the same
// colour at once (same-colour double erase) is the finisher to aim
// for — the group bonus makes it send disproportionate ojama for
// its chain count.
function isKillFire(res) {
  return res.chains === 2 && res.steps.some(st => st.groups >= 2 && st.colors === 1);
}

// Torn-placement penalty (Hakuho 2026-12-11): a torn placement
// lands slowly, so prefer flat landings unless the line is worth
// it. Applied at the root only — only the executed move actually
// lands; penalising hypothetical beam placements measurably
// distorted building and solo survival in bench.
function tornPenalty(pl) {
  return (pl.torn || 0) * (TUNE.tornW != null ? TUNE.tornW : 300);
}

// Waste-fire penalty (v9, Hakuho 2026-12-11): 1-2 chain fires in a
// quiet position waste the structure — a human essentially never
// fires them voluntarily. Returns a positive penalty magnitude.
// Exempt: not quiet (offset/defense/fever handled elsewhere),
// all-clear or near-all-clear (<=6 cells left: on the way to an
// all-clear), ojama-erasing fires (digging out), and emergency
// fires with the choke columns already at height >= 9.
// Emergency-dig factor (v10c, Hakuho 2026-12-11): a single clear is
// only excused when the board is bad on ALL axes at once — choke
// columns high AND no placement room (high average / almost no low
// column to build on) AND little real fire potential to protect.
// Height alone no longer exempts: with room or a live chain build,
// digging with a 1-chain is still waste. Returns 1 (full exemption),
// 0.5 (half penalty) or 0.
function emergencyDigFactor(parentBoard, parentSpawnH, parentPot) {
  // v10k: normal play only (waste penalty is quiet/non-fever), so
  // the choke columns no longer gate the exemption — the whole
  // field must be crowded with no room and little potential.
  if (!parentBoard) return 0;
  const f = fieldOf(parentBoard);
  const roomless = f.avgH >= 7.5 || f.lowCols <= 1;
  const lowPot = parentPot != null && parentPot <= 2;
  const midPot = parentPot != null && parentPot <= 3;
  if (f.crowded && roomless && lowPot) return 1;
  if (f.crowded && roomless) return 0.5;
  if (roomless && midPot && f.avgH >= 7.5) return 0.5;
  if (roomless && lowPot && f.avgH >= 7) return 0.5;
  return 0;
}

function wasteFirePenalty(res, quiet, parentSpawnH, oppDying, parentBoard, parentPot) {
  if (oppDying) return 0; // finishing fire against a dying opponent (v10)
  if (!quiet || res.chains < 1 || res.chains > 2) return 0;
  if (res.allClear || res.erasedOjama > 0) return 0;
  let r = 0;
  for (let y = 1; y <= 19; y++) {
    for (let x = 1; x <= 6; x++) if (res.board[y * 8 + x] !== 0) r++;
  }
  if (r <= 6 && res.chains >= 2) return 0; // v10h: 1-chain cleanup of post-fire remains is not digging
  const base = res.chains === 1
    ? (TUNE.waste1 != null ? TUNE.waste1 : 6500)
    : (TUNE.waste2 != null ? TUNE.waste2 : 4500);
  // Tallest-column relief is digging too (v10d choke relief,
  // v10k whole-field): a small fire that drops the tallest column
  // by >= 2 (from >= 11) is excused, by 1 with the field average
  // also falling is half price. Without ojama erased, relief, or
  // the composite emergency, a quiet 1-2 chain must not win merely
  // by being the best-looking move (Hakuho 2026-12-11).
  let dig = emergencyDigFactor(parentBoard, parentSpawnH, parentPot);
  if (parentBoard && res.board) {
    const pre = fieldOf(parentBoard), post = fieldOf(res.board);
    if (pre.maxH >= 11 && post.maxH <= pre.maxH - 2) dig = Math.max(dig, 1);
    else if (pre.maxH >= 10 && post.maxH <= pre.maxH - 1 && post.avgH <= pre.avgH - 0.5) dig = Math.max(dig, 0.5);
  }
  return base * (1 - dig);
}

// Generic (non-root) fire value used inside the beam. parentPot is the
// real chain potential of the board the piece was placed on: firing
// far below the built potential wastes the build (same discipline as
// the root rule), completing it is rewarded.
// Gen-derived value must be capped (v10f): gen = score/rate and the
// rate falls to 1 late in a match, so an uncapped gen term grows
// ~100x and drowns every fixed shaping penalty — mid chains then
// always look worth firing in long tokoton runs. Cap at a level a
// solid chain reaches at the initial rate; real ojama counts still
// drive offset/kill logic separately.
function genValue(gen, w) { return Math.min(gen, 48) * w; }

// A 7-9 chain is normally held for a larger build. However, when the
// spawn columns are at the last safe row, a fire that actually lowers
// their height is a survival move, not a wasteful short fire. The
// narrower 10-row condition also requires a crowded/low-room field.
// Requiring measurable post-fire relief avoids rewarding unrelated fires.
function emergencyMainlineFireBonus(parentBoard, res, oppDying) {
  if (!parentBoard || !res || !res.board || oppDying
      || res.chains < 7 || res.chains > 9 || res.allClear || res.erasedOjama > 0) return 0;
  const before = fieldOf(parentBoard);
  const after = fieldOf(res.board);
  const relief = before.spawnH - after.spawnH;
  if (relief < 1) return 0;
  let bonus = 0;
  if (before.spawnH >= 11) {
    bonus = 2600 + Math.min(2, relief - 1) * 350;
  } else if (before.spawnH >= 10
      && (before.avgH >= 7.8 || before.lowCols <= 2 || before.crowded)) {
    bonus = 1600 + Math.min(2, relief - 1) * 250;
  }
  const scale = TUNE.emergencyMainlineScale != null ? Number(TUNE.emergencyMainlineScale) : 1;
  return Math.max(0, bonus * (Number.isFinite(scale) ? scale : 1));
}

// v12: explicit priority for a one-chain dig when landed ojama have
// raised the field. resolve() only counts ojama actually erased adjacent
// to cleared groups, so this rewards real digging rather than a guessed
// future connection. Height makes the same dig more valuable when crowded.
function ojamaDigBonus(parentBoard, res) {
  if (!parentBoard || !res || res.chains !== 1 || !(res.erasedOjama > 0)) return 0;
  const before = fieldOf(parentBoard);
  if (before.maxH < 8 && before.avgH < 6.5 && before.spawnH < 8) return 0;
  const after = fieldOf(res.board);
  const urgency = Math.max(0, before.maxH - 7) * 700
    + Math.max(0, before.avgH - 6.5) * 600
    + Math.max(0, before.spawnH - 8) * 450;
  const relief = Math.max(0, before.maxH - after.maxH) * 500
    + Math.max(0, before.avgH - after.avgH) * 350;
  return Math.min(16000, 1800 + res.erasedOjama * 1100 + urgency + relief);
}

function isBigPuyoPiece(piece) {
  return !!(piece && piece.code === '1111' && piece.axis === 'n');
}

// v12: emergency relief for the 15-chain Fever seed. A failed fire is
// normally expensive, but once the spawn columns are high (or three
// consecutive pieces have passed without a fire), a real height-reducing
// clear is preferable to dying while preserving an unattainable seed.
function feverEmergencyFireBonus(parentBoard, res, req, idleMoves, bigPiece) {
  if (!parentBoard || !res || req < 15 || res.chains <= 0
      || res.chains >= req || res.allClear) return 0;
  const before = fieldOf(parentBoard);
  const after = fieldOf(res.board);
  const severe = before.spawnH >= 10
    || (before.spawnH >= 9 && (before.avgH >= 6.5 || before.lowCols <= 1))
    || before.maxH >= 12;
  const overdue = (Number(idleMoves) || 0) >= 2;
  if (!severe && !overdue) return 0;
  const spawnRelief = before.spawnH - after.spawnH;
  const overallRelief = before.maxH - after.maxH >= 1
    || before.avgH - after.avgH >= 0.35;
  const realDig = res.erasedOjama > 0
    && (after.avgH < before.avgH || after.maxH < before.maxH);
  if (spawnRelief < 1 && !overallRelief && !realDig) return 0;
  let bonus = (spawnRelief >= 1 ? 42000 : 30000)
    + Math.max(0, before.spawnH - 9) * 5000 + res.erasedOjama * 1800;
  if (overdue) bonus += Math.min(3, (Number(idleMoves) || 0) - 1) * 3500;
  if (bigPiece) bonus += 3000;
  if (before.spawnH >= 11) bonus += 8000;
  return Math.min(70000, bonus);
}

function feverNoFirePenalty(board, req, idleMoves) {
  if (!board || req < 15 || idleMoves < 3) return 0;
  const f = fieldOf(board);
  if (f.spawnH < 8 && f.maxH < 10 && f.avgH < 6.5) return 0;
  const perMove = f.spawnH >= 11 ? 12000 : f.spawnH >= 10 ? 9000
    : f.spawnH >= 9 ? 6500 : 4500;
  return Math.min(30000, (idleMoves - 2) * perMove);
}

// A small Fever-field hit is often better absorbed than answered with a
// seed-damaging short fire. Only credit a full weak hit that remains safe.
function feverWeakAbsorbBonus(board, incoming, received) {
  if (!board || !received || incoming <= 0 || received.amount <= 0
      || received.amount !== incoming || received.dead) return 0;
  const weakCap = Math.min(6, absorbCap(board));
  if (weakCap <= 0 || incoming > weakCap) return 0;
  const f = fieldOf(received.board);
  if (f.crowded || f.spawnH > 10 || f.avgH > 8.5) return 0;
  return 4200 + (weakCap - incoming) * 250;
}

function fireGeneric(res, rate, fever, req, parentPot, quiet, parentSpawnH, depth, oppEval, parentBoard, feverIdle, bigPiece) {
  if (res.chains <= 0) return 0;
  const gen = Math.floor(res.score / rate);
  let v = res.chains * res.chains * 100 + res.erasedOjama * 9;
  if (oppEval && (oppEval.dying || oppEval.threat)) v += genValue(gen, 5); // firepower only when it can hurt them (v10g)
  v += allClearAimValue(res, fever, req, depth);
  if (fever && !res.allClear && res.chains < req) v -= 3000 + (req - res.chains) * 2500; // graded seed waste
  if (fever && req != null && (res.chains >= req || res.allClear)) {
    // Fever success inside the beam must be valued comparably to
    // root success, or firing a low seed immediately always beats
    // building one more move and extending it (v10d, Hakuho:
    // low seeds were not extended). Excess over req earns an
    // extension bonus, stronger when req is low.
    const excess = Math.max(0, res.chains - req);
    v += 28000 + excess * (req <= 6 ? 5500 : 2000) + excess * excess * 400; // v10h low-seed extension
    if (parentPot != null && res.chains < parentPot) {
      v -= (parentPot - res.chains) * (req <= 6 ? 1500 : 800); // fired below reachable extension
    }
  }
  if (!fever && parentPot != null) {
    if (res.chains < parentPot) v -= (parentPot - res.chains) * 1000;
    else if (res.chains >= 5) v += 300 * res.chains; // completed the build
  }
  // Quiet-time discipline inside the beam: while there is room to build,
  // a small voluntary fire is a waste of the structure. Kept at shaping
  // strength (700/chain) so it adjusts lines rather than deciding them.
  if (quiet && res.chains < 11) {
    // v10d target 11; v10k: discipline relaxes only when the whole
    // field is crowded (fieldOf discF), not at choke height 8 —
    // choke 8-9 is a normal big-build height (pro play-learning).
    const f = mainlineDiscF(parentBoard ? fieldOf(parentBoard).discF : 1,
      res, !!(oppEval && oppEval.dying));
    v -= (11 - res.chains) * 800 * f;
  }
  // v10e mid-chain discipline: 3-7 chain voluntary fires are held
  // and built toward 8+ while there is room (emergency spawnH>=9,
  // dying opponent, all-clear and ojama digging exempt).
  if (quiet && res.chains >= 3 && res.chains < 8 && !res.allClear && res.erasedOjama === 0
      && !(oppEval && oppEval.dying)) {
    const mf = mainlineDiscF(parentBoard ? fieldOf(parentBoard).discF : 1,
      res, !!(oppEval && oppEval.dying));
    v -= (8 - res.chains) * 600 * mf;
  }
  if (quiet) v += emergencyMainlineFireBonus(parentBoard, res, !!(oppEval && oppEval.dying));
  v -= wasteFirePenalty(res, quiet, parentSpawnH, !!(oppEval && oppEval.dying), parentBoard, parentPot);
  if (!fever) v += ojamaDigBonus(parentBoard, res);
  else v += feverEmergencyFireBonus(parentBoard, res, req, feverIdle || 0, !!bigPiece);
  if (oppEval && oppEval.threat && res.chains >= 3 && gen >= 6) v += 400;
  if (oppEval && oppEval.dying && res.chains >= 1 && res.chains <= 2) {
    v += 1200; // finishing fire against a dying opponent
    if (isKillFire(res)) v += 1800; // 2-chain same-colour double erase
  }
  return v;
}


// Current-board potential, memoised on the state object:
// normalRootValue runs once per root placement but always asks
// about the same board, so recomputing potential1 (and re-charging
// the work budget) per root was pure waste. Keyed by board
// signature so a reused state object never reads a stale value.
function rootPotential(st, chainTable) {
  const sig = boardSig(st.board);
  if (st._rootPotSig === sig) return st._rootPot;
  const pot = potential1(st.board, chainTable).pot;
  st._rootPotSig = sig;
  st._rootPot = pot;
  return pot;
}

function spawnHeightOf(board) {
  const h = heightsOf(board);
  return Math.max(h[3], h[4]);
}


// v10j (Hakuho hypothesis): choke-column height alone is a coarse
// danger signal — a board can have spawnH 10-11 yet be safe if the
// other columns are low and placement room remains, and firing the
// main line there is a misjudgment. Danger uses all column heights:
// average height and how many columns are still low (<=7).
// dangerous: spawnH>=12, or spawnH>=10 with a crowded field
// (avg>=7 or <=1 low column). safeTall: spawnH>=9 but avg<=6.5
// and >=3 low columns — room to keep building.
function dangerOf(board, fever) {
  const f = fieldOf(board);
  if (fever) {
    // Fever keeps choke-column danger (v10j terms).
    return { spawnH: f.spawnH, avgH: f.avgH, lowCols: f.lowCols, maxH: f.maxH,
      dangerous: f.spawnH >= 12 || (f.spawnH >= 10 && (f.avgH >= 7 || f.lowCols <= 1)),
      safeTall: f.spawnH >= 9 && f.avgH <= 6.5 && f.lowCols >= 3, discF: f.discF };
  }
  // Normal: whole-field distribution only.
  return { spawnH: f.spawnH, avgH: f.avgH, lowCols: f.lowCols, maxH: f.maxH,
    dangerous: f.crowded, safeTall: f.roomy, discF: f.discF };
}


// How much incoming ojama this field can deliberately absorb （受ける）.
// Leeway is modeled from measurable field features (Hakuho's rule: a
// field with leeway can take ~3.5 columns' worth ≈ 20 ojama; a field
// without leeway takes none):
//   cap = (11 - spawnH) * 6        choke-column headroom, in full rows
//       - max(0, avgH - 8) * 3     overall fullness eats leeway
//       x 0.4 if any column already reaches row 12
// clamped to [0, 20]. The firepower margin is applied on top of this in
// normalRootValue: the post-drop safety check uses the rate-projected amount.
function absorbCap(board) {
  const capMax = TUNE.absorbCapMax != null ? TUNE.absorbCapMax : 20;
  const f = fieldOf(board);
  // v10k: leeway from the whole distribution — average headroom to
  // row 11, discounted when a column already reaches row 12.
  let cap = (11 - f.avgH) * 6;
  if (f.lowCols === 0) cap -= 6;
  if (f.maxH >= 12) cap = Math.floor(cap * 0.4);
  if (cap < 0) cap = 0;
  return Math.min(capMax, Math.floor(cap));
}

// Root-move context value, normal (non-fever) state.
// Returns {value, board} where board is the board the search continues
// from (ojama dropped when the move clears nothing and ojama is incoming).
function normalRootValue(res, st, rate, incoming, chainTable) {
  const gen = Math.floor(res.score / rate);
  let v = 0;
  let board = res.board;
  // Firepower margin, rate-based (Hakuho's mechanism): the margin is
  // not a markup — the ojama rate only decreases as a match
  // progresses, so an attack that lands later converts the same
  // score at a lower rate and generates MORE ojama. `incoming` is
  // the count the opponent's score implies at the CURRENT rate;
  // incomingEff re-converts that implied score (incoming × current
  // rate) at the projected rate planFromState stored on st (rateAt
  // at elapsed + horizon). On the rate table's initial plateau —
  // and for direct calls carrying no projection — the projected
  // rate equals the current one and incomingEff = incoming: this
  // mechanism genuinely yields no margin there, and the margin
  // shrinks again once the rate bottoms out at 1.
  const projRate = st.rateProj != null && st.rateProj >= 1 ? st.rateProj : rate;
  const incomingEff = Math.ceil(incoming * rate / projRate);
  if (res.chains > 0) {
    v += res.chains * res.chains * 100 + res.erasedOjama * 9;
    v += ojamaDigBonus(st.board, res); // v12: prioritise real one-chain ojama digs
    if (incoming > 0 || (st.oppEval && (st.oppEval.dying || st.oppEval.threat))) v += genValue(gen, 5); // v10g
    v += allClearAimValue(res, false, null);
    if (res.allClear) v += 300; // + fever-time stock (+5s) small value
    if (incoming > 0) {
      if (gen >= incoming) {
        // Full offset — good, but weighed rather than automatic: it is
        // worth a lot when absorbing the (margined) hit would endanger
        // the field, and little when the field could simply have taken
        // the hit and kept building.
        const absorbBoard = dropOjama(st.board, incomingEff);
        const absorbField = fieldOf(absorbBoard);
        let bonus = 1200 + genValue(gen, 6);
        if (isDead(absorbBoard) || absorbField.avgH >= 9.5) bonus += 2500; // offset or (nearly) die
        else if (absorbField.crowded || absorbField.avgH >= 8) bonus += 800;
        // Opponent about to fire a big chain: offsetting now also
        // answers the coming attack, so it outranks absorbing.
        if (st.oppEval && st.oppEval.threat) bonus += 800;
        v += bonus;
      } else {
        v += genValue(gen, 6) + 250 + (fieldOf(st.board).avgH >= 7.5 ? 250 : 0)
          + (st.oppEval && st.oppEval.threat ? 400 : 0); // partial counter vs threat
      }
      // v10e: absorbable incoming does not excuse firing 3-7 chains
      // at the root either (offset bonus above otherwise made mid
      // fires win in battle training). Exempt when absorbing would
      // be dangerous, choke is high, opponent dying, digging/all-clear.
      {
        const field0 = fieldOf(st.board);
        const absorbB = dropOjama(st.board, incomingEff);
        const absorbDanger = isDead(absorbB) || fieldOf(absorbB).crowded;
        if (res.chains >= 3 && res.chains < 8 && !res.allClear && res.erasedOjama === 0
            && !field0.crowded && !absorbDanger && incoming <= Math.min(12, absorbCap(st.board))
            && !(st.oppEval && st.oppEval.dying)) {
          v -= (8 - res.chains) * 800;
        }
      }
      // v11i: only chain steps that begin while warning remains grant
      // gauge. Earlier chain steps may have offset the warning already.
      const steps = gaugeGainWhileWarning(res, rate, incoming);
      const gaugeAfter = Math.min(7, Math.max(0, st.gauge) + steps);
      if (gaugeAfter >= 7 && st.gauge < 7) v += 6000;
      else v += 120 * steps;
    } else {
      const pot = rootPotential(st, chainTable);
      const sh = spawnHeightOf(st.board);
      // Normal play aims for at least an 11-chain (or the board's
      // measured potential when higher). Do not scale this discipline
      // by board height: a tall normal build is not automatically a
      // reason to fire. Actual danger is assessed separately from the
      // whole-field distribution below.
      const target = Math.max(pot, 11);
      const danger = dangerOf(st.board);
      const effDiscF = mainlineDiscF(danger.discF, res, !!(st.oppEval && st.oppEval.dying));
      if (res.chains < target) {
        v -= (target - res.chains) * 650 * effDiscF;
      }
      // Mid-chain root discipline, mirroring the beam's v10e term
      // (the root previously had none in quiet positions).
      if (res.chains >= 3 && res.chains < 8 && !res.allClear && res.erasedOjama === 0
          && !(st.oppEval && st.oppEval.dying)) {
        v -= (8 - res.chains) * 600 * effDiscF;
      }
      // Keep 7-9 chain main-line fires on the normal build path
      // from winning prematurely. All-clear, ojama digging, and
      // finishing fires against a dying opponent remain exempt.
      if (res.chains >= 7 && res.chains < 10 && !res.allClear && res.erasedOjama === 0
          && !(st.oppEval && st.oppEval.dying)) {
        v -= (10 - res.chains) * 700 * effDiscF;
      }
      const opp = st.oppEval || null;
      v -= wasteFirePenalty(res, true, sh, !!(opp && opp.dying), st.board, pot);
      // v10 opponent reading (vs mode only; st.oppEval is null in
      // solo modes, so this whole block is inert there).
      if (opp && opp.dying && res.chains >= 1 && res.chains <= 2) {
        v += 2500 + genValue(gen, 30); // finishing fire: ojama now can end it
        if (isKillFire(res)) v += 2500; // aim for the same-colour double erase
      }
      if (opp && opp.threat && res.chains >= 3 && gen >= 6) {
        v += 1000; // early harassment before their big chain lands
      }
      // Emergency fire to survive — but not by firing the main
      // line at 7-9 chains (v10j): that bonus made tall-board
      // 7-8 chain fires win over building one more move. Digging
      // fires (<7) and real big fires (>=10) keep it.
      if (danger.dangerous && res.chains >= 3 && (res.chains < 7 || res.chains >= 10)) v += 2000; // v10k: whole-field crowded only
      // v11f: allow 7-9 main-line fires when they measurably lower
      // dangerous spawn columns; safe tall builds remain disciplined.
      v += emergencyMainlineFireBonus(st.board, res, !!(st.oppEval && st.oppEval.dying));
      if (res.chains >= 8) v += (res.chains - 7) * 600;
      if (res.chains >= 10) v += (res.chains - 9) * 1200;
      if (res.chains >= 12) v += (res.chains - 11) * 1500;
      if (st.oppWarn >= 10 && gen >= st.oppWarn) v += 1500; // counter-fire
    }
  } else if (incoming > 0) {
    // Deliberate absorb （受ける）: how much this field can take is a
    // function of its leeway (see absorbCap), not a flat number. When
    // the hit fits the leeway and the margined drop still lands safely,
    // taking it to keep building a high-potential field is a positive
    // choice. The actual (non-projected) residual drop is applied below.
    const cap = TUNE.absorbMax != null ? TUNE.absorbMax : absorbCap(st.board);
    // Against a threatening opponent the next hit is already
    // coming: absorb only well inside the non-lethal range
    // (tighter cap fraction and spawn-height gate, halved bonus),
    // so offset/counter lines win the comparison instead.
    const threat = !!(st.oppEval && st.oppEval.threat);
    const capEff = threat ? Math.floor(cap * 0.6) : cap;
    if (incoming <= capEff) {
      const boardEff = incomingEff === incoming ? board : dropOjama(res.board, incomingEff);
      const effField = fieldOf(boardEff);
      if (!isDead(boardEff) && !effField.crowded && effField.avgH <= (threat ? 6.5 : 8)) {
        const pot = rootPotential(st, chainTable);
        v += pot * (TUNE.absorbPotW != null ? TUNE.absorbPotW : 150) * (threat ? 0.5 : 1);
      }
    }
  }
  // Materialise the exact residual of this warning after the move. This
  // applies to both deliberate receives and partial offsets by a fire.
  const received = applyIncomingAfterFire(res.board, incoming, res.chains > 0 ? gen : 0);
  board = received.board;
  return { value: v, board, receivedAmount: received.amount, receiveDead: received.dead };
}

// Root-move context value, fever state.
function feverRootValue(res, st, rate, incoming, chainTable, bigPiece) {
  const gen = Math.floor(res.score / rate);
  const layers = st.layer1 + st.layer2;
  let v = 0;
  let board = res.board;
  if (res.chains > 0) {
    const success = res.chains >= st.req || res.allClear;
    if (success) {
      let tg = Math.min(Math.max(res.chains - 2, 0), 15) / 13 * 6.5;
      if (res.allClear) tg += 5;
      v += 34000 + tg * 60;
      v += allClearAimValue(res, true, st.req); // fever all-clear / near-clear aiming
      // Extension bonus (v10d): chains beyond the seed requirement
      // are rewarded, not penalised — stronger at low req, where
      // Hakuho found the AI fired the seed as-is instead of
      // extending it. Base success was lowered 50000 -> 34000 and
      // beam success raised (fireGeneric) so a build-then-extend
      // line can actually beat firing immediately.
      const excess = Math.max(0, res.chains - st.req);
      v += excess * (st.req <= 6 ? 5500 : 2000) + excess * excess * 400; // v10h
      // Hold incentive: with fever time left and a reachable
      // extension above what this fire achieves, firing a low
      // seed now is discounted by the extension forgone.
      if (!res.allClear && st.req <= 8 && st.remain >= 8 && excess === 0) {
        // Firing a low seed exactly at requirement while time
        // remains forgoes the extension a build move could add.
        // The old gate required potential1 > chains+1, but a seed
        // board's one-drop potential is normally exactly req, so
        // it almost never fired (v10f). Discount by the extension
        // value at stake instead; all-clear and already-extended
        // fires are exempt above.
        v -= st.req <= 6 ? 10000 : 4000; // v10h
      }
    } else if (incoming > 0) {
      // Fever-side danger: clearing at all prevents the drop — defense
      // outranks the seed-waste penalty.
      v += 2000 + res.erasedOjama * 9;
    } else {
      // Graded seed waste: fever continues at a lower seed level after
      // a sub-threshold clear, so the cost scales with the shortfall
      // instead of a flat cliff (a flat -20000 made every root equal
      // whenever success was unreachable this move).
      v -= 3000 + (st.req - res.chains) * 2500;
      v += allClearAimValue(res, true, st.req); // v9: sub-req fires can still aim at all-clear
    }
    const surplus = Math.max(0, gen - layers); // two-layer offset first
    v += genValue(surplus, 10);
    v += res.erasedOjama * 9;
    if (st.remain <= 4 && !success) v -= 8000;
    v += feverEmergencyFireBonus(st.board, res, st.req, 0, !!bigPiece);
  } else {
    if (st.remain <= 4) v -= 8000;
  }
  // During Fever only the active Fever-field batch (incoming = KEEP) falls.
  // Normal-layer ojama may still be offset by generated power, but it does
  // not fall onto the Fever field here.
  const received = applyIncomingAfterFire(res.board, incoming, res.chains > 0 ? gen : 0);
  board = received.board;
  v += feverWeakAbsorbBonus(st.board, incoming, received);
  return { value: v, board, receivedAmount: received.amount, receiveDead: received.dead };
}

// ------------------------------------------------- expected-value futures
// ama §3.2 (v5 item 3), reduced form. ama extends an exhausted queue
// with predetermined futures and picks the root by summed best-chain
// score across them. Here the visible queue (<= 8 pieces) is what the
// main beam searches; the EV pass then continues only the TOP roots'
// best lines with a few sampled futures, and mixes the averaged
// future rank into the root choice. Futures are drawn from the
// character's tsuno distribution as realised in the visible queue:
// shapes (colour-slot patterns + axis) are resampled from the queue's
// own pieces and re-coloured at random — the bridge exposes no
// pattern table, and the queue is itself drawn from the character's
// table, 3-puyo splits / 3-same / dekapuyo included. Per ama's own
// caution, invented same-colour pairs are excluded (a two-slot shape
// never receives c1 == c2), which would inflate expected chains;
// genuinely one-slot shapes (3-same, deka) keep their form.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashState(board, queue) {
  let hh = 2166136261 >>> 0;
  for (let i = 0; i < 160; i++) { hh ^= board[i]; hh = Math.imul(hh, 16777619); }
  for (const p of queue) {
    const s = p.code + p.axis;
    for (let i = 0; i < s.length; i++) { hh ^= s.charCodeAt(i); hh = Math.imul(hh, 16777619); }
  }
  return hh >>> 0;
}

function sampleFutures(queue, count, rng) {
  const shapes = queue.map(p => {
    let pat = '';
    const slotOf = new Map();
    for (const ch of p.code) {
      const dgt = ch.charCodeAt(0) - 48;
      if (!(dgt > 0)) { pat += '0'; continue; }
      if (!slotOf.has(dgt)) slotOf.set(dgt, slotOf.size + 1);
      pat += String(slotOf.get(dgt));
    }
    return { pat, axis: p.axis };
  });
  const out = [];
  for (let i = 0; i < count; i++) {
    const s = shapes[Math.floor(rng() * shapes.length)];
    const c1 = 2 + Math.floor(rng() * 4);
    let c2 = 2 + Math.floor(rng() * 4);
    if (s.pat.indexOf('2') >= 0 && c1 === c2) c2 = 2 + ((c2 - 1) % 4); // != c2, stays in 2..5
    let code = '';
    for (const ch of s.pat) code += ch === '1' ? String(c1) : ch === '2' ? String(c2) : '0';
    out.push({ code, axis: s.axis });
  }
  return out;
}

// Continue one root's best line over sampled future pieces with a
// narrow beam; returns the best rank reached (never below the seed
// state's own rank, so an aborted/empty extension is neutral).
// Runs inside planFromState's work budget: its expansions and evals
// are charged to WORK_LEFT exactly like the main beam's, and it
// stops at the same exhaustion / runaway-guard conditions.
function extendLine(seed, pieces, chainTable, rate, fever, req, quiet) {
  let beam = [seed];
  let expansions = 0;
  for (let depth = 0; depth < pieces.length; depth++) {
    const piece = pieces[depth];
    const discount = Math.pow(0.85, MAX_PIECES + depth);
    const nextMap = new Map();
    let aborted = false;
    for (const s of beam) {
      if (isDead(s.board) || s.terminal) continue; // dead and fever-fired boards are terminal — never expanded
      for (const pl of placements(s.board, piece)) {
        expansions++;
        WORK_LEFT -= COST_EXPANSION;
        if ((expansions & 15) === 0 && (WORK_LEFT <= 0 || Date.now() > WALL_DEADLINE)) { aborted = true; break; }
        const res = resolve(pl.placed, chainTable, 4);
        const acc = s.acc + fireGeneric(res, rate, fever, req, s.pot, quiet, s.spawnH, 99, null, s.board) * discount;
        const sig = boardSig(res.board);
        const prev = nextMap.get(sig);
        if (!prev || acc > prev.acc) nextMap.set(sig, { board: res.board, acc, pot: 0, spawnH: 0, rank: -Infinity });
      }
      if (aborted) break;
    }
    if (nextMap.size === 0) break;
    const arr = Array.from(nextMap.values());
    for (const s of arr) {
      if (s.terminal && s.rank != null) continue; // carried fever-fire rank stands (v10f)
      const ev = evalBoardFull(s.board, chainTable, fever);
      s.pot = ev.pot;
      s.spawnH = ev.spawnH;
      s.rank = s.acc + ev.value;
    }
    arr.sort((a, z) => z.rank - a.rank);
    beam = arr.slice(0, TUNE.evBeamW != null ? TUNE.evBeamW : 8);
    if (aborted) break;
  }
  let best = seed.rank;
  for (const s of beam) if (s.rank > best) best = s.rank;
  return best;
}

// ------------------------------------------------------------------ search
// st: {board, queue, fever, gauge, remain, req, seed, keep, myWarn, oppWarn, oppKeep,
//      layer1, layer2, bonusN, bonusF, rates, elapsed, oppGauge, oppFever,
//      budgetMs?, workUnits?}
function incomingAmounts(st) {
  // v12: layer2 is the Muse-compatible Fever keep input. Prefer the
  // dedicated KEEP argument, but fall back to layer2 if KEEP was left
  // unconnected in the Scratch bridge. Both are the same game variable.
  const keepInput = Number(st.keep) > 0 ? Number(st.keep) : Number(st.layer2) || 0;
  const keep = Math.min(30, Math.max(0, keepInput));
  const normal = Math.min(30, Math.max(0,
    (st.oppWarn || 0) - (st.myWarn || 0) - keep));
  const fever = keep;
  return { normal, fever, active: st.fever ? fever : normal };
}

// The amount which actually remains to fall after the current clear.
// Incoming is the current field's pending batch; generated firepower
// offsets it first. A batch is never allowed to exceed 30.
function pendingOjama(incoming, generated) {
  const pending = Math.min(30, Math.max(0, Math.floor(Number(incoming) || 0)));
  const offset = Math.max(0, Math.floor(Number(generated) || 0));
  return Math.max(0, pending - offset);
}

// Materialise the received field, rather than approximating the hit by
// adding height penalties. The returned board is the one passed to the
// normal evaluator and beam search.
function receiveOjama(board, amount) {
  const n = Math.min(30, Math.max(0, Math.floor(Number(amount) || 0)));
  const receivedBoard = n > 0 ? dropOjama(board, n) : board.slice();
  const h = heightsOf(receivedBoard);
  return {
    board: receivedBoard,
    amount: n,
    dead: isDead(receivedBoard),
    chokeH: Math.max(h[3], h[4]),
    avgH: (h[1] + h[2] + h[3] + h[4] + h[5] + h[6]) / 6,
  };
}

function applyIncomingAfterFire(board, incoming, generated) {
  const amount = pendingOjama(incoming, generated);
  return receiveOjama(board, amount);
}

// Muse v11f's per-step rule: a chain step contributes +1 gauge only if
// warning remains immediately BEFORE that step resolves. This avoids
// crediting later steps after an earlier step has already offset the hit.
function gaugeGainWhileWarning(res, rate, incoming) {
  const pending = Math.min(30, Math.max(0, Math.floor(Number(incoming) || 0)));
  const r = Number(rate);
  if (!res || pending <= 0 || !(r >= 1)) return 0;
  let cumulativeScore = 0;
  let steps = 0;
  for (const step of (res.steps || [])) {
    if (Math.floor(cumulativeScore / r) < pending) steps++;
    cumulativeScore += Math.max(0, Number(step.score) || 0);
  }
  return Math.min(7, steps);
}

// When every candidate is forbidden by a hard post-drop death check,
// choose the least-bad emergency line: first minimise choke height,
// then total height, and only then prefer its immediate clear.
function emergencyRootSafetyScore(root) {
  const h = heightsOf(root.board);
  let total = 0, maxH = 0;
  for (let x = 1; x <= 6; x++) {
    total += h[x];
    if (h[x] > maxH) maxH = h[x];
  }
  const choke = Math.max(h[3], h[4]);
  return -choke * 100000 - (h[3] + h[4]) * 10000 - total * 100 - maxH * 10
    + (root.res ? root.res.chains * 5 + root.res.erasedOjama : 0);
}

// If all accumulated/root evaluations are missing or non-finite, choose
// directly from already-generated legal roots. This is intentionally
// independent of the normal ranking maps and all optional evaluation passes.
function fallbackRootFromCandidates(roots) {
  if (!Array.isArray(roots) || roots.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const r of roots) {
    if (!r || !Number.isInteger(r.px) || !Number.isInteger(r.d) || !r.board || !r.res) continue;
    let score = emergencyRootSafetyScore(r);
    if (!r.dead) score += 100000000;
    if (!r.hardNG) score += 10000000;
    if (!r.ng) score += 1000000;
    score += (r.res.chains || 0) * 500 + (r.res.erasedOjama || 0) * 150;
    if (Number.isFinite(r.rank)) score += Math.max(-100000, Math.min(100000, r.rank)) * 0.01;
    if (score > bestScore) { bestScore = score; best = r; }
  }
  return best;
}

function resetPlanRuntime() {
  WORK_LEFT = Infinity;
  WALL_DEADLINE = Infinity;
  EVAL_CACHE = null;
}

function applyFeverSuccessFireNG(roots, req) {
  const successAvailable = roots.some(r => !r.hardNG && !r.dead
    && r.res && r.res.chains > 0 && (r.res.chains >= req || r.res.allClear));
  if (!successAvailable) return false;
  for (const r of roots) {
    if (r.hardNG || !r.res || r.res.chains <= 0) continue;
    if (r.res.chains < req && !r.res.allClear) {
      r.ng = 1;
      r.ngReason = 'fever-failed-fire-while-success-available';
    }
  }
  return true;
}

function planFromState(st) {
  const chainTable = decodeBonus(st.fever ? st.bonusF : st.bonusN, st.fever);
  const rates = parseInts(st.rates);
  const rate = rateAt(rates, st.elapsed || 0);
  // Projected rate for the firepower margin (see normalRootValue):
  // the opponent's attack lands later than the current estimate, at
  // a lower rate. The exact landing moment is not in the state, so
  // the projection horizon is one attack cycle (TUNE.marginHorizonSec,
  // default 20s) — an approximation, but it follows the real rate
  // curve instead of a flat markup.
  const horizonSec = TUNE.marginHorizonSec != null ? TUNE.marginHorizonSec : 20;
  st.rateProj = rateAt(rates, (st.elapsed || 0) + horizonSec);
  // v11g: these are two distinct incoming layers. In normal play,
  // actual opponent fire minus our outgoing display-warning and the
  // fever-field keep amount determines the normal-field drop. In fever,
  // the fever-field warning is its own independent amount.
  const incoming = incomingAmounts(st).active;
  const queue = st.queue || [];
  if (!queue.length || !st.board) return null;
  const budgetMs = st.budgetMs != null ? st.budgetMs : (TUNE.budgetMs != null ? TUNE.budgetMs : PLAN_BUDGET_MS);
  const t0 = Date.now();
  // Work-unit budget (merged from v4w): the ms figure only calibrates
  // how many work units this plan may spend; the search stops on
  // units, not on the clock, so contention cannot eat the search
  // itself. The wall clock survives only as a runaway guard
  // (WALL_CAP_MS / TUNE.wallCapMs).
  const workBudget = st.workUnits != null ? st.workUnits
    : (TUNE.workUnits != null ? TUNE.workUnits : Math.round(budgetMs * WORK_PER_MS));
  WORK_LEFT = workBudget;
  WALL_DEADLINE = t0 + (TUNE.wallCapMs != null ? TUNE.wallCapMs : WALL_CAP_MS);
  EVAL_CACHE = new Map();
  // v12b: opponent evaluation uses the opponent's own normal/Fever
  // chain table and visible current/next/next-next queue. In solo modes
  // st.oppBoard stays null and this path is completely skipped.
  const oppChainTable = decodeBonus(st.oppFever ? st.bonusF : st.bonusN, !!st.oppFever);
  st.oppEval = st.oppBoard ? oppEvalCached(st.oppBoard, oppChainTable, st.oppQueue) : null;
  // When the EV pass is on, the main beam stops early so the futures
  // pass has work left inside the same total budget. The reserve is
  // converted from its ms denomination (TUNE.evReserveMs, default
  // 35 ms) at the same WORK_PER_MS rate as the total: the split is a
  // WORK-UNIT split, not a wall-clock sub-deadline. The main phase
  // ends when WORK_LEFT reaches mainFloor (= the reserve); the EV
  // pass then spends from that remainder under the same counter, its
  // expansions/evals charged exactly like the beam's. Nothing in the
  // EV path consults the clock except the shared WALL_DEADLINE
  // runaway guard, so enabling EV does not reintroduce a wall-clock
  // operative budget.
  // The EV pass is a build-phase tool: normal mode only (Fever root
  // logic is time-critical and its horizon is the seed, not the
  // foundation).
  const evOn = evEnabled() && !st.fever && queue.length >= 2;
  const evReserveUnits = evOn ? Math.round((TUNE.evReserveMs != null ? TUNE.evReserveMs : 35) * WORK_PER_MS) : 0;
  const mainSpend = Math.max(Math.round(40 * WORK_PER_MS), workBudget - evReserveUnits);
  const mainFloor = Math.max(0, workBudget - mainSpend);

  // Root expansion with full context evaluation. Each state carries its
  // rank (acc + static eval) and real chain potential, computed once.
  const roots = [];
  for (const pl of placements(st.board, queue[0])) {
    const res = resolve(pl.placed, chainTable, 4);
    const ctx = st.fever
      ? feverRootValue(res, st, rate, incoming, chainTable, isBigPuyoPiece(queue[0]))
      : normalRootValue(res, st, rate, incoming, chainTable);
    const ev = evalBoardFull(ctx.board, chainTable, st.fever);
    const rootDead = isDead(ctx.board);
    const receivedNow = ctx.receivedAmount != null ? ctx.receivedAmount
      : pendingOjama(incoming, res.chains > 0 ? Math.floor(res.score / rate) : 0);
    roots.push({
      px: pl.px, d: pl.d, res,
      acc: ctx.value - tornPenalty(pl),
      board: ctx.board,
      dead: rootDead,
      hardNG: rootDead,
      ng: rootDead ? 1 : 0,
      ngReason: rootDead ? (receivedNow > 0 ? 'receive-would-choke' : 'placement-would-choke') : '',
      receivedAmount: receivedNow,
      key: pl.px + ',' + pl.d,
      rank: ctx.value - tornPenalty(pl) + ev.value,
      vc: ev.vc,
      pot: ev.pot,
      spawnH: ev.spawnH,
      // Fever fire is terminal (Hakuho 2026-12-11): once the seed
      // chain fires, the real board is replaced by the next seed, so
      // evaluating lines beyond the fire only invents moves that
      // block the firing point. Static eval of the post-fire board
      // stays; expansion beyond it does not.
      terminal: !!(st.fever && res.chains > 0 && (res.chains >= st.req || res.allClear)), // v12: every successful seed fire ends this line
    });
  }
  if (!roots.length) {
    // First-stage fallback: the strategic root search found no legal
    // placements. Re-run the independent safe-placement selector before
    // giving up; it does not depend on root NG/evaluation state.
    const fb = fallbackMove(st);
    resetPlanRuntime();
    if (fb) {
      LAST_DEBUG_LINES = ['fallback=legal-placement-after-empty-root', `x=${fb.x} d=${fb.d} score=${Math.round(fb.score || 0)}`];
      return { x: fb.x, d: fb.d, value: fb.score || 0, chains: fb.chains || 0, score: fb.score || 0, fallback: 'empty-root' };
    }
    LAST_DEBUG_LINES = ['fallback=unavailable-no-legal-placement'];
    return null;
  }

  // v11h NG evaluation point: a quiet normal-field fire is forbidden when
  // there is a safe non-firing placement that preserves a meaningful chain
  // potential. This is a hard candidate filter, not a score penalty. Never
  // apply it to Fever seeds, incoming-warning defense, all-clears, ojama digs,
  // opponent emergencies, or dangerous/crowded positions.
  const ngContext = !st.fever && incoming <= 0 &&
    !(st.oppEval && (st.oppEval.threat || st.oppEval.dying)) &&
    !dangerOf(st.board, false).dangerous;
  if (ngContext) {
    const safeBuildExists = roots.some(r => {
      if (r.res.chains !== 0 || r.dead || r.hardNG) return false;
      const f = fieldOf(r.board);
      return !f.crowded && f.avgH <= 8 && r.pot >= 8;
    });
    if (safeBuildExists) {
      for (const r of roots) {
        if (r.hardNG) continue; // preserve the independent receive/death NG reason
        if (r.res.chains > 0 && r.res.chains < 10 && !r.res.allClear && r.res.erasedOjama === 0) {
          r.ng = 1;
          r.ngReason = 'safe-build-available';
        } else {
          r.ng = 0;
          r.ngReason = '';
        }
      }
    }
  }
  // v12: if a live one-move seed success exists, reject failed firing
  // points while leaving non-firing build moves available.
  if (st.fever) applyFeverSuccessFireNG(roots, st.req);
  const allRoots = roots.slice();
  const allowedRoots = roots.filter(r => !r.ng && !r.hardNG);
  const nonHardRoots = roots.filter(r => !r.hardNG);
  let ngFallbackMode = 'none';
  let selectedRoots;
  if (allowedRoots.length) {
    selectedRoots = allowedRoots;
  } else if (nonHardRoots.length) {
    // If only the conditional early-fire rule blocked everything, release
    // that soft NG rather than manufacture a loss.
    selectedRoots = nonHardRoots;
    ngFallbackMode = 'release-soft-ng';
  } else {
    // All legal roots receive a lethal hit. Keep the single least-dangerous
    // emergency line; it remains marked hard NG for logging/diagnostics.
    const emergency = allRoots.slice().sort((a, b) =>
      emergencyRootSafetyScore(b) - emergencyRootSafetyScore(a))[0];
    selectedRoots = emergency ? [emergency] : [];
    ngFallbackMode = 'least-bad-hard-ng';
  }
  roots.length = 0;
  roots.push(...selectedRoots);

  // v7 fix 1 (death terminal propagation): a root whose resulting
  // board is dead is pinned to DEATH_VALUE here, and the beam update
  // below never raises a dead root's entry — pre-fix, descendants of
  // a dead board could resurrect deeper in the beam and that value
  // was recorded under the dead root's key.
  const deadRoots = new Set();
  const bestByRoot = new Map();
  for (const r of roots) {
    if (r.dead) { deadRoots.add(r.key); bestByRoot.set(r.key, DEATH_VALUE); }
    else bestByRoot.set(r.key, r.rank);
  }
  let lastDepthBest = new Map();
  // v10e: an absorbable hit does not excuse a mid-chain fire.
  // In battle training warnings are almost always present, so
  // incoming===0 rarely held and the quiet discipline never
  // applied live (Hakuho: avg 5-7 chains, no 8+). Treat incoming
  // within absorbCap as quiet for discipline purposes; a lethal
  // or unabsorbable hit still exempts offset/counter fires.
  const quiet = !st.fever && (incoming === 0 || incoming <= Math.min(12, absorbCap(st.board)));

  // Beam search over the remaining queue.
  let beam = roots.map(r => ({ board: r.board, acc: r.acc, rootKey: r.key, vc: r.vc, pot: r.pot, spawnH: r.spawnH, terminal: r.terminal, feverIdle: st.fever && st.req >= 15 && r.res.chains === 0 ? 1 : 0 }));
  const maxDepth = Math.min(queue.length, MAX_PIECES);
  let expansions = 0;
  for (let depth = 1; depth < maxDepth; depth++) {
    if (WORK_LEFT <= mainFloor || Date.now() > WALL_DEADLINE) break;
    const piece = queue[depth];
    const discount = Math.pow(0.85, depth);
    const nextMap = new Map(); // board signature -> state (best acc kept)
    let aborted = false;
    for (const s of beam) {
      if (s.terminal) {
        // v10f: fever-fired states are terminal in the main beam
        // too (only extendLine skipped them before). Expanding the
        // post-fire board invented moves on a board the next seed
        // replaces, inflating fire-now lines past any extension.
        // Carry the state through at its rank so the deepest-depth
        // snapshot still compares it against build lines.
        const sig = boardSig(s.board) + 'T';
        const prevT = nextMap.get(sig);
        if (!prevT || s.acc > prevT.acc) {
          nextMap.set(sig, { board: s.board, acc: s.acc, rootKey: s.rootKey, vc: s.vc, pot: s.pot, spawnH: s.spawnH, terminal: true, feverIdle: s.feverIdle || 0, rank: s.rank });
        }
        continue;
      }
      if (isDead(s.board)) continue; // v7 fix 1: dead boards are terminal — never expanded
      for (const pl of placements(s.board, piece)) {
        expansions++;
        WORK_LEFT -= COST_EXPANSION;
        // Per-expansion cost varies ~100x with how much the placed
        // board cascades; the work counter is charged per expansion,
        // so exhaustion is detected exactly — this check runs every
        // 16 to also poll the runaway wall-clock guard, and to stop
        // the main phase at mainFloor (the EV reserve; 0 when EV is
        // off, i.e. plain exhaustion).
        if ((expansions & 15) === 0 && (WORK_LEFT <= mainFloor || Date.now() > WALL_DEADLINE)) { aborted = true; break; }
        const res = resolve(pl.placed, chainTable, 4);
        const priorIdle = s.feverIdle || 0;
        const feverIdle = st.fever && st.req >= 15
          ? (res.chains > 0 ? 0 : priorIdle + 1) : 0;
        let acc = s.acc + fireGeneric(res, rate, st.fever, st.req, s.pot, quiet, s.spawnH, depth, st.oppEval, s.board, priorIdle, isBigPuyoPiece(piece)) * discount;
        if (st.fever && st.req >= 15 && res.chains === 0) {
          acc -= feverNoFirePenalty(res.board, st.req, feverIdle) * discount;
        }
        const sig = boardSig(res.board);
        const terminal = !!(st.fever && res.chains > 0 && (res.chains >= st.req || res.allClear));
        // Idle count changes the 15-seed emergency deadline, so it is part
        // of the dedup key; otherwise a short-idle route could erase an
        // overdue route to the same board.
        const mapKey = sig + (terminal ? 'T' : '')
          + (st.fever && st.req >= 15 ? 'I' + feverIdle : '');
        const prev = nextMap.get(mapKey);
        if (!prev || acc > prev.acc) nextMap.set(mapKey, { board: res.board, acc, rootKey: s.rootKey, vc: 0, pot: 0, spawnH: 0, terminal, feverIdle });
      }
      if (aborted) break;
    }
    if (nextMap.size === 0) break;
    let arr = Array.from(nextMap.values());
    // Cheap pre-filter on accumulated value before paying for full evals.
    if (arr.length > 350) {
      arr.sort((a, z) => z.acc - a.acc);
      arr = arr.slice(0, 350);
    }
    // Rank each candidate exactly once, then sort by the stored rank.
    let n = 0;
    for (const s of arr) {
      const ev = evalBoardFull(s.board, chainTable, st.fever);
      s.vc = ev.vc;
      s.pot = ev.pot;
      s.spawnH = ev.spawnH;
      s.rank = s.acc + ev.value;
      // Evals are the other high-variance unit (a chain-ready board's
      // eval can cost 100x a quiet board's): each one already charged
      // its work in evalBoardFull; poll exhaustion every 4.
      if ((++n & 3) === 0 && (WORK_LEFT <= mainFloor || Date.now() > WALL_DEADLINE)) { aborted = true; break; }
    }
    arr.sort((a, z) => (z.rank || -Infinity) - (a.rank || -Infinity));
    // v10h beam diversity: cap states per root. Pure rank order let
    // descendants of an already-fired root (acc carries the whole
    // fire value, thousands above any build state) fill every beam
    // slot, pruning second-chain / fever-extension build lines
    // before they could fire (Hakuho: after one big chain only
    // 1-2 chains; 5-seed never extended). Leftover slots backfill
    // in rank order so the cap never shrinks the beam.
    {
      const width = TUNE.beamW != null ? TUNE.beamW : BEAM_WIDTH;
      const perRootCap = TUNE.beamPerRoot != null ? TUNE.beamPerRoot : 16;
      const counts = new Map();
      const picked = [];
      const rest = [];
      for (const s of arr) {
        const c = counts.get(s.rootKey) || 0;
        if (c < perRootCap && picked.length < width) { picked.push(s); counts.set(s.rootKey, c + 1); }
        else rest.push(s);
      }
      for (const s of rest) { if (picked.length >= width) break; picked.push(s); }
      beam = picked;
    }
    for (const s of beam) {
      if (deadRoots.has(s.rootKey)) continue; // v7 fix 1: dead roots stay pinned to DEATH_VALUE
      if (s.rank > (bestByRoot.get(s.rootKey) || -Infinity)) bestByRoot.set(s.rootKey, s.rank);
    }
    // Snapshot this depth's per-root best: the final root choice is made
    // from the DEEPEST completed depth's snapshot, so roots are compared
    // by the value of their whole visible line at one horizon — not by
    // whichever intermediate depth happened to peak highest (that let
    // immediate root effects masquerade as line value).
    const snap = new Map();
    for (const s of beam) {
      if (s.rank != null && s.rank > (snap.get(s.rootKey) != null ? snap.get(s.rootKey) : -Infinity)) {
        snap.set(s.rootKey, s.rank);
      }
    }
    if (snap.size) lastDepthBest = snap;
    if (aborted) break;
  }

  let bestKey = null;
  let bestVal = -Infinity;
  for (const r of roots) {
    // Primary: deepest completed horizon; fallback: best shallower value.
    // Ignore undefined/NaN/Infinity rather than letting one poison ranking.
    let val = lastDepthBest.get(r.key);
    if (val == null) val = bestByRoot.get(r.key);
    if (Number.isFinite(val) && val > bestVal) { bestVal = val; bestKey = r; }
  }
  // EV pass (v5 item 3): re-rank the top roots by mixing in the
  // average rank their best lines reach over sampled futures. Only
  // top roots are re-scored, on the same value scale (a convex mix),
  // so a root outside the top set can never be promoted by futures
  // alone, and an aborted pass leaves the visible-queue choice
  // untouched.
  if (evOn && bestKey && WORK_LEFT > 0) {
    const valOf = r => {
      let v = lastDepthBest.get(r.key);
      if (v == null) v = bestByRoot.get(r.key);
      return Number.isFinite(v) ? v : (Number.isFinite(r.rank) ? r.rank : -Infinity);
    };
    const ranked = roots.slice().sort((a, z) => valOf(z) - valOf(a));
    const topK = ranked.slice(0, Math.min(TUNE.evRoots != null ? TUNE.evRoots : 2, ranked.length));
    const seedOf = new Map();
    for (const s of beam) {
      const cur = seedOf.get(s.rootKey);
      if (!cur || s.rank > cur.rank) seedOf.set(s.rootKey, s);
    }
    for (const r of topK) {
      if (!seedOf.has(r.key)) {
        seedOf.set(r.key, { board: r.board, acc: r.acc, rank: r.rank, pot: r.pot, spawnH: r.spawnH });
      }
    }
    const rng = mulberry32(hashState(st.board, queue));
    const nFut = TUNE.evFutures != null ? TUNE.evFutures : 2;
    const nExtra = TUNE.evExtra != null ? TUNE.evExtra : 3;
    const futureAvg = new Map();
    for (let f = 0; f < nFut; f++) {
      if (WORK_LEFT <= 0) break;
      const fut = sampleFutures(queue, nExtra, rng);
      for (const r of topK) {
        const v = extendLine(seedOf.get(r.key), fut, chainTable, rate, st.fever, st.req, quiet);
        futureAvg.set(r.key, (futureAvg.get(r.key) || 0) + v / nFut);
      }
    }
    const lam = TUNE.evLambda != null ? TUNE.evLambda : 0.4;
    for (const r of topK) {
      if (!futureAvg.has(r.key)) continue;
      const combined = (1 - lam) * valOf(r) + lam * futureAvg.get(r.key);
      if (Number.isFinite(combined) && combined > bestVal) { bestVal = combined; bestKey = r; }
    }
  }
  let selectionFallback = '';
  if (!bestKey) {
    // Second-stage fallback: every root may have lost its beam/rank value
    // (for example, NaN or all snapshots absent). Choose among already
    // generated legal placements using independent safety/clear metrics.
    bestKey = fallbackRootFromCandidates(roots);
    if (bestKey) {
      bestVal = Number.isFinite(bestKey.rank) ? bestKey.rank : emergencyRootSafetyScore(bestKey);
      selectionFallback = 'final-root-safety';
    } else {
      const fb = fallbackMove(st);
      resetPlanRuntime();
      if (fb) {
        LAST_DEBUG_LINES = ['fallback=final-selection-legal-placement', `x=${fb.x} d=${fb.d} score=${Math.round(fb.score || 0)}`];
        return { x: fb.x, d: fb.d, value: fb.score || 0, chains: fb.chains || 0, score: fb.score || 0, fallback: 'final-selection' };
      }
      LAST_DEBUG_LINES = ['fallback=unavailable-final-selection-and-no-legal-placement'];
      return null;
    }
  }
  // v10i debug breakdown (observational only). finalVal is the value
  // the root was actually compared by (deepest-depth snapshot, or the
  // best-any-depth fallback when pruned from the final beam).
  try {
    const r0 = n => Math.round(n);
    const valOfRoot = r => {
      let v = lastDepthBest.get(r.key);
      if (v == null) v = bestByRoot.get(r.key);
      if (Number.isFinite(v)) return v;
      return Number.isFinite(r.rank) ? r.rank : emergencyRootSafetyScore(r);
    };
    const h0 = heightsOf(st.board);
    const spawnH0 = Math.max(h0[3], h0[4]);
    const pot0 = rootPotential(st, chainTable);
    const lines = [];
    const field0 = fieldOf(st.board);
    const appliedDiscF = fieldOf(st.board).discF;
    lines.push(`fever=${st.fever ? 1 : 0} req=${st.req} quiet=${quiet ? 1 : 0} incoming=${incoming} spawnH=${spawnH0} avgH=${field0.avgH.toFixed(1)} low=${field0.lowCols} maxH=${field0.maxH} discF=${appliedDiscF} turn=${Math.round(structureValue(st.board).turnaround)} upper=${Math.round(structureValue(st.board).upper)} pot=${pot0} elapsed=${st.elapsed || 0} rate=${rate} queue=${queue.length}`);
    if (st.oppEval) lines.push(`opp chokeH=${st.oppEval.chokeH} avgH=${st.oppEval.avgH.toFixed(1)} pot=${st.oppEval.pot} queueFire=${st.oppEval.queueFireChains || 0} in=${st.oppEval.queueFireDepth || 0} queueNodes=${st.oppEval.queueNodes || 0} threat=${st.oppEval.threat ? 1 : 0} dying=${st.oppEval.dying ? 1 : 0}`);
    const bc = bestKey.res;
    if (selectionFallback) lines.push(`selectionFallback=${selectionFallback}`);
    lines.push(`chosen x=${bestKey.px} d=${bestKey.d} chains=${bc.chains} score=${bc.score} receive=${bestKey.receivedAmount || 0} NG=${bestKey.ng ? 1 : 0}:${bestKey.ngReason || 'none'} acc=${r0(bestKey.acc)} rootRank=${r0(bestKey.rank)} finalVal=${r0(bestVal)} potPost=${bestKey.pot} spawnHPost=${bestKey.spawnH}`);
    const hardNGCount = allRoots.filter(r => r.hardNG).length;
    const softNGCount = allRoots.filter(r => r.ng && !r.hardNG).length;
    lines.push(`NG filter=${ngContext ? 1 : 0} hard=${hardNGCount} soft=${softNGCount} excluded=${allRoots.length - roots.length} fallback=${ngFallbackMode}`);
    if (bc.chains > 0 && !st.fever) {
      const target = Math.max(pot0, 11);
      const targetPen = incoming === 0 && bc.chains < target
        ? (target - bc.chains) * 650 : 0;
      lines.push(`fire chains^2*100=${bc.chains * bc.chains * 100} targetPen=-${r0(targetPen)} wastePen=-${r0(wasteFirePenalty(bc, quiet, spawnH0, !!(st.oppEval && st.oppEval.dying), st.board, pot0))} emergencyMainline=+${r0(emergencyMainlineFireBonus(st.board, bc, !!(st.oppEval && st.oppEval.dying)))} allClearAim=${r0(allClearAimValue(bc, false, null))} erasedOjama=${bc.erasedOjama}`);
    }
    const sorted = roots.slice().sort((a, z) => valOfRoot(z) - valOfRoot(a));
    for (const r of sorted.slice(0, 5)) {
      lines.push(`root x=${r.px} d=${r.d} chains=${r.res.chains} acc=${r0(r.acc)} rootRank=${r0(r.rank)} finalVal=${r0(valOfRoot(r))}${r.key === bestKey.key ? ' <=chosen' : ''}`);
    }
    const bestBuild = sorted.find(r => r.res.chains === 0);
    if (bestBuild && bestBuild.key !== bestKey.key) {
      lines.push(`bestBuild x=${bestBuild.px} d=${bestBuild.d} acc=${r0(bestBuild.acc)} rootRank=${r0(bestBuild.rank)} finalVal=${r0(valOfRoot(bestBuild))} potPost=${bestBuild.pot}`);
    }
    const bestFire = sorted.find(r => r.res.chains > 0);
    if (bestFire && bestFire.key !== bestKey.key) {
      lines.push(`bestFire x=${bestFire.px} d=${bestFire.d} chains=${bestFire.res.chains} acc=${r0(bestFire.acc)} rootRank=${r0(bestFire.rank)} finalVal=${r0(valOfRoot(bestFire))}`);
    }
    LAST_DEBUG_LINES = lines;
  } catch (e) { /* debug capture must never break planning */ }
  const out = {
    x: bestKey.px,
    d: bestKey.d,
    value: bestVal,
    chains: bestKey.res.chains,
    score: bestKey.res.score,
    elapsedMs: Date.now() - t0,
    unitsUsed: workBudget - WORK_LEFT,
    fallback: selectionFallback || '',
  };
  WORK_LEFT = Infinity;
  WALL_DEADLINE = Infinity;
  EVAL_CACHE = null;
  return out;
}

// ------------------------------------------------------------- state intake
function stateFromArgs(args) {
  const num = (v, def) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : (def || 0);
  };
  return {
    board: parseBoard(args.BOARD),
    queue: parseQueue(args.QUEUE),
    fever: num(args.FEVER) ? 1 : 0,
    gauge: num(args.GAUGE),
    remain: num(args.REMAIN),
    req: Math.max(1, num(args.REQ, 1)),
    seed: num(args.SEED),
    keep: num(args.KEEP),
    myWarn: num(args.MYWARN),
    oppWarn: num(args.OPPWARN),
    // Opponent's fever-field keep amount is accepted separately so the
    // bridge can provide both players' fever warnings without conflating
    // them with normal-field warning calculations.
    oppKeep: num(args.OPPKEEP),
    layer1: num(args.LAYER1),
    layer2: num(args.LAYER2),
    bonusN: String(args.BONUSN == null ? '' : args.BONUSN),
    bonusF: String(args.BONUSF == null ? '' : args.BONUSF),
    rates: String(args.RATES == null ? '' : args.RATES),
    elapsed: num(args.ELAPSED),
    oppGauge: num(args.OPPGAUGE),
    oppFever: num(args.OPPFEVER) ? 1 : 0,
    // v12b: opponent field and its visible three-piece queue use the
    // same serialization formats as BOARD and QUEUE. They are active only
    // in two-player mode ('vs'); solo-mode behaviour remains unchanged.
    gameMode: String(args.GAMEMODE == null ? '' : args.GAMEMODE).trim().toLowerCase(),
    oppBoard: String(args.GAMEMODE == null ? '' : args.GAMEMODE).trim().toLowerCase() === 'vs'
      ? parseOppBoard(args.OPPBOARD) : null,
    oppQueue: String(args.GAMEMODE == null ? '' : args.GAMEMODE).trim().toLowerCase() === 'vs'
      ? parseQueue(args.OPPQUEUE).slice(0, 3) : [],
    oppEval: null,
  };
}

// Best-effort legal move used when the main search cannot produce one
// (degenerate state, unexpected throw): prefer the placement that
// clears the most, then the one that keeps the spawn columns lowest.
// Returning a real move matters: the Scratch bridge keeps its fallback
// A2_最良x=3 / A2_最良d=0 whenever plan returns '', which reads on
// screen as the AI freezing onto a constant move.
function fallbackMove(st) {
  try {
    const chainTable = decodeBonus(st.fever ? st.bonusF : st.bonusN, st.fever);
    const rate = rateAt(parseInts(st.rates), st.elapsed || 0);
    const incoming = incomingAmounts(st).active;
    let bestAlive = null;
    let bestAny = null;
    for (const pl of placements(st.board, st.queue[0])) {
      const res = resolve(pl.placed, chainTable, 4);
      const gen = res.chains > 0 ? Math.floor(res.score / rate) : 0;
      const received = applyIncomingAfterFire(res.board, incoming, gen);
      const h = heightsOf(received.board);
      const score = res.chains * 1000 - Math.max(h[3], h[4]) * 10 - (h[3] + h[4]);
      const candidate = { x: pl.px, d: pl.d, score, board: received.board, res };
      if (!bestAny || emergencyRootSafetyScore(candidate) > emergencyRootSafetyScore(bestAny)) bestAny = candidate;
      if (!received.dead && (!bestAlive || score > bestAlive.score)) bestAlive = candidate;
    }
    const best = bestAlive || bestAny;
    return best ? { x: best.x, d: best.d, score: best.score, chains: best.res.chains } : null;
  } catch (e) {
    return null;
  }
}

function planFromArgs(args) {
  const st = stateFromArgs(args);
  if (!st.board || !st.queue.length) return '';
  let r = null;
  try {
    r = planFromState(st);
  } catch (e) {
    WORK_LEFT = Infinity; WALL_DEADLINE = Infinity; // never leak stale budget state into later calls
    EVAL_CACHE = null;
    r = null;
  }
  if (!r) {
    const fb = fallbackMove(st);
    if (fb) {
      LAST_DEBUG_LINES = ['fallback=outer-plan-recovery', `x=${fb.x} d=${fb.d} chains=${fb.chains || 0}`];
      return fb.x + ',' + fb.d;
    }
    LAST_DEBUG_LINES = ['fallback=unavailable-no-legal-placement'];
    return '';
  }
  return r.x + ',' + r.d;
}

// ------------------------------------------------------- TurboWarp extension
class PuyoAIV4 {
  getInfo() {
    return {
      id: 'puyoai11',
      name: 'Puyo AI v12b-GPT',
      color1: '#2a9d8f',
      blocks: [
        {
          opcode: 'plan',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI plan board [BOARD] queue [QUEUE] fever [FEVER] gauge [GAUGE] remain [REMAIN] req [REQ] seed [SEED] keep [KEEP] mywarn [MYWARN] oppwarn [OPPWARN] oppkeep [OPPKEEP] layer1 [LAYER1] layer2 [LAYER2] bonusN [BONUSN] bonusF [BONUSF] rates [RATES] elapsed [ELAPSED] oppgauge [OPPGAUGE] oppfever [OPPFEVER] oppboard [OPPBOARD] oppqueue [OPPQUEUE] gamemode [GAMEMODE]',
          arguments: {
            BOARD: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            QUEUE: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            FEVER: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            GAUGE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            REMAIN: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            REQ: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 },
            SEED: { type: Scratch.ArgumentType.NUMBER, defaultValue: 5 },
            KEEP: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            MYWARN: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPWARN: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPKEEP: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            LAYER1: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            LAYER2: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            BONUSN: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            BONUSF: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            RATES: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            ELAPSED: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPGAUGE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPFEVER: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPBOARD: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            OPPQUEUE: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            GAMEMODE: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
          },
        },
        {
          // v10i: nth line (1-based) of the last plan's evaluation
          // breakdown, for display in a TurboWarp list. '' past the end.
          opcode: 'debugline',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI debug line [N]',
          arguments: {
            N: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 },
          },
        },
      ],
    };
  }

  plan(args) {
    try {
      return planFromArgs(args);
    } catch (e) {
      return '';
    }
  }

  debugline(args) {
    const n = Math.floor(Number(args.N)) - 1;
    return (n >= 0 && n < LAST_DEBUG_LINES.length) ? LAST_DEBUG_LINES[n] : '';
  }
}

// Register the compatible v4 block interface exactly once. The extension ID
// and opcodes are intentionally stable because existing Scratch projects refer
// to them. If an older copy is already registered, do not attempt a second
// registration: TurboWarp requires extension IDs to be unique.
const PUYO_EXTENSION_ID = 'puyoai11';
const PUYO_REGISTRATION_KEY = (typeof Symbol === 'function' && Symbol.for)
  ? Symbol.for('puyoai11.extension.registration')
  : '__puyoai11_extension_registration__';

function registerPuyoExtension() {
  if (!Scratch || !Scratch.extensions || typeof Scratch.extensions.register !== 'function') return;

  const host = typeof globalThis !== 'undefined' ? globalThis : null;
  const manager = Scratch.vm && Scratch.vm.extensionManager;
  let alreadyLoaded = false;
  try {
    alreadyLoaded = !!(manager && typeof manager.isExtensionLoaded === 'function' &&
      manager.isExtensionLoaded(PUYO_EXTENSION_ID));
  } catch (e) {
    // The public register API below remains the final authority in older hosts.
  }

  if (alreadyLoaded || (host && host[PUYO_REGISTRATION_KEY])) {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[Puyo AI v12b-GPT] Extension ID "' + PUYO_EXTENSION_ID +
        '" is already registered. Skipping duplicate registration to avoid a conflict. ' +
        'The already-loaded copy remains active; reload the project with v12b-GPT as the only Puyo AI extension to activate this version.');
    }
    return;
  }

  try {
    Scratch.extensions.register(new PuyoAIV4());
    if (host) host[PUYO_REGISTRATION_KEY] = { id: PUYO_EXTENSION_ID, version: 'v12b-GPT' };
  } catch (e) {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[Puyo AI v12b-GPT] Registration was skipped because the compatible extension ID is already in use.', e);
    }
  }
}

registerPuyoExtension();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    parseBoard, parseInts, parseQueue, decodeBonus, rateAt,
    heightsOf, isDead, findGroups, resolve, pieceCells, applyCells,
    placements, humanReachable, keySequence, dropOjama, virtualChains, potential1, potential2, tailLinkValue, gtrScore, evalBoard, evalBoardFull, fireGeneric,
    normalRootValue, feverRootValue, incomingAmounts, pendingOjama, receiveOjama, gaugeGainWhileWarning, emergencyRootSafetyScore, absorbCap, wasteFirePenalty, emergencyDigFactor, emergencyMainlineFireBonus, ojamaDigBonus, feverEmergencyFireBonus, feverNoFirePenalty, feverWeakAbsorbBonus, applyFeverSuccessFireNG, isBigPuyoPiece, bigPuyoColor, parseOppBoard, evalOpponentQueue, evalOpponent, oppEvalCached, fallbackMove, fallbackRootFromCandidates, isKillFire, tornPenalty, planFromState, stateFromArgs,
    planFromArgs, getDebugLines, allClearAimValue, dangerOf, fieldOf, mainlineDiscF, structureValue, SHAPES, AXIS_INDEX, groupBonus, colorBonus,
    PLAN_BUDGET_MS, BEAM_WIDTH, MAX_PIECES,
  };
}
})(typeof Scratch !== 'undefined' ? Scratch : undefined);
