<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import {
        capSide,
        LOT_COUNT,
        lotName,
        StructureKind,
        tileOf,
        structure,
        type Building,
        type Guild,
        type Lot,
        type StructureId
    } from '@tabletop/alien-city'
    import type { Point } from '@tabletop/common'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { boardView, CELL, LABEL_SIZE, pathOf, round } from '$lib/board/view.js'
    import {
        capLook,
        capShadowLook,
        domeLook,
        emblemLook,
        coverLook,
        FACE_LOOK,
        frameLook,
        shadowLook,
        tileLook,
        towerLook,
        towerShadowLook,
        type Emblems
    } from '$lib/board/looks.js'
    import { layTable } from './tableView.js'
    import { lotsPath, plotsPath, polygonPath, ringsPath, walkPath } from '$lib/board/marks.js'
    import { ROAD_LAYERS, streetPlan, type StreetPlan } from '$lib/board/streets.js'
    import { capOutline, towerOutline, towerTop } from '$lib/board/silhouettes.js'
    import { explain } from '$lib/board/explain.js'
    import { LOOK_URLS } from '$lib/board/lookUrls.js'
    import { LOOK_SHEET } from '$lib/board/pieceLooks.js'
    import { TILE_LOOKS, TILE_SHEET } from '$lib/board/tileLooks.js'
    import { decodeImage, isDecoded } from '$lib/board/decodedImages.svelte.js'
    import { BoardAnimator } from '$lib/animators/boardAnimator.svelte.js'
    import { lastTurn } from '$lib/history/lastTurn.js'
    import LookImage from './LookImage.svelte'

    let { fullScreenTable }: { fullScreenTable: HTMLElement | undefined } = $props()

    const session = getGameSession()
    const animator = new BoardAnimator(session)
    const uid = $props.id()
    const ORIGIN: Point = { x: 0, y: 0 }
    const pavingClip = `fresh-paving-${uid}`

    const view = $derived(boardView(session.flatBoard))
    const emblems: Emblems = $derived(session.looneyEmblems ? 'looney' : 'suits')
    const frameUrl = $derived(LOOK_URLS[frameLook(view)])
    const shadowUrl = $derived(LOOK_URLS[shadowLook(view)])
    const faceUrl = LOOK_URLS[FACE_LOOK]
    // The board on show and both sheets first, then the pictures of the other view.
    const boardUrls = $derived([frameUrl, shadowUrl, LOOK_SHEET.url, TILE_SHEET.url])
    const loadLooks: Attachment = () => {
        void Promise.all(boardUrls.map((url) => decodeImage(url))).then(() =>
            Promise.all(Object.values(LOOK_URLS).map((url) => decodeImage(url, 'low')))
        )
    }
    const boardReady = $derived(boardUrls.every(isDecoded))

    const board = $derived(session.gameState.board)
    const tiles = $derived(
        board.tiles.map((tile, index) => ({
            index,
            guild: tile.guild,
            icon: board.iconLot(index),
            corner: view.tileCorner(index)
        }))
    )
    const capped = $derived(new Map(animator.caps.map((cap) => [cap.towerId, cap])))

    // A structure shown where it would stand: the build the pointer or a touch is weighing.
    type Shown = { building: Building; ghost: boolean; depth: number }
    const shown: Shown[] = $derived(
        [
            ...animator.buildings.map((building) => ({
                building,
                ghost: false,
                depth: view.depthOf(building.lot)
            })),
            ...(session.preview
                ? [
                      {
                          building: { id: session.preview.structureId, lot: session.preview.lot },
                          ghost: true,
                          depth: view.depthOf(session.preview.lot)
                      }
                  ]
                : [])
        ].toSorted((a, b) => a.depth - b.depth)
    )

    const groundOf = (lot: Lot): Guild => board.guildOfTile(tileOf(lot))

    const recent = $derived(lastTurn(session.actions.slice(0, session.gameState.actionCount)))

    // The city as the board weighs it: with the build being weighed, if any.
    const weighed = $derived(session.preview?.board ?? board)
    const values = $derived(session.preview?.values ?? animator.values)
    const changed = $derived(
        new Map((session.preview?.changes ?? []).map((change) => [change.towerId, change]))
    )

    // The streets no build may take, paved, over the whole network as a dotted lane.
    const icons = $derived(tiles.map((tile) => tile.icon))
    const iconGuilds = $derived(new Map(tiles.map((tile) => [tile.icon, tile.guild])))
    const lockedStreets = $derived(
        session.showLockedStreets
            ? streetPlan((lot) => weighed.isLockedStreet(lot) && !animator.fresh.has(lot), icons)
            : undefined
    )
    const freshStreets = $derived(
        session.showLockedStreets && animator.fresh.size > 0
            ? streetPlan((lot) => animator.fresh.has(lot), icons)
            : undefined
    )
    const plannedStreets = $derived(
        session.showPlannedStreets ? streetPlan((lot) => weighed.isEmpty(lot)) : undefined
    )

    // The tower whose value the board explains: the one pointed at, or the tower being built.
    const explained = $derived.by(() => {
        const preview = session.preview
        if (preview && preview.kind === StructureKind.Tower) {
            return explain(preview.board, preview.structureId)
        }
        const focus = session.focusTower
        if (focus === undefined || structure(focus).kind !== StructureKind.Tower) return undefined
        return explain(board, focus)
    })

    // With the spotlight on, the lots taking no part in the explanation: all but the tower's own,
    // its customers', its walks' and the towers they lead to.
    const unlit = $derived.by(() => {
        if (!session.spotlight || !explained) return undefined
        const lit = new Set<Lot>([explained.lot, ...explained.customers])
        for (const rival of explained.rivals)
            for (const lot of [rival.lot, ...rival.walk]) lit.add(lot)
        for (const bonus of explained.bonuses) {
            for (const lot of [bonus.from, bonus.to, ...bonus.walk]) lit.add(lot)
        }
        return Array.from({ length: LOT_COUNT }, (_, lot) => lot).filter((lot) => !lit.has(lot))
    })

    // The towers the explanation leads to, whose badges show, ringed: its nearest rivals, and the
    // towers it pays a green bonus or is paid one by.
    const rivalLots = $derived(new Set(explained?.rivals.map((rival) => rival.lot)))
    const bonusLots = $derived(
        new Set(
            explained?.bonuses.map((bonus) =>
                bonus.from === explained.lot ? bonus.to : bonus.from
            )
        )
    )

    // The lots the chosen structure may take: a tower's square plot, a dome's ring over the
    // tile's own. A tower that may be capped stands in a tower's plot, its tip outlined.
    const domeChoice = $derived(session.chosen?.kind === StructureKind.Dome)
    const choiceMarks = (lots: Iterable<Lot>, picked: boolean) =>
        domeChoice
            ? ringsPath(view, lots, picked ? 0.36 : 0.34)
            : plotsPath(view, lots, picked ? 0.06 : 0.1, picked ? 0.14 : 0.12)
    const choicePlots = $derived(choiceMarks(session.legalLots, false))
    const pickedLot = $derived(session.previewLot)
    const cappableLots = $derived([...session.cappable].map((id) => board.lotOf(id)))
    const towerPlots = $derived(plotsPath(view, cappableLots, 0.05, 0.12))
    const pickedTower = $derived(
        session.focusTower !== undefined && session.cappable.has(session.focusTower)
            ? session.focusTower
            : undefined
    )
    const tips = $derived(
        cappableLots.map((lot) => polygonPath(capOutline(view), view.centre(lot))).join(' ')
    )

    // Where each tower's badge sits: by its top on the tilted table, by its lot's far right corner
    // seen from above.
    function badgeAt(lot: Lot, isCapped: boolean): Point {
        const at = view.centre(lot)
        if (view.flat) return { x: at.x + 0.3 * CELL, y: at.y - 0.3 * CELL }
        return { x: at.x + 0.3 * CELL, y: at.y - view.lift(towerTop(isCapped) * 0.5) }
    }

    function labelAt(lot: Lot, isCapped: boolean): Point {
        const at = view.centre(lot)
        if (view.flat) return { x: at.x, y: at.y - 0.62 * CELL }
        return { x: at.x, y: at.y - view.lift(towerTop(isCapped)) - 0.22 * CELL }
    }

    function onLotPointer(event: PointerEvent, lot: Lot | undefined) {
        // A tap fires enter and leave round its click; only a real pointer hovers.
        if (event.pointerType === 'touch') return
        session.hoverLot(lot)
    }

    function onTowerPointer(event: PointerEvent, tower: StructureId | undefined) {
        if (event.pointerType === 'touch') return
        session.hoverTower(tower)
    }

    let lastPointer = 'mouse'
    function notePointer(event: PointerEvent) {
        lastPointer = event.pointerType
    }

    function buildOn(lot: Lot) {
        session.hoverLot(undefined)
        void session.chooseLot(lot, lastPointer === 'touch')
    }

    function capTower(tower: StructureId) {
        session.hoverTower(undefined)
        void session.chooseTower(tower, lastPointer === 'touch')
    }

    function onKey(event: KeyboardEvent, act: () => void) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            act()
        }
    }

    // A tap on anything that cannot be chosen lets go of the lot or tower a touch picked; Undo
    // lets go from the keyboard.
    function onTapOff(event: MouseEvent) {
        if (
            event.target instanceof Element &&
            event.target.closest('[role="button"]:not([aria-disabled="true"])')
        ) {
            return
        }
        session.letGo()
    }

    function changeText(before: number | undefined, after: number): string {
        if (before === undefined) return ''
        const delta = after - before
        return delta > 0 ? `+${delta}` : `${delta}`
    }
