(function (Scratch) {
'use strict';
/*
 * v14g-GPT: committed GTR ignition plus faster, target-consistent planning.
 * - Add persistent opening -> turnback -> expansion construction phases after GTR formation.
 * - Score upper layers only when their support graph is connected back to the selected GTR foundation.
 * - Strengthen phase-specific flat stacking and keep a wider opening route tolerance.
 * - Report exact current-board and selected-move firepower, including net attack after incoming offset.
 * - Tie real root fires to the selected GTR trigger cell while a safe build line exists.
 * - Keep unrelated ready chains from stealing the firing action during GTR construction.
 * - Expose the committed GTR trigger location in thought JSON and Reporter blocks.
 * - Reduce search budget/beam and future-board forecast work to ease Scratch runtime load.
 * - Pre-filter impossible/under-matched GTR templates and reuse template core sets.
 * - Strongly prioritize a valid GTR-family foldback from the opening while the
 *   field is low; if no legal current piece can improve a template, do not force it.
 * - Recognize standard GTR on either side and a reverse-GTR 180-degree form
 *   on either side; completed shapes require real 2+ chain simulation.
 * - Score partial progress from the first matched pair and adapt to all legal
 *   piece geometries, including special-tsumo shapes already supported by SHAPES.
 * - Preserve v14c's flat stacking, waste-puyo, chain-fall simulation, and Fever
 *   delay evaluation without increasing the main search budget.
 * - Serialize the selected future search-line board in the exact 160-cell
 *   currentboard format (y*8+x, bottom-up; 0 empty, 1 wall/floor, 2..6
 *   colour puyos, 7 ojama). Keep the existing AI target board Reporter
 *   and add a clearly named 1P-format alias for board-colouring projects.
 * - Add target-board format/dimensions/legend metadata to AI thought JSON.
 * - Suppress early-harassment scoring when the opponent's visible queue predicts a fire in one move.
 * - Export the selected plan's target board, chain potential, visible-queue ignition turn, opponent forecast, action, strategy, and reason through Reporter blocks / JSON.
 * - Thought-only checkmate flag: no currently clearable group of 4+ and at least 60 landed ojama on our board.
 * - Standardize thought status/strategy labels for building, sabotage, firing, Fever entry,
 *   counter-stockpiling/release, and checkmate; add tactical tags for dig/defend/counter/etc.
 * - Preserve the previous alive/game-over value separately as lifeStatus.
 * - Thought/reporting fields are observational and do not alter the planner's move ranking.
 * Prefer 2-chain multi-colour / 5+ puyo side-fires; larger clears are occasional bonuses.
 * Counter-return safety fix: only enter the return-counter path after a
 * previous own fire was made against existing incoming warning and its
 * surplus power was positive; low recent firepower alone cannot stockpile.
 * - Reverse the badShapeW learning signal: more bad shapes in losses must
 *   strengthen, not weaken, the penalty.
 * - Early harassment prioritizes practical 2-chain attacks with 2+ colours,
 *   while allowing occasional larger multi-connects when attack output is real.
 * - 1-chain harassment is modest; 3-chain harassment is selective; 4+ chains
 *   are treated as mainline fires, not harassment. Attack value scales with
 *   actual generated ojama so weak chain multipliers are not over-rewarded.
 * - Keep the v12k decision engine and learning profile defaults unchanged.
 * - Store a compact, checksummed parameter/statistics payload in localStorage.
 * - Import/export portable bundles through both JS API and Scratch blocks.
 * - Migrate v12k profile/training JSON into the v13 learning format.
 * - Keep detailed match records in an optional portable archive, not localStorage.
 * - Keep v12j move decisions unchanged at the default profile.
 * - Allow bounded import/export of strategic evaluation weights.
 * - Record compact state/action/debug experiences internally in JS; expose experience access only through the JS API.
 * - Release the counter-stockpile only while the opponent's live chain has
 *   three or fewer stages remaining AND a return attack is latched as pending.
 * - A predicted/future chain count alone cannot trigger release; require an
 *   observed live-chain stage (OPPCHAINNOW > 0) as well.
 * - Keep the return flag latched until actual incoming OPPWARN/LAYER1 growth.
 *
 * v12i-GPT: v12h-GPT + stockpile-fire suppression, absorb-aware defense,
 * net-return forecasting, and frozen opponent-chain attack forecasting.
 * - During counter-stockpiling, reject voluntary clears whenever a safe
 *   non-firing placement exists; only real digs, survival relief, all-clears,
 *   or an attack proven to cause an opponent top-out may spend the resources.
 * - Do not counter a small incoming batch merely because OPPWARN is nonzero.
 *   Simulate the post-drop board: around 18 ojama is normally acceptable when
 *   room remains, and larger batches need an even larger safety margin.
 * - Keep the Fever re-entry gauge incentive off while the incoming batch can
 *   safely be absorbed; avoid entering Fever just to offset a weak warning.
 * - Subtract the opponent's pending MYWARN and OPPKEEP from their forecast
 *   firepower before treating any remainder as an attack returning to us.
 * - Latch a positive return prediction until a real OPPWARN/LAYER1 increase
 *   arrives; do not let a temporary forecast drop clear the commitment.
 * - Keep the existing future-fire forecast from OPPBOARD + OPPQUEUE while the
 *   opponent is idle; do not remove or replace its three-piece queue search.
 * - Detect a live opponent chain using OPPCHAINNOW / OPPCHAINMAX, freeze the
 *   first observed OPPBOARD/OPPQUEUE snapshot, and resolve that board once.
 * - While the opponent chain is active, use the frozen-board chain/score/
 *   firepower estimate as the current incoming attack; do not recalculate it
 *   from the changing animation board or add a future Fever-seed forecast.
 * - Resume normal OPPBOARD + OPPQUEUE future-fire search after the chain ends.
 *
 * v12g-GPT: v12f-GPT + correct MYWARN/OPPWARN direction for gauge/re-entry
 *   logic and the opponent Fever-return forecast.
 * - After Fever, if the player's visible incoming warning (OPPWARN) remains
 *   and gauge < 7, prefer clears that earn gauge; keep OPPWARN distinct from
 *   the physical normal-field drop amount (LAYER1).
 * - MYWARN is outgoing attack shown on the opponent's field and is used for
 *   forecasting the opponent's Fever return; it does not gate our own gauge.
 * - Re-entry preparation suspends counter-stockpiling and the normal early-fire
 *   NG/discipline, then returns to normal planning when warning ends or gauge
 *   reaches 7. Fever-field planning remains unchanged.
 * - While counter-stockpiling, voluntary clears are filtered out when a
 *   safe non-firing placement exists; this prevents pointless single clears.
 * - A danger-relief clear is exempt only when the field is already critical
 *   and the clear measurably reduces spawn height / total density.
 * - Stronger fire-spend penalties remain active in future-piece beam search.
 * - Debug output reports whether stockpile hold filtering was active and
 *   how many fire roots it rejected.
 * v12e-GPT: v12d-GPT + counter-timing, richer stockpile resources, and
 * engine-order death checks.
 * - Release Fever counter-stockpiling when the opponent's observed chain has
 *   about three steps remaining (OPPCHAINNOW / OPPCHAINMAX).
 * - Stockpile scoring counts both separate 3-puyo groups and the number of
 *   distinct colours that can be cleared, without conflating the two.
 * - Permit a temporary row-12 placement in columns 3/4, then judge death only
 *   after chain resolution and the actual ojama-drop phase.
 * - Never rank future beam/EV states that have already died after resolution.
 * - Retain v12d's opponent attack forecasts, fallback paths, and interfaces.
 * v12c-GPT: v12-GPT + opponent 1P-format board/queue prediction and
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
 * v11d-GPT originally rejected row-12 placement in columns 3/4 before chain
 * resolution. v12e removes that premature guard: row 12 may be occupied
 * transiently, while final death is decided after resolve + actual ojama drop.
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
 *    Playable: x 1..6, y 1..19. Values: 0 empty, 2..6 colours, 7 ojama.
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
const PLAN_BUDGET_MS = 120;    // v14g: inherited 288,000 work-unit budget for runtime safety
const BEAM_WIDTH = 60;           // v14g: inherited width 60 to keep runtime bounded
const MAX_PIECES = 8;            // current + up to 7 from the queue
const DEATH_VALUE = -1000000;
// Trainable evaluation profile. These defaults intentionally match the
// v12j inline fallbacks, so the default policy remains behaviour-compatible.
// Search-budget controls (workUnits, beam width, EV budget, wall cap, etc.) are
// deliberately excluded: the first learning phase tunes strategic preferences,
// not runtime cost or search completeness.
const TRAINABLE_TUNE_SPECS = Object.freeze({
  potW:                  { default: 650,  min: 350,  max: 1000, step: 25 },
  potConvexW:            { default: 160,  min: 60,   max: 320,  step: 10 },
  deficitW:              { default: 300,  min: 100,  max: 600,  step: 25 },
  potErasedW:            { default: 6,    min: 1,    max: 16,   step: 1 },
  remainTailW:           { default: 1.5,  min: 0,    max: 4,    step: 0.25 },
  chiW:                  { default: 30,   min: 0,    max: 80,   step: 5 },
  vcW:                   { default: 150,  min: 0,    max: 300,  step: 10 },
  erasedW:               { default: 4,    min: 0,    max: 12,   step: 1 },
  gtrW:                  { default: 1,    min: 0,    max: 2,    step: 0.1 },
  badShapeW:             { default: 18,   min: 0,    max: 50,   step: 2 },
  tornW:                 { default: 300,  min: 100,  max: 600,  step: 25 },
  waste1:                { default: 6500, min: 2000, max: 12000,step: 250 },
  waste2:                { default: 4500, min: 1000, max: 10000,step: 250 },
  absorbPotW:            { default: 150,  min: 0,    max: 400,  step: 10 },
  absorbCapMax:          { default: 20,   min: 18,   max: 30,   step: 1 },
  mainlineDiscFloor:     { default: 0.4,  min: 0.2,  max: 0.7,  step: 0.05 },
  emergencyMainlineScale:{ default: 1,    min: 0.5,  max: 1.5,  step: 0.05 },
});
const TRAINABLE_TUNE_DEFAULTS = Object.freeze(Object.fromEntries(
  Object.entries(TRAINABLE_TUNE_SPECS).map(([key, spec]) => [key, spec.default])
));
// Optional overrides remain available to offline Node experiments. In the
// browser, the same mutable object is updated by the profile-import block.
const HOST_TUNE = (typeof globalThis !== 'undefined' && globalThis.__PUYO_TUNE
  && typeof globalThis.__PUYO_TUNE === 'object') ? globalThis.__PUYO_TUNE : null;
const TUNE = HOST_TUNE || {};
for (const [key, value] of Object.entries(TRAINABLE_TUNE_DEFAULTS)) {
  if (TUNE[key] == null) {
    try { TUNE[key] = value; } catch (_) { /* frozen external tuning object */ }
  }
}

function getLearningProfile() {
  const parameters = {};
  for (const key of Object.keys(TRAINABLE_TUNE_SPECS)) {
    const value = Number(TUNE[key]);
    parameters[key] = Number.isFinite(value) ? value : TRAINABLE_TUNE_DEFAULTS[key];
  }
  return { format: 'puyo-ai-profile-v1', version: 'v14g-GPT', parameters };
}

function setLearningProfile(input) {
  if (ACTIVE_MATCH_RECORDS && ACTIVE_MATCH_RECORDS.length) {
    return { ok: false, updated: [], error: 'cannot-set-profile-during-active-match', profile: getLearningProfile() };
  }
  let parsed = input;
  if (typeof input === 'string') {
    try { parsed = JSON.parse(input); } catch (_) { return { ok: false, updated: [], error: 'invalid-json' }; }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, updated: [], error: 'profile-must-be-an-object' };
  }
  const source = parsed.parameters && typeof parsed.parameters === 'object'
    && !Array.isArray(parsed.parameters) ? parsed.parameters : parsed;
  const updated = [];
  for (const [key, spec] of Object.entries(TRAINABLE_TUNE_SPECS)) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    const raw = Number(source[key]);
    if (!Number.isFinite(raw)) continue;
    const bounded = Math.max(spec.min, Math.min(spec.max, raw));
    const snapped = spec.min + Math.round((bounded - spec.min) / spec.step) * spec.step;
    const decimals = (String(spec.step).split('.')[1] || '').length;
    TUNE[key] = Number(snapped.toFixed(decimals));
    updated.push(key);
  }
  return { ok: true, updated, profile: getLearningProfile() };
}

function resetLearningProfile() {
  if (ACTIVE_MATCH_RECORDS && ACTIVE_MATCH_RECORDS.length) return getLearningProfile();
  for (const [key, value] of Object.entries(TRAINABLE_TUNE_DEFAULTS)) TUNE[key] = value;
  return getLearningProfile();
}

// Compact, in-memory experience collection. It never changes move selection;
// match outcomes are attached explicitly after a game has finished.
const MAX_TRAINING_RECORDS = 2000;
const MAX_ACTIVE_MATCH_RECORDS = MAX_TRAINING_RECORDS;
const TRAINING_LOG = [];
let ACTIVE_MATCH_RECORDS = [];
let ACTIVE_MATCH_TURN = 0;
let TRAINING_MATCH_ID = 1;
let TRAINING_DECISION_ID = 0;
let LAST_DECISION_RECORD = null;
let TRAINING_MATCHES_FINISHED = 0;
let CURRENT_CHARACTER_ID = 'default';
let ACTIVE_MATCH_CHARACTER_ID = 'default';

function serializeTrainingBoard(board) {
  if (!board || typeof board.length !== 'number') return '';
  let out = '';
  for (let i = 0; i < 160; i++) out += String(Number(board[i]) || 0);
  return out;
}
// 1P currentboard-compatible serialization for the AI's selected future board.
// Cell order is the engine's native index order: y*8+x, y=0..19 bottom-up.
// Cell values are preserved exactly: 0 empty, 1 wall/floor, 2..6 colour puyos,
// 7 ojama. The result is always exactly 160 characters for a valid board.
function serializeBoard1P(board) {
  if (!board || typeof board.length !== 'number' || board.length < 160) return '';
  let out = '';
  for (let i = 0; i < 160; i++) {
    const value = Number(board[i]);
    out += Number.isInteger(value) && value >= 0 && value <= 7 ? String(value) : '0';
  }
  return out;
}
function serializeTrainingQueue(queue) {
  return (queue || []).map(p => {
    const base = `${p.code},${p.axis}`;
    return p.axis === 'n' && p.initialColor ? `${base},${p.initialColor}` : base;
  }).join(';');
}
const MAX_LEARNED_FORBIDDEN_MOVES = 128;
const TRAINING_WEIGHT_FEATURE_MAP = Object.freeze({
  potW: 'potential',
  potConvexW: 'potentialConvex',
  deficitW: 'deficitPenalty',
  potErasedW: 'potentialErased',
  remainTailW: 'remainTail',
  chiW: 'chi',
  vcW: 'virtualChain',
  erasedW: 'virtualErased',
  gtrW: 'gtr',
  badShapeW: 'badShapePenalty',
  tornW: 'tornPenalty',
  waste1: 'voluntarySingle',
  waste2: 'voluntaryDouble',
  absorbPotW: 'safeAbsorbPotential',
  mainlineDiscFloor: 'voluntaryMidFire',
  emergencyMainlineScale: 'emergencyMainline',
});

