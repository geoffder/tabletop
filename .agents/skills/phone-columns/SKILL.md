---
name: phone-columns
description: Page a game UI's phone columns and add the small player cards above the turn row. Use when setting `phoneColumns`, adding a `PlayerStrip`, or reworking a title's phone layout.
---

# Phone columns and small player cards

On a phone held upright the table's columns are **pages** one swipe apart, and a **strip** of
small player cards above the turn row turns the table to the players' column. `docs/game-ui-layout.md`
(*Columns on a phone*) owns the `phoneColumns` options; this skill is the order of work and the
bugs found as four titles adopted it. Reference titles, each on its fork branch:
Tak (`tak-phone-columns`, #418), Amazons (`amazons-phone-columns`, #419), Homeworlds
(`homeworlds-phone-columns`, #420), Ponte del Diavolo (`ponte-phone-columns`, #421).

| Title      | Bug                                                                                      | Step |
| ---------- | ---------------------------------------------------------------------------------------- | ---- |
| Tak        | strip shown on a phone held sideways: the check read only the width                      | 2    |
| Homeworlds | strip shown on a 600×540 landscape screen: the sideways query wants `max-height: 520px`  | 2    |
| Tak        | taps on the board blocked in the toggle grid's empty cells                               | 6    |
| Ponte      | a second count node stole the full card's from the score animator (found while building) | 4    |

## Steps

1. **Page the columns.** In `GameTable.svelte`:

    ```svelte
    <DefaultTableLayout phoneColumns={{ sidePeekVw: 0, paged: true, sideWidth: '90vw' }}>
    ```

    Delete any older phone override of the columns' widths (`.game-column { min-width: calc(100vw - 20px) }`,
    a 260px `.side-column` or `div:has(+ .game-column)`): it fights the pages. Done when a swipe
    from the game turns exactly one page to the side column and one back.

2. **Show the strip upright only.** One query decides it:

    ```ts
    // Below 40rem DefaultTableLayout lies its columns side by side past the screen's edge. Only
    // upright does the game column show the small player cards: held sideways, however narrow,
    // the board keeps the height.
    const uprightPhone = new MediaQuery('(width < 40rem) and (orientation: portrait)')
    ```

    ```svelte
    {#snippet gameContent()}
        {#if uprightPhone.current}
            <div class="shrink-0"><PlayerStrip onopen={showPlayers} /></div>
        {/if}
        <div class="shrink-0">{@render turnControls()}</div>
    ```

    A title's own sideways query (`max-height: 520px`, `pointer: coarse`) serves its side-column
    fold; the strip reads only `uprightPhone`. Done when the strip shows at 390×844 and is absent
    at 568×320 and 600×540.

3. **Open the players' column.** Bind the tabs and scroll the table's scroller home:

    ```ts
    let table: HTMLElement | undefined = $state()
    let sideTab: DefaultTab | undefined = $state()
    function showPlayers() {
        sideTab = 'players'
        const columns = table?.querySelector('.table-scroller')
        assertExists(columns, 'The table lays its columns out in a scroller')
        columns.scrollTo({ left: 0, behavior: 'smooth' })
    }
    ```

    with `bind:this={table}` on the title's table `div` and `bind:selectedTab={sideTab}` on
    `DefaultTabs`.

4. **Build `PlayerStrip.svelte`.** One card per player in the full cards' order
   (`session.gameState.players`), each a `<button type="button">` calling `onopen`, its
   `aria-label` `"<name>: <counts>. Show the players"` and its visible content `aria-hidden`.
    - **One row, fixed height** (about 40px). Nothing the end, a pass or a winner shows may change
      it: the title's "board stays put when the game ends" check at 390 runs with the strip in.
    - **Narrowest phones**: `container-type: inline-size` on the card and a container query
      (each card is about 145px at 320) that drops captions and closes gaps.
    - **Live values from the full cards' sources.** Both columns are mounted on a phone, so the
      strip and the full cards show at once. An animator that registers its nodes one per key
      (a score ticker's `count(playerId, tally)`, a card animator's `part()`) has the strip's node
      replace the full card's. Make the registry hold a set of nodes per key, written alike and
      animated together, or read the animator's reactive state (`colorOf`, `activeOf`) instead of
      registering a node. Plain counts from `session.gameState` need neither.
    - **Legible on both sides.** Counts sit on the ground the full cards set their counts on, and
      the side shows in a frame, tablet or figure around them. Ponte's counts traced on its red
      brick paving were hard to read; the user chose water framed in the side's brick or stone.
      Show the user both sides, playing and winner, at 390 and 320 before reporting.
    - **Turn and result**: mark the player to move and the winner as the full cards do (a rim, an
      edge line), drawn inside the card so its size never changes.

5. **Write the tests** in `tests/table.spec.ts`:
    - upright, 390×844 with touch: a full card's left edge is off screen; pressing
      `/^Alice: .*Show the players$/` brings it on screen and within 390; the Players tab is
      selected;
    - sideways, a loop over 568×320 and 600×540: `.strip` has count 0;
    - when the strip shares an animator with the full cards: their counts read the same.

6. **Let taps through the board's controls.** A row or grid of toggles laid over the board takes
   taps across its whole box unless told otherwise; `ScalingWrapper`'s overlay passes none
   through by itself. Give the container `pointer-events-none` and its children
   `pointer-events: auto`:

    ```css
    /* Only the toggles take taps: the row's gaps let them through to the board. */
    .board-toggles > :global(*) {
        pointer-events: auto;
    }
    ```

    Test it: `document.elementFromPoint` midway between two toggles is not inside the row.

7. **Record it** in the title's `docs/ui-interaction-visual-contract.md`: a *Small player cards*
   primitive (where it shows, what each card holds, how the turn and winner show, what a press
   does), a *Phone held upright* line for the pages, and a verification row naming the specs.

Done when the full suite passes, the screenshots at 390×844, 320×568 and 568×320 have been looked
at, and the PR description names each bug above as covered.