</script>

{#snippet structureLooks(building: Building, ghost: boolean)}
    {@const piece = structure(building.id)}
    {@const cap = ghost ? undefined : capped.get(building.id)}
    {#if piece.kind === StructureKind.Tower}
        <g {@attach ghost ? undefined : animator.structure(building.id, 'shadow')}>
            <LookImage look={towerShadowLook(view)} />
        </g>
        {#if cap}
            <g {@attach animator.cap(building.id, 'shadow')}>
                <LookImage look={capShadowLook(view)} />
            </g>
        {/if}
        <g {@attach ghost ? undefined : animator.structure(building.id, 'body')}>
            <LookImage look={towerLook(piece.guild, view)} />
        </g>
        {#if cap}
            <g {@attach animator.cap(building.id, 'body')}>
                <LookImage look={capLook(capSide(cap.id), view)} />
            </g>
        {/if}
    {:else}
        <g {@attach ghost ? undefined : animator.structure(building.id, 'body')}>
            <LookImage look={domeLook(piece.guild, groundOf(building.lot), view)} />
        </g>
    {/if}
{/snippet}

<!-- A value's change beside its badge, about the badge's middle. -->
{#snippet deltaChip(before: number, after: number)}
    {@const delta = changeText(before, after)}
    <g class="delta" class:loss={after < before}>
        <rect x="6" y="-13" width={delta.length * 5.2 + 4} height="9" rx="4.5"></rect>
        {@render badgeText(delta, { x: 8 + (delta.length * 5.2) / 2, y: -8.5 }, 7, 'delta-text')}
    </g>
{/snippet}

{#snippet badgeText(text: string, at: Point, size: number, className: string)}
    <!-- Set ten times larger inside scale(0.1): small text is snapped to whole pixels on a
         phone, and centred on the alphabetic baseline, as WebKit mis-scales a central one. -->
    <text
        transform="translate({round(at.x)} {round(at.y)}) scale(0.1)"
        dy={size * 3.5}
        font-size={size * 10}
        class={className}>{text}</text
    >
{/snippet}

<div class="tap-off" role="presentation" onclick={onTapOff} onpointerdown={notePointer}>
    <svg
        class="alien-city-board"
        viewBox={view.viewBox}
        width={view.frame.width}
        height={view.frame.height}
        role="group"
        aria-label="Alien City board"
        {@attach animator.attach}
        {@attach loadLooks}
        {@attach layTable(
            () => view,
            () => fullScreenTable
        )}
    >
        {#if boardReady}
            <image
                href={shadowUrl}
                x={view.shadowBox.x}
                y={view.shadowBox.y}
                width={view.shadowBox.width}
                height={view.shadowBox.height}
                preserveAspectRatio="none"
                class="still"
            ></image>
            {#if !view.flat}
                <image
                    href={faceUrl}
                    x={view.face.x}
                    y={view.face.y}
                    width={view.face.width}
                    height={view.face.height}
                    preserveAspectRatio="none"
                    class="still"
                ></image>
            {/if}
            {#each tiles as tile (tile.index)}
                <g
                    transform="translate({round(tile.corner.x)} {round(tile.corner.y)})"
                    class="still"
                >
                    <LookImage
                        look={tileLook(tile.guild, view)}
                        sheet={TILE_SHEET}
                        looks={TILE_LOOKS}
                    />
                </g>
            {/each}
            <!-- The emblems inlaid in the tiles' glaze. -->
            {#each tiles as tile (tile.index)}
                {#if !lockedStreets?.plazas.includes(tile.icon)}
                    {@const at = view.centre(tile.icon)}
                    <g transform="translate({round(at.x)} {round(at.y)})" class="still">
                        <LookImage look={emblemLook(emblems, tile.guild, view)} />
                    </g>
                {/if}
            {/each}
            <!-- The streets lie on the tiles and their emblems, squashed with the board's plane:
                 the ghost roads, then the locked streets' shadow, kerb, surface, crown and lane
                 dashes, and the emblems' covers on their plazas, drawn unsquashed. -->
            {#if lockedStreets || plannedStreets}
                {#snippet paving(plan: StreetPlan)}
                    {#each ROAD_LAYERS as layer (layer.kind)}
                        <path
                            d={plan.areas[layer.kind]}
                            class="road-{layer.kind}"
                            transform={layer.kind === 'shadow' ? 'translate(0 1.2)' : undefined}
                        ></path>
                    {/each}
                    <path d={plan.dashes} class="road-dash"></path>
                    <g transform="scale(1 {1 / view.tilt})">
                        {#each plan.plazas as lot (lot)}
                            {@const at = view.centre(lot)}
                            {@const guild = iconGuilds.get(lot)}
                            {#if guild !== undefined}
                                <g transform="translate({round(at.x)} {round(at.y)})">
                                    <LookImage look={coverLook(emblems, guild, view)} />
                                </g>
                            {/if}
                        {/each}
                    </g>
                {/snippet}
                <g transform="scale(1 {view.tilt})" class="streets">
                    {#if plannedStreets}
                        <path d={plannedStreets.areas.surface} class="ghost-road"></path>
                        <path d={plannedStreets.dashes} class="ghost-dash"></path>
                    {/if}
                    {#if lockedStreets}
                        {@render paving(lockedStreets)}
                    {/if}
                    {#if freshStreets}
                        <!-- Laid outward from the lot just built, as far as its reach. -->
                        <clipPath id={pavingClip}>
                            <circle r="0" {@attach animator.pavingReach}></circle>
                        </clipPath>
                        <g clip-path="url(#{pavingClip})" {@attach animator.paving}>
                            {@render paving(freshStreets)}
                        </g>
                    {/if}
                </g>
            {/if}
            <image
                href={frameUrl}
                x={view.frameBox.x}
                y={view.frameBox.y}
                width={view.frameBox.width}
                height={view.frameBox.height}
                preserveAspectRatio="none"
                class="still"
                {@attach animator.drawn}
            ></image>

            {#if recent.built !== undefined}
                <path d={lotsPath(view, [recent.built], 0.05)} class="recent"></path>
            {/if}

            <!-- One shape over the unlit lots' tiles, under the marks and pieces. -->
            {#if unlit}
                <path d={lotsPath(view, unlit, 0)} class="unlit"></path>
            {/if}
            {#if explained}
                {#if explained.customers.length > 0}
                    <path d={ringsPath(view, explained.customers, 0.42)} class="customer band"
                    ></path>
                    <path d={ringsPath(view, explained.customers, 0.42)} class="customer"></path>
                {/if}
            {/if}

            <!-- Choices lie on the tiles under the pieces: a ring in each lot the chosen structure
                 may take, round each tower that may be capped. -->
            {#if session.legalLots.size > 0}
                <g class="mark" class:weighing={pickedLot !== undefined} {@attach animator.mark}>
                    <path d={choicePlots} class="choice band"></path>
                    <path d={choicePlots} class="choice plot"></path>
                    {#if pickedLot !== undefined}
                        <path d={choiceMarks([pickedLot], true)} class="picked"></path>
                    {/if}
                </g>
            {/if}
            {#if session.cappable.size > 0}
                <g class="mark" class:weighing={pickedTower !== undefined} {@attach animator.mark}>
                    <path d={towerPlots} class="choice band"></path>
                    <path d={towerPlots} class="choice plot"></path>
                    {#if pickedTower !== undefined}
                        <path
                            d={plotsPath(view, [board.lotOf(pickedTower)], 0.05, 0.12)}
                            class="picked"
                        ></path>
                    {/if}
                </g>
            {/if}

            <!-- Each walk lies on the tiles under the pieces, a step marked in each lot it crosses. -->
            {#if explained}
                {#each explained.rivals as rival (rival.lot)}
                    {@const walk = walkPath(view, explained.lot, rival.walk, rival.lot)}
                    <path d={walk} class="walk band"></path>
                    <path d={walk} class="walk rival"></path>
                    <path d={ringsPath(view, rival.walk, 0.12)} class="step rival"></path>
                {/each}
                {#each explained.bonuses as bonus (`${bonus.from}-${bonus.to}`)}
                    {@const walk = walkPath(view, bonus.from, bonus.walk, bonus.to)}
                    <path d={walk} class="walk band"></path>
                    <path d={walk} class="walk bonus"></path>
                    <path d={ringsPath(view, bonus.walk, 0.12)} class="step bonus"></path>
                {/each}
            {/if}

            {#each shown as item (item.ghost ? 'ghost' : item.building.id)}
                {@const at = view.centre(item.building.lot)}
                <g
                    transform="translate({round(at.x)} {round(at.y)})"
                    class="piece"
                    class:ghost={item.ghost}
                >
                    {@render structureLooks(item.building, item.ghost)}
                </g>
            {/each}
            {#if session.cappable.size > 0}
                <g class="mark" class:weighing={pickedTower !== undefined} {@attach animator.mark}>
                    <path d={tips} class="tip band"></path>
                    <path d={tips} class="tip"></path>
                    {#if pickedTower !== undefined}
                        <path
                            d={polygonPath(capOutline(view), view.centre(board.lotOf(pickedTower)))}
                            class="tip picked"
                        ></path>
                    {/if}
                </g>
            {/if}

            {#if session.showValues || session.preview || explained}
                {#each [...values] as [towerId, value] (towerId)}
                    {@const change = changed.get(towerId)}
                    {@const isCapped = value.cap !== undefined}
                    {@const at = badgeAt(value.lot, isCapped)}
                    {@const rival = rivalLots.has(value.lot)}
                    {@const paid = bonusLots.has(value.lot)}
                    <!-- The tower explained shows its value in its formula instead. -->
                    {#if (session.showValues || change || rival || paid) && explained?.towerId !== towerId}
                        <g transform="translate({round(at.x)} {round(at.y)})">
                            <g
                                class="badge"
                                class:white={value.cap === 'white'}
                                class:black={value.cap === 'black'}
                                class:rival
                                class:paid
                                {@attach animator.badge(towerId)}
                            >
                                <circle r="7.5"></circle>
                                {@render badgeText(`${value.points}`, ORIGIN, 9, 'badge-text')}
                                {#if change && change.before !== undefined}
                                    {@render deltaChip(change.before, change.after)}
                                {/if}
                            </g>
                        </g>
                    {/if}
                {/each}
            {/if}
            <!-- What a build just did to each tower's value, rising off its badge as it lands. -->
            {#if session.showValues}
                {#each animator.rising as change (change.towerId)}
                    {@const at = badgeAt(change.lot, values.get(change.towerId)?.cap !== undefined)}
                    {#if change.before !== undefined}
                        <g transform="translate({round(at.x)} {round(at.y)})">
                            <g {@attach animator.riser(change.towerId)}>
                                {@render deltaChip(change.before, change.after)}
                            </g>
                        </g>
                    {/if}
                {/each}
            {/if}

            {#if explained}
                {@const isCapped = weighed.capOn(explained.towerId) !== undefined}
                {@const at = labelAt(explained.lot, isCapped)}
                {@const formula = `${explained.customers.length} × ${explained.distance} = ${explained.points}`}
                {@const width = round(formula.length * 5.4 + 12)}
                <g class="formula">
                    <rect
                        x={round(at.x - width / 2)}
                        y={round(at.y - 7.5)}
                        {width}
                        height="15"
                        rx="7.5"
                    ></rect>
                    {@render badgeText(formula, at, 9, 'formula-text')}
                </g>
            {/if}

            {#if session.showCoordinates}
                {#each view.labels as label (label.key)}
                    <text
                        transform="translate({round(label.at.x)} {round(
                            label.at.y
                        )}) scale(1 {view.tilt})"
                        dy={LABEL_SIZE * 0.35}
                        class="coordinate-label">{label.text}</text
                    >
                {/each}
            {/if}

            <g class="targets">
                {#each animator.buildings as building (building.id)}
                    {#if structure(building.id).kind === StructureKind.Tower}
                        {@const at = view.centre(building.lot)}
                        {@const cappable = session.cappable.has(building.id)}
                        {@const outline = polygonPath(
                            towerOutline(view, capped.has(building.id)),
                            at
                        )}
                        {#if cappable}
                            <path
                                d={outline}
                                class="target-area clickable"
                                role="button"
                                tabindex="0"
                                aria-label="cap the tower on {lotName(building.lot)}"
                                onclick={() => capTower(building.id)}
                                onkeydown={(event) => onKey(event, () => capTower(building.id))}
                                onpointerenter={(event) => onTowerPointer(event, building.id)}
                                onpointerleave={(event) => onTowerPointer(event, undefined)}
                            ></path>
                        {:else}
                            <path
                                d={outline}
                                class="target-area"
                                role="presentation"
                                onpointerenter={(event) => onTowerPointer(event, building.id)}
                                onpointerleave={(event) => onTowerPointer(event, undefined)}
                            ></path>
                        {/if}
                    {/if}
                {/each}
                {#each session.legalLots as lot (lot)}
                    <path
                        d={pathOf(view.lotCorners(lot))}
                        class="target-area clickable"
                        role="button"
                        tabindex="0"
                        aria-label="build on {lotName(lot)}"
                        onclick={() => buildOn(lot)}
                        onkeydown={(event) => onKey(event, () => buildOn(lot))}
                        onpointerenter={(event) => onLotPointer(event, lot)}
                        onpointerleave={(event) => onLotPointer(event, undefined)}
                    ></path>
                {/each}
            </g>
        {/if}
    </svg>
</div>

<style>
    .tap-off {
        display: contents;
    }

    .alien-city-board {
        overflow: visible;
        user-select: none;
    }

    .still,
    .piece,
    .mark,
    .streets,
    .recent,
    .unlit,
    .customer,
    .walk,
    .step,
    .badge,
    .formula,
    .coordinate-label {
        pointer-events: none;
    }

    .ghost {
        opacity: 0.72;
    }

    /* Each layer is one filled shape, so the translucent ones are no darker where roads cross. */
    .streets path {
        stroke: none;
    }

    .streets .road-shadow {
        fill: #10141c;
        fill-opacity: 0.18;
    }

    .streets .road-kerb {
        fill: #e9e2d2;
    }

    .streets .road-surface {
        fill: #3a4150;
    }

    .streets .road-crown {
        fill: #4a5262;
        fill-opacity: 0.45;
    }

    .streets .road-dash,
    .streets .ghost-dash {
        fill: none;
        stroke-width: 1px;
        stroke-linecap: round;
    }

    .streets .road-dash {
        stroke: #f6e7b8;
        stroke-opacity: 0.8;
    }

    .streets .ghost-road {
        fill: #1c2230;
        fill-opacity: 0.16;
    }

    .streets .ghost-dash {
        stroke: #1c2230;
        stroke-opacity: 0.3;
    }

    .recent {
        fill: var(--ac-recent);
        fill-opacity: 0.22;
        stroke: var(--ac-recent);
        stroke-opacity: 0.9;
        stroke-width: 1.4;
    }

    .unlit {
        fill: #05070c;
        fill-opacity: 0.5;
    }

    .choice {
        fill: none;
        stroke: var(--ac-mark);
        stroke-width: 1.6;
    }

    .choice.plot {
        fill: var(--ac-mark);
        fill-opacity: 0.1;
    }

    .tip {
        fill: var(--ac-mark);
        fill-opacity: 0.12;
        stroke: var(--ac-mark);
        stroke-width: 1.2;
        stroke-linejoin: round;
    }

    .tip.band {
        fill: none;
        stroke: #000;
        stroke-opacity: 0.75;
        stroke-width: 3;
    }

    .tip.picked {
        stroke-width: 1.8;
    }

    .choice.band,
    .customer.band {
        stroke: #000;
        stroke-opacity: 0.75;
        stroke-width: 3.4;
    }

    /* The lots left to choose from step back while one is weighed. */
    .weighing .choice,
    .weighing .tip:not(.picked) {
        opacity: 0.35;
    }

    .picked {
        fill: var(--ac-mark);
        fill-opacity: 0.25;
        stroke: var(--ac-mark);
        stroke-width: 1.6;
    }

    .customer {
        fill: none;
        stroke: #ffd45e;
        stroke-width: 1.8;
    }

    .walk {
        fill: none;
        stroke-width: 2.6;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .walk.band {
        stroke: #000;
        stroke-opacity: 0.7;
        stroke-width: 4.6;
    }

    .walk.rival {
        stroke: #ff7a63;
    }

    .walk.bonus {
        stroke: #63e08a;
    }

    .step {
        stroke-width: 1.2;
    }

    .step.rival {
        fill: #ffb4a6;
        stroke: #2a0b08;
    }

    .step.bonus {
        fill: #b4f5c6;
        stroke: #0b1a10;
    }

    .badge circle {
        fill: #2b3140;
        fill-opacity: 0.88;
        stroke: #f3f4f7;
        stroke-width: 0.9;
    }

    .badge.white circle {
        fill: #f6f7fa;
        fill-opacity: 1;
        stroke: #1d2029;
    }

    .badge.black circle {
        fill: #121216;
        fill-opacity: 1;
        stroke: #f3f4f7;
    }

    .badge.rival circle {
        stroke: #ff7a63;
        stroke-width: 1.8;
    }

    .badge.paid circle {
        stroke: #63e08a;
        stroke-width: 1.8;
    }

    .badge :global(.badge-text) {
        fill: #f6f7fa;
        font-family: var(--ac-face);
        font-weight: 600;
        text-anchor: middle;
    }

    .badge.white :global(.badge-text) {
        fill: #1d2029;
    }

    .delta rect {
        fill: var(--ac-gain);
        stroke: #0b1a10;
        stroke-width: 0.6;
    }

    .delta.loss rect {
        fill: var(--ac-loss);
        stroke: #2a0b08;
    }

    .delta :global(.delta-text) {
        fill: #fff;
        font-family: var(--ac-face);
        font-weight: 700;
        text-anchor: middle;
    }

    .formula rect {
        fill: #1b1e26;
        fill-opacity: 0.9;
        stroke: #ffd45e;
        stroke-width: 0.8;
    }

    .formula :global(.formula-text) {
        fill: #fff6dc;
        font-family: var(--ac-face);
        font-weight: 600;
        text-anchor: middle;
    }

    /* Engraved in the frame's rim, set on the alphabetic baseline with a dy in user units, as
       WebKit misplaces a central baseline under the board's zoom. */
    .coordinate-label {
        fill: #d8dce6;
        fill-opacity: 0.85;
        font-family: var(--ac-face);
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.5px;
        text-anchor: middle;
    }

    .target-area {
        fill: transparent;
        outline: none;
    }

    .target-area.clickable {
        cursor: pointer;
    }

    .target-area:focus-visible {
        stroke: var(--ac-mark);
        stroke-width: 2;
    }
</style>