function hashLearningText(value) {
  const str = String(value == null ? '' : value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function normalizeTsumoPattern(piece) {
  if (!piece) return 'none';
  const source = String(piece.code || '');
  const ids = new Map();
  let next = 1;
  let pattern = '';
  for (const ch of source) {
    const n = Number(ch);
    if (!n) { pattern += '0'; continue; }
    if (!ids.has(n)) ids.set(n, next++);
    pattern += String(ids.get(n));
  }
  return `${pattern}:${String(piece.axis || '')}`;
}

function makeLearningContextKey(st, piece) {
  try {
    if (!st || !st.board || st.board.length < 160) return '';
    const heights = heightsOf(st.board);
    const groups = findGroups(st.board, 2);
    let pairs = 0, triples = 0, large = 0, colors = 0;
    const colorSet = new Set();
    for (const group of groups) {
      if (group.cells.length === 2) pairs++;
      else if (group.cells.length === 3) triples++;
      else if (group.cells.length >= 4) large++;
      colorSet.add(group.color);
    }
    const incoming = Math.max(0, Number(st.absorbIncomingAmount != null
      ? st.absorbIncomingAmount : Math.max(st.oppWarn || 0, st.layer1 || 0, st.feverDrop || 0)) || 0);
    const incomingBand = incoming <= 0 ? 0 : incoming <= 6 ? 1 : incoming <= 12 ? 2 : incoming <= 18 ? 3 : 4;
    const gauge = Math.max(0, Number(st.gauge) || 0);
    const gaugeBand = gauge <= 0 ? 0 : gauge <= 3 ? 1 : gauge < 7 ? 2 : 3;
    const field = fieldOf(st.board);
    const signature = [
      normalizeTsumoPattern(piece),
      heights.slice(1, 7).map(h => Math.min(9, Math.floor(h / 2))).join(''),
      Math.min(12, pairs), Math.min(12, triples), Math.min(8, large), colorSet.size,
      st.fever ? 1 : 0, gaugeBand, incomingBand,
      field.crowded ? 1 : 0,
      st.gameMode === 'vs' ? 1 : 0,
      Number(st.oppChainNow) > 0 ? 1 : 0,
      st.opponentReturnPending ? 1 : 0,
      st.interceptMode ? 1 : 0,
    ].join('|');
    return `ctx1:${hashLearningText(signature)}`;
  } catch (_) {
    return '';
  }
}

function makeLearningContextKeyFromRecord(record) {
  if (record && record.learning && typeof record.learning.contextKey === 'string') {
    return record.learning.contextKey;
  }
  const state = record && record.state;
  if (!state || typeof state.board !== 'string' || typeof state.queue !== 'string') return '';
  const board = parseBoard(state.board);
  const queue = parseQueue(state.queue);
  if (!board || !queue.length) return '';
  const st = {
    board,
    fever: Number(state.fever) || 0,
    gauge: Number(state.gauge) || 0,
    oppWarn: Number(state.oppWarn) || 0,
    layer1: Number(state.layer1) || 0,
    feverDrop: Number(state.feverDrop) || 0,
    gameMode: String(state.gameMode || ''),
    oppChainNow: Number(state.oppChainNow) || 0,
    opponentReturnPending: !!(record.learning && record.learning.returnPending),
    interceptMode: !!(record.learning && record.learning.interceptMode),
  };
  return makeLearningContextKey(st, queue[0]);
}

function normalizeLearnedForbiddenMoves(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const contextKey = String(raw.contextKey || '');
    const x = Math.floor(Number(raw.x));
    const d = Math.floor(Number(raw.d));
    if (!/^ctx1:[0-9a-f]{8}$/i.test(contextKey) || x < 1 || x > 6 || d < 0 || d > 3) continue;
    const key = `${contextKey}:${x}:${d}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const losses = Math.max(0, Math.floor(Number(raw.losses) || 0));
    const wins = Math.max(0, Math.floor(Number(raw.wins) || 0));
    const draws = Math.max(0, Math.floor(Number(raw.draws) || 0));
    if (losses < 2) continue;
    const level = raw.level === 'hard' && losses >= 3 && wins === 0 && draws === 0 ? 'hard' : 'soft';
    const penaltyRaw = Number(raw.penalty);
    const penalty = Math.max(1000, Math.min(24000,
      Number.isFinite(penaltyRaw) ? Math.round(penaltyRaw) : (level === 'hard' ? 16000 : 4500)));
    out.push({
      key, contextKey, x, d, losses, wins, draws, level, penalty,
      reason: 'repeated-loss-in-matching-context',
      updatedAt: Number(raw.updatedAt) || 0,
    });
    if (out.length >= MAX_LEARNED_FORBIDDEN_MOVES) break;
  }
  return out;
}

function getLearnedMoveRule(contextKey, x, d) {
  if (!contextKey) return null;
  const key = `${contextKey}:${Number(x)}:${Number(d)}`;
  return (LEARNING_MEMORY.forbiddenMoves || []).find(rule => rule.key === key) || null;
}

function getLearnedForbiddenMoves() {
  return normalizeLearnedForbiddenMoves(LEARNING_MEMORY.forbiddenMoves).map(rule => ({ ...rule }));
}

function clearLearnedForbiddenMoves() {
  const removed = (LEARNING_MEMORY.forbiddenMoves || []).length;
  LEARNING_MEMORY.forbiddenMoves = [];
  const saved = saveLearningData();
  return { ok: true, removed, saved: !!saved.ok };
}

function featureClamp(value, max) {
  const n = Number(value);
  if (!Number.isFinite(n) || max <= 0) return 0;
  return Math.max(0, Math.min(1, n / max));
}

function getTrainingFeatureVector(record) {
  const action = record && record.action || {};
  const state = record && record.state || {};
  const learning = record && record.learning || {};
  const chains = Math.max(0, Number(action.chains) || 0);
  const fever = Number(learning.fever != null ? learning.fever : state.fever) > 0;
  const incoming = Math.max(0, Number(learning.incoming != null
    ? learning.incoming : Math.max(state.oppWarn || 0, state.layer1 || 0, state.feverDrop || 0)) || 0);
  const incomingSafe = !!Number(learning.incomingSafe);
  const defensive = !!Number(learning.defensiveFireMode) || (incoming > 0 && !incomingSafe);
  const releaseMode = !!Number(learning.interceptReleaseMode);
  const returnPending = !!Number(learning.returnPending) || Number(state.oppChainNow) > 0;
  const allClear = !!Number(learning.allClear != null ? learning.allClear : action.allClear);
  const erasedOjama = Math.max(0, Number(learning.erasedOjama != null ? learning.erasedOjama : action.erasedOjama) || 0);
  const quiet = !fever && !defensive && !releaseMode && !returnPending
    && (incoming <= 0 || incomingSafe);
  const voluntaryFire = quiet && !allClear && erasedOjama === 0;
  const postPotential = Math.max(0, Number(learning.postPotential) || 0);
  const postSpawnH = Math.max(0, Number(learning.postSpawnH) || 0);
  const postAvgH = Math.max(0, Number(learning.postAvgH) || 0);
  const preSpawnH = Math.max(0, Number(learning.preSpawnH) || 0);
  const deficit = Math.max(0, postSpawnH - postPotential - 2);
  const shortFire1 = voluntaryFire && chains === 1 ? 1 : 0;
  const shortFire2 = voluntaryFire && chains === 2 ? 1 : 0;
  const midFire = voluntaryFire && chains >= 5 && chains < 10 ? 1 : 0;
  const emergencyMainline = !fever && chains >= 7 && chains <= 9
    && preSpawnH >= 10 && postSpawnH < preSpawnH ? 1 : 0;
  const safeAbsorb = !fever && incoming > 0 && incomingSafe && chains === 0 ? 1 : 0;
  return {
    potential: featureClamp(postPotential, 13),
    potentialConvex: featureClamp(Math.pow(Math.max(0, postPotential - 5), 2), 64),
    deficitPenalty: featureClamp(deficit, 8),
    potentialErased: featureClamp(learning.postPotErased, 80),
    remainTail: featureClamp(learning.postRemainTail, 1600),
    chi: featureClamp(learning.postChi, 5),
    virtualChain: featureClamp(learning.postVc, 13),
    virtualErased: featureClamp(learning.postVcErased, 80),
    gtr: featureClamp(learning.postGtr, 2000),
    badShapePenalty: featureClamp(learning.postBadShape, 8),
    tornPenalty: featureClamp(learning.torn, 3),
    voluntarySingle: shortFire1,
    voluntaryDouble: shortFire2,
    safeAbsorbPotential: safeAbsorb * featureClamp(postPotential, 13),
    voluntaryMidFire: midFire,
    emergencyMainline,
    // Diagnostic-only features are retained for reports/future learners.
    postAvgH: featureClamp(postAvgH, 12),
  };
}

function buildMatchFeatureSummaries(records) {
  const matches = new Map();
  for (const record of records) {
    if (!record || ![-1, 0, 1].includes(Number(record.outcome))) continue;
    const id = String(record.matchId == null ? `decision-${record.decisionId}` : record.matchId);
    let match = matches.get(id);
    if (!match) {
      match = { outcome: Number(record.outcome), count: 0, sums: {} };
      matches.set(id, match);
    }
    if (match.outcome !== Number(record.outcome)) continue;
    const vector = getTrainingFeatureVector(record);
    match.count++;
    for (const [key, value] of Object.entries(vector)) match.sums[key] = (match.sums[key] || 0) + value;
  }
  const out = [];
  for (const match of matches.values()) {
    if (!match.count || match.outcome === 0) continue;
    const means = {};
    for (const [key, sum] of Object.entries(match.sums)) means[key] = sum / match.count;
    out.push({ outcome: match.outcome, decisions: match.count, means });
  }
  return out;
}

function trainingDatasetFingerprint(records) {
  const keys = records.filter(r => r && [-1, 0, 1].includes(Number(r.outcome)))
    .map(r => String(r.sourceRecordKey || [r.characterId || 'default', r.schema || '', r.matchId || '', r.decisionId || '', r.timestamp || '', r.outcome].join(':')))
    .sort();
  return keys.length ? hashLearningText(keys.join('|')) : '';
}

function learnForbiddenMovesFromExperience(records) {
  const observations = new Map();
  for (const record of records) {
    if (!record || ![-1, 0, 1].includes(Number(record.outcome))) continue;
    const contextKey = makeLearningContextKeyFromRecord(record);
    const action = record.action || {};
    const x = Math.floor(Number(action.x));
    const d = Math.floor(Number(action.d));
    if (!contextKey || x < 1 || x > 6 || d < 0 || d > 3) continue;
    const key = `${contextKey}:${x}:${d}`;
    const matchId = String(record.matchId == null ? record.decisionId : record.matchId);
    if (!observations.has(key)) observations.set(key, { contextKey, x, d, matchOutcomes: new Map() });
    const item = observations.get(key);
    if (!item.matchOutcomes.has(matchId)) item.matchOutcomes.set(matchId, Number(record.outcome));
  }

  const nextByKey = new Map();
  let added = 0, updated = 0, removed = 0;
  for (const [key, observation] of observations) {
    let wins = 0, losses = 0, draws = 0;
    for (const outcome of observation.matchOutcomes.values()) {
      if (outcome === 1) wins++;
      else if (outcome === 0) draws++;
      else losses++;
    }
    const total = wins + losses + draws;
    const lossRate = total ? losses / total : 0;
    if (losses >= 2 && lossRate >= 0.7) {
      const hard = losses >= 3 && wins === 0 && draws === 0;
      const level = hard ? 'hard' : 'soft';
      const penalty = hard ? 16000 : Math.round(3500 + Math.min(4, losses) * 900);
      nextByKey.set(key, {
        key, contextKey: observation.contextKey, x: observation.x, d: observation.d,
        losses, wins, draws, level, penalty,
        reason: 'repeated-loss-in-matching-context', updatedAt: Date.now(),
      });
    }
  }
  // Keep previously learned rules whose context did not reappear in the
  // currently retained experience window. Matching new evidence can weaken
  // or remove a rule, so a past label never becomes an irreversible ban.
  for (const oldRule of normalizeLearnedForbiddenMoves(LEARNING_MEMORY.forbiddenMoves)) {
    if (!observations.has(oldRule.key)) nextByKey.set(oldRule.key, oldRule);
  }
  const oldByKey = new Map(normalizeLearnedForbiddenMoves(LEARNING_MEMORY.forbiddenMoves).map(r => [r.key, r]));
  const next = Array.from(nextByKey.values()).sort((a, b) => {
    const scoreA = a.losses * 2 - a.wins;
    const scoreB = b.losses * 2 - b.wins;
    return scoreB - scoreA || b.updatedAt - a.updatedAt;
  }).slice(0, MAX_LEARNED_FORBIDDEN_MOVES);
  for (const rule of next) {
    if (!oldByKey.has(rule.key)) added++;
    else if (JSON.stringify(oldByKey.get(rule.key)) !== JSON.stringify(rule)) updated++;
  }
  for (const oldKey of oldByKey.keys()) if (!nextByKey.has(oldKey)) removed++;
  LEARNING_MEMORY.forbiddenMoves = normalizeLearnedForbiddenMoves(next);
  return { added, updated, removed, total: LEARNING_MEMORY.forbiddenMoves.length };
}

function learnFromExperience(options = {}) {
  if (ACTIVE_MATCH_RECORDS.length) {
    return { ok: false, trained: false, error: 'cannot-learn-during-active-match', characterId: CURRENT_CHARACTER_ID };
  }
  const opts = options && typeof options === 'object' ? options : {};
  const records = TRAINING_LOG.filter(r => r && normalizeCharacterId(r.characterId || 'default') === CURRENT_CHARACTER_ID && [-1, 0, 1].includes(Number(r.outcome)));
  if (!records.length) return { ok: false, trained: false, error: 'no-labelled-experience', weightChanges: [], forbidden: getLearnedForbiddenMoves().length };
  const fingerprint = trainingDatasetFingerprint(records);
  if (fingerprint && fingerprint === LEARNING_MEMORY.lastTrainingFingerprint) {
    return { ok: true, trained: false, skipped: 'experience-already-trained', weightChanges: [], forbidden: getLearnedForbiddenMoves().length };
  }

  const summaries = buildMatchFeatureSummaries(records);
  const wins = summaries.filter(m => m.outcome === 1);
  const losses = summaries.filter(m => m.outcome === -1);
  const minMatches = Math.max(1, Math.min(20, Math.floor(Number(opts.minMatchesPerOutcome) || 2)));
  const learningRateRaw = Number(opts.learningRate);
  const learningRate = Math.max(0.1, Math.min(1, Number.isFinite(learningRateRaw) ? learningRateRaw : 0.5));
  const maxSteps = Math.max(1, Math.min(3, Math.floor(Number(opts.maxSteps) || 2)));
  const changes = [];
  let weightsTrained = false;

  if (wins.length >= minMatches && losses.length >= minMatches) {
    const winMeans = {}, lossMeans = {};
    const featureNames = Object.values(TRAINING_WEIGHT_FEATURE_MAP);
    for (const feature of featureNames) {
      winMeans[feature] = wins.reduce((sum, m) => sum + (m.means[feature] || 0), 0) / wins.length;
      lossMeans[feature] = losses.reduce((sum, m) => sum + (m.means[feature] || 0), 0) / losses.length;
    }
    const before = getLearningProfile().parameters;
    const proposed = { ...before };
    for (const [parameter, feature] of Object.entries(TRAINING_WEIGHT_FEATURE_MAP)) {
      const spec = TRAINABLE_TUNE_SPECS[parameter];
      if (!spec) continue;
      const rawDiff = (winMeans[feature] || 0) - (lossMeans[feature] || 0);
      const sign = ['deficitW', 'tornW', 'badShapeW', 'waste1', 'waste2', 'mainlineDiscFloor'].includes(parameter) ? -1 : 1;
      const signal = rawDiff * sign;
      if (Math.abs(signal) < 0.08) continue;
      let steps = Math.round(signal * learningRate * 8);
      steps = Math.max(-maxSteps, Math.min(maxSteps, steps));
      if (steps === 0) continue;
      const decimals = (String(spec.step).split('.')[1] || '').length;
      const next = Math.max(spec.min, Math.min(spec.max, Number((before[parameter] + steps * spec.step).toFixed(decimals))));
      if (next === before[parameter]) continue;
      proposed[parameter] = next;
      changes.push({ parameter, before: before[parameter], after: next, steps, signal: Number(signal.toFixed(3)), feature });
    }
    if (changes.length) {
      setLearningProfile({ parameters: proposed });
      weightsTrained = true;
    }
  }

  const forbidden = learnForbiddenMovesFromExperience(records);
  LEARNING_MEMORY.lastTrainingFingerprint = fingerprint;
  LEARNING_MEMORY.trainingRuns = Math.max(0, Number(LEARNING_MEMORY.trainingRuns) || 0) + 1;
  const persistence = saveLearningData();
  const enoughOutcomes = wins.length >= minMatches && losses.length >= minMatches;
  return {
    ok: true,
    trained: weightsTrained || forbidden.added > 0 || forbidden.updated > 0 || forbidden.removed > 0,
    weightsTrained,
    insufficientOutcomeVariety: !enoughOutcomes,
    wins: wins.length,
    losses: losses.length,
    draws: summaries.length ? records.filter(r => Number(r.outcome) === 0).length : 0,
    weightChanges: changes,
    forbidden,
    characterId: CURRENT_CHARACTER_ID,
    trainingRuns: LEARNING_MEMORY.trainingRuns,
    saved: !!persistence.ok,
    saveError: persistence.ok ? null : persistence.error,
    bestProfileUnchanged: true,
  };
}

function appendTrainingDecision(st, action) {
  try {
    const record = {
      schema: 'puyo-ai-experience-v1',
      characterId: CURRENT_CHARACTER_ID,
      decisionId: ++TRAINING_DECISION_ID,
      matchId: TRAINING_MATCH_ID,
      turnInMatch: ++ACTIVE_MATCH_TURN,
      timestamp: Date.now(),
      state: {
        board: serializeTrainingBoard(st.board),
        queue: serializeTrainingQueue(st.queue),
        fever: st.fever ? 1 : 0,
        gauge: Number(st.gauge) || 0,
        remain: Number(st.remain) || 0,
        req: Number(st.req) || 0,
        seed: Number(st.seed) || 0,
        keep: Number(st.keep) || 0,
        myWarn: Number(st.myWarn) || 0,
        oppWarn: Number(st.oppWarn) || 0,
        oppKeep: Number(st.oppKeep) || 0,
        layer1: Number(st.layer1) || 0,
        layer2: Number(st.layer2) || 0,
        feverDrop: Number(st.feverDrop) || 0,
        elapsed: Number(st.elapsed) || 0,
        bonusN: String(st.bonusN || ''),
        bonusF: String(st.bonusF || ''),
        oppBonusN: String(st.oppBonusN || ''),
        oppBonusF: String(st.oppBonusF || ''),
        rates: String(st.rates || ''),
        forecastKey: String(st.forecastKey || ''),
        gameMode: st.gameMode || '',
        oppFever: st.oppFever ? 1 : 0,
        oppGauge: Number(st.oppGauge) || 0,
        oppSeed: Number(st.oppSeed) || 0,
        oppChainNow: Number(st.oppChainNow) || 0,
        oppChainMax: Number(st.oppChainMax) || 0,
        oppBoard: serializeTrainingBoard(st.oppBoard),
        oppQueue: serializeTrainingQueue(st.oppQueue),
      },
      action: {
        x: Number(action.x), d: Number(action.d),
        chains: Number(action.chains) || 0,
        score: Number(action.score) || 0,
        value: Number(action.value) || 0,
        elapsedMs: Number(action.elapsedMs) || 0,
        unitsUsed: Number(action.unitsUsed) || 0,
        fallback: action.fallback || '',
        erasedOjama: Number(action.erasedOjama) || 0,
        allClear: action.allClear ? 1 : 0,
      },
      learning: action.learning && typeof action.learning === 'object'
        ? { ...action.learning }
        : { contextKey: makeLearningContextKey(st, st.queue && st.queue[0]) },
      profile: getLearningProfile().parameters,
      debug: LAST_DEBUG_LINES.slice(0, 18),
      outcome: null,
    };
    LAST_DECISION_RECORD = record;
    if (!ACTIVE_MATCH_RECORDS.length) ACTIVE_MATCH_CHARACTER_ID = CURRENT_CHARACTER_ID;
    // Keep per-turn experience pending in the active match buffer. It is
    // committed to the exportable training log only when finishTrainingMatch
    // is explicitly called by the match-end block or JavaScript API.
    ACTIVE_MATCH_RECORDS.push(record);
    if (ACTIVE_MATCH_RECORDS.length > MAX_ACTIVE_MATCH_RECORDS) ACTIVE_MATCH_RECORDS.shift();
    return record;
  } catch (_) {
    return null;
  }
}

function finishTrainingMatch(result) {
  const raw = Number(result);
  if (!Number.isFinite(raw) || ![-1, 0, 1].includes(raw)) {
    return { ok: false, error: 'result-must-be-1-0-or-minus-1', records: 0 };
  }
  const outcome = Math.sign(raw);
  const count = ACTIVE_MATCH_RECORDS.length;
  const matchCharacterId = count ? normalizeCharacterId(ACTIVE_MATCH_RECORDS[0].characterId || CURRENT_CHARACTER_ID) : CURRENT_CHARACTER_ID;
  if (count && ACTIVE_MATCH_RECORDS.some(r => normalizeCharacterId(r.characterId || 'default') !== matchCharacterId)) {
    return { ok: false, error: 'mixed-character-match-records', records: 0 };
  }
  let persistence = null;
  const finishedAt = Date.now();
  for (const record of ACTIVE_MATCH_RECORDS) {
    record.outcome = outcome;
    record.finishedAt = finishedAt;
    TRAINING_LOG.push(record);
  }
  while (TRAINING_LOG.length > MAX_TRAINING_RECORDS) TRAINING_LOG.shift();
  if (count > 0) TRAINING_MATCHES_FINISHED++;
  if (count > 0) {
    LEARNING_MEMORY.stats.matches++;
    LEARNING_MEMORY.stats.decisions += count;
    if (outcome === 1) LEARNING_MEMORY.stats.wins++;
    else if (outcome === 0) LEARNING_MEMORY.stats.draws++;
    else LEARNING_MEMORY.stats.losses++;
    persistence = saveLearningData();
  }
  const finishedMatchId = TRAINING_MATCH_ID;
  ACTIVE_MATCH_RECORDS = [];
  ACTIVE_MATCH_TURN = 0;
  TRAINING_MATCH_ID++;
  ACTIVE_MATCH_CHARACTER_ID = CURRENT_CHARACTER_ID;
  syncCurrentCharacterMemory();
  return { ok: true, committed: count > 0, matchId: finishedMatchId, characterId: matchCharacterId, outcome, records: count, saved: persistence ? !!persistence.ok : null };
}

function getTrainingDataJson(characterId = CURRENT_CHARACTER_ID) {
  syncCurrentCharacterMemory();
  const allCharacters = String(characterId) === '*';
  const id = allCharacters ? '*' : normalizeCharacterId(characterId);
  const records = TRAINING_LOG.filter(r => allCharacters
    || normalizeCharacterId(r.characterId || 'default') === id);
  const stats = allCharacters
    ? Object.values(LEARNING_MEMORY.characters || {}).reduce((sum, m) => {
        const v = normalizeLearningStats(m && m.stats);
        for (const key of Object.keys(sum)) sum[key] += v[key];
        return sum;
      }, { matches: 0, wins: 0, draws: 0, losses: 0, decisions: 0 })
    : getCharacterLearningData(id).stats;
  const out = {
    format: 'puyo-ai-training-data-v1',
    version: 'v14g-GPT',
    characterId: id,
    exportedAt: new Date().toISOString(),
    stats,
    finishedMatches: stats.matches,
    activeMatchId: TRAINING_MATCH_ID,
    unlabelledTurns: !allCharacters && id === CURRENT_CHARACTER_ID ? ACTIVE_MATCH_RECORDS.length : 0,
    records,
  };
  if (!allCharacters) out.profile = getCharacterLearningData(id).profile;
  return JSON.stringify(out);
}

function clearTrainingData() {
  TRAINING_LOG.length = 0;
  ACTIVE_MATCH_RECORDS = [];
  ACTIVE_MATCH_TURN = 0;
  TRAINING_MATCH_ID++;
  LAST_DECISION_RECORD = null;
  TRAINING_MATCHES_FINISHED = 0;
  return true;
}

// v13b persistent learning memory. Each character has an independent compact
// profile, best profile, statistics and learned move rules. Detailed experiences
// remain JS-only and are exported explicitly when requested.
const LEARNING_STORAGE_KEY = 'puyoai13:learning:v1';
const LEGACY_LEARNING_STORAGE_KEYS = Object.freeze([
  'puyoai12k:learning:v1',
  'puyoai12:learning:v1',
]);
const LEARNING_MEMORY_FORMAT = 'puyo-ai-learning-memory-v1';
const LEARNING_BUNDLE_FORMAT = 'puyo-ai-learning-bundle-v1';
const LEARNING_MEMORY_SCHEMA = 3;
const LEARNING_IMPORTED_SOURCE_LIMIT = 24;
let LEARNING_MEMORY = {
  bestProfile: { ...TRAINABLE_TUNE_DEFAULTS },
  stats: { matches: 0, wins: 0, draws: 0, losses: 0, decisions: 0 },
  characters: Object.create(null),
  importedSources: [],
  forbiddenMoves: [],
  lastTrainingFingerprint: null,
  trainingRuns: 0,
  savedAt: null,
  lastLoad: 'not-loaded',
};
let LAST_LEARNING_OPERATION = { ok: true, operation: 'startup', status: 'not-run' };

const MAX_CHARACTER_PROFILES = 32;
function normalizeCharacterId(value) {
  const id = String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 64);
  return id || 'default';
}

function makeDefaultCharacterMemory(profile) {
  const normalized = normalizeProfileObject(profile || TRAINABLE_TUNE_DEFAULTS);
  return {
    profile: normalized,
    bestProfile: { ...normalized },
    stats: { matches: 0, wins: 0, draws: 0, losses: 0, decisions: 0 },
    forbiddenMoves: [],
    lastTrainingFingerprint: null,
    trainingRuns: 0,
  };
}

function ensureCharacterMemory(characterId) {
  const id = normalizeCharacterId(characterId);
  if (!LEARNING_MEMORY.characters || typeof LEARNING_MEMORY.characters !== 'object') {
    LEARNING_MEMORY.characters = Object.create(null);
  }
  if (!Object.prototype.hasOwnProperty.call(LEARNING_MEMORY.characters, id)) {
    if (Object.keys(LEARNING_MEMORY.characters).length >= MAX_CHARACTER_PROFILES) {
      throw new Error('character-profile-limit-reached');
    }
    // The first/default character adopts any legacy single-profile memory.
    // New character IDs always start from clean v13 defaults.
    const seed = id === CURRENT_CHARACTER_ID
      ? {
          profile: getLearningProfile().parameters,
          bestProfile: LEARNING_MEMORY.bestProfile,
          stats: LEARNING_MEMORY.stats,
          forbiddenMoves: LEARNING_MEMORY.forbiddenMoves,
          lastTrainingFingerprint: LEARNING_MEMORY.lastTrainingFingerprint,
          trainingRuns: LEARNING_MEMORY.trainingRuns,
        }
      : null;
    // A first-time character inherits only the generic default profile once.
    // Its best profile, statistics and forbidden moves start clean, so it can
    // specialize without sharing another character's match history or bans.
    const defaultMemory = id !== 'default' && LEARNING_MEMORY.characters.default
      ? LEARNING_MEMORY.characters.default : null;
    const seedProfile = seed ? seed.profile
      : (defaultMemory && defaultMemory.profile ? defaultMemory.profile : TRAINABLE_TUNE_DEFAULTS);
    const memory = makeDefaultCharacterMemory(seedProfile);
    if (seed) {
      memory.bestProfile = normalizeProfileObject(seed.bestProfile || seed.profile);
      memory.stats = normalizeLearningStats(seed.stats);
      memory.forbiddenMoves = normalizeLearnedForbiddenMoves(seed.forbiddenMoves);
      memory.lastTrainingFingerprint = typeof seed.lastTrainingFingerprint === 'string' ? seed.lastTrainingFingerprint : null;
      memory.trainingRuns = Math.max(0, Math.floor(Number(seed.trainingRuns) || 0));
    }
    LEARNING_MEMORY.characters[id] = memory;
  }
  return LEARNING_MEMORY.characters[id];
}

function syncCurrentCharacterMemory() {
  const memory = ensureCharacterMemory(CURRENT_CHARACTER_ID);
  memory.profile = normalizeProfileObject(getLearningProfile().parameters);
  memory.bestProfile = normalizeProfileObject(LEARNING_MEMORY.bestProfile);
  memory.stats = normalizeLearningStats(LEARNING_MEMORY.stats);
  memory.forbiddenMoves = normalizeLearnedForbiddenMoves(LEARNING_MEMORY.forbiddenMoves);
  memory.lastTrainingFingerprint = typeof LEARNING_MEMORY.lastTrainingFingerprint === 'string'
    ? LEARNING_MEMORY.lastTrainingFingerprint : null;
  memory.trainingRuns = Math.max(0, Math.floor(Number(LEARNING_MEMORY.trainingRuns) || 0));
  return memory;
}

function activateCharacterMemory(characterId, options = {}) {
  const id = normalizeCharacterId(characterId);
  if (id === CURRENT_CHARACTER_ID) {
    return { ok: true, changed: false, characterId: id, profile: getLearningProfile().parameters };
  }
  if (ACTIVE_MATCH_RECORDS.length) {
    return { ok: false, error: 'cannot-switch-character-during-active-match', characterId: CURRENT_CHARACTER_ID };
  }
  if (!Object.prototype.hasOwnProperty.call(LEARNING_MEMORY.characters || {}, id)
      && Object.keys(LEARNING_MEMORY.characters || {}).length >= MAX_CHARACTER_PROFILES) {
    return { ok: false, error: 'character-profile-limit-reached', limit: MAX_CHARACTER_PROFILES };
  }
  syncCurrentCharacterMemory();
  // Ensure a new ID is initialized before changing CURRENT_CHARACTER_ID;
  // otherwise ensureCharacterMemory would mistake the outgoing profile for
  // legacy data belonging to the newly selected character.
  const memory = ensureCharacterMemory(id);
  CURRENT_CHARACTER_ID = id;
  setLearningProfile(memory.profile);
  LEARNING_MEMORY.bestProfile = normalizeProfileObject(memory.bestProfile);
  LEARNING_MEMORY.stats = normalizeLearningStats(memory.stats);
  LEARNING_MEMORY.forbiddenMoves = normalizeLearnedForbiddenMoves(memory.forbiddenMoves);
  LEARNING_MEMORY.lastTrainingFingerprint = memory.lastTrainingFingerprint || null;
  LEARNING_MEMORY.trainingRuns = Math.max(0, Math.floor(Number(memory.trainingRuns) || 0));
  try { resetOpponentFireForecast(`character:${id}`); } catch (_) { /* forecast reset is best-effort */ }
  const saved = options.save === false ? null : saveLearningData();
  return {
    ok: true, changed: true, characterId: id,
    profile: getLearningProfile().parameters,
    stats: normalizeLearningStats(LEARNING_MEMORY.stats),
    forbiddenMoveCount: LEARNING_MEMORY.forbiddenMoves.length,
    saved: saved ? !!saved.ok : null,
  };
}

function getCharacterIds() {
  const ids = Object.keys(LEARNING_MEMORY.characters || {});
  if (!ids.includes(CURRENT_CHARACTER_ID)) ids.push(CURRENT_CHARACTER_ID);
  return ids.sort();
}

function getCharacterLearningData(characterId = CURRENT_CHARACTER_ID) {
  const id = normalizeCharacterId(characterId);
  if (id === CURRENT_CHARACTER_ID) syncCurrentCharacterMemory();
  if (!Object.prototype.hasOwnProperty.call(LEARNING_MEMORY.characters || {}, id)
      && Object.keys(LEARNING_MEMORY.characters || {}).length >= MAX_CHARACTER_PROFILES) {
    return { characterId: id, error: 'character-profile-limit-reached', profile: null, bestProfile: null, stats: null, forbiddenMoves: [] };
  }
  const memory = ensureCharacterMemory(id);
  return {
    characterId: id,
    profile: normalizeProfileObject(memory.profile),
    bestProfile: normalizeProfileObject(memory.bestProfile),
    stats: normalizeLearningStats(memory.stats),
    forbiddenMoves: normalizeLearnedForbiddenMoves(memory.forbiddenMoves),
    trainingRuns: Math.max(0, Math.floor(Number(memory.trainingRuns) || 0)),
    lastTrainingFingerprint: memory.lastTrainingFingerprint || null,
  };
}

function setCharacterProfile(characterId, input, options = {}) {
  const id = normalizeCharacterId(characterId);
  let parsed = input;
  if (typeof input === 'string') {
    try { parsed = JSON.parse(input); } catch (_) { return { ok: false, error: 'invalid-json', characterId: id }; }
  }
  const source = parsed && parsed.parameters && typeof parsed.parameters === 'object'
    ? parsed.parameters : parsed;
  if (!source || typeof source !== 'object' || Array.isArray(source)
      || !Object.keys(TRAINABLE_TUNE_SPECS).some(key => Object.prototype.hasOwnProperty.call(source, key))) {
    return { ok: false, error: 'profile-contains-no-known-parameters', characterId: id };
  }
  if (ACTIVE_MATCH_RECORDS.length) {
    return { ok: false, error: 'cannot-set-character-profile-during-active-match', characterId: CURRENT_CHARACTER_ID };
  }
  if (!Object.prototype.hasOwnProperty.call(LEARNING_MEMORY.characters || {}, id)
      && Object.keys(LEARNING_MEMORY.characters || {}).length >= MAX_CHARACTER_PROFILES) {
    return { ok: false, error: 'character-profile-limit-reached', limit: MAX_CHARACTER_PROFILES };
  }
  const profile = normalizeProfileObject(parsed);
  const memory = ensureCharacterMemory(id);
  memory.profile = profile;
  if (options.markBest === true) memory.bestProfile = { ...profile };
  if (id === CURRENT_CHARACTER_ID) {
    setLearningProfile({ parameters: profile });
    if (options.markBest === true) LEARNING_MEMORY.bestProfile = { ...profile };
    syncCurrentCharacterMemory();
  }
  const saved = options.save === false ? null : saveLearningData();
  return { ok: true, characterId: id, profile: { ...profile }, saved: saved ? !!saved.ok : null };
}

function setCharacterStats(characterId, stats) {
  const id = normalizeCharacterId(characterId);
  if (!Object.prototype.hasOwnProperty.call(LEARNING_MEMORY.characters || {}, id)
      && Object.keys(LEARNING_MEMORY.characters || {}).length >= MAX_CHARACTER_PROFILES) {
    return { ok: false, error: 'character-profile-limit-reached', limit: MAX_CHARACTER_PROFILES };
  }
  const memory = ensureCharacterMemory(id);
  memory.stats = normalizeLearningStats(stats);
  if (id === CURRENT_CHARACTER_ID) LEARNING_MEMORY.stats = normalizeLearningStats(memory.stats);
  return { ok: true, stats: memory.stats };
}

function deriveCharacterStatsFromRecords(records) {
  const byCharacter = new Map();
  for (const record of records || []) {
    if (!record || ![-1, 0, 1].includes(Number(record.outcome))) continue;
    const id = normalizeCharacterId(record.characterId || 'default');
    const matchId = `${id}:${String(record.matchId == null ? record.decisionId : record.matchId)}`;
    if (!byCharacter.has(id)) byCharacter.set(id, { matches: new Map(), decisions: 0 });
    const item = byCharacter.get(id);
    item.decisions++;
    if (!item.matches.has(matchId)) item.matches.set(matchId, Number(record.outcome));
  }
  const out = new Map();
  for (const [id, item] of byCharacter) {
    const stats = { matches: item.matches.size, wins: 0, draws: 0, losses: 0, decisions: item.decisions };
    for (const result of item.matches.values()) {
      if (result === 1) stats.wins++;
      else if (result === 0) stats.draws++;
      else stats.losses++;
    }
    out.set(id, normalizeLearningStats(stats));
  }
  return out;
}

function normalizeLearningStats(input) {
  const src = input && typeof input === 'object' ? input : {};
  const out = {};
  for (const key of ['matches', 'wins', 'draws', 'losses', 'decisions']) {
    const n = Number(src[key]);
    out[key] = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }
  // Correct obviously inconsistent counters without inventing outcomes.
  out.matches = Math.max(out.matches, out.wins + out.draws + out.losses);
  return out;
}

function normalizeProfileObject(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input)
    ? (input.parameters && typeof input.parameters === 'object' ? input.parameters : input)
    : {};
  const out = {};
  for (const [key, spec] of Object.entries(TRAINABLE_TUNE_SPECS)) {
    const raw = Number(src[key]);
    const value = Number.isFinite(raw) ? raw : TRAINABLE_TUNE_DEFAULTS[key];
    const bounded = Math.max(spec.min, Math.min(spec.max, value));
    const snapped = spec.min + Math.round((bounded - spec.min) / spec.step) * spec.step;
    const decimals = (String(spec.step).split('.')[1] || '').length;
    out[key] = Number(snapped.toFixed(decimals));
  }
  return out;
}

// Each learned parameter is stored as a one-byte step index (two hex chars).
// All current parameter ranges fit in 0..255. This is smaller than JSON while
// remaining deterministic and independent of browser-specific base64 helpers.
function packLearningProfile(profile) {
  const normalized = normalizeProfileObject(profile);
  let packed = '';
  for (const [key, spec] of Object.entries(TRAINABLE_TUNE_SPECS)) {
    const index = Math.round((normalized[key] - spec.min) / spec.step);
    if (index < 0 || index > 255) throw new Error('parameter-index-out-of-range:' + key);
    packed += index.toString(16).padStart(2, '0');
  }
  return packed;
}

function unpackLearningProfile(packed) {
  if (typeof packed !== 'string' || packed.length !== Object.keys(TRAINABLE_TUNE_SPECS).length * 2 || !/^[0-9a-f]+$/i.test(packed)) {
    throw new Error('invalid-packed-profile');
  }
  const out = {};
  let offset = 0;
  for (const [key, spec] of Object.entries(TRAINABLE_TUNE_SPECS)) {
    const index = parseInt(packed.slice(offset, offset + 2), 16);
    const maxIndex = Math.round((spec.max - spec.min) / spec.step);
    if (!Number.isFinite(index) || index > maxIndex) throw new Error('packed-profile-index-invalid:' + key);
    const decimals = (String(spec.step).split('.')[1] || '').length;
    out[key] = Number((spec.min + index * spec.step).toFixed(decimals));
    offset += 2;
  }
  return out;
}

function learningChecksum(payload) {
  const canonicalObject = {
    format: payload.format,
    schemaVersion: payload.schemaVersion,
    encoding: payload.encoding,
    profile: payload.profile,
    bestProfile: payload.bestProfile,
    stats: payload.stats,
    importedSources: payload.importedSources || [],
  };
  if (Object.prototype.hasOwnProperty.call(payload, 'forbiddenMoves')) {
    canonicalObject.forbiddenMoves = normalizeLearnedForbiddenMoves(payload.forbiddenMoves);
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'currentCharacterId')) {
    canonicalObject.currentCharacterId = normalizeCharacterId(payload.currentCharacterId);
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'characters')) {
    canonicalObject.characters = payload.characters;
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'lastTrainingFingerprint')) {
    canonicalObject.lastTrainingFingerprint = payload.lastTrainingFingerprint || null;
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'trainingRuns')) {
    canonicalObject.trainingRuns = Math.max(0, Math.floor(Number(payload.trainingRuns) || 0));
  }
  const canonical = JSON.stringify(canonicalObject);
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function makeCompactCharacterMap() {
  syncCurrentCharacterMemory();
  const ids = Object.keys(LEARNING_MEMORY.characters || {}).sort();
  const selected = ids.slice(0, MAX_CHARACTER_PROFILES);
  if (!selected.includes(CURRENT_CHARACTER_ID)) {
    if (selected.length >= MAX_CHARACTER_PROFILES) selected[selected.length - 1] = CURRENT_CHARACTER_ID;
    else selected.push(CURRENT_CHARACTER_ID);
  }
  const out = {};
  for (const id of selected) {
    const memory = ensureCharacterMemory(id);
    out[id] = {
      profile: packLearningProfile(memory.profile),
      bestProfile: packLearningProfile(memory.bestProfile),
      stats: normalizeLearningStats(memory.stats),
      forbiddenMoves: normalizeLearnedForbiddenMoves(memory.forbiddenMoves),
      lastTrainingFingerprint: memory.lastTrainingFingerprint || null,
      trainingRuns: Math.max(0, Math.floor(Number(memory.trainingRuns) || 0)),
    };
  }
  return out;
}

function makeCompactLearningMemory() {
  syncCurrentCharacterMemory();
  const payload = {
    format: LEARNING_MEMORY_FORMAT,
    schemaVersion: LEARNING_MEMORY_SCHEMA,
    encoding: 'hex-step-index-v1',
    currentCharacterId: CURRENT_CHARACTER_ID,
    characters: makeCompactCharacterMap(),
    profile: packLearningProfile(getLearningProfile().parameters),
    bestProfile: packLearningProfile(LEARNING_MEMORY.bestProfile),
    stats: normalizeLearningStats(LEARNING_MEMORY.stats),
    importedSources: (LEARNING_MEMORY.importedSources || []).slice(-LEARNING_IMPORTED_SOURCE_LIMIT),
    forbiddenMoves: normalizeLearnedForbiddenMoves(LEARNING_MEMORY.forbiddenMoves),
    lastTrainingFingerprint: LEARNING_MEMORY.lastTrainingFingerprint || null,
    trainingRuns: Math.max(0, Math.floor(Number(LEARNING_MEMORY.trainingRuns) || 0)),
    savedAt: new Date().toISOString(),
  };
  payload.checksum = learningChecksum(payload);
  return payload;
}

function applyCompactLearningMemory(payload) {
  if (!payload || typeof payload !== 'object' || payload.format !== LEARNING_MEMORY_FORMAT) {
    return { ok: false, error: 'not-learning-memory' };
  }
  const schema = Number(payload.schemaVersion || 1);
  if (!Number.isFinite(schema) || schema > LEARNING_MEMORY_SCHEMA || schema < 1) {
    return { ok: false, error: 'unsupported-learning-memory-version' };
  }
  if (payload.encoding !== 'hex-step-index-v1') return { ok: false, error: 'unsupported-learning-memory-encoding' };
  if (payload.checksum && payload.checksum !== learningChecksum(payload)) {
    return { ok: false, error: 'learning-memory-checksum-mismatch' };
  }
  let profile, bestProfile;
  try {
    profile = unpackLearningProfile(payload.profile);
    bestProfile = unpackLearningProfile(payload.bestProfile);
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
  setLearningProfile(profile);
  LEARNING_MEMORY.bestProfile = bestProfile;
  LEARNING_MEMORY.stats = normalizeLearningStats(payload.stats);
  LEARNING_MEMORY.importedSources = Array.isArray(payload.importedSources)
    ? payload.importedSources.filter(x => typeof x === 'string').slice(-LEARNING_IMPORTED_SOURCE_LIMIT)
    : [];
  LEARNING_MEMORY.forbiddenMoves = schema >= 2
    ? normalizeLearnedForbiddenMoves(payload.forbiddenMoves) : [];
  LEARNING_MEMORY.lastTrainingFingerprint = typeof payload.lastTrainingFingerprint === 'string'
    ? payload.lastTrainingFingerprint : null;
  LEARNING_MEMORY.trainingRuns = Math.max(0, Math.floor(Number(payload.trainingRuns) || 0));
  LEARNING_MEMORY.savedAt = typeof payload.savedAt === 'string' ? payload.savedAt : null;

  LEARNING_MEMORY.characters = Object.create(null);
  if (schema >= 3 && payload.characters && typeof payload.characters === 'object' && !Array.isArray(payload.characters)) {
    const entries = Object.entries(payload.characters).slice(0, MAX_CHARACTER_PROFILES);
    for (const [rawId, rawMemory] of entries) {
      const id = normalizeCharacterId(rawId);
      if (!rawMemory || typeof rawMemory !== 'object') continue;
      try {
        LEARNING_MEMORY.characters[id] = {
          profile: unpackLearningProfile(rawMemory.profile),
          bestProfile: unpackLearningProfile(rawMemory.bestProfile),
          stats: normalizeLearningStats(rawMemory.stats),
          forbiddenMoves: normalizeLearnedForbiddenMoves(rawMemory.forbiddenMoves),
          lastTrainingFingerprint: typeof rawMemory.lastTrainingFingerprint === 'string' ? rawMemory.lastTrainingFingerprint : null,
          trainingRuns: Math.max(0, Math.floor(Number(rawMemory.trainingRuns) || 0)),
        };
      } catch (_) { /* skip a single malformed character without losing the rest */ }
    }
    CURRENT_CHARACTER_ID = normalizeCharacterId(payload.currentCharacterId || 'default');
    if (!LEARNING_MEMORY.characters[CURRENT_CHARACTER_ID]) {
      LEARNING_MEMORY.characters[CURRENT_CHARACTER_ID] = {
        profile, bestProfile, stats: normalizeLearningStats(payload.stats),
        forbiddenMoves: normalizeLearnedForbiddenMoves(payload.forbiddenMoves),
        lastTrainingFingerprint: typeof payload.lastTrainingFingerprint === 'string' ? payload.lastTrainingFingerprint : null,
        trainingRuns: Math.max(0, Math.floor(Number(payload.trainingRuns) || 0)),
      };
    }
    const selected = LEARNING_MEMORY.characters[CURRENT_CHARACTER_ID];
    setLearningProfile(selected.profile);
    LEARNING_MEMORY.bestProfile = normalizeProfileObject(selected.bestProfile);
    LEARNING_MEMORY.stats = normalizeLearningStats(selected.stats);
    LEARNING_MEMORY.forbiddenMoves = normalizeLearnedForbiddenMoves(selected.forbiddenMoves);
    LEARNING_MEMORY.lastTrainingFingerprint = selected.lastTrainingFingerprint || null;
    LEARNING_MEMORY.trainingRuns = selected.trainingRuns || 0;
  } else {
    // v13 schema 1/2 was a single shared profile; migrate it to `default`.
    CURRENT_CHARACTER_ID = 'default';
    LEARNING_MEMORY.characters.default = {
      profile,
      bestProfile,
      stats: normalizeLearningStats(payload.stats),
      forbiddenMoves: schema >= 2 ? normalizeLearnedForbiddenMoves(payload.forbiddenMoves) : [],
      lastTrainingFingerprint: typeof payload.lastTrainingFingerprint === 'string' ? payload.lastTrainingFingerprint : null,
      trainingRuns: Math.max(0, Math.floor(Number(payload.trainingRuns) || 0)),
    };
  }
  return { ok: true, migratedFrom: schema < LEARNING_MEMORY_SCHEMA ? schema : null };
}

function getLearningStorage() {
  try {
    const host = typeof globalThis !== 'undefined' ? globalThis : null;
    const storage = host && host.localStorage;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') return null;
    return storage;
  } catch (_) {
    return null;
  }
}

function saveLearningData() {
  const storage = getLearningStorage();
  if (!storage) return { ok: false, error: 'local-storage-unavailable', key: LEARNING_STORAGE_KEY };
  try {
    const payload = makeCompactLearningMemory();
    const json = JSON.stringify(payload);
    storage.setItem(LEARNING_STORAGE_KEY, json);
    LEARNING_MEMORY.savedAt = payload.savedAt;
    LEARNING_MEMORY.lastLoad = 'saved';
    return { ok: true, key: LEARNING_STORAGE_KEY, bytes: json.length * 2, checksum: payload.checksum };
  } catch (e) {
    return { ok: false, error: 'storage-write-failed', detail: String(e && e.message || e), key: LEARNING_STORAGE_KEY };
  }
}

function loadLearningData() {
  if (ACTIVE_MATCH_RECORDS.length) {
    return { ok: false, error: 'cannot-load-learning-memory-during-active-match', key: LEARNING_STORAGE_KEY };
  }
  const storage = getLearningStorage();
  if (!storage) {
    LEARNING_MEMORY.lastLoad = 'unavailable';
    return { ok: false, error: 'local-storage-unavailable', key: LEARNING_STORAGE_KEY };
  }
  const candidates = [LEARNING_STORAGE_KEY, ...LEGACY_LEARNING_STORAGE_KEYS];
  for (const key of candidates) {
    let json = null;
    try { json = storage.getItem(key); } catch (_) { /* try next supported key */ }
    if (!json) continue;
    let parsed;
    try { parsed = JSON.parse(json); } catch (_) {
      LEARNING_MEMORY.lastLoad = 'corrupt-json';
      return { ok: false, error: 'stored-json-invalid', key };
    }
    let result;
    if (parsed && parsed.format === LEARNING_MEMORY_FORMAT) result = applyCompactLearningMemory(parsed);
    else result = importLearningDataObject(parsed, { save: false, source: 'storage-migration' });
    if (!result || !result.ok) {
      LEARNING_MEMORY.lastLoad = 'invalid-data';
      return { ok: false, error: result && result.error || 'stored-data-invalid', key };
    }
    // Successful migration writes the current schema under the v13 key.
    const saved = saveLearningData();
    LEARNING_MEMORY.lastLoad = key === LEARNING_STORAGE_KEY ? 'loaded' : 'migrated';
    return { ok: true, key, migrated: key !== LEARNING_STORAGE_KEY, saved: !!saved.ok };
  }
  LEARNING_MEMORY.lastLoad = 'empty';
  return { ok: true, empty: true, key: LEARNING_STORAGE_KEY };
}

function getLearningStorageStatus() {
  const storage = getLearningStorage();
  let available = !!storage;
  let exists = false, bytes = 0;
  if (storage) {
    try {
      const value = storage.getItem(LEARNING_STORAGE_KEY);
      exists = value != null;
      bytes = value ? value.length * 2 : 0;
    } catch (_) { available = false; }
  }
  return {
    available,
    key: LEARNING_STORAGE_KEY,
    currentCharacterId: CURRENT_CHARACTER_ID,
    characterIds: getCharacterIds(),
    characterCount: getCharacterIds().length,
    exists,
    bytes,
    lastLoad: LEARNING_MEMORY.lastLoad,
    savedAt: LEARNING_MEMORY.savedAt,
    stats: normalizeLearningStats(LEARNING_MEMORY.stats),
    forbiddenMoveCount: (LEARNING_MEMORY.forbiddenMoves || []).length,
    trainingRuns: LEARNING_MEMORY.trainingRuns || 0,
    lastOperation: LAST_LEARNING_OPERATION,
  };
}

function clearSavedLearningData() {
  const storage = getLearningStorage();
  if (!storage) return { ok: false, error: 'local-storage-unavailable', key: LEARNING_STORAGE_KEY };
  try {
    storage.removeItem(LEARNING_STORAGE_KEY);
    for (const key of LEGACY_LEARNING_STORAGE_KEYS) storage.removeItem(key);
    LEARNING_MEMORY.savedAt = null;
    LEARNING_MEMORY.lastLoad = 'cleared';
    return { ok: true, key: LEARNING_STORAGE_KEY };
  } catch (e) {
    return { ok: false, error: 'storage-remove-failed', detail: String(e && e.message || e) };
  }
}

function trainingRecordImportKey(record) {
  const characterId = normalizeCharacterId(record && record.characterId || 'default');
  if (record && typeof record.sourceRecordKey === 'string') {
    const prefix = `${characterId}:`;
    return record.sourceRecordKey.startsWith(prefix) ? record.sourceRecordKey : `${prefix}${record.sourceRecordKey}`;
  }
  return [characterId, record && record.schema || '', record && record.matchId || '', record && record.decisionId || '', record && record.timestamp || ''].join(':');
}

function importTrainingDataObject(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.records)) {
    return { ok: false, error: 'training-data-records-required', imported: 0 };
  }
  const incoming = data.records.slice(-MAX_TRAINING_RECORDS);
  const existingKeys = new Set(TRAINING_LOG.map(trainingRecordImportKey));
  const matchMap = new Map();
  const matchIdBase = TRAINING_MATCH_ID + (ACTIVE_MATCH_RECORDS.length ? 1 : 0);
  let imported = 0;
  for (const raw of incoming) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const dedupeKey = trainingRecordImportKey(raw);
    if (existingKeys.has(dedupeKey)) continue;
    let cloned;
    try { cloned = JSON.parse(JSON.stringify(raw)); } catch (_) { continue; }
    const importedCharacterId = normalizeCharacterId(raw.characterId || (data.characterId && data.characterId !== '*' ? data.characterId : 'default'));
    cloned.characterId = importedCharacterId;
    const sourceMatch = `${importedCharacterId}:${String(raw.matchId == null ? 'unknown' : raw.matchId)}`;
    if (!matchMap.has(sourceMatch)) matchMap.set(sourceMatch, matchIdBase + matchMap.size);
    cloned.decisionId = ++TRAINING_DECISION_ID;
    cloned.matchId = matchMap.get(sourceMatch);
    cloned.turnInMatch = Math.max(0, Math.floor(Number(raw.turnInMatch) || 0));
    cloned.timestamp = Number.isFinite(Number(raw.timestamp)) ? Number(raw.timestamp) : Date.now();
    cloned.outcome = raw.outcome === 1 || raw.outcome === 0 || raw.outcome === -1 ? raw.outcome : null;
    cloned.importedFrom = typeof data.version === 'string' ? data.version : 'legacy-training-data';
    cloned.sourceRecordKey = dedupeKey;
    TRAINING_LOG.push(cloned);
    existingKeys.add(dedupeKey);
    imported++;
  }
  while (TRAINING_LOG.length > MAX_TRAINING_RECORDS) TRAINING_LOG.shift();
  if (matchMap.size > 0) TRAINING_MATCH_ID = matchIdBase + matchMap.size;
  const finished = Number(data.finishedMatches);
  if (Number.isFinite(finished) && finished > 0) {
    TRAINING_MATCHES_FINISHED = Math.max(TRAINING_MATCHES_FINISHED, Math.floor(finished));
  }
  return { ok: true, imported, skipped: incoming.length - imported };
}

function importLearningDataObject(parsed, options = {}) {
  if (ACTIVE_MATCH_RECORDS.length && parsed && parsed.memory) {
    return { ok: false, error: 'cannot-import-learning-memory-during-active-match' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'learning-data-must-be-an-object' };
  }
  const format = parsed.format || '';
  let profileApplied = false;
  let memoryApplied = false;
  let recordsResult = { ok: true, imported: 0, skipped: 0 };
  let trainingDataProvided = false;
  let migratedFrom = null;

  if (format === LEARNING_BUNDLE_FORMAT) {
    const bundleVersion = String(parsed.version || '');
    if (parsed.memory) {
      const memoryResult = applyCompactLearningMemory(parsed.memory);
      if (!memoryResult.ok) return memoryResult;
      memoryApplied = true;
      migratedFrom = memoryResult.migratedFrom;
    }
    if (parsed.profile) {
      setLearningProfile(parsed.profile);
      profileApplied = true;
    }
    if (parsed.bestProfile) LEARNING_MEMORY.bestProfile = normalizeProfileObject(parsed.bestProfile);
    if (parsed.stats) LEARNING_MEMORY.stats = normalizeLearningStats(parsed.stats);
    if (parsed.training && typeof parsed.training === 'object') {
      trainingDataProvided = true;
      if (options.allowTrainingRecords === false) {
        const sourceCount = Array.isArray(parsed.training.records) ? parsed.training.records.length : 0;
        recordsResult = { ok: true, imported: 0, skipped: sourceCount, ignored: true };
      } else {
        recordsResult = importTrainingDataObject(parsed.training);
        if (!recordsResult.ok) return recordsResult;
      }
    }
    if (!memoryApplied && !profileApplied && !parsed.stats && !parsed.training) {
      return { ok: false, error: 'bundle-has-no-importable-data' };
    }
    const persistence = options.save !== false ? saveLearningData() : null;
    return { ok: true, format, version: bundleVersion, profileApplied, memoryApplied, trainingRecordsImported: recordsResult.imported, trainingRecordsSkipped: recordsResult.skipped, experienceRecordsIgnored: !!recordsResult.ignored, migratedFrom, saved: persistence ? !!persistence.ok : null };
  }

  // v12k and earlier compatibility: profile-v1 and training-data-v1 are both
  // accepted directly. Legacy files without a character ID migrate into the
  // dedicated `default` character instead of overwriting the currently active
  // character's play style.
  if (format === 'puyo-ai-profile-v1' || parsed.parameters) {
    const targetCharacterId = normalizeCharacterId(parsed.characterId || 'default');
    const result = setCharacterProfile(targetCharacterId, parsed, { save: false });
    profileApplied = !!(result && result.ok);
    if (!profileApplied) return result;
  }
  if (format === 'puyo-ai-training-data-v1' || Array.isArray(parsed.records)) {
    trainingDataProvided = true;
    if (options.allowTrainingRecords === false) {
      const sourceCount = Array.isArray(parsed.records) ? parsed.records.length : 0;
      recordsResult = { ok: true, imported: 0, skipped: sourceCount, ignored: true };
    } else {
      recordsResult = importTrainingDataObject(parsed);
      if (!recordsResult.ok) return recordsResult;
    }
    const targetCharacterId = parsed.characterId === '*' ? null
      : normalizeCharacterId(parsed.characterId || 'default');
    if (parsed.profile && targetCharacterId) {
      const profileResult = setCharacterProfile(targetCharacterId, parsed.profile, { save: false });
      if (!profileResult.ok) return profileResult;
      profileApplied = true;
    } else if (parsed.profile && !targetCharacterId) {
      // Archives marked '*' may contain multiple characters; do not apply a
      // single top-level profile to all of them.
    }
    migratedFrom = parsed.version || 'legacy-training-data';
    if (parsed.stats && targetCharacterId) {
      const statsResult = setCharacterStats(targetCharacterId, parsed.stats);
      if (!statsResult.ok) return statsResult;
    } else if (Array.isArray(parsed.records)) {
      for (const [id, stats] of deriveCharacterStatsFromRecords(parsed.records)) {
        const statsResult = setCharacterStats(id, stats);
        if (!statsResult.ok) break;
      }
    }
  }
  if (format === LEARNING_MEMORY_FORMAT) {
    const result = applyCompactLearningMemory(parsed);
    if (!result.ok) return result;
    memoryApplied = true;
    migratedFrom = result.migratedFrom;
  }
  if (!profileApplied && !memoryApplied && !trainingDataProvided) {
    return { ok: false, error: 'unsupported-learning-data-format' };
  }
  const persistence = options.save !== false ? saveLearningData() : null;
  return { ok: true, format: format || 'legacy-object', profileApplied, memoryApplied, trainingDataProvided, trainingRecordsImported: recordsResult.imported, trainingRecordsSkipped: recordsResult.skipped, experienceRecordsIgnored: !!recordsResult.ignored, migratedFrom, saved: persistence ? !!persistence.ok : null };
}

function importLearningDataJSON(input, options = {}) {
  let parsed = input;
  if (typeof input === 'string') {
    if (input.length > 20 * 1024 * 1024) return { ok: false, error: 'learning-data-too-large' };
    try { parsed = JSON.parse(input); } catch (_) { return { ok: false, error: 'invalid-json' }; }
  }
  try { return importLearningDataObject(parsed, options); }
  catch (e) { return { ok: false, error: 'import-failed', detail: String(e && e.message || e) }; }
}

function exportLearningDataJSON(includeTrainingRecords = true) {
  const include = includeTrainingRecords === true || Number(includeTrainingRecords) !== 0;
  const bundle = {
    format: LEARNING_BUNDLE_FORMAT,
    version: 'v14g-GPT',
    exportedAt: new Date().toISOString(),
    currentCharacterId: CURRENT_CHARACTER_ID,
    memory: makeCompactLearningMemory(),
    profile: getLearningProfile().parameters,
    bestProfile: normalizeProfileObject(LEARNING_MEMORY.bestProfile),
    stats: normalizeLearningStats(LEARNING_MEMORY.stats),
  };
  if (include) bundle.training = JSON.parse(getTrainingDataJson('*'));
  return JSON.stringify(bundle);
}

function setBestLearningProfile() {
  LEARNING_MEMORY.bestProfile = normalizeProfileObject(getLearningProfile().parameters);
  const saved = saveLearningData();
  return { ok: true, profile: { ...LEARNING_MEMORY.bestProfile }, saved: !!saved.ok };
}

function restoreBestLearningProfile() {
  const result = setLearningProfile(LEARNING_MEMORY.bestProfile);
  const saved = saveLearningData();
  return { ...result, saved: !!saved.ok };
}

// Restore compact browser memory once at extension initialization. If the
// storage API is absent in a sandboxed host, portable JSON import/export still
// works and the status block reports that persistence is unavailable.
loadLearningData();
ensureCharacterMemory(CURRENT_CHARACTER_ID);
syncCurrentCharacterMemory();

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
let LAST_PLAN_ACTION = 'normal';
let LAST_THOUGHT = {
  schema: 'puyo-ai-thought-v1', version: 'v14g-GPT', status: 'unknown', lifeStatus: 'unavailable',
  isCheckmate: false, engineDead: false, strategy: 'unknown', strategyReason: 'no-plan-has-been-run', action: 'normal',
  reason: 'no-plan-has-been-run', targetBoard: '', targetBoardFormat: '1p-160',
  targetBoardWidth: 8, targetBoardHeight: 20, targetBoardRowOrder: 'bottom-up',
  targetBoardLength: 0, targetBoardStage: 'ideal-final-build',
  targetBoardAdditionalPieces: 0, targetBoardSearchDepth: 0,
  targetBoardIgnitionReady: false, targetBoardIgnitionChains: 0,
  targetBoardForecastComplete: false, targetBoardForecastKind: 'idealized-future-piece-search',
  visibleQueueBoard: '', visibleQueueBoardLength: 0,
  targetBoardLegend: { empty: 0, wallOrFloor: 1, colorPuyos: [2, 3, 4, 5, 6], ojama: 7 },
  targetChains: 0,
  expectedChains: 0, plannedFireChains: 0, ignitionTurn: null,
  chainSimulation: { available: false, chains: 0, triggerColumn: 0, triggerHeight: 0,
    fallRows: 0, fallDistance: 0, maxFallRows: 0, fallStages: 0, steps: [] },
  targetFallRows: 0, targetFallDistance: 0, targetMaxFallRows: 0,
  targetFallStages: 0, targetIgnitionHeight: 0, targetLoosePuyos: 0,
  targetSideImbalance: 0, targetHeightSpread: 0, targetFlatness: 0,
  targetWastePuyos: 0, targetTurnbackScore: 0,
  targetUpperBuildScore: 0, targetUpperCoverage: 0, targetUpperConcentration: 0,
  targetUpperTurnbackPotential: 0, targetGTRFoundationProgress: 0, targetGTRBuildPhase: 'none',
  targetUpperSupportedGroups: 0, targetUpperDeepestLayer: 0, targetUpperPartialSeeds: 0,
  targetUpperVerifiedChains: 0, targetUpperVerifiedExtraChains: 0,
  currentFireRate: 120, currentBoardFireChains: 0, currentBoardFireScore: 0, currentBoardFirepower: 0,
  firepowerIfFiredNow: 0, netAttackIfFiredNow: 0,
  currentBoardFireOffset: 0, currentBoardNetAttack: 0, currentBoardFireAllClear: false,
  plannedMoveFireChains: 0, plannedMoveFireScore: 0, plannedMoveFirepower: 0, plannedMoveFireOffset: 0,
  plannedMoveNetAttack: 0, firepowerIncomingOffsetAvailable: 0, gtrBuildPhase: 'none',
  opponentChains: 0, opponentFireTurn: null, opponentFireImminent: false,
  landedOjama: 0, clearableGroups: 0, plannedMove: null,
};
function getDebugLines() { return LAST_DEBUG_LINES.slice(); }
function getLastThought() { return JSON.parse(JSON.stringify(LAST_THOUGHT)); }
function getLastPlanAction() { return LAST_PLAN_ACTION; }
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
function decodeBonus(input, fever) {
  // Character bonus tables may be supplied as JSON arrays, e.g. [0,0,0,0,...].
  // Keep accepting the legacy comma/space/digit serialized form as well.
  let nums = [];
  if (Array.isArray(input)) {
    nums = input.map(Number).filter(Number.isFinite).map(Math.trunc);
  } else {
    const raw = String(input == null ? '' : input).trim();
    if (raw.startsWith('[')) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) nums = parsed.map(Number).filter(Number.isFinite).map(Math.trunc);
      } catch (_) { /* fall through to legacy parser */ }
    }
    if (!nums.length) nums = parseInts(raw);
  }
  const pad = fever ? 455 : 699;
  while (nums.length < 124) nums.push(pad);
  return nums.slice(0, 124);
}

function rateAt(rates, elapsedSec) {
  let idx = Math.ceil((elapsedSec - 192) / 16) + 1;
  if (idx < 1) idx = 1;
  if (idx > 16) idx = 16;
  let r = rates[idx - 1];
  if (r == null || !(r >= 1)) r = 120;
  return r;
}


// Persistent opponent forecasts are keyed by player/AI instance so a virtual
// battle running two copies cannot overwrite or reset the other side's data.
const OPP_FIRE_FORECASTS = new Map();
// Per-player opponent-chain state. OPPBOARD may be rewritten during each
// animation frame, so the first board seen while OPPCHAINNOW is active is
// frozen and resolved once. While idle, keep the most recent stable board as
// a fallback if the first live-chain frame omits OPPBOARD.
const OPP_CHAIN_TRACKERS = new Map();

function cloneOpponentQueue(queue) {
  return (Array.isArray(queue) ? queue : []).slice(0, 3).map(p => ({
    code: String(p.code || ''), axis: String(p.axis || '1'),
    initialColor: p.initialColor == null ? null : Number(p.initialColor),
  }));
}

function emptyOpponentChainTracker() {
  return { active: false, stableBoard: null, stableQueue: [],
    frozenBoard: null, frozenQueue: [], forecast: null,
    startedAt: 0, startChainNow: 0, startChainMax: 0 };
}

function getOpponentChainTracker(key) {
  const value = OPP_CHAIN_TRACKERS.get(forecastKeyOf(key));
  if (!value) return emptyOpponentChainTracker();
  return {
    ...value,
    stableBoard: value.stableBoard ? value.stableBoard.slice() : null,
    stableQueue: cloneOpponentQueue(value.stableQueue),
    frozenBoard: value.frozenBoard ? value.frozenBoard.slice() : null,
    frozenQueue: cloneOpponentQueue(value.frozenQueue),
    forecast: value.forecast ? { ...value.forecast } : null,
  };
}

function estimateOpponentChainScoreRange(firstStage, lastStage, chainTable) {
  let score = 0;
  const first = Math.max(1, Math.floor(Number(firstStage) || 1));
  const last = Math.max(0, Math.floor(Number(lastStage) || 0));
  for (let stage = first; stage <= last; stage++) {
    const raw = chainTable && chainTable.length
      ? Number(chainTable[Math.min(stage, chainTable.length) - 1]) : 0;
    // Conservative fallback for a chain stage whose erased groups are no
    // longer visible in the captured board: at least four puyos were erased.
    score += 40 * Math.max(1, Number.isFinite(raw) ? raw : 0);
  }
  return Math.max(0, Math.floor(score));
}

function updateOpponentChainSnapshot(st, chainTable, rate) {
  const key = forecastKeyOf(st && st.forecastKey);
  const previous = getOpponentChainTracker(key);
  const now = Math.max(0, Math.floor(Number(st && st.oppChainNow) || 0));
  const max = Math.max(0, Math.floor(Number(st && st.oppChainMax) || 0));
  // OPPCHAINNOW > 0 marks an actually observed chain. If OPPCHAINNOW briefly
  // resets between stages, retain the snapshot while OPPCHAINMAX is still set.
  const activeSignal = now > 0 || (previous.active && max > 0);
  const observedBoard = st && st.oppBoard ? st.oppBoard.slice() : null;
  const observedQueue = cloneOpponentQueue(st && st.oppQueue);

  if (!activeSignal) {
    const next = emptyOpponentChainTracker();
    next.stableBoard = observedBoard || previous.stableBoard;
    next.stableQueue = observedBoard ? observedQueue : cloneOpponentQueue(previous.stableQueue);
    OPP_CHAIN_TRACKERS.set(key, next);
    return { active: false, board: next.stableBoard, queue: next.stableQueue,
      forecast: null, justStarted: false };
  }

  if (!previous.active) {
    // Capture exactly once at chain start. This snapshot can already be part
    // way through the animation, so OPPCHAINNOW offsets the remaining-chain
    // simulation and supplies a conservative score for already-finished steps.
    const frozenBoard = observedBoard || previous.stableBoard;
    const frozenQueue = observedBoard ? observedQueue : cloneOpponentQueue(previous.stableQueue);
    const chainOffset = Math.max(0, now - 1);
    const resolved = frozenBoard
      ? resolve(frozenBoard, chainTable, 4, chainOffset)
      : { chains: 0, score: 0, allClear: false, erasedTotal: 0 };
    const calculatedTotal = chainOffset + Math.max(0, Number(resolved.chains) || 0);
    const predictedTotal = max > 0 ? Math.max(max, calculatedTotal) : calculatedTotal;
    let score = 0;
    if (resolved.chains > 0) {
      score = estimateOpponentChainScoreRange(1, chainOffset, chainTable)
        + Math.max(0, Number(resolved.score) || 0);
      if (predictedTotal > calculatedTotal) {
        score += estimateOpponentChainScoreRange(calculatedTotal + 1, predictedTotal, chainTable);
      }
    } else if (predictedTotal > 0) {
      score = estimateOpponentChainScoreRange(1, predictedTotal, chainTable);
    }
    const safeRate = Number(rate) >= 1 ? Number(rate) : 120;
    const forecast = predictedTotal > 0 ? {
      valid: score > 0,
      chains: predictedTotal,
      score: Math.max(0, Math.floor(score)),
      firepower: Math.max(0, Math.floor(score / safeRate)),
      allClear: !!resolved.allClear,
      resolvedChains: Math.max(0, Math.floor(Number(resolved.chains) || 0)),
      source: resolved.chains > 0 ? 'frozen-chain-board' : 'chain-count-fallback',
      rate: safeRate,
      chainNowAtCapture: now,
      chainMaxAtCapture: max,
    } : null;
    const next = {
      active: true,
      stableBoard: previous.stableBoard,
      stableQueue: cloneOpponentQueue(previous.stableQueue),
      frozenBoard: frozenBoard ? frozenBoard.slice() : null,
      frozenQueue: cloneOpponentQueue(frozenQueue),
      forecast,
      startedAt: Date.now(),
      startChainNow: now,
      startChainMax: max,
    };
    OPP_CHAIN_TRACKERS.set(key, next);
    return { active: true, board: next.frozenBoard, queue: next.frozenQueue,
      forecast: forecast ? { ...forecast } : null, justStarted: true };
  }

  // Chain animation continues: do not overwrite the board or forecast with
  // the changing live OPPBOARD. Resume live inputs only once both counters end.
  OPP_CHAIN_TRACKERS.set(key, previous);
  return {
    active: true,
    board: previous.frozenBoard ? previous.frozenBoard.slice() : observedBoard,
    queue: cloneOpponentQueue(previous.frozenQueue),
    forecast: previous.forecast ? { ...previous.forecast } : null,
    justStarted: false,
  };
}

// Per-player persistent combat memory. It retains the last AI-predicted
// outgoing firepower and the maximum return-horizon estimate for the current
// opponent seed. The horizon is reset only when OPPSEED changes.
const BATTLE_FORECASTS = new Map();
const INTERCEPT_LOW_STOCKPILE = 1900;
// Around 18 is the default "small batch" reference, not a hard cap: larger
// batches may still be absorbed when the simulated post-drop field has ample
// extra room.
const MAX_SOFT_ABSORB_OJAMA = 18;
function emptyBattleForecast() {
  return {
    oppSeed: 0, oppFever: 0, maxReturnAfterSeeds: 0, rawReturnAfterSeeds: 0,
    ownFireValid: false, ownFirepower: 0, ownFireScore: 0, ownFireChains: 0,
    ownFireRate: 0, ownFireUpdatedAt: 0,
    // A return-counter exchange can only begin when our own fire was chosen
    // while the opponent already had warning queued on OUR field, and that
    // fire had surplus power left to send back after cancelling it.
    ownFireCounterProbePending: false, ownFireCounterProbeTurns: 0,
    ownFireOppWarnAtFire: 0, ownFireLayer1AtFire: 0,
    ownFireCounterSurplus: 0,
    counterReturnEligible: false, counterReturnSince: 0,
    opponentReturnPending: false, opponentReturnResolved: false,
    returnBasis: '', lastOppWarn: 0, lastLayer1: 0, lastMyWarn: 0, lastOppKeep: 0,
    returnPendingSince: 0,
  };
}
function getBattleForecast(key) {
  const value = BATTLE_FORECASTS.get(forecastKeyOf(key));
  return value ? { ...value } : emptyBattleForecast();
}

// Opponent-side garbage already queued by us (MYWARN) and their Fever keep
// amount must be resolved before their generated fire is counted as a return.
function opponentPendingOjama(st) {
  return Math.max(0, Math.floor(Number(st && st.myWarn) || 0))
    + Math.max(0, Math.floor(Number(st && st.oppKeep) || 0));
}
function netOpponentFirepower(st, rawFirepower) {
  return netFirepowerAfterOffset(rawFirepower, opponentPendingOjama(st));
}

// Keep the return commitment until a real incoming event is observed. Once
// that event has arrived, suppress the same still-visible forecast until its
// source board/queue/seed changes; otherwise the unchanged forecast would
// immediately relatch the flag on the next planner call.
function opponentReturnBasis(st) {
  if (!st) return '';
  const board = st.oppBoard ? boardSig(st.oppBoard) : 'no-board';
  const queue = (Array.isArray(st.oppQueue) ? st.oppQueue.slice(0, 3) : [])
    .map(p => [p ? p.code : '', p ? p.axis : '', p && p.initialColor != null ? p.initialColor : ''].join(','))
    .join(';');
  const live = !!st.opponentChainActive;
  const liveForecast = live && st.opponentChainForecast
    ? [st.opponentChainForecast.chains, st.opponentChainForecast.score,
       st.opponentChainForecast.firepower].join(',') : '';
  return [st.oppSeed || 0, st.oppFever ? 1 : 0, live ? 1 : 0,
    board, queue, liveForecast].join('|');
}

// Latch the prediction that an attack will return to us. It is released only
// when OPPWARN or the physical normal-field drop LAYER1 actually increases.
// A temporary zero forecast never clears the commitment, and the same forecast
// cannot immediately relatch after its attack has arrived.
function updateOpponentReturnLatch(key, st, expectedRawFirepower) {
  const k = forecastKeyOf(key);
  const prev = getBattleForecast(k);
  const warn = Math.max(0, Math.floor(Number(st && st.oppWarn) || 0));
  const layer1 = Math.max(0, Math.floor(Number(st && st.layer1) || 0));
  const basis = opponentReturnBasis(st);
  const basisChanged = !!prev.returnBasis && prev.returnBasis !== basis;
  const myWarn = Math.max(0, Math.floor(Number(st && st.myWarn) || 0));
  const oppKeep = Math.max(0, Math.floor(Number(st && st.oppKeep) || 0));
  const outgoingAdded = myWarn > Math.max(0, Number(prev.lastMyWarn) || 0)
    || oppKeep > Math.max(0, Number(prev.lastOppKeep) || 0);
  const arrived = warn > Math.max(0, Number(prev.lastOppWarn) || 0)
    || layer1 > Math.max(0, Number(prev.lastLayer1) || 0);

  let probePending = !!prev.ownFireCounterProbePending;
  let probeTurns = Math.max(0, Math.floor(Number(prev.ownFireCounterProbeTurns) || 0));
  let counterEligible = !!prev.counterReturnEligible;
  let counterProof = false;

  // Confirm that the fire recorded on the previous plan actually reduced
  // warning that was already on OUR field. A fire with no pre-existing
  // incoming warning must never create a return-counter opportunity.
  if (probePending) {
    probeTurns++;
    const warnAtFire = Math.max(0, Math.floor(Number(prev.ownFireOppWarnAtFire) || 0));
    const layer1AtFire = Math.max(0, Math.floor(Number(prev.ownFireLayer1AtFire) || 0));
    const physicalIncomingArrived = layer1 > layer1AtFire;
    const warningReduced = warnAtFire > warn || layer1AtFire > layer1;
    if (warningReduced && !physicalIncomingArrived) {
      counterEligible = true;
      counterProof = true;
      probePending = false;
      probeTurns = 0;
    } else if (physicalIncomingArrived || probeTurns >= 4) {
      // Do not keep a stale counter candidate alive after the attack landed
      // or after several planning cycles without evidence of cancellation.
      probePending = false;
      probeTurns = 0;
    }
  }

  let pending = !!prev.opponentReturnPending;
  let resolved = !!prev.opponentReturnResolved;
  let counterSince = Number(prev.counterReturnSince) || 0;
  if (arrived) {
    // A newly arrived batch supersedes an unconfirmed counter attempt; do
    // not let a later warning decrease turn that old attempt into a false hit.
    probePending = false;
    probeTurns = 0;
    pending = false;
    resolved = true;
    counterEligible = false;
    counterSince = 0;
  } else {
    // A new, observed counter of pre-existing incoming warning opens a new
    // exchange. Board/queue changes alone are NOT evidence that our attack
    // was returned and therefore cannot create or re-arm this state.
    if (counterProof) {
      resolved = false;
      counterSince = Date.now();
    }
    if (!pending && !resolved && counterEligible
        && netOpponentFirepower(st, expectedRawFirepower) > 0) {
      pending = true;
    }
  }

  const next = {
    ...prev,
    ownFireCounterProbePending: probePending,
    ownFireCounterProbeTurns: probeTurns,
    counterReturnEligible: counterEligible,
    counterReturnSince: counterEligible ? (counterSince || Date.now()) : 0,
    opponentReturnPending: pending,
    opponentReturnResolved: resolved,
    returnBasis: basis,
    lastOppWarn: warn,
    lastLayer1: layer1,
    lastMyWarn: myWarn,
    lastOppKeep: oppKeep,
    returnPendingSince: pending
      ? (prev.opponentReturnPending && prev.returnPendingSince
        ? prev.returnPendingSince : Date.now()) : 0,
  };
  BATTLE_FORECASTS.set(k, next);
  return {
    ...next, arrived, basisChanged, outgoingAdded, counterProof,
    opponentNetFirepower: netOpponentFirepower(st, expectedRawFirepower),
  };
}

// Simulate the actual garbage layout. About 18 is a normal absorbable batch;
// larger batches are allowed only when the resulting board still has a clear
// safety margin. No warning-size-only decision can force a counter-fire.
function safelyAbsorbIncoming(board, amount) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  if (!board || n <= 0 || n > 30) return false;
  const after = dropOjama(board, n);
  const field = fieldOf(after);
  if (isDead(after) || field.crowded || field.spawnH >= 12) return false;
  if (n <= MAX_SOFT_ABSORB_OJAMA) return true;
  return field.avgH <= 6.5 && field.maxH <= 9 && field.spawnH <= 8;
}

// Opponent-danger is only a finisher exception when the candidate's attack,
// after first offsetting our OPPWARN and after their likely counter-fire
// offsets their queued MYWARN/OPPKEEP, actually creates a top-out on the
// captured opponent board. Merely being tall is not enough to release a
// stockpile for arbitrary single clears.
function opponentWouldDieFromAttack(st, generated) {
  if (!st || !st.oppBoard || !st.oppEval || !st.oppEval.dying
      || st.opponentChainActive) return false;
  const rawNewAttack = Math.max(0, Math.floor(Number(generated) || 0));
  const newAttack = pendingOjama(rawNewAttack, st.oppWarn);
  if (newAttack <= 0) return false;
  const alreadyQueued = opponentPendingOjama(st);
  const possibleCounter = Math.max(0, Math.floor(Number(st.oppEval.queueFirePower) || 0));
  const beforeResidual = pendingOjama(alreadyQueued, possibleCounter);
  const afterResidual = pendingOjama(alreadyQueued + newAttack, possibleCounter);
  if (afterResidual <= 0) return false;
  const deadBefore = beforeResidual > 0 && isDead(dropOjama(st.oppBoard, beforeResidual));
  const deadAfter = isDead(dropOjama(st.oppBoard, afterResidual));
  return !deadBefore && deadAfter;
}
function updateOpponentReturnHorizon(key, oppSeed, oppFever, forecast) {
  const k = forecastKeyOf(key);
  const prev = getBattleForecast(k);
  const seed = Math.max(0, Math.floor(Number(oppSeed) || 0));
  const fever = oppFever ? 1 : 0;
  const seedChanged = prev.oppSeed !== seed || prev.oppFever !== fever;
  const raw = forecast && forecast.valid
    ? Math.max(1, Math.min(3, Math.floor(Number(forecast.returnAfterSeeds) || 3))) : 0;
  const held = seedChanged ? raw : Math.max(prev.maxReturnAfterSeeds || 0, raw);
  const next = {
    ...prev,
    oppSeed: seed,
    oppFever: fever,
    maxReturnAfterSeeds: held,
    rawReturnAfterSeeds: raw,
  };
  BATTLE_FORECASTS.set(k, next);
  return { ...next, seedChanged };
}
function rememberOwnPredictedFire(key, res, rate, state) {
  if (!res || !(Number(res.chains) > 0)) return getBattleForecast(key);
  const r = Math.max(1, Number(rate) || 1);
  const score = Math.max(0, Math.floor(Number(res.score) || 0));
  const firepower = Math.floor(score / r);
  const oppWarnAtFire = Math.max(0, Math.floor(Number(state && state.oppWarn) || 0));
  const layer1AtFire = Math.max(0, Math.floor(Number(state && state.layer1) || 0));
  // OPPWARN is the visible incoming warning; LAYER1 is the physical batch.
  // They describe the incoming side at different stages, so use the larger
  // observed amount rather than adding the same attack twice.
  const incomingAtFire = Math.max(oppWarnAtFire, layer1AtFire);
  const counterSurplus = Math.max(0, firepower - incomingAtFire);
  const counterProbe = !!(state && state.gameMode === 'vs' && !state.fever
    && state.oppFever && Number(state.oppSeed) >= 1
    && incomingAtFire > 0 && counterSurplus > 0);
  const prev = getBattleForecast(key);
  const next = {
    ...prev,
    ownFireValid: true,
    ownFirepower: firepower,
    ownFireScore: score,
    ownFireChains: Math.max(0, Math.floor(Number(res.chains) || 0)),
    ownFireRate: r,
    ownFireUpdatedAt: Date.now(),
    // This one-shot probe is consumed by the next planner calls. It records
    // a normal-mode VS fire during the opponent's Fever, made while
    // pre-existing incoming garbage was present.
    ownFireCounterProbePending: counterProbe,
    ownFireCounterProbeTurns: 0,
    ownFireOppWarnAtFire: oppWarnAtFire,
    ownFireLayer1AtFire: layer1AtFire,
    ownFireCounterSurplus: counterSurplus,
  };
  BATTLE_FORECASTS.set(forecastKeyOf(key), next);
  return { ...next };
}
function forecastKeyOf(key) {
  const k = String(key == null ? '' : key).trim();
  return k || 'default';
}
function resetOpponentFireForecast(key) {
  const k = forecastKeyOf(key);
  BATTLE_FORECASTS.delete(k);
  OPP_CHAIN_TRACKERS.delete(k);
  const empty = {
    valid: false, firepower: 0, score: 0, chains: 0, moves: 0,
    rate: 0, updatedAt: 0,
  };
  OPP_FIRE_FORECASTS.set(k, empty);
  return getOpponentFireForecast(k);
}
function getOpponentFireForecast(key) {
  const k = forecastKeyOf(key);
  const value = OPP_FIRE_FORECASTS.get(k);
  return value ? { ...value } : {
    valid: false, firepower: 0, score: 0, chains: 0, moves: 0,
    rate: 0, updatedAt: 0,
  };
}
function setOpponentFireForecast(ev, rate, key) {
  const k = forecastKeyOf(key);
  if (!ev || !(ev.firepower > 0) || !(ev.score > 0) || !(ev.chains > 0)) {
    OPP_FIRE_FORECASTS.set(k, {
      valid: false, firepower: 0, score: 0, chains: 0, moves: 0,
      rate: Number(rate) || 0, updatedAt: Date.now(),
    });
    return;
  }
  OPP_FIRE_FORECASTS.set(k, {
    valid: true,
    firepower: Math.max(0, Math.floor(ev.firepower)),
    score: Math.max(0, Math.floor(ev.score)),
    chains: Math.max(0, Math.floor(ev.chains)),
    moves: Math.max(0, Math.floor(ev.inMoves)),
    rate: Number(rate) || 0,
    updatedAt: Date.now(),
  });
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

function boardEfficiencyStats(board) {
  if (!board || board.length < 160) return {
    loosePuyos: 0, sideImbalance: 0, heightSpread: 0, flatness: 0,
    upperBuildScore: 0, upperCoverage: 0, upperConcentration: 0,
    upperTurnbackPotential: 0, gtrFoundationProgress: 0, upperSupportedGroups: 0,
    upperDeepestLayer: 0, upperPartialSeeds: 0, upperVerifiedChains: 0, upperVerifiedExtraChains: 0, gtrBuildPhase: 'none',
  };
  const h = heightsOf(board);
  const groups = findGroups(board, 2);
  let groupedColourPieces = 0;
  for (const g of groups) groupedColourPieces += g.cells.length;
  let totalColourPieces = 0;
  for (let y = 1; y <= 19; y++) for (let x = 1; x <= 6; x++) {
    const cell = board[y * 8 + x];
    if (cell >= 2 && cell <= 6) totalColourPieces++;
  }
  let leftHeight = 0, rightHeight = 0, maxH = 0, minH = 19, flatness = 0;
  for (let x = 1; x <= 6; x++) {
    if (x <= 3) leftHeight += h[x]; else rightHeight += h[x];
    if (h[x] > maxH) maxH = h[x];
    if (h[x] < minH) minH = h[x];
  }
  for (let x = 1; x <= 5; x++) {
    const excess = Math.max(0, Math.abs(h[x] - h[x + 1]) - 1);
    flatness += excess * excess;
  }
  const gtrInfo = {};
  const gtr = totalColourPieces >= 7 && maxH >= 3 ? gtrScore(board, gtrInfo) : 0;
  gtrInfo.score = gtr;
  const upper = gtr >= 500 ? gtrUpperBuildProfile(board, h, groups, gtr, gtrInfo) : null;
  const gtrPhase = gtrBuildPhase(gtrInfo, upper, false);
  const loosePuyos = Math.max(0, totalColourPieces - groupedColourPieces);
  let unlinkedPairs = 0;
  for (const g of groups) {
    if (g.cells.length !== 2) continue;
    let linked = false;
    for (const c of g.cells) {
      const y = c >> 3;
      if (y > 1 && board[c - 8] >= 2 && board[c - 8] <= 6 && board[c - 8] !== g.color) linked = true;
      if (y < 19 && board[c + 8] >= 2 && board[c + 8] <= 6 && board[c + 8] !== g.color) linked = true;
    }
    if (!linked) unlinkedPairs++;
  }
  return {
    loosePuyos,
    sideImbalance: Math.abs(leftHeight - rightHeight),
    heightSpread: maxH - minH,
    flatness,
    wastePuyos: loosePuyos + unlinkedPairs * 2,
    turnbackScore: gtr,
    upperBuildScore: upper ? upper.score : 0,
    upperCoverage: upper ? upper.coverage : 0,
    upperConcentration: upper ? upper.concentration : 0,
    upperTurnbackPotential: upper ? upper.turnbackPotential : 0,
    gtrFoundationProgress: upper ? upper.progress : 0,
    upperSupportedGroups: upper ? upper.supportedUpperGroups : 0,
    upperDeepestLayer: upper ? upper.deepestLayer : 0,
    upperPartialSeeds: upper ? upper.partialUpperSeeds : 0,
    upperVerifiedChains: upper ? upper.verifiedChains : 0,
    upperVerifiedExtraChains: upper ? upper.verifiedExtraChains : 0,
    gtrBuildPhase: gtrPhase,
  };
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

// Gravity with allocation-free aggregate metrics. The hot search path calls
// this thousands of times; per-stage detail objects are created only when a
// caller explicitly requests a diagnostic simulation.
function gravityWithMetrics(b, metrics) {
  let stepFallRows = 0;
  let stepFallDistance = 0;
  let stepFallenPuyos = 0;
  let stepAffectedColumns = 0;
  for (let x = 1; x <= 6; x++) {
    let write = 1;
    let columnMoved = false;
    for (let y = 1; y <= 19; y++) {
      const v = b[y * 8 + x];
      if (v !== 0) {
        if (write !== y) {
          const distance = y - write;
          b[write * 8 + x] = v;
          b[y * 8 + x] = 0;
          if (distance > stepFallRows) stepFallRows = distance;
          stepFallDistance += distance;
          stepFallenPuyos++;
          columnMoved = true;
        }
        write++;
      }
    }
    if (columnMoved) stepAffectedColumns++;
  }
  metrics.stepFallRows = stepFallRows;
  metrics.stepFallDistance = stepFallDistance;
  metrics.stepFallenPuyos = stepFallenPuyos;
  metrics.stepAffectedColumns = stepAffectedColumns;
  metrics.fallRows += stepFallRows;
  metrics.fallDistance += stepFallDistance;
  metrics.fallenPuyos += stepFallenPuyos;
  if (stepFallRows > metrics.maxFallRows) metrics.maxFallRows = stepFallRows;
  if (stepFallRows > 0) metrics.fallStages++;
}

// All same-colour connected groups (colours 2..6) with size >= minSize.
// Returns [{color, cells:[idx,...]}].
function findGroups(b, minSize) {
  const seen = new Uint8Array(160);
  const groups = [];
  const stack = [];
  for (let y = 1; y <= 19; y++) {
    for (let x = 1; x <= 6; x++) {
      const idx = y * 8 + x;
      const v = b[idx];
      if (v < 2 || v > 6 || seen[idx]) continue;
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

// Thought-only checkmate flag requested by the project owner. This is not the
// engine top-out rule: it means there is no currently clearable colour group
// (4+) AND at least 60 ojama are already physically present on the board.
// Incoming warnings / pending drops are intentionally not counted.
function checkmateStatus(board) {
  if (!board || typeof board.length !== 'number' || board.length < 160) {
    return { isCheckmate: false, landedOjama: 0, clearableGroups: 0, reason: '' };
  }
  let landedOjama = 0;
  for (let y = 1; y <= 19; y++) {
    for (let x = 1; x <= 6; x++) {
      if (board[y * 8 + x] === OJAMA) landedOjama++;
    }
  }
  const clearableGroups = findGroups(board, 4).length;
  const isCheckmate = clearableGroups === 0 && landedOjama >= 60;
  return {
    isCheckmate,
    landedOjama,
    clearableGroups,
    reason: isCheckmate
      ? 'no-current-clearable-group-and-60-or-more-landed-ojama'
      : '',
  };
}

// Full chain resolution. minGroup is 4 in real play; 3 for potential eval.
// Returns {board, chains, score, erasedOjama, allClear, steps:[chain-stage metrics],
// plus optional aggregate fallRows/fallDistance/fallStages when captureFallMetrics
// is true. Hot tactical resolves use the original gravity() path for speed.
// chainOffset is the number of stages already completed before this snapshot.
function resolve(boardIn, chainTable, minGroup, chainOffset, captureDetails, captureFallMetrics) {
  const stageOffset = Math.max(0, Math.floor(Number(chainOffset) || 0));
  const keepSteps = captureDetails !== false;
  const trackFallMetrics = captureFallMetrics === true;
  const b = boardIn.slice();
  let chains = 0;
  let score = 0;
  let erasedOjama = 0;
  let erasedTotal = 0;
  const metrics = trackFallMetrics ? {
    fallRows: 0, fallDistance: 0, fallenPuyos: 0, maxFallRows: 0, fallStages: 0,
    stepFallRows: 0, stepFallDistance: 0, stepFallenPuyos: 0, stepAffectedColumns: 0,
  } : null;
  const steps = keepSteps ? [] : null;
  while (true) {
    const groups = findGroups(b, minGroup);
    if (groups.length === 0) break;
    chains++;
    let erased = 0;
    let gBonus = 0;
    let colorMask = 0;
    const eraseCells = [];
    for (const g of groups) {
      erased += g.cells.length;
      gBonus += groupBonus(g.cells.length);
      colorMask |= 1 << g.color;
      for (const c of g.cells) eraseCells.push(c);
    }
    let colorCount = 0;
    for (let bits = colorMask; bits; bits &= bits - 1) colorCount++;
    const stageNumber = stageOffset + chains;
    let mult = chainTable[Math.min(stageNumber, chainTable.length) - 1] + gBonus + colorBonus(colorCount);
    if (mult < 1) mult = 1;
    const stepScore = 10 * erased * mult;
    score += stepScore;
    erasedTotal += erased;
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
    if (trackFallMetrics) gravityWithMetrics(b, metrics);
    else gravity(b);
    if (keepSteps) {
      steps.push({
        chain: stageNumber, erased, score: stepScore, groups: groups.length, colors: colorCount,
        fallRows: metrics ? metrics.stepFallRows : 0,
        fallDistance: metrics ? metrics.stepFallDistance : 0,
        fallenPuyos: metrics ? metrics.stepFallenPuyos : 0,
        affectedColumns: metrics ? metrics.stepAffectedColumns : 0,
      });
    }
  }
  let allClear = true;
  for (let y = 1; y <= 19 && allClear; y++) {
    for (let x = 1; x <= 6; x++) {
      if (b[y * 8 + x] !== 0) { allClear = false; break; }
    }
  }
  return {
    board: b, chains, score, erasedOjama, allClear, steps: steps || [], erasedTotal,
    fallRows: metrics ? metrics.fallRows : 0,
    fallDistance: metrics ? metrics.fallDistance : 0,
    fallenPuyos: metrics ? metrics.fallenPuyos : 0,
    maxFallRows: metrics ? metrics.maxFallRows : 0,
    fallStages: metrics ? metrics.fallStages : 0,
  };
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
//  1. Nothing may come to rest above row 12. Row 12 in columns 3/4 is only
//     a *post-resolution* death condition, not a placement-time prohibition.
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
const MAX_REST_ROW = 12; // row 12 may be occupied transiently; post-resolution death check is authoritative
const TRANSIT_ROW = 13;
const SPAWN_AXIS_COL = 3;

function humanReachable(board, cells, px, preH) {
  const h = preH || heightsOf(board);
  // Resting rows, mirroring applyCells' stacking order. Do not reject
  // columns 3/4 at row 12 here: the engine checks death only after the
  // placement's chain loop and subsequent ojama-drop phase have completed.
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
    for (const c of list) {
      y++;
      if (y > MAX_REST_ROW) return false; // row 13+ is not a reachable resting placement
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

// ------------------------------------------------------------- foldback templates
// Standard GTR is represented on both field edges. Reverse-GTR is a
// gravity-valid 180-degree counterpart that fires from the inner low side.
// All completed forms are accepted only when the real resolver confirms a
// two-stage chain after the candidate trigger is inserted. Partial matching
// is intentionally allowed from two core cells so opening pieces can be
// steered toward a foldback before the whole foundation is complete.
const TURNBACK_VERIFY_CHAIN_TABLE = new Array(64).fill(0);
const GTR_TEMPLATES = [
  { // standard GTR, left
    a: [[1, 2], [1, 3], [2, 2]], b: [[1, 1], [2, 1], [2, 3], [3, 2]], wild: [[3, 1], [3, 3]],
    forbidBHard: [[3, 1]], forbidBSoft: [[3, 3]],
    trigCol: 1, trigHeight: 3, kind: 'gtr', scale: 1.0,
  },
  { // standard GTR, right (mirror)
    a: [[6, 2], [6, 3], [5, 2]], b: [[6, 1], [5, 1], [5, 3], [4, 2]], wild: [[4, 1], [4, 3]],
    forbidBHard: [[4, 1]], forbidBSoft: [[4, 3]],
    trigCol: 6, trigHeight: 3, kind: 'gtr', scale: 1.0,
  },
  // Reverse-GTR orientation (180-degree counterpart of the standard
  // foundation). It leaves its trigger low and inward; this is useful when
  // the special-piece/colour order makes the standard top trigger awkward.
  // Left and right versions are kept separate to preserve exact gravity
  // coordinates and to verify each with the same resolver.
  {
    a: [[3, 2], [3, 1], [2, 2]], b: [[3, 3], [2, 3], [2, 1], [1, 2]], wild: [[1, 3], [1, 1]],
    forbidBHard: [[1, 3]], forbidBSoft: [[1, 1]],
    trigCol: 4, trigHeight: 0, kind: 'reverse-gtr', scale: 0.9,
  },
  {
    a: [[4, 2], [4, 1], [5, 2]], b: [[4, 3], [5, 3], [5, 1], [6, 2]], wild: [[6, 3], [6, 1]],
    forbidBHard: [[6, 3]], forbidBSoft: [[6, 1]],
    trigCol: 3, trigHeight: 0, kind: 'reverse-gtr', scale: 0.9,
  },
];

function gtrScore(board, detailOut) {
  const h = heightsOf(board);
  let best = 0;
  let bestInfo = null;
  if (detailOut && typeof detailOut === 'object') {
    Object.assign(detailOut, { score: 0, kind: '', side: '', triggerColumn: 0,
      triggerHeight: 0, triggerReady: false, completeCore: false,
      shapeBroken: false, triggerBlocked: false,
      matchedCells: 0, colorA: 0, colorB: 0, templateIndex: -1, verifiedChains: 0 });
  }
  for (let ti = 0; ti < GTR_TEMPLATES.length; ti++) {
    const t = GTR_TEMPLATES[ti];
    // Fast reject: the partial matcher needs at least two correctly coloured
    // foundation cells. Determine the only possible existing colour in each
    // half once, instead of testing all 25 A/B combinations on every eval.
    let fixedA = 0, fixedB = 0, occupiedCore = 0, preConflict = false;
    for (const [x, y] of t.a) {
      const v = board[y * 8 + x];
      if (v === 0) continue;
      if (v < 2 || v > 6 || (fixedA && fixedA !== v)) { preConflict = true; break; }
      fixedA = v; occupiedCore++;
    }
    if (preConflict) continue;
    for (const [x, y] of t.b) {
      const v = board[y * 8 + x];
      if (v === 0) continue;
      if (v < 2 || v > 6 || (fixedB && fixedB !== v)) { preConflict = true; break; }
      fixedB = v; occupiedCore++;
    }
    if (preConflict || occupiedCore < 2 || (fixedA && fixedB && fixedA === fixedB)) continue;
    const aCandidates = fixedA ? [fixedA] : [2, 3, 4, 5, 6];
    const bCandidates = fixedB ? [fixedB] : [2, 3, 4, 5, 6];
    for (const A of aCandidates) {
      for (const B of bCandidates) {
        if (B === A) continue;
        let aMatch = 0;
        let missingDepth = 0;
        let impossible = false;
        for (const [x, y] of t.a) {
          const v = board[y * 8 + x];
          if (v === A) aMatch++;
          else if (v !== 0) { impossible = true; break; }
          else if (y <= h[x]) { impossible = true; break; }
          else missingDepth += Math.max(0, y - h[x] - 1);
        }
        if (impossible) continue;
        let bMatch = 0;
        let bMissingDepth = 0;
        for (const [x, y] of t.b) {
          const v = board[y * 8 + x];
          if (v === B) bMatch++;
          else if (v !== 0) { impossible = true; break; }
          else if (y <= h[x]) { impossible = true; break; }
          else bMissingDepth += Math.max(0, y - h[x] - 1);
        }
        if (impossible || aMatch + bMatch < 2) continue;

        let core = aMatch * 70 + bMatch * 60;
        if (aMatch > 0 && bMatch > 0) core += 45;
        let shapeBroken = false;
        if (t.forbidBSoft) {
          for (const [x, y] of t.forbidBSoft) {
            if (board[y * 8 + x] === B) { shapeBroken = true; break; }
          }
        }
        let unstable = false;
        if (t.forbidBHard) {
          for (const [x, y] of t.forbidBHard) {
            if (board[y * 8 + x] === B) { unstable = true; break; }
          }
        }
        const coreSetA = t._coreSetA || (t._coreSetA = new Set(t.a.map(([x, y]) => y * 8 + x)));
        const coreSetB = t._coreSetB || (t._coreSetB = new Set(t.b.map(([x, y]) => y * 8 + x)));
        for (const [x, y] of t.wild) {
          if (unstable) break;
          const v = board[y * 8 + x];
          if (v !== A && v !== B) continue;
          const templ = v === A ? coreSetA : coreSetB;
          const startCell = y * 8 + x;
          const seen = new Set([startCell]);
          const stack = [startCell];
          let touchesFoundation = false;
          while (stack.length) {
            const c = stack.pop();
            if (templ.has(c)) touchesFoundation = true;
            const cx = c & 7;
            const nbs = [c - 1, c + 1, c - 8, c + 8];
            for (const n of nbs) {
              if (n < 8 || n >= 160 || seen.has(n)) continue;
              const nx = n & 7;
              if (nx < 1 || nx > 6 || board[n] !== v) continue;
              seen.add(n);
              stack.push(n);
            }
          }
          if (touchesFoundation && seen.size >= 4) { unstable = true; break; }
        }
        if (unstable) continue;

        const completeCore = aMatch === t.a.length && bMatch === t.b.length;
        if (!shapeBroken && completeCore) core += 250;
        const triggerReady = !shapeBroken && completeCore && h[t.trigCol] === t.trigHeight;
        let triggerVerified = false;
        let verifiedChains = 0;
        if (triggerReady) {
          const trial = board.slice();
          const triggerCell = (h[t.trigCol] + 1) * 8 + t.trigCol;
          if (trial[triggerCell] === 0) {
            trial[triggerCell] = A;
            const simulated = resolve(trial, TURNBACK_VERIFY_CHAIN_TABLE, 4, 0, false, false);
            if (simulated.chains >= 2) {
              core += (t.kind === 'reverse-gtr' ? 380 : 450);
              triggerVerified = true;
              verifiedChains = simulated.chains;
            } else continue;
          }
        } else if (!shapeBroken && completeCore && h[t.trigCol] > t.trigHeight) {
          core -= 100;
        }
        core -= (missingDepth + bMissingDepth) * 12;
        const score = core * t.scale;
        if (score > best) {
          best = score;
          bestInfo = {
            score, kind: t.kind, side: t.trigCol <= 3 ? 'left' : 'right',
            triggerColumn: t.trigCol, triggerHeight: t.trigHeight + 1,
            triggerReady: triggerVerified, completeCore,
            shapeBroken, triggerBlocked: h[t.trigCol] > t.trigHeight,
            matchedCells: aMatch + bMatch, colorA: A, colorB: B,
            templateIndex: ti, verifiedChains,
          };
        }
      }
    }
  }
  if (detailOut && bestInfo) Object.assign(detailOut, bestInfo);
  return best;
}


// ------------------------------------------------------ GTR upper continuation
// Score the second/third layer only when its support graph is rooted in the
// selected completed GTR foundation. Unrelated centre/edge towers do not get
// upper-continuation credit merely for containing vertically supported groups.
function gtrUpperBuildProfile(board, heights, groups, foundationScore, foundationInfo) {
  const h = heights || heightsOf(board);
  const info = foundationInfo || {};
  const rawFoundation = Math.max(0, Number(foundationScore) || 0);
  const empty = {
    score: 0, coverage: 0, concentration: 0, turnbackPotential: 0,
    progress: 0, upperHeights: [0, 0, 0, 0, 0, 0], supportedUpperGroups: 0,
    deepestLayer: 0, partialUpperSeeds: 0, foundationAnchoredGroups: 0,
  };
  if (rawFoundation < 500 || !info.completeCore || info.shapeBroken) return empty;

  // The evaluator's common group list uses minSize=2 and intentionally omits
  // singletons. GTR relies on selected singleton cells in its foundation as
  // delayed landing anchors. Add only those template cells (not every board
  // singleton) to keep this hot evaluator cheap.
  const list = groups ? groups.slice() : findGroups(board, 2);
  const groupAtCell = new Int16Array(160);
  groupAtCell.fill(-1);
  const member = new Uint8Array(160);
  for (let gi = 0; gi < list.length; gi++) {
    for (const c of list[gi].cells) {
      groupAtCell[c] = gi;
      member[c] = 1;
    }
  }
  const template = Number.isInteger(info.templateIndex) ? GTR_TEMPLATES[info.templateIndex] : null;
  if (!template) return empty;
  const foundationGroups = new Set();
  for (const [x, y] of template.a.concat(template.b)) {
    const c = y * 8 + x;
    let gi = groupAtCell[c];
    if (gi < 0) {
      const color = board[c];
      if (color < 2 || color > 6) continue;
      gi = list.length;
      list.push({ color, cells: [c] });
      groupAtCell[c] = gi;
      // member[] intentionally remains zero for a singleton so it can also
      // be counted as a partial upper-layer seed when appropriate.
    }
    const g = list[gi];
    if (g.color === info.colorA || g.color === info.colorB) foundationGroups.add(gi);
  }
  if (!foundationGroups.size) return empty;

  const reachable = new Set(foundationGroups);
  const depthByGroup = new Int8Array(list.length);
  depthByGroup.fill(-1);
  for (const gi of foundationGroups) depthByGroup[gi] = 0;
  const anchored = new Uint8Array(list.length);
  const supportDepth = new Int8Array(list.length);
  supportDepth.fill(-1);

  // Upward propagation over real vertical contacts. A group is admitted only
  // when a different-colour group below it is already connected to the GTR.
  // findGroups scans rows bottom-up, so a valid support group always appears
  // before the upper group resting on it. One pass is enough; keep this hot
  // evaluator O(number of groups), not a repeated graph fixed-point scan.
  for (let gi = 0; gi < list.length; gi++) {
    if (reachable.has(gi)) continue;
    const g = list[gi];
    if (g.cells.length < 2 || g.cells.length > 3) continue;
    let upperCells = 0;
    let minUpperY = 99;
    let bestDepth = -1;
    let contacts = 0;
    for (const c of g.cells) {
      const y = c >> 3;
      if (y >= 4) {
        upperCells++;
        if (y < minUpperY) minUpperY = y;
      }
      // A group can begin at row 3 (the GTR's upper lip) and extend into
      // rows 4-6. Count its row-3 support as well; otherwise a valid three-
      // stage GTR where the upper colour rests on a singleton base cell is
      // invisible to the upper-layer graph.
      if (y <= 1) continue;
      const belowGroup = groupAtCell[c - 8];
      if (belowGroup >= 0 && belowGroup !== gi && list[belowGroup].color !== g.color
          && reachable.has(belowGroup)) {
        contacts++;
        if (depthByGroup[belowGroup] > bestDepth) bestDepth = depthByGroup[belowGroup];
      }
    }
    if (upperCells < 2 || minUpperY > 6 || contacts === 0 || bestDepth < 0) continue;
    reachable.add(gi);
    anchored[gi] = 1;
    depthByGroup[gi] = Math.min(7, bestDepth + 1);
    supportDepth[gi] = Math.min(7, bestDepth + 1);
  }

  const triggerColumn = Math.max(0, Number(info.triggerColumn) || 0);
  const upperHeights = new Array(6).fill(0);
  let totalUpper = 0;
  let sumSquares = 0;
  let maxUpper = 0;
  for (let x = 1; x <= 6; x++) {
    // Keep the committed ignition shaft open while the second story grows.
    const u = x === triggerColumn ? 0 : Math.max(0, h[x] - 3);
    upperHeights[x - 1] = u;
    totalUpper += u;
    sumSquares += u * u;
    if (u > maxUpper) maxUpper = u;
  }
  const concentration = totalUpper > 0
    ? Math.max(0, sumSquares / totalUpper - totalUpper / 5) : 0;
  let cliff = 0;
  for (let x = 1; x < 6; x++) {
    if (x === triggerColumn || x + 1 === triggerColumn) continue;
    const excess = Math.max(0, Math.abs(upperHeights[x - 1] - upperHeights[x]) - 1);
    cliff += excess * excess;
  }

  let groupScore = 0;
  let coverageMask = 0;
  let supportedUpperGroups = 0;
  let deepestLayer = 0;
  let bridgeCount = 0;
  for (let gi = 0; gi < list.length; gi++) {
    if (!anchored[gi]) continue;
    const g = list[gi];
    let upperCells = 0;
    let minY = 99;
    let colMask = 0;
    for (const c of g.cells) {
      const y = c >> 3;
      const x = c & 7;
      if (y < 4 || x === triggerColumn) continue;
      upperCells++;
      minY = Math.min(minY, y);
      colMask |= 1 << x;
    }
    if (upperCells < 2) continue;
    let width = 0;
    for (let bits = colMask; bits; bits &= bits - 1) width++;
    const depth = Math.max(1, supportDepth[gi]);
    supportedUpperGroups++;
    deepestLayer = Math.max(deepestLayer, depth);
    coverageMask |= colMask;
    let value = g.cells.length === 3 ? 150 : 92;
    value += depth >= 2 ? 105 + (depth - 2) * 40 : 60;
    if (width >= 2) value += 48;
    if (width >= 3) value += 24;
    if (minY >= 5) value += 28;
    let hasLoad = false;
    for (const c of g.cells) {
      if ((c >> 3) >= 4 && (c >> 3) < 19) {
        const upGroup = groupAtCell[c + 8];
        if (upGroup >= 0 && upGroup !== gi && list[upGroup].color !== g.color) hasLoad = true;
      }
    }
    if (hasLoad) { value += 45; bridgeCount++; }
    groupScore += value;
  }

  // Reward a single supported upper seed only modestly; it is a direction cue,
  // not a full chain link, and cannot outweigh a real connected group.
  let partialUpperSeeds = 0;
  for (let y = 4; y <= 6; y++) {
    for (let x = 1; x <= 6; x++) {
      if (x === triggerColumn) continue;
      const c = y * 8 + x;
      const color = board[c];
      if (color < 2 || color > 6 || member[c]) continue;
      const belowGroup = groupAtCell[c - 8];
      if (belowGroup >= 0 && reachable.has(belowGroup) && list[belowGroup].color !== color) {
        partialUpperSeeds++;
        coverageMask |= 1 << x;
      }
    }
  }
  let coverage = 0;
  for (let bits = coverageMask; bits; bits &= bits - 1) coverage++;
  const coverageBonus = Math.max(0, Math.min(5, coverage) - 1) * 58;
  const concentrationPenalty = concentration
    * (TUNE.gtrUpperConcentrationW != null ? TUNE.gtrUpperConcentrationW : 54);
  const cliffPenalty = cliff * (TUNE.gtrUpperCliffW != null ? TUNE.gtrUpperCliffW : 20);
  const spike = Math.max(0, maxUpper - 4);
  const spikePenalty = spike * spike * (TUNE.gtrUpperSpikeW != null ? TUNE.gtrUpperSpikeW : 28);
  const progress = Math.max(0, Math.min(1, rawFoundation / 1195));
  const progressFactor = 0.85 + 0.15 * progress;
  // When the exact GTR trigger is available, gtrScore already runs the real
  // resolver. Reward only extra stages beyond the validated two-stage base;
  // this is stronger evidence than a visual/template resemblance.
  const verifiedChains = Math.max(0, Math.floor(Number(info.verifiedChains) || 0));
  const verifiedExtraChains = Math.max(0, verifiedChains - 2);
  const verifiedChainBonus = verifiedExtraChains
    * (TUNE.gtrVerifiedUpperChainW != null ? TUNE.gtrVerifiedUpperChainW : 460);
  const score = (groupScore + coverageBonus + partialUpperSeeds * 24
    + verifiedChainBonus - concentrationPenalty - cliffPenalty - spikePenalty) * progressFactor;
  return {
    score, coverage, concentration, turnbackPotential: bridgeCount,
    progress, upperHeights, supportedUpperGroups, deepestLayer, partialUpperSeeds,
    foundationAnchoredGroups: foundationGroups.size,
    verifiedChains, verifiedExtraChains, verifiedChainBonus,
  };
}

// Keep the opening route alive while a valid GTR fragment is still improving.
function isOpeningTurnbackPhase(field, fever, gtrInfo) {
  if (fever || !field) return false;
  if (gtrInfo && Number(gtrInfo.score) >= 100 && !gtrInfo.completeCore
      && !gtrInfo.shapeBroken && !gtrInfo.triggerBlocked) return true;
  return field.maxH <= 5 && field.avgH <= 3.25;
}

function gtrBuildPhase(gtrInfo, upperBuild, fever) {
  if (fever) return 'fever';
  const info = gtrInfo || {};
  if (Number(info.score) < 100 || info.shapeBroken) return 'none';
  if (!info.completeCore) return 'opening';
  const upper = upperBuild || {};
  const groups = Math.max(0, Number(upper.supportedUpperGroups) || 0);
  const coverage = Math.max(0, Number(upper.coverage) || 0);
  const depth = Math.max(0, Number(upper.deepestLayer) || 0);
  if (Number(upper.verifiedChains) >= 3) return 'expansion';
  if (groups < 2 || coverage < 3 || depth < 2) return 'turnback';
  return 'expansion';
}

// --------------------------------------------------------------- evaluation
// During the opening, strongly prefer placing the first useful pairs into a
// validated foldback foundation. The preference fades automatically as the
// field grows, so GTR is an opening plan rather than a permanent constraint.
function isOpeningTurnbackPhase(field, fever) {
  return !fever && !!field && field.maxH <= 5 && field.avgH <= 3.25;
}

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
function potential1(board, chainTable, stopAt, captureDetails, fever) {
  const empty = { pot: 0, erased: 0, remainTail: 0, chi: 0,
    fallRows: 0, fallDistance: 0, maxFallRows: 0, fallStages: 0,
    triggerColumn: 0, triggerHeight: 0, simulationSteps: [] };
  // Out of work, potential is unaffordable: report none.
  if (WORK_LEFT <= 0) return empty;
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
  let bestFallRows = Infinity;
  let bestFallDistance = Infinity;
  let bestMaxFallRows = 0;
  let bestFallStages = 0;
  let bestTriggerColumn = 0;
  let bestTriggerHeight = 0;
  let bestSimulationSteps = [];
  let bestCandidateQuality = -Infinity;
  const isFever = !!fever;
  const fallDelayWeight = isFever
    ? (TUNE.feverFallDelayW != null ? TUNE.feverFallDelayW : 110)
    : (TUNE.normalFallDelayW != null ? TUNE.normalFallDelayW : 30);
  const fallDistanceWeight = isFever ? 2.2 : 0.6;
  const remainTailWeight = TUNE.remainTailW != null ? TUNE.remainTailW : 1.5;
  const chiWeight = TUNE.chiW != null ? TUNE.chiW : 30;
  let tried = 0;
  const result = () => ({
    pot: best, erased: bestErased, remainTail: bestRemainTail, chi: bestChi,
    fallRows: Number.isFinite(bestFallRows) ? bestFallRows : 0,
    fallDistance: Number.isFinite(bestFallDistance) ? bestFallDistance : 0,
    maxFallRows: bestMaxFallRows, fallStages: bestFallStages,
    triggerColumn: bestTriggerColumn, triggerHeight: bestTriggerHeight,
    simulationSteps: captureDetails ? bestSimulationSteps : [],
  });
  for (let x = 1; x <= 6; x++) {
    if (h[x] >= 19) continue;
    const rest = (h[x] + 1) * 8 + x;
    for (let color = 2; color <= 6; color++) {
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
      if (++tried > 16) return result(); // pathological-board cap
      // Work bail: a single trigger resolve on a chain-ready board can
      // cost tens of ms; charge it up front and stop starting new ones.
      if (WORK_LEFT <= 0) return result();
      if (WORK_LEFT !== Infinity) WORK_LEFT -= COST_POT_RESOLVE;
      const nb = board.slice();
      nb[rest] = color;
      // Most potential checks are hot-path scoring probes and do not need
      // per-chain detail arrays. Keep exact aggregate gravity metrics only.
      const res = resolve(nb, chainTable, 4, 0, !!captureDetails, true);
      if (res.chains >= best && res.chains > 0) {
        const rt = tailLinkValue(res.board);
        const chi = chiRoom(nb, x);
        const triggerHeight = h[x] + 1;
        // First maximise actual chain count. Among equal-chain triggers,
        // compare a joint efficiency score so a slightly better tail cannot
        // hide a much slower collapse on the opposite, taller side.
        const heightBonus = Math.min(12, triggerHeight) * (isFever ? 22 : 12);
        const candidateQuality = Math.min(rt, 400) * remainTailWeight
          + Math.min(chi, 6) * chiWeight
          - res.fallRows * fallDelayWeight
          - res.fallDistance * fallDistanceWeight
          + heightBonus;
        if (res.chains > best || candidateQuality > bestCandidateQuality) {
          best = res.chains;
          bestCandidateQuality = candidateQuality;
          bestErased = res.erasedTotal;
          bestRemainTail = rt;
          bestChi = chi;
          bestFallRows = res.fallRows;
          bestFallDistance = res.fallDistance;
          bestMaxFallRows = res.maxFallRows;
          bestFallStages = res.fallStages;
          bestTriggerColumn = x;
          bestTriggerHeight = triggerHeight;
          if (captureDetails) bestSimulationSteps = res.steps;
          if (stopAt != null && best >= stopAt) return result();
        }
      }
    }
  }
  return result();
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
// Count the two stockpile dimensions independently:
//   readyGroups = separate 3-puyo components (each needs one puyo to clear)
//   readyColors = distinct colours represented by at least one such group
// Pair resources are tracked separately as well. A board with two 3-groups
// of one colour is useful, but is not equivalent to two independently
// clearable colours.
function stockpileSummary(board) {
  const summary = { readyGroups: 0, readyColors: 0, pairGroups: 0, pairColors: 0 };
  if (!board) return summary;
  const readyColor = new Uint8Array(7);
  const pairColor = new Uint8Array(7);
  const groups = findGroups(board, 2);
  for (const g of groups) {
    const color = Number(g.color);
    if (color < 2 || color > 6) continue;
    if (g.cells.length >= 3) {
      summary.readyGroups++;
      readyColor[color] = 1;
    } else if (g.cells.length === 2) {
      summary.pairGroups++;
      pairColor[color] = 1;
    }
  }
  for (let c = 2; c <= 6; c++) {
    if (readyColor[c]) summary.readyColors++;
    else if (pairColor[c]) summary.pairColors++;
  }
  return summary;
}

function stockpileValue(board) {
  const s = stockpileSummary(board);
  // Preserve roughly the old scale for one ready 3-group and one pair,
  // while rewarding additional separate groups even when they share a colour.
  const value = s.readyGroups * 700 + s.readyColors * 250
    + Math.max(0, s.readyColors - 1) * 250
    + s.pairGroups * 160 + s.pairColors * 120
    + Math.max(0, s.pairColors - 1) * 40;
  return Math.min(5200, value);
}


// A clear is a survival exception only when the field is already critical
// and the clear measurably improves the actual board. Merely clearing a group
// while the board is tall is not enough: the spawn height or whole-field
// density must come down.
function interceptEmergencyFire(parentBoard, res) {
  if (!parentBoard || !res || res.chains <= 0 || !res.board) return false;
  const before = fieldOf(parentBoard);
  const after = fieldOf(res.board);
  const critical = before.spawnH >= 11 || before.maxH >= 12
    || before.crowded || before.avgH >= 8.5;
  if (!critical) return false;
  return after.spawnH < before.spawnH
    || after.avgH <= before.avgH - 0.5
    || (before.crowded && !after.crowded)
    || (before.maxH >= 12 && after.maxH < before.maxH);
}

// A non-firing line counts as a viable hold only while it avoids immediate
// death and leaves room to continue building. This prevents the hard hold
// filter from forcing the AI to keep stacking on an already critical field.
function viableInterceptHold(board) {
  if (!board || isDead(board)) return false;
  const f = fieldOf(board);
  return f.spawnH < 11 && f.maxH < 12 && f.avgH < 8.5 && !f.crowded;
}

// Spending prepared resources is expensive throughout the counter window.
// Genuine ojama digs, all-clears, emergency relief and finishing fires are
// handled separately and are not charged this penalty.
function interceptSpendPenalty(parentBoard, res, opponentFinisher) {
  if (!parentBoard || !res || res.chains <= 0 || res.allClear
      || res.erasedOjama > 0 || opponentFinisher
      || interceptEmergencyFire(parentBoard, res)) return 0;
  const before = stockpileValue(parentBoard);
  const after = stockpileValue(res.board);
  const spent = Math.max(0, before - after);
  return 30000 + spent * 8;
}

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



// Penalize genuinely cramped small components, not merely unfinished seeds.
// Components with at least three open neighboring cells remain unpenalized;
// a singleton receives only a fraction of the penalty because isolated puyos
// are often intentional building material.
function badShapePenalty(board) {
  const components = findGroups(board, 1);
  let penalty = 0;
  for (const g of components) {
    const size = g.cells.length;
    if (size > 3) continue;
    const own = new Set(g.cells);
    const open = new Set();
    let topY = 0;
    for (const c of g.cells) {
      const x = c & 7, y = c >> 3;
      if (y > topY) topY = y;
      const neighbors = [x > 1 ? c - 1 : -1, x < 6 ? c + 1 : -1, y > 1 ? c - 8 : -1, y < 19 ? c + 8 : -1];
      for (const n of neighbors) {
        if (n >= 0 && !own.has(n) && board[n] === 0) open.add(n);
      }
    }
    if (open.size >= 3) continue;
    const cramped = (3 - open.size) / 3;
    const sizeFactor = size === 1 ? 0.30 : size === 2 ? 0.65 : 0.85;
    const heightFactor = 0.65 + Math.min(8, topY) * 0.06;
    penalty += cramped * sizeFactor * heightFactor;
  }
  return Math.min(8, penalty);
}

// Static board evaluation (higher = better). Mirrors the v2/v3 evaluation
// terms (connectivity, buried seeds, height shape, ojama) plus the
// threshold-3 virtual-chain potential used by v3.
// Returns {value, vc} so callers can reuse the virtual-chain count.
function evalBoardFull(board, chainTable, fever, captureDetails) {
  let cacheKey = null;
  if (EVAL_CACHE) {
    cacheKey = (fever ? 'F' : 'N') + (captureDetails ? 'D' : 'S') + boardSig(board);
    const hit = EVAL_CACHE.get(cacheKey);
    if (hit) return hit;
  }
  const out = evalBoardFullUncached(board, chainTable, fever, captureDetails);
  if (EVAL_CACHE) EVAL_CACHE.set(cacheKey, out);
  return out;
}

function evalBoardFullUncached(board, chainTable, fever, captureDetails) {
  // Per-computation work charge. Charged here, not in the caching
  // wrapper: a cache hit reuses an already-paid result and is free.
  if (WORK_LEFT !== Infinity) WORK_LEFT -= COST_EVAL;
  if (isDead(board)) return { value: DEATH_VALUE, vc: 0, pot: 0, spawnH: 19, potErased: 0, remainTail: 0, chi: 0, vcErased: 0, gtr: 0,
    potFallRows: 0, potFallDistance: 0, potMaxFallRows: 0, potFallStages: 0,
    potTriggerColumn: 0, potTriggerHeight: 0, loosePuyos: 0, unlinkedPairs: 0, wastePuyos: 0,
    sideImbalance: 0, heightSpread: 0, flatness: 0, turnbackScore: 0,
    upperBuildScore: 0, upperCoverage: 0, upperConcentration: 0,
    upperTurnbackPotential: 0, gtrFoundationProgress: 0, upperSupportedGroups: 0,
    upperDeepestLayer: 0, upperPartialSeeds: 0, upperVerifiedChains: 0, upperVerifiedExtraChains: 0, gtrBuildPhase: 'none' };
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
  const potInfo = potential1(board, chainTable, null, !!captureDetails, !!fever);
  const pot = potInfo.pot;
  v += pot * (TUNE.potW != null ? TUNE.potW : 650) * potScale;
  // Convex top end: a 12-13 chain is worth far more than two 6-7 chains
  // (chain-bonus table grows steeply), so potential compounds.
  // v10j: convex starts above 5 (was 7, weight 120) — in Hakuho's
  // real-device log pot stagnated at 5-7 because extending it was
  // worth little more than vc/group shaping.
  if (pot > 5) v += (pot - 5) * (pot - 5) * (TUNE.potConvexW != null ? TUNE.potConvexW : 160) * potScale;
  // v14c: explicitly reward breaking through the old 7-9 chain plateau.
  // This is a shaping bonus on verified one-trigger potential, not on the
  // cheap threshold-3 virtual count.
  if (pot > 8) v += (pot - 8) * (pot - 8) * (fever ? 220 : 170) * potScale;
  // v14c: score the actual chain-resolution gravity from potential1's best
  // ignition. Fever pays a much larger per-row cost because the game delays
  // each falling row; normal play still gets a small efficiency preference.
  const fallDelayWeight = fever
    ? (TUNE.feverFallDelayW != null ? TUNE.feverFallDelayW : 110)
    : (TUNE.normalFallDelayW != null ? TUNE.normalFallDelayW : 30);
  v -= (Number(potInfo.fallRows) || 0) * fallDelayWeight;
  v -= (Number(potInfo.fallDistance) || 0) * (fever ? 2.2 : 0.6);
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
  let groupedColourPieces = 0;
  for (const g of groups) groupedColourPieces += g.cells.length;
  let totalColourPieces = 0;
  for (let y = 1; y <= 19; y++) {
    for (let x = 1; x <= 6; x++) {
      const cell = board[y * 8 + x];
      if (cell >= 2 && cell <= 6) totalColourPieces++;
    }
  }
  const loosePuyos = Math.max(0, totalColourPieces - groupedColourPieces);
  // Isolated singles are potential resources, but too many indicate that
  // placements are not contributing to a coherent build. Increase the cost
  // modestly without treating every singleton as disposable waste.
  v -= loosePuyos * (fever ? 11 : 10);
  // A detached pair with no vertical support/load is weaker than a genuine
  // chain link. Penalise it lightly: it may still be a future colour reserve.
  let unlinkedPairs = 0;
  for (const g of groups) {
    if (g.cells.length !== 2) continue;
    let linkedVertically = false;
    for (const c of g.cells) {
      const y = c >> 3;
      if (y > 1) {
        const below = board[c - 8];
        if (below >= 2 && below <= 6 && below !== g.color) linkedVertically = true;
      }
      if (y < 19) {
        const above = board[c + 8];
        if (above >= 2 && above <= 6 && above !== g.color) linkedVertically = true;
      }
    }
    if (!linkedVertically) unlinkedPairs++;
  }
  v -= unlinkedPairs * (fever ? 5 : 4);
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
  const badShape = badShapePenalty(board);
  v -= badShape * (TUNE.badShapeW != null ? TUNE.badShapeW : 18);
  // GTR base + anchored second-story construction are explicit phases.
  const gtrInfo = {};
  const gtr = gtrScore(board, gtrInfo);
  gtrInfo.score = gtr;
  const upperBuild = gtr >= 500 ? gtrUpperBuildProfile(board, h, groups, gtr, gtrInfo) : null;
  const gtrPhase = gtrBuildPhase(gtrInfo, upperBuild, fever);
  const openingTurnback = gtrPhase === 'opening' || isOpeningTurnbackPhase(field, fever, gtrInfo);
  const gtrWeight = openingTurnback
    ? (TUNE.openingGtrW != null ? TUNE.openingGtrW : 7.5)
    : (TUNE.gtrW != null ? TUNE.gtrW : 1);
  v += gtr * gtrWeight;
  if (upperBuild) {
    v += upperBuild.score;
    if (gtrPhase === 'turnback') v += TUNE.gtrTurnbackPhaseBonus != null ? TUNE.gtrTurnbackPhaseBonus : 120;
    else if (gtrPhase === 'expansion') v += TUNE.gtrExpansionPhaseBonus != null ? TUNE.gtrExpansionPhaseBonus : 55;
  }
  // buried seeds: small group with a different color directly above
  for (const g of groups) {
    if (g.cells.length > 2) continue;
    for (const c of g.cells) {
      const cy = c >> 3;
      if (cy < 19) {
        const above = board[c + 8];
        if (above >= 2 && above <= 6 && above !== g.color) v -= 3;
      }
    }
  }
  // height shape
  let total = 0;
  let maxH = 0;
  let minH = 19;
  let leftHeight = 0;
  let rightHeight = 0;
  for (let x = 1; x <= 6; x++) {
    total += h[x];
    if (h[x] > maxH) maxH = h[x];
    if (h[x] < minH) minH = h[x];
    if (x <= 3) leftHeight += h[x]; else rightHeight += h[x];
  }
  const sideImbalance = Math.abs(leftHeight - rightHeight);
  const heightSpread = maxH - minH;
  // Flat stacking means a gentle height profile, not forced mirror symmetry.
  // Penalise sharp adjacent-column cliffs after allowing a one-row step.
  let flatness = 0;
  for (let x = 1; x <= 5; x++) {
    const step = Math.abs(h[x] - h[x + 1]);
    const excess = Math.max(0, step - 1);
    flatness += excess * excess;
  }
  // A large left/right height gap tends to leave the low side as a cheap
  // ignition shelf and makes the tall side collapse through many rows.
  const sideExcess = Math.max(0, sideImbalance - 5);
  const spreadExcess = Math.max(0, heightSpread - 3);
  let adjacentVariation = 0;
  for (let x = 1; x <= 5; x++) adjacentVariation += Math.abs(h[x] - h[x + 1]) * 2;
  const heightShapePenalty = sideExcess * sideExcess * (fever ? 18 : 12)
    + spreadExcess * spreadExcess * (fever ? 34 : 22)
    + flatness * (fever ? 10 : 8) + adjacentVariation;
  const gtrShapeMultiplier = !fever && gtrPhase === 'turnback' ? (TUNE.gtrTurnbackFlatMultiplier != null ? TUNE.gtrTurnbackFlatMultiplier : 4.5)
    : !fever && gtrPhase === 'expansion' ? (TUNE.gtrExpansionFlatMultiplier != null ? TUNE.gtrExpansionFlatMultiplier : 2.5)
    : !fever && gtrPhase === 'opening' ? 1.15 : 1;
  v -= heightShapePenalty * gtrShapeMultiplier;
  // Avoid building a tall tower immediately beside the committed trigger.
  if (!fever && gtrPhase === 'turnback' && gtrInfo.triggerColumn >= 1 && gtrInfo.triggerColumn <= 6) {
    const tc = gtrInfo.triggerColumn;
    const triggerBase = Math.max(3, h[tc]);
    for (const nx of [tc - 1, tc + 1]) {
      if (nx < 1 || nx > 6) continue;
      const excess = Math.max(0, h[nx] - triggerBase - 2);
      if (excess > 0) v -= excess * excess * (TUNE.gtrAdjacentTowerW != null ? TUNE.gtrAdjacentTowerW : 28);
    }
  }
  v -= total * 2;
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
  return {
    value: v, vc, pot, spawnH, avgH: field.avgH, lowCols: field.lowCols,
    maxH: field.maxH, dangerous, potErased: potInfo.erased, badShape,
    remainTail: potInfo.remainTail, chi: potInfo.chi, vcErased, gtr,
    potFallRows: Math.max(0, Number(potInfo.fallRows) || 0),
    potFallDistance: Math.max(0, Number(potInfo.fallDistance) || 0),
    potMaxFallRows: Math.max(0, Number(potInfo.maxFallRows) || 0),
    potFallStages: Math.max(0, Number(potInfo.fallStages) || 0),
    potTriggerColumn: Math.max(0, Number(potInfo.triggerColumn) || 0),
    potTriggerHeight: Math.max(0, Number(potInfo.triggerHeight) || 0),
    potSimulationSteps: captureDetails && Array.isArray(potInfo.simulationSteps) ? potInfo.simulationSteps : [],
    loosePuyos, unlinkedPairs, wastePuyos: loosePuyos + unlinkedPairs * 2,
    sideImbalance, heightSpread, flatness, turnbackScore: gtr,
    upperBuildScore: upperBuild ? upperBuild.score : 0,
    upperCoverage: upperBuild ? upperBuild.coverage : 0,
    upperConcentration: upperBuild ? upperBuild.concentration : 0,
    upperTurnbackPotential: upperBuild ? upperBuild.turnbackPotential : 0,
    gtrFoundationProgress: upperBuild ? upperBuild.progress : 0,
    upperSupportedGroups: upperBuild ? upperBuild.supportedUpperGroups : 0,
    upperDeepestLayer: upperBuild ? upperBuild.deepestLayer : 0,
    upperPartialSeeds: upperBuild ? upperBuild.partialUpperSeeds : 0,
    upperVerifiedChains: upperBuild ? upperBuild.verifiedChains : 0,
    upperVerifiedExtraChains: upperBuild ? upperBuild.verifiedExtraChains : 0,
    gtrBuildPhase: gtrPhase,
  };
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
// 2..6, so opponent colours 1..5 map to 2..6. Ojama (>=6 in the
// source encoding) maps to 7.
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
function evalOpponentQueue(board, queue, chainTable, rate) {
  const q = Array.isArray(queue) ? queue.slice(0, 3) : [];
  let best = { chains: 0, inMoves: 0, score: 0, firepower: 0, allClear: false };
  let expanded = 0;
  const nodeCap = 420;
  const beamWidth = 8;
  const safeRate = Number(rate) >= 1 ? Number(rate) : 120;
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
        if (res.chains > 0) {
          const score = Math.max(0, Math.floor(res.score || 0));
          const firepower = Math.floor(score / safeRate);
          // Prefer the greatest calculated attack; tie-break by chain count,
          // then by the earlier firing move.
          if (firepower > best.firepower
              || (firepower === best.firepower && res.chains > best.chains)
              || (firepower === best.firepower && res.chains === best.chains
                  && (best.inMoves === 0 || depth + 1 < best.inMoves))
              || (firepower === best.firepower && res.chains === best.chains
                  && !!res.allClear && !best.allClear)) {
            best = { chains: res.chains, inMoves: depth + 1, score, firepower, allClear: !!res.allClear };
          }
        }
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
  return { ...best, nodes: expanded };
}

// Opponent danger/threat summary. Board danger comes from choke columns;
// threat comes from either a large static potential or an actual fire found
// in the opponent's visible three-piece queue.
function evalOpponent(board, chainTable, queue, rate) {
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
  const pot = (chainTable && filled >= 24) ? potential1(board, chainTable, 7).pot : 0;
  const queued = evalOpponentQueue(board, queue, chainTable, rate);
  return {
    chokeH, avgH, maxH, pot,
    queueFireChains: queued.chains,
    queueFireDepth: queued.inMoves,
    queueFireScore: queued.score,
    queueFirePower: queued.firepower,
    queueFireAllClear: !!queued.allClear,
    queueNodes: queued.nodes,
    dying: chokeH >= 10 || (chokeH >= 9 && avgH >= 7),
    threat: pot >= 6 || queued.chains >= 3,
  };
}

// During an observed live chain, the frozen-chain forecast replaces the
// future-queue forecast for the current attack. Do not search the changing
// animation board or count a Fever seed forecast as a second simultaneous hit.
function evalOpponentDuringChain(board, chainTable, forecast) {
  const base = evalOpponent(board, chainTable, [], forecast && forecast.rate);
  if (!base) return null;
  const f = forecast || {};
  const chains = Math.max(0, Math.floor(Number(f.chains) || 0));
  const score = Math.max(0, Math.floor(Number(f.score) || 0));
  const power = Math.max(0, Math.floor(Number(f.firepower) || 0));
  return {
    ...base,
    queueFireChains: chains,
    queueFireDepth: 0,
    queueFireScore: score,
    queueFirePower: power,
    queueFireAllClear: !!f.allClear,
    queueNodes: 0,
    actualChainActive: true,
    actualChainSource: String(f.source || 'frozen-chain-board'),
    actualChainNow: Math.max(0, Math.floor(Number(f.chainNowAtCapture) || 0)),
    actualChainMax: Math.max(0, Math.floor(Number(f.chainMaxAtCapture) || 0)),
    threat: !!base.dying || chains >= 4 || power >= 6,
    firepower: power,
    score,
    chains,
    inMoves: 0,
  };
}

// The visible-queue search reports the number of opponent placements before
// its best fire. Depth 1 means the opponent can fire on their next placement;
// at that timing an early-harassment side-fire is too late and is suppressed.
function opponentFireImminent(st) {
  if (!st || st.gameMode !== 'vs') return false;
  if (st.opponentChainActive || (st.oppEval && st.oppEval.actualChainActive)) return true;
  const depth = Math.max(0, Math.floor(Number(st.oppEval && st.oppEval.queueFireDepth) || 0));
  return depth === 1;
}

// Estimate whether a candidate attack can disrupt an opponent's developing
// chain BEFORE it starts. This is intentionally disabled during a live chain:
// a live-chain response is countering, not early harassment. The opponent's
// visible queue forecast supplies the expected chain size/timing; a simulated
// ojama drop then measures how much immediate chain potential is removed.
function opponentEarlyHarassment(st, generated, fireResult, chainTable) {
  if (!st || st.gameMode !== 'vs' || !st.oppBoard || !st.oppEval
      || opponentFireImminent(st) || !fireResult) return null;
  // Harassment is a side-fire, not permission to cash in the main chain.
  // The practical target is a 2-chain attack with 2+ colours (or a 5+ puyo
  // multi-clear). Larger multi-connects are welcome but deliberately rarer;
  // 3-chain attacks are selective and 4+ chains belong to the mainline.
  const fireChains = Math.max(0, Number(fireResult.chains) || 0);
  if (fireChains < 1 || fireChains > 3 || !fireResult.board) return null;
  const steps = Array.isArray(fireResult.steps) ? fireResult.steps : [];
  const maxColors = steps.reduce((m, x) => Math.max(m, Number(x && x.colors) || 0), 0);
  const maxStepErased = steps.reduce((m, x) => Math.max(m, Number(x && x.erased) || 0), 0);
  const maxStepGroups = steps.reduce((m, x) => Math.max(m, Number(x && x.groups) || 0), 0);
  const erasedTotal = Math.max(0, Number(fireResult.erasedTotal)
    || steps.reduce((n, x) => n + (Number(x && x.erased) || 0), 0));
  const multiColor = maxColors >= 2;
  const strongMulti = maxColors >= 3 || maxStepErased >= 7;
  const practicalDouble = fireChains === 2 && (multiColor || erasedTotal >= 5 || maxStepGroups >= 2 || maxStepErased >= 5);
  const usefulSingle = fireChains === 1 && (multiColor || erasedTotal >= 5 || maxStepGroups >= 2 || maxStepErased >= 5);
  const rareTriple = fireChains === 3 && strongMulti;
  if (fireChains === 1 && !usefulSingle) return null;
  if (fireChains === 2 && !practicalDouble) return null;
  if (fireChains === 3 && !rareTriple) return null;
  const beforePotential = Math.max(0, Number(rootPotential(st, chainTable)) || 0);
  const cache = st._harassAfterPotential || (st._harassAfterPotential = new Map());
  const afterSig = boardSig(fireResult.board);
  let afterPotential = cache.get(afterSig);
  if (afterPotential == null) {
    afterPotential = potential1(fireResult.board, chainTable).pot;
    cache.set(afterSig, afterPotential);
  }
  const allowedLoss = Math.max(1, beforePotential * 0.15);
  if (afterPotential < beforePotential - allowedLoss) return null;

  const opp = st.oppEval;
  const predictedChains = Math.max(0, Number(opp.queueFireChains) || 0);
  const predictedDepth = Math.max(0, Number(opp.queueFireDepth) || 0);
  const basePotential = Math.max(0, Number(opp.pot) || 0);
  if (!(predictedChains >= 3 || basePotential >= 6)) return null;
  const sentRaw = Math.max(0, Math.floor(Number(generated) || 0));
  if (sentRaw < 3) return null;
  const sent = sentRaw >= 15 ? 15 : sentRaw >= 10 ? 10 : sentRaw >= 6 ? 6 : 3;
  const oppCache = st._earlyHarassCache || (st._earlyHarassCache = new Map());
  let after = oppCache.get(sent);
  if (after == null) {
    const damaged = dropOjama(st.oppBoard, sent);
    const table = st.oppChainTable;
    after = table && WORK_LEFT > 12000 ? potential1(damaged, table, 7).pot : basePotential;
    oppCache.set(sent, after);
  }
  const disrupted = Math.max(0, basePotential - after);
  const queueThreat = predictedChains >= 3 && predictedDepth >= 1;
  if (disrupted <= 0 && !queueThreat) return null;
  // Shape preference: a normal 2-chain multi-colour attack is the core
  // pattern. 1-chain side-fires are only modestly useful; a 3-chain needs a
  // genuinely large/multi-colour clear. 4+ chains are never scored here.
  let shapeValue = 0;
  if (fireChains === 1) shapeValue = strongMulti ? 620 : 420;
  else if (fireChains === 2) shapeValue = strongMulti ? 1900 : 1500;
  else if (fireChains === 3) shapeValue = 650;
  // Actual attack output matters: low chain multipliers can make an otherwise
  // attractive shape too quiet to be heard by the opponent.
  const attackFactor = sent >= 10 ? 1 : sent >= 6 ? 0.78 : 0.52;
  const disruptionValue = disrupted * 450
    + Math.max(0, predictedChains - 2) * 180
    + (queueThreat ? Math.max(0, 4 - predictedDepth) * 220 : 0);
  const occasionalBigClear = strongMulti && fireChains <= 2 ? 260 : 0;
  return {
    sent, predictedChains, predictedDepth, basePotential, afterPotential: after,
    disrupted, preservedMainlinePotential: afterPotential,
    fireChains, maxColors, erasedTotal, maxStepErased,
    value: Math.round((shapeValue + occasionalBigClear + disruptionValue) * attackFactor),
  };
}

// Opponent evaluation cache: board AND visible queue must match. A queue
// change can materially change reachable-fire timing while the board stays
// identical, so board-only memoization is insufficient from v12b onward.
let OPP_EVAL_CACHE = null;
function oppEvalCached(board, chainTable, queue, rate) {
  const qSig = (Array.isArray(queue) ? queue.slice(0, 3) : [])
    .map(p => [p.code, p.axis, p.initialColor == null ? '' : p.initialColor].join(','))
    .join(';');
  const sig = boardSig(board) + '#' + qSig + '#' + (chainTable || []).slice(0, 8).join(',') + '#' + rate;
  if (OPP_EVAL_CACHE && OPP_EVAL_CACHE.sig === sig) return OPP_EVAL_CACHE.ev;
  const ev = evalOpponent(board, chainTable, queue, rate);
  OPP_EVAL_CACHE = { sig, ev };
  return ev;
}


// Approximate the score of a future Fever seed when its exact future board
// is not yet available. A normal four-puyo single-colour clear contributes
// 40 points times that chain stage's character bonus. The current seed may
// use an exact queue-search score; later seeds use this conservative model.
function estimateFeverSeedScore(chains, chainTable) {
  const n = Math.max(0, Math.min(16, Math.floor(Number(chains) || 0)));
  let score = 0;
  for (let stage = 1; stage <= n; stage++) {
    const raw = chainTable && chainTable.length
      ? Number(chainTable[Math.min(stage, chainTable.length) - 1]) : 0;
    const multiplier = Math.max(1, Number.isFinite(raw) ? raw : 0);
    score += 40 * multiplier;
  }
  return Math.max(0, Math.floor(score));
}

// Forecast when the opponent can return the attack currently shown on their
// side. MYWARN is our outgoing warning displayed on the opponent's field;
// OPPKEEP is the opponent's own Fever-field kept warning. Do not use OPPWARN
// here, because that is the attack warning displayed on our field. Their seed
// is expected to succeed: baseline fire = seed + 1. If the
// visible board/queue can extend beyond that forecast, use the longer chain;
// an all-clear advances the following seed by +2 instead of +1.
function predictOpponentFeverReturn(st, chainTable, rate, futureRate) {
  const seed = Math.floor(Number(st && st.oppSeed) || 0);
  const fever = !!(st && st.oppFever);
  const pending = Math.max(0, Math.floor(Number(st && st.myWarn) || 0))
    + Math.max(0, Math.floor(Number(st && st.oppKeep) || 0));
  if (!fever || seed < 1 || pending <= 0 || !(Number(rate) >= 1)) {
    return {
      valid: false, seed, pending, firstChains: 0, firstPower: 0, firstNetPower: 0,
      firstAllClear: false, nextSeed: 0, secondChains: 0, secondPower: 0, secondNetPower: 0,
      returnAfterSeeds: 99, extended: false,
    };
  }
  const baseChains = Math.min(16, seed + 1);
  const q = st.oppEval || {};
  const queueChains = Math.max(0, Math.floor(Number(q.queueFireChains) || 0));
  const extended = queueChains > baseChains;
  const firstChains = Math.max(baseChains, queueChains);
  const firstAllClear = queueChains >= baseChains && !!q.queueFireAllClear;
  const exactQueueFire = queueChains >= firstChains && Number(q.queueFireScore) > 0;
  const firstScore = exactQueueFire
    ? Math.floor(Number(q.queueFireScore))
    : estimateFeverSeedScore(firstChains, chainTable);
  const firstPower = Math.floor(firstScore / Number(rate));
  const nextSeed = Math.min(16, firstChains + (firstAllClear ? 2 : 1));
  const secondChains = Math.min(16, nextSeed + 1);
  const secondScore = estimateFeverSeedScore(secondChains, chainTable);
  const projectedRate = Number(futureRate) >= 1 ? Number(futureRate) : Number(rate);
  const secondPower = Math.floor(secondScore / projectedRate);
  const firstNetPower = netFirepowerAfterOffset(firstPower, pending);
  const secondNetPower = netFirepowerAfterOffset(firstPower + secondPower, pending);
  const returnAfterSeeds = firstNetPower > 0 ? 1 : (secondNetPower > 0 ? 2 : 3);
  return {
    valid: true, seed, pending, baseChains, firstChains, firstScore, firstPower, firstNetPower,
    firstAllClear, nextSeed, secondChains, secondScore, secondPower, secondNetPower, projectedRate,
    returnAfterSeeds, extended,
  };
}


// OPPCHAINNOW is the opponent's current 1-based chain step and
// OPPCHAINMAX is the predicted/final total chain length. A missing or zero
// maximum means the host has not supplied a usable live-chain estimate.
function opponentChainRemaining(st) {
  if (!st) return null;
  const max = Math.max(0, Math.floor(Number(st.oppChainMax) || 0));
  if (max <= 0) return null;
  const now = Math.max(0, Math.floor(Number(st.oppChainNow) || 0));
  return Math.max(0, max - now);
}

function isOpponentChainClosing(st) {
  // The release window is based on a currently observed chain, not a future
  // OPPCHAINMAX value by itself. OPPCHAINNOW may briefly be zero between
  // animation stages; in that frame, wait for the next valid live-stage input.
  if (!st || !st.opponentChainActive
      || Math.max(0, Math.floor(Number(st.oppChainNow) || 0)) <= 0) return false;
  const remaining = opponentChainRemaining(st);
  return remaining != null && remaining <= 3;
}

function shouldReleaseInterceptStockpile(st, incoming) {
  if (!st || st.feverReentryMode || st.defensiveFireMode || st.absorbIncomingSafe
      || st.gameMode !== 'vs' || st.fever || !st.oppFever
      || !st.opponentChainActive || !st.opponentReturnPending
      || Number(incoming) > 0 || !st.board) return false;
  if (fieldOf(st.board).crowded) return false;
  // Both gates are mandatory: the opponent must be in the final three live
  // chain stages, and their net firepower must already be latched as returning.
  return isOpponentChainClosing(st);
}

function shouldUseFeverReentryMode(st) {
  if (!st || st.fever) return false;
  const gauge = Math.max(0, Math.floor(Number(st.gauge) || 0));
  if (gauge >= 7) return false;
  // OPPWARN is the visible warning above OUR field: our Fever-gauge gain is
  // enabled while this warning remains. MYWARN is our outgoing attack shown
  // on the opponent's side, so it must not trigger our re-entry preparation.
  // LAYER1 is the physical normal-field drop and can differ after offset/keep
  // math; do not substitute it for the displayed-warning condition.
  const visibleWarning = Math.max(0, Math.floor(Number(st.oppWarn) || 0));
  // Do not rush into Fever merely because a small, safely receivable warning
  // is visible. Gauge farming is reserved for pressure that should not be
  // absorbed comfortably.
  if (st.absorbIncomingSafe) return false;
  return visibleWarning > 0;
}

function shouldUseInterceptMode(st, forecast, incoming, ownFireForecast) {
  if (!st || st.feverReentryMode || st.defensiveFireMode || st.gameMode !== 'vs'
      || st.fever || !st.oppFever || !(Number(st.oppSeed) >= 1)) return false;
  if (st.board && fieldOf(st.board).crowded) return false;
  // A small incoming batch does not cancel preparation when the exact
  // post-drop simulation says the current field can safely absorb it.
  if ((Number(st.oppWarn) > 0 || Number(incoming) > 0) && !st.absorbIncomingSafe) return false;
  // The last three stages are normally the release window. If the predicted
  // return is safely absorbable, keep the prepared resources instead.
  if (isOpponentChainClosing(st) && !st.absorbIncomingSafe) return false;

  const returnWindow = !!(forecast && forecast.valid
    && forecast.returnAfterSeeds >= 2 && forecast.returnAfterSeeds <= 3);
  const returnCommitted = !!st.opponentReturnPending;
  const counterExchangeEligible = !!st.counterReturnEligible || returnCommitted;
  const resourceLow = stockpileValue(st.board) < INTERCEPT_LOW_STOCKPILE;
  // Stockpile only for a return window/attack that follows a verified
  // counter-exchange. Low recent firepower alone is never a trigger.
  return counterExchangeEligible && resourceLow
    && (returnCommitted || returnWindow);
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

function fireGeneric(res, rate, fever, req, parentPot, quiet, parentSpawnH, depth, oppEval, parentBoard, feverIdle, bigPiece, releaseMode, stockpileMode, opponentFinisher) {
  if (res.chains <= 0) return 0;
  const gen = Math.floor(res.score / rate);
  const stockpileEmergency = !!stockpileMode && interceptEmergencyFire(parentBoard, res);
  let v = res.chains * res.chains * 100 + res.erasedOjama * 9;
  if (opponentFinisher) v += genValue(gen, 5);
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
  if (!fever && parentPot != null && !releaseMode) {
    if (res.chains < parentPot) v -= (parentPot - res.chains) * 1000;
    else if (res.chains >= 5) v += 300 * res.chains; // completed the build
  }
  // Quiet-time discipline inside the beam: while there is room to build,
  // a small voluntary fire is a waste of the structure. Kept at shaping
  // strength (700/chain) so it adjusts lines rather than deciding them.
  if (quiet && !releaseMode && !stockpileEmergency && res.chains < 11) {
    // v10d target 11; v10k: discipline relaxes only when the whole
    // field is crowded (fieldOf discF), not at choke height 8 —
    // choke 8-9 is a normal big-build height (pro play-learning).
    const f = mainlineDiscF(parentBoard ? fieldOf(parentBoard).discF : 1,
      res, !!opponentFinisher);
    v -= (11 - res.chains) * 800 * f;
  }
  // v10e mid-chain discipline: 3-7 chain voluntary fires are held
  // and built toward 8+ while there is room. Only a candidate proven to
  // create an opponent top-out, all-clear, or real ojama dig is exempt.
  if (quiet && !releaseMode && !stockpileEmergency && res.chains >= 3 && res.chains < 8 && !res.allClear && res.erasedOjama === 0
      && !opponentFinisher) {
    const mf = mainlineDiscF(parentBoard ? fieldOf(parentBoard).discF : 1,
      res, !!opponentFinisher);
    v -= (8 - res.chains) * 600 * mf;
  }
  if (quiet) v += emergencyMainlineFireBonus(parentBoard, res, !!opponentFinisher);
  if (!releaseMode && !stockpileEmergency) v -= wasteFirePenalty(res, quiet, parentSpawnH, !!opponentFinisher, parentBoard, parentPot);
  if (!fever) v += ojamaDigBonus(parentBoard, res);
  else v += feverEmergencyFireBonus(parentBoard, res, req, feverIdle || 0, !!bigPiece);
  // Do not grant a generic threat bonus to 3+ chain fires: early harassment
  // is reserved for small side-fires that preserve the mainline at the root.
  if (opponentFinisher) {
    v += 1200;
    if (isKillFire(res)) v += 1800;
  }
  if (releaseMode && parentBoard) {
    const spent = Math.max(0, stockpileValue(parentBoard) - stockpileValue(res.board));
    v += 2500 + Math.min(150, gen) * 18 + Math.min(1800, spent) * 0.8;
  }
  return v;
}


// Current-board potential, memoised on the state object:
// normalRootValue runs once per root placement but always asks
// about the same board, so recomputing potential1 (and re-charging
// the work budget) per root was pure waste. Keyed by board
// signature so a reused state object never reads a stale value.
function rootPotentialInfo(st, chainTable) {
  const sig = boardSig(st.board);
  if (st._rootPotSig === sig && st._rootPotInfo) return st._rootPotInfo;
  const info = potential1(st.board, chainTable);
  st._rootPotSig = sig;
  st._rootPotInfo = info;
  st._rootPot = info.pot;
  return info;
}
function rootPotential(st, chainTable) {
  return Math.max(0, Number(rootPotentialInfo(st, chainTable).pot) || 0);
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
  const opponentFinisher = res.chains > 0 && opponentWouldDieFromAttack(st, gen);
  const stockpileEmergency = !!st.interceptMode && interceptEmergencyFire(st.board, res);
  // Our Fever gauge is earned per chain step only while OPPWARN (the warning
  // displayed above our field) remains immediately before that step.
  // MYWARN is outgoing attack shown to the opponent. Never substitute LAYER1:
  // it models physical incoming/drop and is a separate quantity.
  const gaugeWarning = Math.max(0, Number(st.oppWarn) || 0);
  const gaugeSteps = res.chains > 0 ? gaugeGainWhileWarning(res, rate, gaugeWarning) : 0;
  const gaugeAfter = Math.min(7, Math.max(0, Number(st.gauge) || 0) + gaugeSteps);
  const visibleIncomingWarning = Math.max(0, Math.floor(Number(st.oppWarn) || 0));
  const activeChainFirepower = st.opponentChainActive && st.opponentChainForecast
    ? Math.max(0, Math.floor(Number(st.opponentNetFirepower) || 0)) : 0;
  const incomingAttackTarget = st.absorbIncomingSafe ? 0
    : Math.max(visibleIncomingWarning, activeChainFirepower);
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
    const netAttackSent = pendingOjama(gen, st.oppWarn);
    const earlyHarassment = opponentEarlyHarassment(st, netAttackSent, res, chainTable);
    const meaningfulHarassment = !!earlyHarassment;
    if ((!st.absorbIncomingSafe && (incoming > 0 || incomingAttackTarget > 0))
        || opponentFinisher || meaningfulHarassment) v += genValue(gen, 5);
    if (earlyHarassment) v += earlyHarassment.value;
    // A visible warning or a newly detected live chain is already an attack
    // commitment, even before its physical batch reaches LAYER1. Reward sends
    // that can cancel the expected hit; max() avoids double-counting the same
    // attack if OPPWARN has already caught up with the chain forecast.
    if (incomingAttackTarget > 0 && !st.absorbIncomingSafe) {
      const countered = Math.min(gen, incomingAttackTarget);
      v += Math.min(30, countered) * 220;
      if (gen >= incomingAttackTarget) v += 1800;
    }
    v += allClearAimValue(res, false, null);
    if (res.allClear) v += 300; // + fever-time stock (+5s) small value
    if (incoming > 0 && !st.absorbIncomingSafe) {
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
        if (!st.absorbIncomingSafe && !st.feverReentryMode && !st.defensiveFireMode
            && res.chains >= 3 && res.chains < 8 && !res.allClear && res.erasedOjama === 0
            && !field0.crowded && !absorbDanger && incoming <= Math.min(12, absorbCap(st.board))
            && !opponentFinisher) {
          v -= (8 - res.chains) * 800;
        }
        if (st.absorbIncomingSafe && !st.feverReentryMode && !st.defensiveFireMode
            && res.chains > 0 && !res.allClear && res.erasedOjama === 0
            && !stockpileEmergency && !opponentFinisher) {
          const pot = rootPotential(st, chainTable);
          const target = Math.max(pot, 11);
          const disc = mainlineDiscF(dangerOf(st.board, false).discF, res, false);
          if (res.chains < target) v -= (target - res.chains) * 650 * disc;
          v -= wasteFirePenalty(res, true, spawnHeightOf(st.board), false, st.board, pot);
        }
      }
      // Gauge progress is scored once below, using the visible warning.
    } else {
      const pot = rootPotential(st, chainTable);
      const danger = dangerOf(st.board);
      const opp = st.oppEval || null;
      // While warning-backed Fever re-entry is possible, a clear is not a
      // waste fire: it advances the gauge. Suspend quiet-build penalties for
      // this root; ordinary structure evaluation still ranks the resulting
      // board, and tactical/survival bonuses below remain active.
      if (!st.feverReentryMode && !st.defensiveFireMode) {
        const sh = spawnHeightOf(st.board);
        // Normal play aims for at least an 11-chain (or the board's
        // measured potential when higher). Do not scale this discipline
        // by board height: a tall normal build is not automatically a
        // reason to fire. Actual danger is assessed separately below.
        const target = Math.max(pot, 11);
        const effDiscF = mainlineDiscF(danger.discF, res, opponentFinisher);
        if (res.chains < target && !st.interceptReleaseMode && !stockpileEmergency) {
          v -= (target - res.chains) * 650 * effDiscF;
        }
        // Mid-chain root discipline, mirroring the beam's v10e term.
        if (!st.interceptReleaseMode && !stockpileEmergency && res.chains >= 3 && res.chains < 8 && !res.allClear && res.erasedOjama === 0
            && !opponentFinisher) {
          v -= (8 - res.chains) * 600 * effDiscF;
        }
        // Keep 7-9 chain main-line fires on the normal build path.
        if (!st.interceptReleaseMode && !stockpileEmergency && res.chains >= 7 && res.chains < 10 && !res.allClear && res.erasedOjama === 0
            && !opponentFinisher) {
          v -= (10 - res.chains) * 700 * effDiscF;
        }
        if (!st.interceptReleaseMode && !stockpileEmergency) {
          v -= wasteFirePenalty(res, true, sh, opponentFinisher, st.board, pot);
        }
      }
      // v10 opponent reading (vs mode only; st.oppEval is null in
      // solo modes, so this whole block is inert there).
      if (opponentFinisher) {
        v += 2500 + genValue(gen, 30); // only a simulated top-out earns the finisher bonus
        if (isKillFire(res)) v += 2500;
      }
      // Early harassment is scored above only for a small side-fire that
      // preserves the mainline; do not add a blanket bonus to 3+ chain fires.
      // Emergency fire to survive — but not by firing the main
      // line at 7-9 chains (v10j): that bonus made tall-board
      // 7-8 chain fires win over building one more move. Digging
      // fires (<7) and real big fires (>=10) keep it.
      if (danger.dangerous && res.chains >= 3 && (res.chains < 7 || res.chains >= 10)) v += 2000; // v10k: whole-field crowded only
      // v11f: allow 7-9 main-line fires when they measurably lower
      // dangerous spawn columns; safe tall builds remain disciplined.
      v += emergencyMainlineFireBonus(st.board, res, opponentFinisher);
      if (res.chains >= 8) v += (res.chains - 7) * 600;
      if (res.chains >= 10) v += (res.chains - 9) * 1200;
      if (res.chains >= 12) v += (res.chains - 11) * 1500;
      if (!st.absorbIncomingSafe && st.oppWarn >= 10 && gen >= st.oppWarn) v += 1500; // counter-fire
    }
  } else if (incoming > 0) {
    // Deliberate absorb （受ける）: decide from the exact post-drop board,
    // not a fixed 5/6/18-piece rule. The normal target is around 18; larger
    // batches need extra room. The actual residual drop is applied below.
    const threat = !!(st.oppEval && st.oppEval.threat);
    // The exact post-drop board is authoritative. Around 18 is normally
    // acceptable, while larger batches need extra room (safelyAbsorbIncoming).
    if (safelyAbsorbIncoming(res.board, incomingEff)) {
      const pot = rootPotential(st, chainTable);
      v += pot * (TUNE.absorbPotW != null ? TUNE.absorbPotW : 150)
        * (threat ? 0.8 : 1);
    }
  }
  // Gauge progress is separate from the physical ojama-drop simulation.
  // Safe-to-absorb warnings deliberately do not farm Fever gauge; otherwise
  // a small warning could cause a weak, premature Fever entry.
  // In re-entry mode, actively prefer useful clears while OPPWARN remains;
  // reaching 7 gets an additional completion reward. Outside the mode, keep
  // the earlier small gauge incentive for compatibility with normal play.
  if (gaugeSteps > 0 && !st.absorbIncomingSafe) {
    if (st.feverReentryMode) {
      v += gaugeSteps * 9500;
      if (gaugeAfter >= 7 && Number(st.gauge) < 7) v += 16000;
    } else if (gaugeAfter >= 7 && Number(st.gauge) < 7) {
      v += 6000;
    } else {
      v += 120 * gaugeSteps;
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
    const c1 = 2 + Math.floor(rng() * 5);
    let c2 = 2 + Math.floor(rng() * 5);
    if (s.pat.indexOf('2') >= 0 && c1 === c2) c2 = 2 + ((c2 - 1) % 5); // distinct, stays in 2..6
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
function extendLine(seed, pieces, chainTable, rate, fever, req, quiet, stockpileMode, oppDying, releaseMode) {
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
        if (isDead(res.board)) continue; // death is checked after the chain loop
        let fireValue = fireGeneric(res, rate, fever, req, s.pot, quiet, s.spawnH, 99, null, s.board, 0, false, releaseMode, stockpileMode, false);
        if (stockpileMode) fireValue -= interceptSpendPenalty(s.board, res, !!oppDying);
        const acc = s.acc + fireValue * discount;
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
      s.rank = s.acc + ev.value + (stockpileMode ? stockpileValue(s.board) : 0);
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
  // Physical drops are separate from display warnings:
  // LAYER1 = actual normal-field incoming amount; LAYER2 = Fever warning only;
  // FEVERDROP = actual amount that will fall onto the Fever field.
  const normal = Math.min(30, Math.max(0, Math.floor(Number(st.layer1) || 0)));
  const fever = Math.min(30, Math.max(0, Math.floor(Number(st.feverDrop) || 0)));
  return { normal, fever, active: st.fever ? fever : normal };
}

// Net firepower after offsetting queued garbage. This is a forecast /
// judgement value, not a physical drop batch, so it is NOT capped at 30:
// a net value x is reported as-is whether x <= 30 or x > 30. The 30 cap
// applies only where ojama actually fall onto a board (pendingOjama,
// incomingAmounts, receiveOjama, dropOjama).
function netFirepowerAfterOffset(rawFirepower, offset) {
  const raw = Math.max(0, Math.floor(Number(rawFirepower) || 0));
  const off = Math.max(0, Math.floor(Number(offset) || 0));
  return Math.max(0, raw - off);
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
function gaugeGainWhileWarning(res, rate, warning) {
  const pending = Math.min(30, Math.max(0, Math.floor(Number(warning) || 0)));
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

// ---------------------------------------------------------------------------
// Ideal final-build forecast for the thought/visualisation interface.
// This is deliberately separate from move selection: it starts from the
// selected visible-queue line, then searches a few additional *hypothetical*
// pieces. Their shape patterns come only from observed queue pieces; colours
// are optimistically chosen to expose the chain structure the AI is aiming
// for. Thus this is an ideal target, not a guaranteed future game state.
const IDEAL_BUILD_FORECAST_WORK = 4200;
const IDEAL_BUILD_FORECAST_TIME_MS = 7;
const IDEAL_BUILD_FORECAST_MAX_DEPTH = 4;
const IDEAL_BUILD_FORECAST_BEAM = 1;
const IDEAL_BUILD_FORECAST_CANDIDATES = 3;
const IDEAL_BUILD_FORECAST_VARIANTS = 4;

function idealForecastShapePatterns(queue) {
  const seen = new Set();
  const out = [];
  for (const piece of (Array.isArray(queue) ? queue : [])) {
    if (!piece || !piece.code || AXIS_INDEX[piece.axis] === undefined) continue;
    const slotOf = new Map();
    let next = 1;
    let pattern = '';
    for (const ch of String(piece.code)) {
      const digit = Number(ch);
      if (!digit) { pattern += '0'; continue; }
      if (!slotOf.has(digit)) slotOf.set(digit, next++);
      pattern += String(slotOf.get(digit));
    }
    const key = `${pattern}:${piece.axis}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ pattern, axis: piece.axis });
  }
  return out;
}

function makeIdealForecastPieceVariants(queue, board) {
  const shapes = idealForecastShapePatterns(queue);
  if (!shapes.length) return [];
  const colourCounts = [0, 0, 0, 0, 0];
  if (board) {
    for (let i = 0; i < 160; i++) {
      const v = Number(board[i]);
      if (v >= 2 && v <= 6) colourCounts[v - 2]++;
    }
  }
  const colourOrder = [2, 3, 4, 5, 6].sort((a, b) =>
    colourCounts[b - 2] - colourCounts[a - 2] || a - b);
  const byShape = [];

  for (const shape of shapes) {
    const slots = Array.from(new Set(shape.pattern.split('').filter(ch => ch !== '0')));
    if (!slots.length) continue;
    const assignments = [];
    if (slots.length === 1) {
      const palette = shape.axis === 'n' ? [2, 3, 4, 5] : colourOrder;
      for (const c of palette) assignments.push([c]);
    } else if (slots.length === 2) {
      for (const c1 of colourOrder) {
        for (const c2 of colourOrder) if (c2 !== c1) assignments.push([c1, c2]);
      }
    } else {
      // Preserve uncommon 3/4-colour piece patterns, but bound the
      // permutations so forecast work remains predictable.
      const palette = colourOrder.slice();
      function permute(prefix, rest) {
        if (prefix.length === slots.length) { assignments.push(prefix); return; }
        for (let i = 0; i < rest.length; i++) {
          permute(prefix.concat(rest[i]), rest.slice(0, i).concat(rest.slice(i + 1)));
          if (assignments.length >= 20) return;
        }
      }
      permute([], palette);
    }

    const variants = [];
    for (const assignment of assignments) {
      let code = '';
      for (const ch of shape.pattern) {
        code += ch === '0' ? '0' : String(assignment[slots.indexOf(ch)]);
      }
      const isBig = shape.axis === 'n';
      const piece = isBig
        ? { code: '1111', axis: 'n', initialColor: assignment[0] }
        : { code, axis: shape.axis, initialColor: null };
      const key = `${piece.code}:${piece.axis}:${piece.initialColor || ''}`;
      if (!variants.some(v => v.key === key)) variants.push({ key, piece });
    }
    byShape.push(variants);
  }

  // Round-robin the shape families so the cap does not accidentally select
  // only colour variants of the first queue shape.
  const out = [];
  for (let round = 0; out.length < IDEAL_BUILD_FORECAST_VARIANTS; round++) {
    let added = false;
    for (const variants of byShape) {
      if (round < variants.length) {
        out.push(variants[round].piece);
        added = true;
        if (out.length >= IDEAL_BUILD_FORECAST_VARIANTS) break;
      }
    }
    if (!added) break;
  }
  return out;
}

function placedTriggerInfo(boardBefore, placedCells, placedBoard) {
  if (!boardBefore || !Array.isArray(placedCells) || !placedBoard) return { column: 0, height: 0 };
  const h = heightsOf(boardBefore);
  const byColumn = new Map();
  for (const cell of placedCells) {
    if (!cell || cell.col < 1 || cell.col > 6) continue;
    if (!byColumn.has(cell.col)) byColumn.set(cell.col, []);
    byColumn.get(cell.col).push(cell);
  }
  const landed = [];
  for (const [column, cells] of byColumn) {
    cells.sort((a, b) => a.dy - b.dy);
    for (let i = 0; i < cells.length; i++) landed.push({
      column, height: h[column] + i + 1, index: (h[column] + i + 1) * 8 + column,
    });
  }
  const clearGroups = findGroups(placedBoard, 4);
  for (const group of clearGroups) {
    const member = new Set(group.cells);
    for (const cell of landed) if (member.has(cell.index)) {
      return { column: cell.column, height: cell.height };
    }
  }
  return { column: 0, height: 0 };
}

function placementTriggersAtCell(boardBefore, placedCells, placedBoard, targetColumn, targetHeight) {
  if (!boardBefore || !Array.isArray(placedCells) || !placedBoard
      || !(targetColumn >= 1 && targetColumn <= 6) || !(targetHeight >= 1 && targetHeight <= 19)) return false;
  const h = heightsOf(boardBefore);
  const byColumn = new Map();
  for (const cell of placedCells) {
    if (!cell || cell.col < 1 || cell.col > 6) continue;
    if (!byColumn.has(cell.col)) byColumn.set(cell.col, []);
    byColumn.get(cell.col).push(cell);
  }
  let targetWasPlaced = false;
  for (const [column, cells] of byColumn) {
    cells.sort((a, b) => a.dy - b.dy);
    for (let i = 0; i < cells.length; i++) {
      const landedHeight = h[column] + i + 1;
      if (column === targetColumn && landedHeight === targetHeight) targetWasPlaced = true;
    }
  }
  if (!targetWasPlaced) return false;
  const targetIndex = targetHeight * 8 + targetColumn;
  if (placedBoard[targetIndex] < 2 || placedBoard[targetIndex] > 6) return false;
  const clearGroups = findGroups(placedBoard, 4);
  return clearGroups.some(group => group.cells.includes(targetIndex));
}

function idealBuildQuickScore(board) {
  const groups = findGroups(board, 2);
  let pairGroups = 0;
  let tripleGroups = 0;
  let supportedGroups = 0;
  for (const g of groups) {
    if (g.cells.length === 2) pairGroups++;
    else if (g.cells.length === 3) tripleGroups++;
    let supported = false;
    for (const cell of g.cells) {
      const y = cell >> 3;
      if (y > 1 && board[cell - 8] !== 0) { supported = true; break; }
    }
    if (supported && g.cells.length >= 2) supportedGroups++;
  }
  const h = heightsOf(board);
  let total = 0, maxH = 0;
  for (let x = 1; x <= 6; x++) { total += h[x]; maxH = Math.max(maxH, h[x]); }
  // Cheap pre-rank only. The final short-list is always judged by the
  // same full evaluator used by the actual AI planner.
  return tripleGroups * 150 + pairGroups * 34 + supportedGroups * 42
    - total * 8 - maxH * 12 - Math.max(h[3], h[4]) * 20;
}

function betterIdealForecast(candidate, current) {
  if (!current) return true;
  if (candidate.chains !== current.chains) return candidate.chains > current.chains;
  if (!!candidate.ignitionReady !== !!current.ignitionReady) return !!candidate.ignitionReady;
  const aFall = Math.max(0, Number(candidate.fallRows) || 0);
  const bFall = Math.max(0, Number(current.fallRows) || 0);
  if (aFall !== bFall) return aFall < bFall;
  const aDistance = Math.max(0, Number(candidate.fallDistance) || 0);
  const bDistance = Math.max(0, Number(current.fallDistance) || 0);
  if (aDistance !== bDistance) return aDistance < bDistance;
  if (candidate.value !== current.value) return candidate.value > current.value;
  return candidate.depth < current.depth;
}

function buildIdealFinalBuildBoard(seedBoard, queue, chainTable, fever) {
  if (!seedBoard || seedBoard.length < 160) return null;
  const seed = seedBoard.slice();
  const oldWork = WORK_LEFT;
  const oldDeadline = WALL_DEADLINE;
  const oldCache = EVAL_CACHE;
  const started = Date.now();
  let best = {
    board: seed,
    chains: 0,
    value: 0,
    depth: 0,
    ignitionReady: false,
    ignitionChains: 0,
    fallRows: 0, fallDistance: 0, maxFallRows: 0, fallStages: 0,
    triggerColumn: 0, triggerHeight: 0, simulationSteps: [],
    complete: false,
  };
  let exploredDepth = 0;
  let stoppedByBudget = false;

  try {
    // A separate bounded observational budget keeps the forecast from
    // changing the actual move search or exhausting its decision budget.
    WORK_LEFT = IDEAL_BUILD_FORECAST_WORK;
    WALL_DEADLINE = Date.now() + IDEAL_BUILD_FORECAST_TIME_MS;
    EVAL_CACHE = new Map();

    if (isDead(seed)) {
      return { ...best, exploredDepth, additionalPieces: 0, complete: true, kind: 'idealized-future-piece-search' };
    }
    best.value = idealBuildQuickScore(seed);
    const pieces = makeIdealForecastPieceVariants(queue, seed);
    const seedEval = evalBoardFull(seed, chainTable, !!fever, false);
    best.chains = Math.max(0, Number(seedEval.pot) || 0);
    best.value = Number(seedEval.value) || best.value;
    best.fallRows = Math.max(0, Number(seedEval.potFallRows) || 0);
    best.fallDistance = Math.max(0, Number(seedEval.potFallDistance) || 0);
    best.maxFallRows = Math.max(0, Number(seedEval.potMaxFallRows) || 0);
    best.fallStages = Math.max(0, Number(seedEval.potFallStages) || 0);
    best.triggerColumn = Math.max(0, Number(seedEval.potTriggerColumn) || 0);
    best.triggerHeight = Math.max(0, Number(seedEval.potTriggerHeight) || 0);
    best.simulationSteps = Array.isArray(seedEval.potSimulationSteps) ? seedEval.potSimulationSteps : [];
    if (!pieces.length) {
      const detailEval = evalBoardFull(seed, chainTable, !!fever, true);
      best.fallRows = Math.max(0, Number(detailEval.potFallRows) || 0);
      best.fallDistance = Math.max(0, Number(detailEval.potFallDistance) || 0);
      best.maxFallRows = Math.max(0, Number(detailEval.potMaxFallRows) || 0);
      best.fallStages = Math.max(0, Number(detailEval.potFallStages) || 0);
      best.triggerColumn = Math.max(0, Number(detailEval.potTriggerColumn) || 0);
      best.triggerHeight = Math.max(0, Number(detailEval.potTriggerHeight) || 0);
      best.simulationSteps = Array.isArray(detailEval.potSimulationSteps) ? detailEval.potSimulationSteps : [];
      return { ...best, additionalPieces: 0, exploredDepth: 0, complete: true,
        kind: 'idealized-future-piece-search', assumption: 'no usable queue piece shape was available' };
    }
    let beam = [{ board: seed, eval: seedEval, rank: seedEval.value + seedEval.pot * 1100, depth: 0 }];

    for (let depth = 1; depth <= IDEAL_BUILD_FORECAST_MAX_DEPTH; depth++) {
      if (WORK_LEFT <= 0 || Date.now() > WALL_DEADLINE) { stoppedByBudget = true; break; }
      const nextByBoard = new Map();
      const ignitionCandidates = [];
      let aborted = false;

      for (const state of beam) {
        for (const piece of pieces) {
          for (const pl of placements(state.board, piece)) {
            if (WORK_LEFT < COST_EXPANSION || Date.now() > WALL_DEADLINE) {
              aborted = true;
              break;
            }
            WORK_LEFT -= COST_EXPANSION;
            const immediateGroups = findGroups(pl.placed, 4);
            if (immediateGroups.length) {
              const resolved = resolve(pl.placed, chainTable, 4, 0, false, true);
              if (resolved.chains > 0 && !isDead(resolved.board)) {
                const quick = idealBuildQuickScore(pl.placed);
                const ignitionInfo = placedTriggerInfo(state.board, pl.cells, pl.placed);
                ignitionCandidates.push({
                  board: pl.placed,
                  chains: resolved.chains,
                  value: quick + resolved.chains * 100000,
                  depth,
                  ignitionReady: true,
                  ignitionChains: resolved.chains,
                  fallRows: Math.max(0, Number(resolved.fallRows) || 0),
                  fallDistance: Math.max(0, Number(resolved.fallDistance) || 0),
                  maxFallRows: Math.max(0, Number(resolved.maxFallRows) || 0),
                  fallStages: Math.max(0, Number(resolved.fallStages) || 0),
                  triggerColumn: ignitionInfo.column,
                  triggerHeight: ignitionInfo.height,
                  simulationSteps: [],
                  complete: false,
                });
              }
              continue;
            }
            if (isDead(pl.placed)) continue;
            const sig = boardSig(pl.placed);
            const quick = idealBuildQuickScore(pl.placed);
            const prev = nextByBoard.get(sig);
            if (!prev || quick > prev.quick) {
              nextByBoard.set(sig, { board: pl.placed, quick, depth });
            }
          }
          if (aborted) break;
        }
        if (aborted) break;
      }

      for (const candidate of ignitionCandidates) {
        if (betterIdealForecast(candidate, best)) best = candidate;
      }

      let candidates = Array.from(nextByBoard.values());
      candidates.sort((a, b) => b.quick - a.quick);
      candidates = candidates.slice(0, IDEAL_BUILD_FORECAST_CANDIDATES);
      const scored = [];
      for (const candidate of candidates) {
        if (WORK_LEFT < COST_EVAL + 120 || Date.now() > WALL_DEADLINE) {
          aborted = true;
          break;
        }
        const ev = evalBoardFull(candidate.board, chainTable, !!fever, false);
        const chains = Math.max(0, Number(ev.pot) || 0);
        const value = Number(ev.value) || candidate.quick;
        const result = {
          board: candidate.board,
          chains,
          value,
          depth,
          ignitionReady: false,
          ignitionChains: 0,
          fallRows: Math.max(0, Number(ev.potFallRows) || 0),
          fallDistance: Math.max(0, Number(ev.potFallDistance) || 0),
          maxFallRows: Math.max(0, Number(ev.potMaxFallRows) || 0),
          fallStages: Math.max(0, Number(ev.potFallStages) || 0),
          triggerColumn: Math.max(0, Number(ev.potTriggerColumn) || 0),
          triggerHeight: Math.max(0, Number(ev.potTriggerHeight) || 0),
          simulationSteps: Array.isArray(ev.potSimulationSteps) ? ev.potSimulationSteps : [],
          complete: false,
        };
        if (betterIdealForecast(result, best)) best = result;
        scored.push({
          board: candidate.board,
          eval: ev,
          depth,
          rank: value + chains * 1100 - (Number(ev.potFallRows) || 0) * (fever ? 40 : 8),
        });
      }
      scored.sort((a, b) => b.rank - a.rank);
      beam = scored.slice(0, IDEAL_BUILD_FORECAST_BEAM);
      exploredDepth = depth;
      if (!beam.length || aborted) {
        stoppedByBudget = aborted;
        break;
      }
      if (Date.now() > WALL_DEADLINE || WORK_LEFT <= 0) {
        stoppedByBudget = true;
        break;
      }
    }

    // Generate the per-stage diagnostic for only the selected target. The
    // beam itself uses aggregate-only simulations to avoid repeated arrays.
    if (best.ignitionReady && best.board) {
      const detail = resolve(best.board, chainTable, 4, 0, true, true);
      best.chains = detail.chains;
      best.ignitionChains = detail.chains;
      best.fallRows = detail.fallRows;
      best.fallDistance = detail.fallDistance;
      best.maxFallRows = detail.maxFallRows;
      best.fallStages = detail.fallStages;
      best.simulationSteps = detail.steps;
    } else if (best.board) {
      const detailEval = evalBoardFull(best.board, chainTable, !!fever, true);
      best.fallRows = Math.max(0, Number(detailEval.potFallRows) || 0);
      best.fallDistance = Math.max(0, Number(detailEval.potFallDistance) || 0);
      best.maxFallRows = Math.max(0, Number(detailEval.potMaxFallRows) || 0);
      best.fallStages = Math.max(0, Number(detailEval.potFallStages) || 0);
      best.triggerColumn = Math.max(0, Number(detailEval.potTriggerColumn) || 0);
      best.triggerHeight = Math.max(0, Number(detailEval.potTriggerHeight) || 0);
      best.simulationSteps = Array.isArray(detailEval.potSimulationSteps) ? detailEval.potSimulationSteps : [];
    }
    return {
      ...best,
      additionalPieces: best.depth,
      exploredDepth,
      complete: !stoppedByBudget && exploredDepth >= IDEAL_BUILD_FORECAST_MAX_DEPTH,
      kind: 'idealized-future-piece-search',
      assumption: 'future piece shapes are sampled from visible queue patterns and colours are optimistically selected',
      workUsed: IDEAL_BUILD_FORECAST_WORK - Math.max(0, WORK_LEFT),
      elapsedMs: Date.now() - started,
    };
  } catch (_) {
    return {
      ...best,
      additionalPieces: best.depth,
      exploredDepth,
      complete: false,
      kind: 'idealized-future-piece-search',
      assumption: 'future piece shapes are sampled from visible queue patterns and colours are optimistically selected',
      error: 'forecast-search-aborted',
    };
  } finally {
    WORK_LEFT = oldWork;
    WALL_DEADLINE = oldDeadline;
    EVAL_CACHE = oldCache;
  }
}

// Choose one externally stable strategy label from the same selected plan.
// Keep the existing action field (normal/harass/emergency) as a lower-level
// execution hint; strategy/status describe the AI's strategic intent.
function classifyThoughtStrategy(st, selected, selectedRes, selectedChains, harassment, check, engineDead, rate) {
  const hasFire = selectedChains > 0;
  const resourcesSpent = Math.max(0, Number(selected && selected.resourcesSpent) || 0);
  const gaugeBefore = Math.max(0, Math.floor(Number(st && st.gauge) || 0));
  const gaugeWarning = Math.max(0, Math.floor(Number(st && st.oppWarn) || 0));
  const gaugeSteps = hasFire && selectedRes
    ? gaugeGainWhileWarning(selectedRes, rate, gaugeWarning) : 0;
  const gaugeAfter = Math.min(7, gaugeBefore + gaugeSteps);
  const feverEntryMode = !!(st && !st.fever && (st.feverReentryMode || gaugeBefore >= 7));
  const feverEntryReached = feverEntryMode && gaugeAfter >= 7;
  const tags = [];
  const addTag = tag => { if (!tags.includes(tag)) tags.push(tag); };

  if (check && check.isCheckmate) {
    addTag('checkmate');
    return { strategy: 'checkmate', reason: '消去可能な4個以上の色ぷよがなく、盤面上のお邪魔ぷよが60個以上ある。', tags, gaugeSteps, gaugeAfter, feverEntryReached };
  }
  if (engineDead) {
    addTag('game_over');
    return { strategy: 'game_over', reason: '現在の盤面はエンジンの窒息判定に該当している。', tags, gaugeSteps, gaugeAfter, feverEntryReached };
  }

  // Generic tactical tags can coexist: e.g. a sabotage fire may also dig
  // landed ojama or progress the Fever gauge. `strategy` remains one primary
  // label so dialogue systems can switch on a single stable value.
  if (hasFire) addTag('triggerchain');
  if (st && st.interceptMode && !st.interceptReleaseMode) addTag('stack');
  if (st && st.interceptReleaseMode && hasFire && resourcesSpent > 0) addTag('triggerstack');
  if (feverEntryMode) addTag('feverin');
  if (harassment) addTag('sabotage');
  if (st && st.defensiveFireMode && hasFire) addTag('defend');
  if (st && st.opponentChainActive && hasFire) addTag('counter');
  if (selectedRes && selectedRes.allClear) addTag('allclear');
  if (selectedRes && Number(selectedRes.erasedOjama) > 0) addTag('dig');
  if (st && st.fever && !hasFire) addTag('feverbuild');
  if (st && st.absorbIncomingSafe && Number(st.absorbIncomingAmount) > 0 && !hasFire) addTag('absorb');

  let strategy = 'build';
  let reason = '探索結果では、発火を急がず盤面の連鎖構築を優先する。';
  if (tags.includes('triggerstack')) {
    strategy = 'triggerstack';
    reason = '相手の連鎖終盤に合わせ、温存していた連鎖資源を解放して反撃する。';
  } else if (tags.includes('stack')) {
    strategy = 'stack';
    reason = '相手のフィーバー後の返却攻撃に備え、カウンター用の連鎖資源を温存する。';
  } else if (tags.includes('sabotage')) {
    strategy = 'sabotage';
    reason = '相手の発火直前ではないと予測され、本線を大きく損なわない妨害が有効と評価された。';
  } else if (tags.includes('feverin')) {
    strategy = 'feverin';
    reason = feverEntryReached
      ? '選択した消去でフィーバーゲージが7に到達する見込み。'
      : '被弾警告を利用してフィーバーゲージを進め、フィーバーインを狙う。';
  } else if (tags.includes('defend')) {
    strategy = 'defend';
    reason = '安全に受けられない被弾が見込まれるため、消去による緊急防御を優先する。';
  } else if (tags.includes('counter')) {
    strategy = 'counter';
    reason = '相手の進行中の連鎖に対し、攻撃の相殺・反撃を優先する。';
  } else if (tags.includes('allclear')) {
    strategy = 'allclear';
    reason = '全消しを成立させる手を選択した。';
  } else if (tags.includes('dig')) {
    strategy = 'dig';
    reason = '着地済みのお邪魔ぷよを消去し、盤面を掘り進める手を選択した。';
  } else if (tags.includes('triggerchain')) {
    strategy = 'triggerchain';
    reason = `選択した手で${selectedChains}連鎖を発火する。`;
  } else if (tags.includes('feverbuild')) {
    strategy = 'feverbuild';
    reason = 'フィーバー盤面の成功条件を満たす連鎖を構築・延長する。';
  } else if (tags.includes('absorb')) {
    strategy = 'absorb';
    reason = '現在の盤面なら被弾を安全に受けられるため、攻撃を急がず構築を続ける。';
  }
  return { strategy, reason, tags, gaugeSteps, gaugeAfter, feverEntryReached };
}

function firepowerSnapshot(board, st, selectedRes, rate) {
  const safeRate = Math.max(1, Math.floor(Number(rate) || 0));
  const chainTable = st && st.chainTable ? st.chainTable
    : decodeBonus(st && st.fever ? st.bonusF : st.bonusN, !!(st && st.fever));
  const incoming = Math.max(0,
    Math.floor(Number(st && st.oppWarn) || 0),
    Math.floor(Number(st && st.layer1) || 0));
  let current = { chains: 0, score: 0, allClear: false };
  if (board) current = resolve(board, chainTable, 4, 0, false, false);
  const raw = current.chains > 0 ? Math.max(0, Math.floor((Number(current.score) || 0) / safeRate)) : 0;
  const currentOffset = Math.min(raw, incoming);
  const plannedScore = selectedRes && Number(selectedRes.chains) > 0
    ? Math.max(0, Math.floor(Number(selectedRes.score) || 0)) : 0;
  const plannedChains = selectedRes && Number(selectedRes.chains) > 0
    ? Math.max(0, Math.floor(Number(selectedRes.chains) || 0)) : 0;
  const plannedRaw = plannedChains > 0 ? Math.floor(plannedScore / safeRate) : 0;
  const plannedOffset = Math.min(plannedRaw, incoming);
  return {
    rate: safeRate,
    incomingOffsetAvailable: incoming,
    currentChains: Math.max(0, Number(current.chains) || 0),
    currentScore: Math.max(0, Number(current.score) || 0),
    currentFirepower: raw,
    currentOffset: currentOffset,
    currentNetAttack: Math.max(0, raw - currentOffset),
    currentAllClear: !!current.allClear,
    plannedChains,
    plannedScore,
    plannedFirepower: plannedRaw,
    plannedOffset,
    plannedNetAttack: Math.max(0, plannedRaw - plannedOffset),
  };
}

function buildThoughtSnapshot(st, selected, lineState, rate, idealForecast, visibleQueuePieces) {
  const board = st && st.board;
  const check = checkmateStatus(board);
  const engineDead = !!(board && isDead(board));
  const selectedBoard = lineState && lineState.board
    ? lineState.board : (selected && selected.board ? selected.board : board);
  const targetBuildBoard = idealForecast && idealForecast.board
    ? idealForecast.board : selectedBoard;
  const targetBuildChains = idealForecast && Number.isFinite(Number(idealForecast.chains))
    ? Math.max(0, Math.floor(Number(idealForecast.chains))) : null;
  const targetShapeEval = targetBuildBoard ? boardEfficiencyStats(targetBuildBoard) : null;
  const fireRate = rateAt(parseInts(st && st.rates), st && st.elapsed || 0);
  if (st && !st._currentFireSnapshot) {
    st._currentFireSnapshot = firepowerSnapshot(board, st, null, fireRate);
  }
  let targetSimulation = null;
  if (idealForecast && Array.isArray(idealForecast.simulationSteps) && idealForecast.simulationSteps.length) {
    targetSimulation = {
      available: true,
      chains: Math.max(0, Number(idealForecast.ignitionChains || idealForecast.chains) || 0),
      triggerColumn: Math.max(0, Number(idealForecast.triggerColumn) || 0),
      triggerHeight: Math.max(0, Number(idealForecast.triggerHeight) || 0),
      fallRows: Math.max(0, Number(idealForecast.fallRows) || 0),
      fallDistance: Math.max(0, Number(idealForecast.fallDistance) || 0),
      maxFallRows: Math.max(0, Number(idealForecast.maxFallRows) || 0),
      fallStages: Math.max(0, Number(idealForecast.fallStages) || 0),
      steps: idealForecast.simulationSteps,
    };
  }
  const selectedRes = selected && selected.res ? selected.res : null;
  const selectedChains = selectedRes ? Math.max(0, Number(selectedRes.chains) || 0)
    : Math.max(0, Number(selected && selected.chains) || 0);
  const plannedFireStats = firepowerSnapshot(null, st, selectedRes, fireRate);
  const currentFireStats = st && st._currentFireSnapshot ? st._currentFireSnapshot
    : firepowerSnapshot(board, st, null, fireRate);
  const generated = selectedRes && selectedRes.chains > 0
    ? Math.floor((Number(selectedRes.score) || 0) / Math.max(1, Number(rate) || 1)) : 0;
  const harassment = selectedRes && selectedRes.chains > 0
    ? opponentEarlyHarassment(st, pendingOjama(generated, st && st.oppWarn), selectedRes,
        st && st.chainTable)
    : null;
  const action = st && st.defensiveFireMode && selectedChains > 0
    ? 'emergency'
    : harassment ? 'harass' : 'normal';
  const classified = classifyThoughtStrategy(
    st, selected, selectedRes, selectedChains, harassment, check, engineDead, rate);
  const strategy = classified.strategy;
  const reason = classified.reason;

  const potentialChains = Math.max(0, Math.floor(Number(lineState && lineState.pot != null
    ? lineState.pot : (selected && selected.pot)) || 0));
  const plannedFireChains = Math.max(0, Math.floor(Number(lineState && lineState.predictedFireChains) || 0));
  const visibleQueuePotential = Math.max(potentialChains, plannedFireChains);
  const ownPotential = targetBuildChains == null ? visibleQueuePotential : targetBuildChains;
  const ignitionTurnRaw = lineState && lineState.ignitionTurn != null
    && Number.isFinite(Number(lineState.ignitionTurn))
    ? Number(lineState.ignitionTurn) : null;
  const opponentChains = Math.max(0, Math.floor(Number(
    st && st.oppEval && st.oppEval.queueFireChains
      ? st.oppEval.queueFireChains
      : (st && st.oppChainMax)
  ) || 0));
  const opponentFireTurn = st && st.oppEval && Number(st.oppEval.queueFireDepth) > 0
    ? Math.floor(Number(st.oppEval.queueFireDepth)) : null;
  const lifeStatus = check.isCheckmate ? 'checkmate' : (engineDead ? 'game_over' : 'alive');
  const thought = {
    schema: 'puyo-ai-thought-v1',
    version: 'v14g-GPT',
    // status/strategy are the stable strategy labels requested for character
    // dialogue. lifeStatus separately preserves the old alive/game-over flag.
    status: strategy,
    strategy,
    strategyTags: classified.tags,
    strategyReason: reason,
    lifeStatus,
    isCheckmate: !!check.isCheckmate,
    checkmate: !!check.isCheckmate,
    engineDead,
    checkmateReason: check.reason,
    action,
    reason,
    // targetBoard is the idealised final construction board: a pre-ignition
    // target reached by continuing beyond the visible queue with hypothetical
    // future pieces. The old visible-queue horizon is retained separately.
    targetBoard: targetBuildBoard ? serializeBoard1P(targetBuildBoard) : '',
    targetBoardFormat: '1p-160',
    targetBoardWidth: 8,
    targetBoardHeight: 20,
    targetBoardRowOrder: 'bottom-up',
    targetBoardLength: targetBuildBoard ? 160 : 0,
    targetBoardLegend: { empty: 0, wallOrFloor: 1, colorPuyos: [2, 3, 4, 5, 6], ojama: 7 },
    targetBoardStage: 'ideal-final-build',
    targetBoardForecastKind: idealForecast && idealForecast.kind || 'visible-queue-fallback',
    targetBoardAdditionalPieces: Math.max(0, Number(idealForecast && idealForecast.additionalPieces) || 0),
    targetBoardSearchDepth: Math.max(0, Number(idealForecast && idealForecast.exploredDepth) || 0),
    targetBoardForecastComplete: !!(idealForecast && idealForecast.complete),
    targetBoardIgnitionReady: !!(idealForecast && idealForecast.ignitionReady),
    targetBoardIgnitionChains: Math.max(0, Number(idealForecast && idealForecast.ignitionChains) || 0),
    targetBoardForecastAssumption: idealForecast && idealForecast.assumption || 'forecast unavailable; using visible-queue line',
    targetBoardForecastWorkUsed: Math.max(0, Number(idealForecast && idealForecast.workUsed) || 0),
    targetBoardForecastElapsedMs: Math.max(0, Number(idealForecast && idealForecast.elapsedMs) || 0),
    // v14c: exact chain-resolution fall simulation for the target structure.
    chainSimulation: targetSimulation || { available: false, chains: 0, triggerColumn: 0,
      triggerHeight: 0, fallRows: 0, fallDistance: 0, maxFallRows: 0, fallStages: 0, steps: [] },
    targetFallRows: Math.max(0, Number(targetSimulation && targetSimulation.fallRows != null
      ? targetSimulation.fallRows : (idealForecast && idealForecast.fallRows)) || 0),
    targetFallDistance: Math.max(0, Number(targetSimulation && targetSimulation.fallDistance != null
      ? targetSimulation.fallDistance : (idealForecast && idealForecast.fallDistance)) || 0),
    targetMaxFallRows: Math.max(0, Number(targetSimulation && targetSimulation.maxFallRows != null
      ? targetSimulation.maxFallRows : (idealForecast && idealForecast.maxFallRows)) || 0),
    targetFallStages: Math.max(0, Number(targetSimulation && targetSimulation.fallStages != null
      ? targetSimulation.fallStages : (idealForecast && idealForecast.fallStages)) || 0),
    targetIgnitionHeight: Math.max(0, Number(targetSimulation && targetSimulation.triggerHeight != null
      ? targetSimulation.triggerHeight : (idealForecast && idealForecast.triggerHeight)) || 0),
    targetLoosePuyos: Math.max(0, Number(targetShapeEval && targetShapeEval.loosePuyos) || 0),
    targetSideImbalance: Math.max(0, Number(targetShapeEval && targetShapeEval.sideImbalance) || 0),
    targetHeightSpread: Math.max(0, Number(targetShapeEval && targetShapeEval.heightSpread) || 0),
    targetFlatness: Math.max(0, Number(targetShapeEval && targetShapeEval.flatness) || 0),
    targetWastePuyos: Math.max(0, Number(targetShapeEval && targetShapeEval.wastePuyos) || 0),
    targetTurnbackScore: Math.max(0, Number(targetShapeEval && targetShapeEval.turnbackScore) || 0),
    targetUpperBuildScore: Number(targetShapeEval && targetShapeEval.upperBuildScore) || 0,
    targetUpperCoverage: Math.max(0, Number(targetShapeEval && targetShapeEval.upperCoverage) || 0),
    targetUpperConcentration: Math.max(0, Number(targetShapeEval && targetShapeEval.upperConcentration) || 0),
    targetUpperTurnbackPotential: Math.max(0, Number(targetShapeEval && targetShapeEval.upperTurnbackPotential) || 0),
    targetGTRFoundationProgress: Math.max(0, Number(targetShapeEval && targetShapeEval.gtrFoundationProgress) || 0),
    targetGTRBuildPhase: String(targetShapeEval && targetShapeEval.gtrBuildPhase || 'none'),
    targetUpperSupportedGroups: Math.max(0, Number(targetShapeEval && targetShapeEval.upperSupportedGroups) || 0),
    targetUpperDeepestLayer: Math.max(0, Number(targetShapeEval && targetShapeEval.upperDeepestLayer) || 0),
    targetUpperPartialSeeds: Math.max(0, Number(targetShapeEval && targetShapeEval.upperPartialSeeds) || 0),
    targetUpperVerifiedChains: Math.max(0, Number(targetShapeEval && targetShapeEval.upperVerifiedChains) || 0),
    targetUpperVerifiedExtraChains: Math.max(0, Number(targetShapeEval && targetShapeEval.upperVerifiedExtraChains) || 0),
    currentFireRate: currentFireStats.rate,
    currentBoardFireChains: currentFireStats.currentChains,
    currentBoardFireScore: currentFireStats.currentScore,
    currentBoardFirepower: currentFireStats.currentFirepower,
    firepowerIfFiredNow: currentFireStats.currentFirepower,
    currentBoardFireOffset: currentFireStats.currentOffset,
    currentBoardNetAttack: currentFireStats.currentNetAttack,
    netAttackIfFiredNow: currentFireStats.currentNetAttack,
    currentBoardFireAllClear: currentFireStats.currentAllClear,
    plannedMoveFireChains: plannedFireStats.plannedChains,
    plannedMoveFireScore: plannedFireStats.plannedScore,
    plannedMoveFirepower: plannedFireStats.plannedFirepower,
    plannedMoveFireOffset: plannedFireStats.plannedOffset,
    plannedMoveNetAttack: plannedFireStats.plannedNetAttack,
    firepowerIncomingOffsetAvailable: currentFireStats.incomingOffsetAvailable,
    visibleQueueBoard: selectedBoard ? serializeBoard1P(selectedBoard) : '',
    visibleQueueBoardLength: selectedBoard ? 160 : 0,
    visibleQueuePieces: Math.max(0, Number(visibleQueuePieces) || 0),
    visibleQueueTargetChains: visibleQueuePotential,
    targetChains: ownPotential,
    expectedChains: ownPotential,
    plannedFireChains,
    ignitionTurn: ignitionTurnRaw,
    opponentChains,
    opponentFireTurn,
    opponentFireImminent: opponentFireImminent(st),
    harassmentSuppressed: opponentFireImminent(st),
    opponentPotential: Math.max(0, Math.floor(Number(st && st.oppEval && st.oppEval.pot) || 0)),
    opponentChainNow: Math.max(0, Math.floor(Number(st && st.oppChainNow) || 0)),
    opponentChainMax: Math.max(0, Math.floor(Number(st && st.oppChainMax) || 0)),
    landedOjama: check.landedOjama,
    clearableGroups: check.clearableGroups,
    plannedMove: selected && Number.isFinite(Number(selected.x != null ? selected.x : selected.px))
      ? { x: Number(selected.x != null ? selected.x : selected.px), d: Number(selected.d) || 0 }
      : null,
    immediateFireChains: selectedChains,
    incomingOjama: Math.max(0, Math.floor(Number(st && st.absorbIncomingAmount) || 0)),
    feverGaugeBefore: Math.max(0, Math.floor(Number(st && st.gauge) || 0)),
    feverGaugeGainPredicted: classified.gaugeSteps,
    feverGaugeAfterPredicted: classified.gaugeAfter,
    feverEntryMode: !!(st && st.feverReentryMode),
    feverEntryReachedByMove: !!classified.feverEntryReached,
    counterStockpileMode: !!(st && st.interceptMode),
    counterStockpileReleaseMode: !!(st && st.interceptReleaseMode),
    counterStockpileResourcesSpent: Math.max(0, Number(selected && selected.resourcesSpent) || 0),
    opponentLiveChain: !!(st && st.opponentChainActive),
    selectedAllClear: !!(selectedRes && selectedRes.allClear),
    selectedErasedOjama: Math.max(0, Number(selectedRes && selectedRes.erasedOjama) || 0),
  };
  return thought;
}

function planFromState(st) {
  const chainTable = decodeBonus(st.fever ? st.bonusF : st.bonusN, st.fever);
  st.chainTable = chainTable;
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
  const oppBonusRaw = st.oppFever
    ? (st.oppBonusF || st.bonusF) : (st.oppBonusN || st.bonusN);
  const oppChainTable = decodeBonus(oppBonusRaw, !!st.oppFever);
  st.oppChainTable = oppChainTable;
  st._earlyHarassCache = new Map();
  const opponentChainSnapshot = st.gameMode === 'vs'
    ? updateOpponentChainSnapshot(st, oppChainTable, rate)
    : { active: false, board: null, queue: [], forecast: null, justStarted: false };
  st.opponentChainActive = !!opponentChainSnapshot.active;
  st.opponentChainForecast = opponentChainSnapshot.forecast;
  if (st.opponentChainActive) {
    if (opponentChainSnapshot.board) st.oppBoard = opponentChainSnapshot.board.slice();
    st.oppQueue = cloneOpponentQueue(opponentChainSnapshot.queue);
    st.oppEval = st.oppBoard
      ? evalOpponentDuringChain(st.oppBoard, oppChainTable, opponentChainSnapshot.forecast)
      : null;
  } else {
    // Idle state: retain the established future-fire search over the current
    // opponent board and its visible current/next/next-next queue.
    st.oppEval = st.oppBoard ? oppEvalCached(st.oppBoard, oppChainTable, st.oppQueue, rate) : null;
  }
  setOpponentFireForecast(st.oppEval, rate, st.forecastKey);
  // The live-chain forecast is the current attack. Do not also count the
  // opponent's next Fever seed until this chain has ended.
  st.oppReturnForecast = st.opponentChainActive
    ? { valid: false, seed: st.oppSeed, pending: 0, firstChains: 0, firstPower: 0,
        firstAllClear: false, nextSeed: 0, secondChains: 0, secondPower: 0,
        returnAfterSeeds: 99, extended: false }
    : predictOpponentFeverReturn(st, oppChainTable, rate, st.rateProj);
  // Keep the longest return-horizon estimate while the opponent remains on
  // the same seed. An extension can temporarily make the raw estimate jump
  // down to 1-2; the held maximum avoids mode flicker. A seed-level change
  // starts a fresh horizon, as requested.
  const battleMemory = updateOpponentReturnHorizon(
    st.forecastKey, st.oppSeed, st.oppFever, st.oppReturnForecast);
  if (st.oppReturnForecast && st.oppReturnForecast.valid) {
    st.oppReturnForecast.rawReturnAfterSeeds = st.oppReturnForecast.returnAfterSeeds;
    st.oppReturnForecast.returnAfterSeeds = battleMemory.maxReturnAfterSeeds;
    st.oppReturnForecast.returnAfterSeedsHeld = battleMemory.maxReturnAfterSeeds;
    st.oppReturnForecast.horizonHeld = battleMemory.maxReturnAfterSeeds
      > st.oppReturnForecast.rawReturnAfterSeeds;
  }
  // Predict how much opponent fire remains after their own queued warning
  // (our MYWARN plus their Fever keep) is cancelled. This is the actual
  // amount that can return to us, not the raw score-derived attack.
  const rawOpponentFire = st.opponentChainActive && st.opponentChainForecast
    ? Math.max(0, Number(st.opponentChainForecast.firepower) || 0)
    : Math.max(
      st.oppEval ? Math.max(0, Number(st.oppEval.queueFirePower) || 0) : 0,
      st.oppReturnForecast && st.oppReturnForecast.valid
        ? Math.max(0, Number(st.oppReturnForecast.firstPower) || 0) : 0);
  st.opponentNetFirepower = netOpponentFirepower(st, rawOpponentFire);
  const returnLatch = updateOpponentReturnLatch(st.forecastKey, st, rawOpponentFire);
  st.opponentReturnPending = !!returnLatch.opponentReturnPending;
  st.opponentReturnArrived = !!returnLatch.arrived;
  st.counterReturnEligible = !!returnLatch.counterReturnEligible;
  st.ownFireForecast = getBattleForecast(st.forecastKey);

  // Visible warning and physical drop are distinct signals. Small batches
  // are allowed to land when a real post-drop simulation leaves the field
  // safe; an active opponent chain is included in that same calculation.
  const activeChainIncoming = st.opponentChainActive ? st.opponentNetFirepower : 0;
  st.absorbIncomingAmount = Math.max(
    0, Math.floor(Math.max(Number(st.oppWarn) || 0, incoming, activeChainIncoming)));
  st.absorbIncomingSafe = !st.fever && st.absorbIncomingAmount > 0
    && safelyAbsorbIncoming(st.board, st.absorbIncomingAmount);

  // After Fever ends, only pressure that cannot be safely absorbed justifies
  // rushing gauge progress. A safely receivable 5-18 warning is not a reason
  // to enter Fever at a weak timing.
  st.feverReentryMode = shouldUseFeverReentryMode(st);
  st.defensiveFireMode = !st.fever && st.absorbIncomingAmount > 0
    && !st.absorbIncomingSafe;
  // Release the counter-stockpile only when BOTH conditions are true:
  // (1) the opponent's actually observed live chain has <= 3 stages left;
  // (2) the net incoming return attack is latched as pending. Merely seeing
  // OPPCHAINMAX near its end, or merely predicting a future return, is not
  // enough on its own. Safely absorbable attacks still leave the stockpile held.
  st.interceptReleaseMode = shouldReleaseInterceptStockpile(st, incoming);
  st.interceptMode = shouldUseInterceptMode(
    st, st.oppReturnForecast, incoming, st.ownFireForecast);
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
  const learningContextKey = makeLearningContextKey(st, queue[0]);
  const parentLearningField = fieldOf(st.board);
  for (const pl of placements(st.board, queue[0])) {
    const res = resolve(pl.placed, chainTable, 4);
    const ctx = st.fever
      ? feverRootValue(res, st, rate, incoming, chainTable, isBigPuyoPiece(queue[0]))
      : normalRootValue(res, st, rate, incoming, chainTable);
    const ownGenerated = res.chains > 0 ? Math.floor(res.score / rate) : 0;
    const forecastRawFire = st.opponentChainActive && st.opponentChainForecast
      ? Math.max(0, Number(st.opponentChainForecast.firepower) || 0)
      : Math.max(
        st.oppEval ? Math.max(0, Number(st.oppEval.queueFirePower) || 0) : 0,
        st.oppReturnForecast && st.oppReturnForecast.valid
          ? Math.max(0, Number(st.oppReturnForecast.firstPower) || 0) : 0);
    const forecastFire = netOpponentFirepower(st, forecastRawFire);

    const forecastResidual = pendingOjama(forecastFire, ownGenerated);
    const forecastBoard = forecastResidual > 0 ? dropOjama(ctx.board, forecastResidual) : ctx.board;
    const forecastField = fieldOf(forecastBoard);
    const forecastDead = isDead(forecastBoard);
    // Predicted attacks are uncertain: never hard-NG a move solely for them.
    // Penalise only projected lethal/crowded outcomes; safe small hits can be
    // absorbed so the AI does not waste a chain countering every forecast.
    const forecastRiskBase = forecastDead ? 18000
      : (forecastField.crowded || forecastField.avgH >= 9 ? 6500
        : (forecastField.avgH >= 8 || forecastField.spawnH >= 10 ? 1800 : 0));
    const forecastUrgency = st.opponentChainActive ? 1
      : (st.oppEval && st.oppEval.queueFireDepth > 0
        ? 1 / Math.max(1, st.oppEval.queueFireDepth) : 0);
    const forecastRisk = Math.round(forecastRiskBase * forecastUrgency);
    const ev = evalBoardFull(ctx.board, chainTable, st.fever);
    const rootDead = isDead(ctx.board);
    const receivedNow = ctx.receivedAmount != null ? ctx.receivedAmount
      : pendingOjama(incoming, ownGenerated);
    const opponentFinisher = res.chains > 0
      && opponentWouldDieFromAttack(st, ownGenerated);
    const interceptPenalty = st.interceptMode
      ? interceptSpendPenalty(st.board, res, opponentFinisher) : 0;
    const storedBefore = st.interceptReleaseMode ? stockpileValue(st.board) : 0;
    const storedAfter = st.interceptReleaseMode ? stockpileValue(res.board) : 0;
    const resourcesSpent = Math.max(0, storedBefore - storedAfter);
    const releaseFireBonus = st.interceptReleaseMode && res.chains > 0
      ? 2500 + Math.min(150, ownGenerated) * 18 + Math.min(1800, resourcesSpent) * 0.8
      : 0;
    const learnedRule = getLearnedMoveRule(learningContextKey, pl.px, pl.d);
    const learnedPenalty = learnedRule ? Math.max(0, Number(learnedRule.penalty) || 0) : 0;
    const learnedForbidden = !!(learnedRule && learnedRule.level === 'hard');
    const placedTrigger = res.chains > 0 ? placedTriggerInfo(st.board, pl.cells, pl.placed) : { column: 0, height: 0 };
    const learning = {
      contextKey: learningContextKey,
      fever: st.fever ? 1 : 0,
      incoming: Number(st.absorbIncomingAmount) || incoming,
      incomingSafe: st.absorbIncomingSafe ? 1 : 0,
      defensiveFireMode: st.defensiveFireMode ? 1 : 0,
      interceptMode: st.interceptMode ? 1 : 0,
      interceptReleaseMode: st.interceptReleaseMode ? 1 : 0,
      returnPending: st.opponentReturnPending ? 1 : 0,
      postPotential: ev.pot,
      postPotErased: ev.potErased || 0,
      postRemainTail: ev.remainTail || 0,
      postChi: ev.chi || 0,
      postVc: ev.vc || 0,
      postVcErased: ev.vcErased || 0,
      postGtr: ev.gtr || 0,
      postBadShape: ev.badShape || 0,
      postSpawnH: ev.spawnH || 0,
      postAvgH: ev.avgH || 0,
      postMaxH: ev.maxH || 0,
      preSpawnH: parentLearningField.spawnH || 0,
      preAvgH: parentLearningField.avgH || 0,
      preMaxH: parentLearningField.maxH || 0,
      torn: Number(pl.torn) || 0,
      erasedOjama: Number(res.erasedOjama) || 0,
      allClear: res.allClear ? 1 : 0,
      learnedRuleLevel: learnedRule ? learnedRule.level : '',
      learnedRulePenalty: learnedPenalty,
    };
    roots.push({
      px: pl.px, d: pl.d, res,
      triggerColumn: placedTrigger.column,
      triggerHeight: placedTrigger.height,
      _placedCells: res.chains > 0 ? pl.cells : null,
      _placedBoard: res.chains > 0 ? pl.placed : null,
      acc: ctx.value - tornPenalty(pl) - learnedPenalty + releaseFireBonus,
      board: ctx.board,
      dead: rootDead,
      hardNG: rootDead,
      ng: rootDead ? 1 : 0,
      ngReason: rootDead ? (receivedNow > 0 ? 'receive-would-choke' : 'placement-would-choke') : '',
      receivedAmount: receivedNow,
      key: pl.px + ',' + pl.d,
      rank: ctx.value - tornPenalty(pl) + ev.value - forecastRisk - learnedPenalty
        + (st.interceptMode ? stockpileValue(ctx.board) : 0) - interceptPenalty
        + releaseFireBonus,
      learning,
      learnedRule: learnedRule || null,
      learnedPenalty,
      learnedForbidden,
      stockpile: st.interceptMode ? stockpileValue(ctx.board) : 0,
      interceptPenalty,
      releaseFireBonus,
      resourcesSpent,
      forecastFirepower: forecastFire, forecastResidual, forecastRisk,
      vc: ev.vc,
      pot: ev.pot,
      spawnH: ev.spawnH,
      turnbackScore: Number(ev.gtr) || 0,
      upperBuildScore: Number(ev.upperBuildScore) || 0,
      upperCoverage: Number(ev.upperCoverage) || 0,
      upperSupportedGroups: Number(ev.upperSupportedGroups) || 0,
      upperDeepestLayer: Number(ev.upperDeepestLayer) || 0,
      upperPartialSeeds: Number(ev.upperPartialSeeds) || 0,
      gtrBuildPhase: String(ev.gtrBuildPhase || 'none'),
      // Fever fire is terminal (Hakuho 2026-12-11): once the seed
      // chain fires, the real board is replaced by the next seed, so
      // evaluating lines beyond the fire only invents moves that
      // block the firing point. Static eval of the post-fire board
      // stays; expansion beyond it does not.
      terminal: !!(st.fever && res.chains > 0 && (res.chains >= st.req || res.allClear)), // v12: every successful seed fire ends this line
    });
  }
  // v14g: keep the chosen foldback state available to both the fire
  // commitment and the construction-phase controller. The phase is computed
  // once from the current board; no extra chain search is required.
  const gtrCommitInfo = {};
  const gtrCommitScore = (!st.fever && !st.opponentChainActive && !st.interceptMode
    && !st.defensiveFireMode && incoming <= 0)
    ? gtrScore(st.board, gtrCommitInfo) : 0;
  gtrCommitInfo.score = gtrCommitScore;
  const rootUpperBuild = gtrCommitScore >= 500
    ? gtrUpperBuildProfile(st.board, heightsOf(st.board), null, gtrCommitScore, gtrCommitInfo) : null;
  const rootGtrBuildPhase = gtrBuildPhase(gtrCommitInfo, rootUpperBuild, !!st.fever);
  const gtrCommitmentActive = gtrCommitScore >= 120
    && !gtrCommitInfo.shapeBroken && !gtrCommitInfo.triggerBlocked
    && !dangerOf(st.board, false).dangerous;
  let gtrOffPlanFiresSuppressed = 0;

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

  // Opening turnback commitment: while the board is still low and spacious,
  // if at least one legal non-firing root makes measurable progress toward a
  // validated GTR/reverse-GTR template, keep only roots tied for the best
  // turnback progress. This makes the opening actually start a foldback,
  // rather than merely hoping the soft evaluation bonus wins. If no current
  // tsumo can progress any template (common with unusual special pieces), the
  // restriction is skipped and the regular search remains fully flexible.
  const gtrRouteControl = !st.fever && !st.opponentChainActive
    && !st.interceptMode && !st.defensiveFireMode && incoming <= 0
    && gtrCommitScore >= 100 && !gtrCommitInfo.shapeBroken;
  const openingTurnbackBias = !st.fever && !st.opponentChainActive
    && !st.interceptMode && !st.defensiveFireMode && incoming <= 0
    && isOpeningTurnbackPhase(parentLearningField, false, gtrCommitInfo);
  const secondLayerTurnbackBias = gtrRouteControl && rootGtrBuildPhase === 'turnback'
    && gtrCommitInfo.completeCore;
  let openingTurnbackExcluded = 0;
  let secondLayerTurnbackExcluded = 0;
  if (openingTurnbackBias) {
    const baseTurnback = gtrCommitScore;
    let bestTurnback = baseTurnback;
    for (const r of roots) {
      if (r.dead || r.hardNG || r.res.chains > 0) continue;
      if (r.turnbackScore > bestTurnback) bestTurnback = r.turnbackScore;
    }
    const tolerance = Math.max(0, TUNE.openingTurnbackTolerance != null ? TUNE.openingTurnbackTolerance : 65);
    if (bestTurnback > baseTurnback + 1) {
      for (const r of roots) {
        if (r.dead || r.hardNG || r.res.chains > 0) continue;
        if (r.turnbackScore + tolerance < bestTurnback) {
          r.openingTurnbackExcluded = true;
          openingTurnbackExcluded++;
        }
      }
    }
  }
  if (secondLayerTurnbackBias) {
    const rootUpperRank = (Number(rootUpperBuild && rootUpperBuild.score) || 0)
      + (Number(rootUpperBuild && rootUpperBuild.coverage) || 0) * 70
      + (Number(rootUpperBuild && rootUpperBuild.supportedUpperGroups) || 0) * 45
      + (Number(rootUpperBuild && rootUpperBuild.partialUpperSeeds) || 0) * 20;
    let bestUpperRank = rootUpperRank;
    for (const r of roots) {
      if (r.dead || r.hardNG || r.res.chains > 0) continue;
      const rank = (Number(r.upperBuildScore) || 0) + (Number(r.upperCoverage) || 0) * 70
        + (Number(r.upperSupportedGroups) || 0) * 45 + (Number(r.upperPartialSeeds) || 0) * 20;
      r.upperTurnbackRank = rank;
      if (rank > bestUpperRank) bestUpperRank = rank;
    }
    // Require a meaningful improvement before filtering. Keep a broad margin
    // so the second puyo of a pair can still be placed for flatness/connection.
    const minGain = Math.max(0, TUNE.turnbackMinimumGain != null ? TUNE.turnbackMinimumGain : 60);
    const tolerance = Math.max(0, TUNE.turnbackProgressTolerance != null ? TUNE.turnbackProgressTolerance : 125);
    if (bestUpperRank > rootUpperRank + minGain) {
      for (const r of roots) {
        if (r.dead || r.hardNG || r.res.chains > 0) continue;
        const rank = Number.isFinite(r.upperTurnbackRank) ? r.upperTurnbackRank : 0;
        if (rank + tolerance < bestUpperRank) {
          r.openingTurnbackExcluded = true;
          secondLayerTurnbackExcluded++;
        }
      }
    }
  }

  // v12i NG evaluation point: safe-to-absorb pressure still counts as a quiet
  // position. A weak fire is not exempt just because the opponent is tall or
  // has a generic threat flag; only a simulated top-out or a small,
  // mainline-preserving side-fire that actually disrupts the forecast bypasses this filter. All-clears, real ojama digs, survival
  // relief and unabsorbable incoming pressure retain their separate handling.
  const ngContext = !st.fever && !st.feverReentryMode && !st.defensiveFireMode
    && (incoming <= 0 || st.absorbIncomingSafe) && !st.interceptReleaseMode
    && !dangerOf(st.board, false).dangerous;
  if (ngContext) {
    const safeBuildExists = roots.some(r => {
      if (r.res.chains !== 0 || r.dead || r.hardNG) return false;
      const f = fieldOf(r.board);
      return !f.crowded && f.avgH <= 8 && r.pot >= 8;
    });
    if (safeBuildExists) {
      for (const r of roots) {
        if (r.hardNG) continue; // preserve the independent receive/death NG reason
        const generated = r.res.chains > 0 ? Math.floor((Number(r.res.score) || 0) / rate) : 0;
        const opponentFinisher = r.res.chains > 0
          && opponentWouldDieFromAttack(st, generated);
        const netAttackSent = pendingOjama(generated, st.oppWarn);
        const meaningfulHarassment = !!opponentEarlyHarassment(st, netAttackSent, r.res, chainTable);
        if (r.res.chains > 0 && r.res.chains < 10 && !r.res.allClear
            && r.res.erasedOjama === 0 && !opponentFinisher && !meaningfulHarassment) {
          r.ng = 1;
          r.ngReason = 'safe-build-available';
        } else {
          r.ng = 0;
          r.ngReason = '';
        }
      }
    }
  }
  // Unabsorbable incoming pressure: if there is at least one safe immediate
  // clear, prefer it to a non-firing build. Safely absorbable warnings do not
  // activate this override; they leave the normal build/stockpile discipline on.
  let defensiveFireNG = 0;
  let defensiveFireAvailable = false;
  if (st.defensiveFireMode) {
    defensiveFireAvailable = roots.some(r => r && r.res && r.res.chains > 0
      && !r.dead && !r.hardNG);
    if (defensiveFireAvailable) {
      for (const r of roots) {
        if (!r || !r.res || r.res.chains > 0 || r.dead || r.hardNG) continue;
        r.ng = 1;
        r.ngReason = 'incoming-pressure-clear-available';
        defensiveFireNG++;
      }
    }
  }

  // v12: if a live one-move seed success exists, reject failed firing
  // points while leaving non-firing build moves available.
  if (st.fever) applyFeverSuccessFireNG(roots, st.req);

  // Counter-stockpile hold: if at least one safe non-firing placement exists,
  // reject voluntary fires outright. Real digs, all-clears, emergency relief,
  // and candidates proven to top out the opponent remain available.
  let interceptHoldNG = 0;
  let interceptHoldAvailable = false;
  if (st.interceptMode && !st.interceptReleaseMode && !st.defensiveFireMode) {
    interceptHoldAvailable = roots.some(r => r && r.res && r.res.chains === 0
      && !r.dead && !r.hardNG && viableInterceptHold(r.board));
    if (interceptHoldAvailable) {
      for (const r of roots) {
        if (!r || !r.res || r.res.chains <= 0 || r.hardNG) continue;
        const generated = Math.floor((Number(r.res.score) || 0) / rate);
        const opponentFinisher = opponentWouldDieFromAttack(st, generated);
        const exempt = r.res.allClear || r.res.erasedOjama > 0 || opponentFinisher
          || interceptEmergencyFire(st.board, r.res);
        if (exempt) continue;
        r.ng = 1;
        r.ngReason = 'intercept-hold-stockpile';
        interceptHoldNG++;
      }
    }
  }
  // A GTR commitment is useful only when a safe, non-firing continuation
  // remains available. During a build, off-target fires are held back; after
  // the foundation is complete, only a move that places the actual trigger
  // cell into a real four-group is considered the intended mainline fire.
  // Emergency digs, all-clears, proven kills and valid early harassment keep
  // their established exemptions.
  if (gtrCommitmentActive) {
    const safeGtrBuildExists = roots.some(r => r && r.res && r.res.chains === 0
      && !r.dead && !r.hardNG && !r.ng && !r.openingTurnbackExcluded && !r.learnedForbidden);
    if (safeGtrBuildExists) {
      const targetReady = !!gtrCommitInfo.triggerReady;
      const targetColumn = Math.max(0, Number(gtrCommitInfo.triggerColumn) || 0);
      const targetHeight = Math.max(0, Number(gtrCommitInfo.triggerHeight) || 0);
      for (const r of roots) {
        if (!r || !r.res || r.res.chains <= 0 || r.hardNG) continue;
        const aligned = targetReady && placementTriggersAtCell(
          st.board, r._placedCells || [], r._placedBoard || null, targetColumn, targetHeight);
        // Root records retain their exact placed shape/board only for this
        // commitment check, then release the references before beam search.
        const generated = Math.floor((Number(r.res.score) || 0) / rate);
        const opponentFinisher = opponentWouldDieFromAttack(st, generated);
        const meaningfulHarassment = st.gameMode === 'vs'
          ? !!opponentEarlyHarassment(st, pendingOjama(generated, st.oppWarn), r.res, chainTable) : false;
        const exempt = aligned || r.res.allClear || r.res.erasedOjama > 0
          || opponentFinisher || meaningfulHarassment || interceptEmergencyFire(st.board, r.res);
        if (exempt) continue;
        r.ng = 1;
        r.ngReason = 'gtr-ignition-commitment';
        gtrOffPlanFiresSuppressed++;
      }
    }
  }
  // Release temporary placed-board references before the beam keeps root records.
  for (const r of roots) { delete r._placedCells; delete r._placedBoard; }
  const allRoots = roots.slice();
  const allowedRoots = roots.filter(r => !r.ng && !r.hardNG && !r.learnedForbidden
    && !r.openingTurnbackExcluded);
  const nonHardRoots = roots.filter(r => !r.hardNG);
  let ngFallbackMode = 'none';
  let selectedRoots;
  if (allowedRoots.length) {
    selectedRoots = allowedRoots;
  } else if (nonHardRoots.length) {
    // If every candidate is conditionally filtered, override the learned
    // action ban rather than manufacture a loss. The least-penalised safe
    // alternative remains selectable and the debug line reports the override.
    selectedRoots = nonHardRoots;
    ngFallbackMode = roots.some(r => r.learnedForbidden) ? 'learned-forbidden-override' : 'release-soft-ng';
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
  const bestLineByRoot = new Map();
  for (const r of roots) {
    const line = {
      board: r.board, pot: r.pot, rank: r.rank,
      predictedFireChains: r.res && r.res.chains > 0 ? r.res.chains : 0,
      ignitionTurn: r.res && r.res.chains > 0 ? 1 : null,
    };
    if (r.dead) { deadRoots.add(r.key); bestByRoot.set(r.key, DEATH_VALUE); }
    else bestByRoot.set(r.key, r.rank);
    bestLineByRoot.set(r.key, line);
  }
  let lastDepthBest = new Map();
  let lastDepthLineByRoot = new Map();
  // Safely absorbable warning batches remain quiet for fire discipline,
  // even when the physical drop is larger than the old heuristic cap.
  const quiet = !st.fever && !st.defensiveFireMode
    && (incoming === 0 || st.absorbIncomingSafe
      || incoming <= Math.min(12, absorbCap(st.board)));

  // Beam search over the remaining queue.
  let beam = roots.map(r => ({
    board: r.board, acc: r.acc, rootKey: r.key, vc: r.vc, pot: r.pot,
    spawnH: r.spawnH, terminal: r.terminal,
    feverIdle: st.fever && st.req >= 15 && r.res.chains === 0 ? 1 : 0,
    predictedFireChains: r.res && r.res.chains > 0 ? r.res.chains : 0,
    ignitionTurn: r.res && r.res.chains > 0 ? 1 : null,
  }));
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
          nextMap.set(sig, {
            board: s.board, acc: s.acc, rootKey: s.rootKey, vc: s.vc,
            pot: s.pot, spawnH: s.spawnH, terminal: true,
            feverIdle: s.feverIdle || 0, rank: s.rank,
            predictedFireChains: s.predictedFireChains || 0,
            ignitionTurn: s.ignitionTurn == null ? null : s.ignitionTurn,
          });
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
        // The engine's death check follows chain resolution (and any actual
        // incoming batch, which is already materialised on the root board).
        // A hypothetical future move that leaves row 12 occupied is dead now;
        // it must not receive a positive rank before the next beam depth.
        if (isDead(res.board)) continue;
        const priorIdle = s.feverIdle || 0;
        const feverIdle = st.fever && st.req >= 15
          ? (res.chains > 0 ? 0 : priorIdle + 1) : 0;
        const beamFinisher = res.chains > 0
          && opponentWouldDieFromAttack(st, Math.floor((Number(res.score) || 0) / rate));
        let fireValue = fireGeneric(res, rate, st.fever, st.req, s.pot, quiet, s.spawnH, depth, st.oppEval, s.board, priorIdle, isBigPuyoPiece(piece), st.interceptReleaseMode || st.feverReentryMode || st.defensiveFireMode, st.interceptMode, beamFinisher);
        if (st.interceptMode) fireValue -= interceptSpendPenalty(s.board, res, beamFinisher);
        let acc = s.acc + fireValue * discount;
        if (st.fever && st.req >= 15 && res.chains === 0) {
          acc -= feverNoFirePenalty(res.board, st.req, feverIdle) * discount;
        }
        const sig = boardSig(res.board);
        const predictedFireChains = s.predictedFireChains > 0
          ? s.predictedFireChains : (res.chains > 0 ? res.chains : 0);
        const ignitionTurn = s.ignitionTurn != null
          ? s.ignitionTurn : (res.chains > 0 ? depth + 1 : null);
        const terminal = !!(st.fever && res.chains > 0 && (res.chains >= st.req || res.allClear));
        // Idle count changes the 15-seed emergency deadline, so it is part
        // of the dedup key; otherwise a short-idle route could erase an
        // overdue route to the same board.
        const mapKey = sig + (terminal ? 'T' : '')
          + (st.fever && st.req >= 15 ? 'I' + feverIdle : '');
        const prev = nextMap.get(mapKey);
        if (!prev || acc > prev.acc) nextMap.set(mapKey, {
          board: res.board, acc, rootKey: s.rootKey, vc: 0, pot: 0,
          spawnH: 0, terminal, feverIdle, predictedFireChains, ignitionTurn,
        });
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
      s.rank = s.acc + ev.value + (st.interceptMode ? stockpileValue(s.board) : 0);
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
      if (s.rank > (bestByRoot.get(s.rootKey) || -Infinity)) {
        bestByRoot.set(s.rootKey, s.rank);
        bestLineByRoot.set(s.rootKey, s);
      }
    }
    // Snapshot this depth's per-root best: the final root choice is made
    // from the DEEPEST completed depth's snapshot, so roots are compared
    // by the value of their whole visible line at one horizon — not by
    // whichever intermediate depth happened to peak highest (that let
    // immediate root effects masquerade as line value).
    const snap = new Map();
    const snapLines = new Map();
    for (const s of beam) {
      if (s.rank != null && s.rank > (snap.get(s.rootKey) != null ? snap.get(s.rootKey) : -Infinity)) {
        snap.set(s.rootKey, s.rank);
        snapLines.set(s.rootKey, s);
      }
    }
    if (snap.size) {
      lastDepthBest = snap;
      lastDepthLineByRoot = snapLines;
    }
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
        const v = extendLine(seedOf.get(r.key), fut, chainTable, rate, st.fever, st.req, quiet, st.interceptMode, false, st.interceptReleaseMode || st.feverReentryMode || st.defensiveFireMode);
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
  const bestLineState = lastDepthLineByRoot.get(bestKey.key)
    || bestLineByRoot.get(bestKey.key)
    || { board: bestKey.board, pot: bestKey.pot, predictedFireChains: bestKey.res && bestKey.res.chains || 0,
         ignitionTurn: bestKey.res && bestKey.res.chains > 0 ? 1 : null };
  const idealForecast = buildIdealFinalBuildBoard(bestLineState.board || bestKey.board, queue, chainTable, st.fever);
  LAST_THOUGHT = buildThoughtSnapshot(st, bestKey, bestLineState, rate, idealForecast, maxDepth);
  LAST_THOUGHT.gtrBuildPhase = rootGtrBuildPhase;
  LAST_THOUGHT.gtrUpperBuild = {
    score: Math.max(0, Number(rootUpperBuild && rootUpperBuild.score) || 0),
    coverage: Math.max(0, Number(rootUpperBuild && rootUpperBuild.coverage) || 0),
    supportedGroups: Math.max(0, Number(rootUpperBuild && rootUpperBuild.supportedUpperGroups) || 0),
    deepestLayer: Math.max(0, Number(rootUpperBuild && rootUpperBuild.deepestLayer) || 0),
    partialSeeds: Math.max(0, Number(rootUpperBuild && rootUpperBuild.partialUpperSeeds) || 0),
  };
  LAST_THOUGHT.gtrIgnitionPlan = {
    active: !!gtrCommitmentActive,
    buildPhase: rootGtrBuildPhase,
    kind: String(gtrCommitInfo.kind || ''),
    side: String(gtrCommitInfo.side || ''),
    foundationScore: Math.max(0, Number(gtrCommitScore) || 0),
    triggerReady: !!gtrCommitInfo.triggerReady,
    triggerColumn: Math.max(0, Number(gtrCommitInfo.triggerColumn) || 0),
    triggerHeight: Math.max(0, Number(gtrCommitInfo.triggerHeight) || 0),
    matchedCells: Math.max(0, Number(gtrCommitInfo.matchedCells) || 0),
    shapeBroken: !!gtrCommitInfo.shapeBroken,
    triggerBlocked: !!gtrCommitInfo.triggerBlocked,
    suppressedOffPlanFires: gtrOffPlanFiresSuppressed,
  };
  LAST_THOUGHT.searchBudgetMs = PLAN_BUDGET_MS;
  LAST_THOUGHT.searchBeamWidth = BEAM_WIDTH;
  LAST_PLAN_ACTION = LAST_THOUGHT.action;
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
    lines.push(`gtrPhase=${rootGtrBuildPhase} upperGroups=${rootUpperBuild ? rootUpperBuild.supportedUpperGroups : 0} upperCoverage=${rootUpperBuild ? rootUpperBuild.coverage : 0} openingFiltered=${openingTurnbackExcluded} secondLayerFiltered=${secondLayerTurnbackExcluded}`);
    lines.push(`gtrIgnitionPlan=${gtrCommitmentActive ? 1 : 0} kind=${gtrCommitInfo.kind || 'none'} side=${gtrCommitInfo.side || 'none'} score=${Math.round(gtrCommitScore)} ready=${gtrCommitInfo.triggerReady ? 1 : 0} target=${gtrCommitInfo.triggerColumn || 0},${gtrCommitInfo.triggerHeight || 0} offPlanSuppressed=${gtrOffPlanFiresSuppressed} searchBudgetMs=${PLAN_BUDGET_MS} beamWidth=${BEAM_WIDTH}`);
    lines.push(`counterExchangeEligible=${st.counterReturnEligible ? 1 : 0} returnPending=${st.opponentReturnPending ? 1 : 0} counterProof=${returnLatch.counterProof ? 1 : 0} oppFireRaw=${Math.max(0, Math.floor(Number(rawOpponentFire) || 0))} oppFireNet=${st.opponentNetFirepower} ownCounterSurplus=${Math.max(0, Number(st.ownFireForecast && st.ownFireForecast.ownFireCounterSurplus) || 0)}`);
    const gaugeWarning0 = Math.max(0, Number(st.oppWarn) || 0);
    lines.push(`feverReentryMode=${st.feverReentryMode ? 1 : 0} gauge=${Math.max(0, Math.floor(Number(st.gauge) || 0))}/7 myWarn(outgoing)=${Math.max(0, Math.floor(Number(st.myWarn) || 0))} oppWarn(incoming)=${Math.max(0, Math.floor(Number(st.oppWarn) || 0))} gaugeWarning=${Math.max(0, Math.floor(gaugeWarning0 || 0))} gaugeNeeded=${Math.max(0, 7 - Math.max(0, Math.floor(Number(st.gauge) || 0)))}`);
    if (st.oppEval) lines.push(`opp chokeH=${st.oppEval.chokeH} avgH=${st.oppEval.avgH.toFixed(1)} pot=${st.oppEval.pot} ${st.opponentChainActive ? 'liveChain' : 'futureQueue'}=${st.oppEval.queueFireChains || 0} score=${st.oppEval.queueFireScore || 0} power=${st.oppEval.queueFirePower || 0} allClear=${st.oppEval.queueFireAllClear ? 1 : 0} in=${st.oppEval.queueFireDepth || 0} fireImminent=${opponentFireImminent(st) ? 1 : 0} harassmentAllowed=${opponentFireImminent(st) ? 0 : 1} queueNodes=${st.oppEval.queueNodes || 0} threat=${st.oppEval.threat ? 1 : 0} dying=${st.oppEval.dying ? 1 : 0}`);
    if (st.opponentChainActive) {
      const f = st.opponentChainForecast || {};
      lines.push(`oppChainSnapshot=active now=${st.oppChainNow || 0}/${st.oppChainMax || 0} predicted=${f.chains || 0} resolved=${f.resolvedChains || 0} score=${f.score || 0} power=${f.firepower || 0} source=${f.source || 'none'} frozen=${st.oppBoard ? 1 : 0}`);
    }
    lines.push(`defensiveFireMode=${st.defensiveFireMode ? 1 : 0} absorbSafe=${st.absorbIncomingSafe ? 1 : 0} absorbAmount=${st.absorbIncomingAmount || 0} defensiveFireAvailable=${defensiveFireAvailable ? 1 : 0} defensiveFireRootsRejected=${defensiveFireNG}`);
    lines.push(`oppReturnPending=${st.opponentReturnPending ? 1 : 0} returnResolved=${st.ownFireForecast && st.ownFireForecast.opponentReturnResolved ? 1 : 0} returnArrived=${st.opponentReturnArrived ? 1 : 0} oppRawFire=${rawOpponentFire || 0} oppNetFire=${st.opponentNetFirepower || 0} opponentPending=${opponentPendingOjama(st)}`);
    if (st.oppReturnForecast && st.oppReturnForecast.valid) {
      const f = st.oppReturnForecast;
      lines.push(`oppFeverForecast=1 seed=${f.seed} predicted=${f.firstChains} firstPower=${f.firstPower} firstNet=${f.firstNetPower || 0} nextSeed=${f.nextSeed} nextPredicted=${f.secondChains} secondPower=${f.secondPower} secondNet=${f.secondNetPower || 0} secondRate=${f.projectedRate || rate} pending=${f.pending} returnRaw=${f.rawReturnAfterSeeds == null ? f.returnAfterSeeds : f.rawReturnAfterSeeds} returnHeld=${f.returnAfterSeeds} horizonHeld=${f.horizonHeld ? 1 : 0} extended=${f.extended ? 1 : 0} allClear=${f.firstAllClear ? 1 : 0}`);
    }
    if (st.gameMode === 'vs') {
      const bf = st.ownFireForecast || emptyBattleForecast();
      const lowFireSignal = bf.ownFireValid && bf.ownFirepower < 80;
      const lowStockpile = stockpileValue(st.board) < INTERCEPT_LOW_STOCKPILE;
      const stock = stockpileSummary(st.board);
      const oppRemain = opponentChainRemaining(st);
      const releaseChainGate = !!(st.opponentChainActive && isOpponentChainClosing(st));
      const releaseReturnGate = !!st.opponentReturnPending;
      lines.push(`interceptMode=${st.interceptMode ? 1 : 0} releaseMode=${st.interceptReleaseMode ? 1 : 0} releaseGate=${releaseChainGate && releaseReturnGate ? 1 : 0} chainGate=${releaseChainGate ? 1 : 0} returnGate=${releaseReturnGate ? 1 : 0} oppChain=${st.oppChainNow || 0}/${st.oppChainMax || 0} oppRemain=${oppRemain == null ? 'unknown' : oppRemain} stockpile=${stockpileValue(st.board)} readyGroups=${stock.readyGroups} readyColors=${stock.readyColors} pairGroups=${stock.pairGroups} pairColors=${stock.pairColors} lowStockpile=${lowStockpile ? 1 : 0} ownLastFire=${bf.ownFireValid ? bf.ownFirepower : 'none'} ownFireChains=${bf.ownFireChains || 0} ownFireLowSignal=${lowFireSignal ? 1 : 0} returnWindow=${st.oppReturnForecast && st.oppReturnForecast.valid && st.oppReturnForecast.returnAfterSeeds >= 2 && st.oppReturnForecast.returnAfterSeeds <= 3 ? 1 : 0} incomingStarted=${incoming > 0 ? 1 : 0}`);
    }
    const bc = bestKey.res;
    const chosenGenerated = Math.floor((Number(bc.score) || 0) / rate);
    const chosenFinisher = bc.chains > 0 && opponentWouldDieFromAttack(st, chosenGenerated);
    if (st.gameMode === 'vs') {
      lines.push(`interceptHoldFilter=${st.interceptMode ? 1 : 0} holdAvailable=${interceptHoldAvailable ? 1 : 0} fireRootsRejected=${interceptHoldNG} emergencyFire=${st.interceptMode && bc.chains > 0 && interceptEmergencyFire(st.board, bc) ? 1 : 0}`);
    }
    if (selectionFallback) lines.push(`selectionFallback=${selectionFallback}`);
    lines.push(`chosen x=${bestKey.px} d=${bestKey.d} chains=${bc.chains} score=${bc.score} finisher=${chosenFinisher ? 1 : 0} receive=${bestKey.receivedAmount || 0} NG=${bestKey.ng ? 1 : 0}:${bestKey.ngReason || 'none'} acc=${r0(bestKey.acc)} rootRank=${r0(bestKey.rank)} finalVal=${r0(bestVal)} potPost=${bestKey.pot} spawnHPost=${bestKey.spawnH} stockpile=${bestKey.stockpile || 0} spendPenalty=${bestKey.interceptPenalty || 0} releaseBonus=${bestKey.releaseFireBonus || 0} resourcesSpent=${bestKey.resourcesSpent || 0}`);
    const hardNGCount = allRoots.filter(r => r.hardNG).length;
    const softNGCount = allRoots.filter(r => r.ng && !r.hardNG).length;
    const learnedForbiddenCount = allRoots.filter(r => r.learnedForbidden).length;
    const learnedSoftCount = allRoots.filter(r => r.learnedRule && r.learnedRule.level === 'soft').length;
    lines.push(`openingGTR=${openingTurnbackBias ? 1 : 0} excluded=${openingTurnbackExcluded}`);
    lines.push(`NG filter=${ngContext ? 1 : 0} hard=${hardNGCount} soft=${softNGCount} excluded=${allRoots.length - roots.length} learnedHard=${learnedForbiddenCount} learnedSoft=${learnedSoftCount} fallback=${ngFallbackMode}`);
    if (bc.chains > 0 && !st.fever) {
      const target = Math.max(pot0, 11);
      const targetPen = !st.feverReentryMode && incoming === 0 && bc.chains < target
        ? (target - bc.chains) * 650 : 0;
      const wastePen = st.feverReentryMode ? 0 : wasteFirePenalty(bc, quiet, spawnH0, chosenFinisher, st.board, pot0);
      const gaugeSteps0 = gaugeGainWhileWarning(bc, rate, gaugeWarning0);
      const gaugeAfter0 = Math.min(7, Math.max(0, Number(st.gauge) || 0) + gaugeSteps0);
      const reentryBonus = st.feverReentryMode ? gaugeSteps0 * 9500 + (gaugeAfter0 >= 7 && Number(st.gauge) < 7 ? 16000 : 0) : 0;
      lines.push(`fire chains^2*100=${bc.chains * bc.chains * 100} targetPen=-${r0(targetPen)} wastePen=-${r0(wastePen)} gaugeSteps=${gaugeSteps0} reentryBonus=+${r0(reentryBonus)} emergencyMainline=+${r0(emergencyMainlineFireBonus(st.board, bc, chosenFinisher))} allClearAim=${r0(allClearAimValue(bc, false, null))} erasedOjama=${bc.erasedOjama}`);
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
  // Persist the firepower of the action this planner is returning. On the
  // next planning call it becomes the remembered last predicted outgoing
  // attack, so the Scratch bridge needs no separate sent-firepower input.
  if (bestKey && bestKey.res && bestKey.res.chains > 0) {
    rememberOwnPredictedFire(st.forecastKey, bestKey.res, rate, st);
  }
  const out = {
    x: bestKey.px,
    d: bestKey.d,
    value: bestVal,
    chains: bestKey.res.chains,
    score: bestKey.res.score,
    erasedOjama: bestKey.res.erasedOjama || 0,
    allClear: bestKey.res.allClear ? 1 : 0,
    learning: bestKey.learning || { contextKey: learningContextKey },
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
    // Direction is from this AI's perspective: MYWARN is our outgoing
    // attack shown on the opponent's field; OPPWARN is their incoming
    // warning shown on our field (the one that enables our Fever gauge).
    myWarn: num(args.MYWARN),
    oppWarn: num(args.OPPWARN),
    // Opponent's fever-field keep amount is accepted separately so the
    // bridge can provide both players' fever warnings without conflating
    // them with normal-field warning calculations.
    oppKeep: num(args.OPPKEEP),
    layer1: num(args.LAYER1),
    layer2: num(args.LAYER2),
    feverDrop: num(args.FEVERDROP),
    bonusN: String(args.BONUSN == null ? '' : args.BONUSN),
    bonusF: String(args.BONUSF == null ? '' : args.BONUSF),
    oppBonusN: String(args.OPPBONUSN == null ? '' : args.OPPBONUSN),
    oppBonusF: String(args.OPPBONUSF == null ? '' : args.OPPBONUSF),
    rates: String(args.RATES == null ? '' : args.RATES),
    elapsed: num(args.ELAPSED),
    oppGauge: num(args.OPPGAUGE),
    oppFever: num(args.OPPFEVER) ? 1 : 0,
    // Current opponent Fever seed requirement. Zero means this new
    // counter-preparation forecast is unavailable/disabled.
    oppSeed: Math.max(0, Math.floor(num(args.OPPSEED))),
    // Live opponent chain progress (1-based current step and predicted total).
    // Zero OPPCHAINMAX means unavailable; the AI then uses v12d's seed-horizon
    // fallback and does not invent a chain-stage estimate.
    oppChainNow: Math.max(0, Math.floor(num(args.OPPCHAINNOW))),
    oppChainMax: Math.max(0, Math.floor(num(args.OPPCHAINMAX))),
    // v12b: opponent field and its visible three-piece queue use the
    // same serialization formats as BOARD and QUEUE. They are active only
    // in two-player mode ('vs'); solo-mode behaviour remains unchanged.
    gameMode: String(args.GAMEMODE == null ? '' : args.GAMEMODE).trim().toLowerCase(),
    forecastKey: String(args.FORECASTKEY == null ? 'default' : args.FORECASTKEY),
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
  LAST_THOUGHT = buildThoughtSnapshot(st, null, { board: st.board, pot: 0, predictedFireChains: 0, ignitionTurn: null }, 1);
  LAST_PLAN_ACTION = LAST_THOUGHT.action;
  if (!st.board || !st.queue.length) return '';
  let r = null;
  try {
    r = planFromState(st);
  } catch (e) {
    WORK_LEFT = Infinity; WALL_DEADLINE = Infinity; // never leak stale budget state into later calls
    EVAL_CACHE = null;
    r = null;
  }
  if (r && LAST_THOUGHT && LAST_THOUGHT.plannedMove == null
      && Number.isFinite(Number(r.x != null ? r.x : r.px))) {
    const fallbackChains = Math.max(0, Number(r.chains != null ? r.chains : (r.res && r.res.chains)) || 0);
    const fallbackBoard = r.board || st.board;
    const fallbackTable = decodeBonus(st.fever ? st.bonusF : st.bonusN, st.fever);
    const fallbackForecast = buildIdealFinalBuildBoard(fallbackBoard, st.queue, fallbackTable, st.fever);
    LAST_THOUGHT = buildThoughtSnapshot(st, r,
      { board: fallbackBoard, pot: r.pot || 0,
        predictedFireChains: fallbackChains,
        ignitionTurn: fallbackChains > 0 ? 1 : null }, 1, fallbackForecast, st.queue.length);
    LAST_PLAN_ACTION = LAST_THOUGHT.action;
  }
  if (!r) {
    const fb = fallbackMove(st);
    if (fb) {
      LAST_DEBUG_LINES = ['fallback=outer-plan-recovery', `x=${fb.x} d=${fb.d} chains=${fb.chains || 0}`];
      const fallbackBoard = fb.board || st.board;
      const fallbackTable = decodeBonus(st.fever ? st.bonusF : st.bonusN, st.fever);
      const fallbackForecast = buildIdealFinalBuildBoard(fallbackBoard, st.queue, fallbackTable, st.fever);
      LAST_THOUGHT = buildThoughtSnapshot(st, { ...fb, board: fb.board },
        { board: fallbackBoard, pot: 0, predictedFireChains: fb.chains || 0,
          ignitionTurn: fb.chains > 0 ? 1 : null }, 1, fallbackForecast, st.queue.length);
      LAST_PLAN_ACTION = LAST_THOUGHT.action;
      appendTrainingDecision(st, fb);
      return fb.x + ',' + fb.d;
    }
    LAST_DEBUG_LINES = ['fallback=unavailable-no-legal-placement'];
    return '';
  }
  appendTrainingDecision(st, r);
  return r.x + ',' + r.d;
}

// ------------------------------------------------------- TurboWarp extension
class PuyoAIV4 {
  getInfo() {
    return {
      id: 'puyoai11',
      name: 'Puyo AI v14g-GPT',
      color1: '#2a9d8f',
      blocks: [
        {
          opcode: 'plan',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI plan board [BOARD] queue [QUEUE] fever [FEVER] gauge [GAUGE] remain [REMAIN] req [REQ] seed [SEED] keep [KEEP] mywarn [MYWARN] oppwarn [OPPWARN] oppkeep [OPPKEEP] layer1 [LAYER1] layer2 [LAYER2] feverDrop [FEVERDROP] bonusN [BONUSN] bonusF [BONUSF] oppBonusN [OPPBONUSN] oppBonusF [OPPBONUSF] rates [RATES] elapsed [ELAPSED] oppgauge [OPPGAUGE] oppfever [OPPFEVER] oppseed [OPPSEED] oppChainNow [OPPCHAINNOW] oppChainMax [OPPCHAINMAX] oppboard [OPPBOARD] oppqueue [OPPQUEUE] gamemode [GAMEMODE] forecastKey [FORECASTKEY]',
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
            FEVERDROP: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            BONUSN: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            BONUSF: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            OPPBONUSN: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            OPPBONUSF: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            RATES: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            ELAPSED: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPGAUGE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPFEVER: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPSEED: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPCHAINNOW: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPCHAINMAX: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            OPPBOARD: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            OPPQUEUE: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            GAMEMODE: { type: Scratch.ArgumentType.STRING, defaultValue: '' },
            FORECASTKEY: { type: Scratch.ArgumentType.STRING, defaultValue: 'default' },
          },
        },
        {
          opcode: 'resetopponentforecast',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI reset opponent fire forecast key [KEY]',
          arguments: { KEY: { type: Scratch.ArgumentType.STRING, defaultValue: 'default' } },
        },
        {
          opcode: 'finishmatch',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI 対戦終了 結果 [RESULT]',
          arguments: {
            RESULT: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 },
          },
        },
        {
          opcode: 'selectcharacter',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI select character [ID]',
          arguments: { ID: { type: Scratch.ArgumentType.STRING, defaultValue: 'default' } },
        },
        {
          opcode: 'currentcharacter',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI current character ID',
        },
        {
          opcode: 'characterids',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI character IDs JSON',
        },
        {
          opcode: 'characterlearningdata',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI character learning data JSON [ID]',
          arguments: { ID: { type: Scratch.ArgumentType.STRING, defaultValue: 'default' } },
        },
        {
          // v13h: observational thought/action output from the same plan run.
          opcode: 'action',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI action',
        },
        {
          opcode: 'thoughtjson',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI thought JSON',
        },
        {
          opcode: 'targetboard',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target board',
        },
        {
          // Dedicated alias for projects that render the future target board
          // using the game's existing 1P currentboard drawing logic.
          opcode: 'targetboard1p',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target board 1P format (160 cells)',
        },
        {
          opcode: 'targetchains',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target chains',
        },
        {
          opcode: 'chainsimulationjson',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target chain simulation JSON',
        },
        {
          opcode: 'targetfallrows',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target fall delay rows',
        },
        {
          opcode: 'targetfalldistance',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target total fall distance',
        },
        {
          opcode: 'targetmaxfallrows',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target max fall rows per chain',
        },
        {
          opcode: 'targetfallstages',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target chain stages with falling',
        },
        {
          opcode: 'targetignitionheight',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target ignition height',
        },
        {
          opcode: 'committedignitioncolumn',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI committed ignition column',
        },
        {
          opcode: 'committedignitionheight',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI committed ignition height',
        },
        {
          opcode: 'gtrignitionplanjson',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI GTR ignition plan JSON',
        },
        {
          opcode: 'targetloosepuyos',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target loose puyos',
        },
        {
          opcode: 'targetsideimbalance',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target side height imbalance',
        },
        {
          opcode: 'targetheightspread',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target column height spread',
        },
        {
          opcode: 'targetflatness',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target flatness (lower is flatter)',
        },
        {
          opcode: 'targetwastepuyos',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target waste puyos',
        },
        {
          opcode: 'targetturnbackscore',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target foldback score (GTR)',
        },
        {
          opcode: 'targetupperbuildscore',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target upper build score',
        },
        {
          opcode: 'targetuppercoverage',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target upper build coverage',
        },
        {
          opcode: 'targetupperconcentration',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target upper concentration (lower is more even)',
        },
        {
          opcode: 'targetupperturnback',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target upper foldback potential',
        },
        {
          opcode: 'targetgtrprogress',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target GTR foundation progress',
        },
        {
          opcode: 'gtrbuildphase',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI GTR build phase',
        },
        {
          opcode: 'targetuppersupportedgroups',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target GTR upper supported groups',
        },
        {
          opcode: 'targetupperdeepestlayer',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target GTR upper deepest layer',
        },
        {
          opcode: 'targetupperverifiedchains',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI target GTR verified upper chains',
        },
        {
          opcode: 'currentboardfirepower',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI current board firepower',
        },
        {
          opcode: 'firepowerifnow',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI firepower if fired now',
        },
        {
          opcode: 'netattackifnow',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI net attack if fired now',
        },
        {
          opcode: 'currentboardnetattack',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI current board net attack',
        },
        {
          opcode: 'currentboardfirechains',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI current board fire chains',
        },
        {
          opcode: 'plannedmovefirepower',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI planned move firepower',
        },
        {
          opcode: 'plannedmovenetattack',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI planned move net attack',
        },
        {
          opcode: 'currentfirepowerjson',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI firepower forecast JSON',
        },
        {
          opcode: 'plannedfirechains',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI planned fire chains',
        },
        {
          opcode: 'ignitionturn',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI ignition turn (0 = unknown)',
        },
        {
          opcode: 'opponentchains',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI opponent chains',
        },
        {
          opcode: 'strategy',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI strategy',
        },
        {
          opcode: 'reason',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI reason',
        },
        {
          opcode: 'ischeckmate',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI is checkmate',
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
        {
          opcode: 'learningprofile',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI learning profile JSON',
        },
        {
          opcode: 'setlearningprofile',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI set learning profile JSON [JSON]',
          arguments: { JSON: { type: Scratch.ArgumentType.STRING, defaultValue: '{}' } },
        },
        {
          opcode: 'resetlearningprofile',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI reset learning profile',
        },
        {
          opcode: 'trainfromexperience',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI learn from experience',
        },
        {
          opcode: 'learnedforbiddenmovecount',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI learned forbidden move count',
        },
        {
          opcode: 'clearlearnedforbiddenmoves',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI clear learned forbidden moves',
        },
        {
          opcode: 'exportlearningdata',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI export learning memory JSON',
        },
        {
          opcode: 'importlearningdata',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI import learning data JSON [JSON]',
          arguments: { JSON: { type: Scratch.ArgumentType.STRING, defaultValue: '{}' } },
        },
        {
          opcode: 'savelearningdata',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI save learning data to browser storage',
        },
        {
          opcode: 'loadlearningdata',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI load learning data from browser storage',
        },
        {
          opcode: 'learningstoragestatus',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI learning storage status JSON',
        },
        {
          opcode: 'learningoperationstatus',
          blockType: Scratch.BlockType.REPORTER,
          text: 'AI last learning operation status JSON',
        },
        {
          opcode: 'clearsavedlearningdata',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI clear saved learning data',
        },
        {
          opcode: 'markbestlearningprofile',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI mark current profile as best',
        },
        {
          opcode: 'restorebestlearningprofile',
          blockType: Scratch.BlockType.COMMAND,
          text: 'AI restore best learning profile',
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

  resetopponentforecast(args) {
    resetOpponentFireForecast(args && args.KEY);
  }

  finishmatch(args) {
    const result = finishTrainingMatch(args && args.RESULT);
    LAST_LEARNING_OPERATION = { operation: 'finish-match', result };
  }
  selectcharacter(args) {
    const result = activateCharacterMemory(args && args.ID);
    LAST_LEARNING_OPERATION = { operation: 'select-character', result };
  }
  currentcharacter() { return CURRENT_CHARACTER_ID; }
  characterids() { return JSON.stringify(getCharacterIds()); }
  characterlearningdata(args) { return JSON.stringify(getCharacterLearningData(args && args.ID)); }

  action() { return LAST_PLAN_ACTION || 'normal'; }
  thoughtjson() { return JSON.stringify(LAST_THOUGHT || {}); }
  targetboard() { return String(LAST_THOUGHT && LAST_THOUGHT.targetBoard || ''); }
  targetboard1p() {
    const value = String(LAST_THOUGHT && LAST_THOUGHT.targetBoard || '');
    return value.length === 160 ? value : '';
  }
  targetchains() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetChains) || 0); }
  chainsimulationjson() {
    return JSON.stringify(LAST_THOUGHT && LAST_THOUGHT.chainSimulation || { available: false, steps: [] });
  }
  targetfallrows() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetFallRows) || 0); }
  targetfalldistance() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetFallDistance) || 0); }
  targetmaxfallrows() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetMaxFallRows) || 0); }
  targetfallstages() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetFallStages) || 0); }
  targetignitionheight() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetIgnitionHeight) || 0); }
  committedignitioncolumn() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.gtrIgnitionPlan && LAST_THOUGHT.gtrIgnitionPlan.triggerColumn) || 0); }
  committedignitionheight() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.gtrIgnitionPlan && LAST_THOUGHT.gtrIgnitionPlan.triggerHeight) || 0); }
  gtrignitionplanjson() { return JSON.stringify(LAST_THOUGHT && LAST_THOUGHT.gtrIgnitionPlan || { active: false }); }
  gtrbuildphase() { return String(LAST_THOUGHT && LAST_THOUGHT.gtrBuildPhase || 'none'); }
  targetuppersupportedgroups() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetUpperSupportedGroups) || 0); }
  targetupperdeepestlayer() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetUpperDeepestLayer) || 0); }
  targetupperverifiedchains() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetUpperVerifiedChains) || 0); }
  currentboardfirepower() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.currentBoardFirepower) || 0); }
  firepowerifnow() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.firepowerIfFiredNow) || 0); }
  netattackifnow() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.netAttackIfFiredNow) || 0); }
  currentboardnetattack() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.currentBoardNetAttack) || 0); }
  currentboardfirechains() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.currentBoardFireChains) || 0); }
  plannedmovefirepower() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.plannedMoveFirepower) || 0); }
  plannedmovenetattack() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.plannedMoveNetAttack) || 0); }
  currentfirepowerjson() { return JSON.stringify({
    rate: Number(LAST_THOUGHT && LAST_THOUGHT.currentFireRate) || 0,
    currentBoardChains: Number(LAST_THOUGHT && LAST_THOUGHT.currentBoardFireChains) || 0,
    currentBoardScore: Number(LAST_THOUGHT && LAST_THOUGHT.currentBoardFireScore) || 0,
    currentBoardFirepower: Number(LAST_THOUGHT && LAST_THOUGHT.currentBoardFirepower) || 0,
    firepowerIfFiredNow: Number(LAST_THOUGHT && LAST_THOUGHT.firepowerIfFiredNow) || 0,
    currentBoardOffset: Number(LAST_THOUGHT && LAST_THOUGHT.currentBoardFireOffset) || 0,
    currentBoardNetAttack: Number(LAST_THOUGHT && LAST_THOUGHT.currentBoardNetAttack) || 0,
    netAttackIfFiredNow: Number(LAST_THOUGHT && LAST_THOUGHT.netAttackIfFiredNow) || 0,
    plannedMoveChains: Number(LAST_THOUGHT && LAST_THOUGHT.plannedMoveFireChains) || 0,
    plannedMoveFirepower: Number(LAST_THOUGHT && LAST_THOUGHT.plannedMoveFirepower) || 0,
    plannedMoveOffset: Number(LAST_THOUGHT && LAST_THOUGHT.plannedMoveFireOffset) || 0,
    plannedMoveNetAttack: Number(LAST_THOUGHT && LAST_THOUGHT.plannedMoveNetAttack) || 0,
    offsetAvailable: Number(LAST_THOUGHT && LAST_THOUGHT.firepowerIncomingOffsetAvailable) || 0,
  }); }
  targetloosepuyos() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetLoosePuyos) || 0); }
  targetsideimbalance() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetSideImbalance) || 0); }
  targetheightspread() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetHeightSpread) || 0); }
  targetflatness() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetFlatness) || 0); }
  targetwastepuyos() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetWastePuyos) || 0); }
  targetturnbackscore() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetTurnbackScore) || 0); }
  targetupperbuildscore() { return Number(LAST_THOUGHT && LAST_THOUGHT.targetUpperBuildScore) || 0; }
  targetuppercoverage() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetUpperCoverage) || 0); }
  targetupperconcentration() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetUpperConcentration) || 0); }
  targetupperturnback() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetUpperTurnbackPotential) || 0); }
  targetgtrprogress() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.targetGTRFoundationProgress) || 0); }
  plannedfirechains() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.plannedFireChains) || 0); }
  ignitionturn() {
    const value = LAST_THOUGHT && LAST_THOUGHT.ignitionTurn;
    return value == null || !Number.isFinite(Number(value)) ? 0 : Number(value);
  }
  opponentchains() { return Math.max(0, Number(LAST_THOUGHT && LAST_THOUGHT.opponentChains) || 0); }
  strategy() { return String(LAST_THOUGHT && LAST_THOUGHT.strategy || 'unknown'); }
  reason() { return String(LAST_THOUGHT && LAST_THOUGHT.reason || ''); }
  ischeckmate() { return LAST_THOUGHT && LAST_THOUGHT.isCheckmate ? 1 : 0; }

  debugline(args) {
    const n = Math.floor(Number(args.N)) - 1;
    return (n >= 0 && n < LAST_DEBUG_LINES.length) ? LAST_DEBUG_LINES[n] : '';
  }

  learningprofile() { return JSON.stringify(getLearningProfile()); }
  setlearningprofile(args) {
    const result = setLearningProfile(args && args.JSON);
    const saved = saveLearningData();
    LAST_LEARNING_OPERATION = { operation: 'set-profile', result, saved };
  }
  resetlearningprofile() {
    const profile = resetLearningProfile();
    const saved = saveLearningData();
    LAST_LEARNING_OPERATION = { operation: 'reset-profile', profile, saved };
  }
  trainfromexperience() {
    LAST_LEARNING_OPERATION = { operation: 'train-from-experience', result: learnFromExperience() };
  }
  learnedforbiddenmovecount() { return (LEARNING_MEMORY.forbiddenMoves || []).length; }
  clearlearnedforbiddenmoves() {
    LAST_LEARNING_OPERATION = { operation: 'clear-learned-forbidden-moves', result: clearLearnedForbiddenMoves() };
  }
  // Scratch can transfer the compact learned memory, but detailed experience
  // records and per-match labels are intentionally JS-only (not board-visible).
  exportlearningdata() { return exportLearningDataJSON(false); }
  importlearningdata(args) {
    LAST_LEARNING_OPERATION = importLearningDataJSON(args && args.JSON, { allowTrainingRecords: false });
  }
  savelearningdata() { LAST_LEARNING_OPERATION = saveLearningData(); }
  loadlearningdata() { LAST_LEARNING_OPERATION = loadLearningData(); }
  learningstoragestatus() { return JSON.stringify(getLearningStorageStatus()); }
  learningoperationstatus() { return JSON.stringify(LAST_LEARNING_OPERATION); }
  clearsavedlearningdata() { LAST_LEARNING_OPERATION = clearSavedLearningData(); }
  markbestlearningprofile() { LAST_LEARNING_OPERATION = setBestLearningProfile(); }
  restorebestlearningprofile() { LAST_LEARNING_OPERATION = restoreBestLearningProfile(); }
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
      console.warn('[Puyo AI v14g-GPT] Extension ID "' + PUYO_EXTENSION_ID +
        '" is already registered. Skipping duplicate registration to avoid a conflict. ' +
        'The already-loaded copy remains active; reload the project with v14g-GPT as the only Puyo AI extension to activate this version.');
    }
    return;
  }

  try {
    Scratch.extensions.register(new PuyoAIV4());
    if (host) host[PUYO_REGISTRATION_KEY] = { id: PUYO_EXTENSION_ID, version: 'v14g-GPT' };
  } catch (e) {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[Puyo AI v14g-GPT] Registration was skipped because the compatible extension ID is already in use.', e);
    }
  }
}

registerPuyoExtension();

if (typeof globalThis !== 'undefined') {
  try {
    globalThis.PuyoAIGPT = Object.assign(globalThis.PuyoAIGPT || {}, {
      getLastThought, getLastPlanAction, checkmateStatus, opponentFireImminent, serializeBoard1P,
      getLearningProfile, setLearningProfile, resetLearningProfile,
      setCharacterId: activateCharacterMemory, selectCharacter: activateCharacterMemory,
      getCharacterId: () => CURRENT_CHARACTER_ID, getCharacterIds, getCharacterLearningData,
      setCharacterProfile,
      learnFromExperience, getLearnedForbiddenMoves, clearLearnedForbiddenMoves,
      getLearningContextKey: (args) => { const st = stateFromArgs(args || {}); return makeLearningContextKey(st, st.queue && st.queue[0]); },
      isLearnedMoveForbidden: (contextKey, x, d) => { const rule = getLearnedMoveRule(contextKey, x, d); return !!(rule && rule.level === 'hard'); },
      exportLearningDataJSON, importLearningDataJSON, saveLearningData, loadLearningData,
      getLearningStorageStatus, clearSavedLearningData, setBestLearningProfile, restoreBestLearningProfile,
      getLastLearningOperation: () => LAST_LEARNING_OPERATION,
      getTrainingDataJson, finishTrainingMatch, finishMatch: finishTrainingMatch, clearTrainingData,
      exportExperienceLogJSON: getTrainingDataJson,
      importExperienceLogJSON: (json) => importLearningDataJSON(json),
      getTrainingRecordCount: (id = CURRENT_CHARACTER_ID) => String(id) === '*' ? TRAINING_LOG.length : TRAINING_LOG.filter(r => normalizeCharacterId(r.characterId || 'default') === normalizeCharacterId(id)).length,
      getAllTrainingDataJson: () => getTrainingDataJson('*'),
      getActiveMatchRecordCount: () => ACTIVE_MATCH_RECORDS.length,
    });
  } catch (_) { /* frozen host global; Scratch blocks remain available */ }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    getLastThought, getLastPlanAction, checkmateStatus, classifyThoughtStrategy, opponentFireImminent, serializeBoard1P,
    parseBoard, parseInts, parseQueue, decodeBonus, rateAt, resetOpponentFireForecast, getOpponentFireForecast,
    estimateFeverSeedScore, predictOpponentFeverReturn, updateOpponentReturnHorizon, updateOpponentReturnLatch, opponentPendingOjama, netOpponentFirepower, safelyAbsorbIncoming, opponentWouldDieFromAttack, shouldUseFeverReentryMode, shouldUseInterceptMode, updateOpponentChainSnapshot, getOpponentChainTracker, opponentChainRemaining, isOpponentChainClosing, shouldReleaseInterceptStockpile, stockpileSummary, stockpileValue, interceptEmergencyFire, viableInterceptHold, interceptSpendPenalty, getBattleForecast, rememberOwnPredictedFire, INTERCEPT_LOW_STOCKPILE,
    heightsOf, isDead, findGroups, resolve, pieceCells, applyCells,
    placements, humanReachable, keySequence, dropOjama, virtualChains, potential1, potential2, placementTriggersAtCell, tailLinkValue, gtrScore, gtrUpperBuildProfile, gtrBuildPhase, isOpeningTurnbackPhase, evalBoard, evalBoardFull, fireGeneric, firepowerSnapshot, boardEfficiencyStats,
    normalRootValue, feverRootValue, incomingAmounts, pendingOjama, netFirepowerAfterOffset, receiveOjama, gaugeGainWhileWarning, emergencyRootSafetyScore, absorbCap, wasteFirePenalty, emergencyDigFactor, emergencyMainlineFireBonus, ojamaDigBonus, feverEmergencyFireBonus, feverNoFirePenalty, feverWeakAbsorbBonus, applyFeverSuccessFireNG, isBigPuyoPiece, bigPuyoColor, parseOppBoard, evalOpponentQueue, evalOpponent, evalOpponentDuringChain, opponentEarlyHarassment, oppEvalCached, fallbackMove, fallbackRootFromCandidates, isKillFire, tornPenalty, planFromState, stateFromArgs, buildIdealFinalBuildBoard, makeIdealForecastPieceVariants,
    planFromArgs, getDebugLines, allClearAimValue, dangerOf, fieldOf, mainlineDiscF, structureValue, SHAPES, AXIS_INDEX, groupBonus, colorBonus,
    PLAN_BUDGET_MS, BEAM_WIDTH, MAX_PIECES, MAX_SOFT_ABSORB_OJAMA,
    getLearningProfile, setLearningProfile, resetLearningProfile,
    setCharacterId: activateCharacterMemory, selectCharacter: activateCharacterMemory,
    getCharacterId: () => CURRENT_CHARACTER_ID, getCharacterIds, getCharacterLearningData,
    setCharacterProfile,
    learnFromExperience, getLearnedForbiddenMoves, clearLearnedForbiddenMoves,
    getLearningContextKey: (args) => { const st = stateFromArgs(args || {}); return makeLearningContextKey(st, st.queue && st.queue[0]); },
    isLearnedMoveForbidden: (contextKey, x, d) => { const rule = getLearnedMoveRule(contextKey, x, d); return !!(rule && rule.level === 'hard'); },
    getTrainingDataJson, finishTrainingMatch, finishMatch: finishTrainingMatch, clearTrainingData,
    exportExperienceLogJSON: getTrainingDataJson,
    importExperienceLogJSON: (json) => importLearningDataJSON(json),
    getTrainingRecordCount: (id = CURRENT_CHARACTER_ID) => String(id) === '*' ? TRAINING_LOG.length : TRAINING_LOG.filter(r => normalizeCharacterId(r.characterId || 'default') === normalizeCharacterId(id)).length,
    getAllTrainingDataJson: () => getTrainingDataJson('*'),
    getActiveMatchRecordCount: () => ACTIVE_MATCH_RECORDS.length,
    exportLearningDataJSON, importLearningDataJSON, saveLearningData, loadLearningData,
    getLearningStorageStatus, clearSavedLearningData, setBestLearningProfile, restoreBestLearningProfile,
    getLastLearningOperation: () => LAST_LEARNING_OPERATION,
    importTrainingDataObject,
  };
}
})(typeof Scratch !== 'undefined' ? Scratch : undefined);
