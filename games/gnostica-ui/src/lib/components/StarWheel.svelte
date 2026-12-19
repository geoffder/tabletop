<script lang="ts">
    import {
        Facing,
        isRollZodiac,
        PyramidSize,
        SEGMENTS,
        segmentPower,
        signName
    } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import type { Attachment } from 'svelte/attachments'
    import { prefersReducedMotion } from 'svelte/motion'
    import { MediaQuery } from 'svelte/reactivity'
    import { gsap } from 'gsap'
    import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
    import type { HydratedGnosticaGameState } from '@tabletop/gnostica'
    import { ANIMATED_KINDS } from '$lib/animators/boardAnimator.svelte.js'
    import { TEMPO } from '$lib/animators/tempo.js'
    import { INK, POWER_TINTS } from '$lib/board/icons.js'
    import { zodiacGlyph } from '$lib/board/zodiac.js'
    import { asPyramidColor, poseOfFacing } from '$lib/board/placement.js'
    import { lookBox, lookFor } from '$lib/board/looks.js'
    import { FLAT_VIEW } from '$lib/board/view.js'
    import { LOOK_URLS } from '$lib/board/lookUrls.js'
    import { compose, drawDie, restingOn, turning } from '$lib/board/d12.js'

    // The Star Wheel: the twelve signs in their suits' colours (as the power coins pencil them),
    // each colour's zodiac pyramid on its sign, and the twelve-sided die in the hub showing the
    // last roll. Tapping a sign moves the acting colour's pyramid there. On a narrow table the
    // wheel sits small over the board's corner: a tap opens it, and a tap off it or its close
    // chip shrinks it again. It opens of itself while the zodiac pyramid is to move.
    let { interactive = false }: { interactive?: boolean } = $props()

    const session = getGameSession()
    const segments = Array.from({ length: SEGMENTS }, (_, index) => index + 1)

    const INNER = 25
    const OUTER = 49.5
    const GLYPH_R = 40.5
    const MARKER_R = 31.5
    const DIE_R = 16.5

    function tintOf(segment: number): string {
        return POWER_TINTS[segmentPower(segment)] ?? INK
    }

    // The wheel's own segments a little deeper than the coins' pencil, to sit on the table.
    function deepen(hex: string, amount: number): string {
        const channel = (at: number) =>
            Math.round(parseInt(hex.slice(at, at + 2), 16) * (1 - amount))
                .toString(16)
                .padStart(2, '0')
        return `#${channel(1)}${channel(3)}${channel(5)}`
    }

    function point(radius: number, angle: number) {
        return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`
    }

    function arc(segment: number, inner: number, outer: number): string {
        const start = ((segment - 1) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        const end = (segment / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        return `M${point(inner, start)} L${point(outer, start)} A${outer} ${outer} 0 0 1 ${point(outer, end)} L${point(inner, end)} A${inner} ${inner} 0 0 0 ${point(inner, start)} Z`
    }

    // A segment's outline drawn inside it, its middle on the radii near and far and a distance
    // in from each fret.
    function insetArc(segment: number, near: number, far: number, by: number): string {
        const start = ((segment - 1) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        const end = (segment / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        // Points on the lines a distance in from each fret.
        const from = (radius: number) => start + Math.asin(by / radius)
        const to = (radius: number) => end - Math.asin(by / radius)
        return `M${point(near, from(near))} L${point(far, from(far))} A${far} ${far} 0 0 1 ${point(far, to(far))} L${point(near, to(near))} A${near} ${near} 0 0 0 ${point(near, from(near))} Z`
    }

    function centreOf(segment: number, radius: number) {
        const angle = ((segment - 0.5) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
    }

    // How far round from the top a segment's middle is, in degrees.
    function angleOf(segment: number) {
        return ((segment - 0.5) / SEGMENTS) * 360
    }

    // The die: dark enamel, its edges and signs picked out in gold and cream, seen from above
    // as the wheel is, lit from the upper left.
    const DIE_DARK = '#100a1e'
    const DIE_LIGHT = '#5d4b94'
    function faceFill(light: number): string {
        const channel = (at: number) =>
            Math.round(
                parseInt(DIE_DARK.slice(at, at + 2), 16) * (1 - light) +
                    parseInt(DIE_LIGHT.slice(at, at + 2), 16) * light
            )
                .toString(16)
                .padStart(2, '0')
        return `#${channel(1)}${channel(3)}${channel(5)}`
    }
    // Each roll lies at its own slight angle, as a die thrown does.
    function yawOf(sign: number): number {
        return ((((sign * 37) % 21) - 10) * Math.PI) / 180
    }
    const POOL = Array.from({ length: SEGMENTS }, (_, index) => index)
    // The shadow falls down and right of the die, further as it rises.
    const SHADOW = { x: 1.3, y: 1.8 }

    // The wheel in relief, as a roulette wheel: a raised rim, raised frets between the signs and a
    // raised lip round the hub's bowl, lit from the upper left. Gradients, not filters.
    const id = $props.id()
    const FRETS = segments.map((segment) => {
        const angle = ((segment - 1) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        // Run on under the hub's lip and into the rim, clipped at the rim's edge so the fret, its
        // shadow and its shine all end there together.
        return `M${point(INNER - 1, angle)} L${point(OUTER + 1, angle)}`
    })

    // Each zodiac pyramid stands as the board draws a small one, its look's middle on its spot.
    const MARKER_HEIGHT = 13
    function markerLook(color: string) {
        const look = lookFor(
            session.view,
            asPyramidColor(color as Parameters<typeof asPyramidColor>[0]),
            PyramidSize.Small,
            poseOfFacing(Facing.Up)
        )
        const href = look && LOOK_URLS[look.name]
        if (!look || !href) return undefined
        const box = lookBox(look)
        const scale = MARKER_HEIGHT / box.height
        return {
            href,
            x: -box.width * scale * 0.5,
            y: -box.height * scale * 0.5,
            width: box.width * scale,
            height: box.height * scale
        }
    }

    const markers = $derived(
        session.gameState.factions
            .filter((faction) => faction.zodiac !== undefined && faction.isActive())
            .map((faction) => ({ faction, look: markerLook(faction.color) }))
    )
    // Pyramids sharing a sign stand side by side.
    const nudges = $derived.by(() => {
        const bySign = new Map<number, number[]>()
        for (const { faction } of markers) {
            const sign = faction.zodiac ?? 1
            bySign.set(sign, [...(bySign.get(sign) ?? []), faction.id])
        }
        const nudge = new Map<number, number>()
        for (const ids of bySign.values()) {
            ids.forEach((id, index) => nudge.set(id, (index - (ids.length - 1) / 2) * 6))
        }
        return nudge
    })

    // The die shows the last roll, shown ahead of the state as the die lands (Pattern C).
    let face = $derived.by(() => {
        for (let index = session.actions.length - 1; index >= 0; index -= 1) {
            const action = session.actions[index]
            if (isRollZodiac(action) && action.metadata) return action.metadata.roll
        }
        return undefined
    })

    // A zodiac pyramid moved travels round the wheel the short way to its new segment, upright
    // all the way: slowly as a move plays, quickly as History steps or Undo takes it back.
    const markerNodes = new Map<number, SVGGElement>()
    function marker(factionId: number): Attachment<SVGGElement> {
        return (node) => {
            markerNodes.set(factionId, node)
            return () => {
                if (markerNodes.get(factionId) === node) markerNodes.delete(factionId)
            }
        }
    }
    function turnTo(node: SVGGElement, angle: number) {
        node.setAttribute('transform', `rotate(${angle})`)
        node.firstElementChild?.setAttribute(
            'transform',
            `translate(0 ${-MARKER_R}) rotate(${-angle})`
        )
    }

    const restingFaces = $derived(drawDie(restingOn(face ?? 1, yawOf(face ?? 1)), FLAT_VIEW, DIE_R))

    // The die drops into the hub tumbling, bounces and comes to rest on the roll; a roll that
    // matches the roller's sign lights that sign.
    let restingNode: SVGGElement | undefined
    let tumblingNode: SVGGElement | undefined
    let shadowNode: SVGCircleElement | undefined
    let matchNode: SVGPathElement | undefined
    const node =
        (set: (node: SVGElement | undefined) => void): Attachment<SVGElement> =>
        (element) => {
            set(element)
            return () => set(undefined)
        }
    function rest() {
        restingNode?.setAttribute('opacity', '1')
        tumblingNode?.setAttribute('opacity', '0')
        tumblingNode?.setAttribute('transform', '')
        shadowNode?.setAttribute('transform', `translate(${SHADOW.x} ${SHADOW.y})`)
        matchNode?.setAttribute('opacity', '0')
    }

    let running: gsap.core.Timeline | undefined
    let moved: SVGGElement[] = []
    function stop() {
        running?.kill()
        running = undefined
        for (const node of moved) turnTo(node, Number(node.dataset.angle))
        moved = []
        rest()
    }

    function roll(timeline: gsap.core.Timeline, rolled: number, matched: boolean) {
        const tumbling = tumblingNode
        if (!tumbling) return
        const polygons = [...tumbling.querySelectorAll('polygon')]
        const glyphs = [...tumbling.querySelectorAll('path')]
        face = rolled
        const time = 1.1 * TEMPO
        const landing = restingOn(rolled, yawOf(rolled))
        const axis: [number, number, number] = [Math.cos(rolled), Math.sin(rolled), 0.6]
        const spins = Math.PI * 2 * 2.6
        const tumble = { progress: 0 }
        const draw = () => {
            const p = tumble.progress
            const spin = spins * (1 - p) ** 2.4
            const faces = drawDie(compose(landing, turning(axis, spin)), FLAT_VIEW, DIE_R)
            // Thrown in from above, it bounces twice: nearer, it shows larger and its shadow
            // falls further off.
            const hop = (1 - p) ** 1.6 * Math.abs(Math.cos(Math.PI * 2.5 * p))
            tumbling.setAttribute('transform', `scale(${(1 + 0.45 * hop).toFixed(3)})`)
            shadowNode?.setAttribute(
                'transform',
                `translate(${(SHADOW.x * (1 + 4 * hop)).toFixed(2)} ${(SHADOW.y * (1 + 4 * hop)).toFixed(2)}) scale(${(1 + 0.25 * hop).toFixed(3)})`
            )
            polygons.forEach((polygon, index) => {
                const drawn = faces[index]
                const glyph = glyphs[index]
                if (!drawn) {
                    polygon.setAttribute('display', 'none')
                    glyph?.setAttribute('display', 'none')
                    return
                }
                polygon.setAttribute('display', 'inline')
                polygon.setAttribute('points', drawn.points)
                polygon.setAttribute('fill', faceFill(drawn.light))
                if (!glyph) return
                if (!drawn.glyph) {
                    glyph.setAttribute('display', 'none')
                    return
                }
                glyph.setAttribute('display', 'inline')
                glyph.setAttribute('d', zodiacGlyph(drawn.sign))
                glyph.setAttribute('transform', drawn.glyph)
            })
        }
        draw()
        restingNode?.setAttribute('opacity', '0')
        tumbling.setAttribute('opacity', '1')
        timeline.to(tumble, { progress: 1, duration: time, ease: 'none', onUpdate: draw }, 0)
        timeline.call(rest, [], time)
        if (matched && matchNode) {
            matchNode.setAttribute('d', arc(rolled, INNER - 1, OUTER + 1.5))
            timeline.fromTo(
                matchNode,
                { opacity: 0 },
                { opacity: 1, duration: 0.22 * TEMPO, yoyo: true, repeat: 3, ease: 'sine.inOut' },
                time
            )
        }
    }

    const travel: Attachment = () => {
        const listener = async ({
            kind,
            from,
            to,
            action,
            animationContext
        }: TransitionStep<HydratedGnosticaGameState, AnimationContext>) => {
            stop()
            if (!from || !ANIMATED_KINDS.has(kind) || prefersReducedMotion.current) return
            const time = action === undefined ? 0.18 : 0.6 * TEMPO
            const timeline = gsap.timeline()
            for (const faction of to.factions) {
                const was = from.factions.find((other) => other.id === faction.id)?.zodiac
                const node = markerNodes.get(faction.id)
                if (was === undefined || faction.zodiac === undefined || !node) continue
                if (was === faction.zodiac) continue
                const start = angleOf(was)
                let change = angleOf(faction.zodiac) - start
                if (change > 180) change -= 360
                if (change <= -180) change += 360
                const turn = { angle: start }
                moved.push(node)
                timeline.to(
                    turn,
                    {
                        angle: start + change,
                        duration: time,
                        ease: 'power2.inOut',
                        onUpdate: () => turnTo(node, turn.angle)
                    },
                    0
                )
            }
            if (isRollZodiac(action) && action.metadata) {
                const rolled = action.metadata.roll
                const roller = to.factions.find((faction) => faction.id === action.factionId)
                roll(timeline, rolled, roller?.zodiac === rolled)
            }
            running = timeline
            animationContext.actionTimeline.add(timeline, 0)
            animationContext.afterAnimations(() => {
                running = undefined
                moved = []
            })
        }
        session.addGameStateChangeListener(listener)
        return () => {
            session.removeGameStateChangeListener(listener)
            stop()
        }
    }

    // Small over the board on a narrow table. The player's own opening or closing holds until
    // the zodiac pyramid next comes to move or has moved.
    const narrow = new MediaQuery('max-width: 639px')
    // Choosable signs are outlined 2 px wide on screen, as cards and the board's marks are, the
    // line running a hair clear of the frets and the hub's lip and flush with the rim's dark
    // edge. Half the line in wheel units: 1.25 px a unit at 132 px wide, about 2.8 opened on a
    // phone.
    const halfMark = $derived(narrow.current ? 0.36 : 0.8)
    const MARK_GAP = 0.25
    const markPath = $derived((segment: number) =>
        insetArc(
            segment,
            INNER + 0.2 + MARK_GAP + halfMark,
            OUTER - halfMark,
            0.55 + MARK_GAP + halfMark
        )
    )

    let choice: { open: boolean; moving: boolean } | undefined = $state()
    const open = $derived(
        !narrow.current || (choice?.moving === interactive ? choice.open : interactive)
    )
    function setOpen(value: boolean) {
        choice = { open: value, moving: interactive }
    }
    const closeOnTapOff: Attachment<HTMLElement> = (node) => {
        const away = (event: PointerEvent) => {
            if (!narrow.current || !open) return
            if (event.target instanceof Node && node.contains(event.target)) return
            setOpen(false)
        }
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && narrow.current && open) setOpen(false)
        }
        window.addEventListener('pointerdown', away, true)
        window.addEventListener('keydown', escape)
        return () => {
            window.removeEventListener('pointerdown', away, true)
            window.removeEventListener('keydown', escape)
        }
    }
</script>

<div class="dock" class:small={!open} class:narrow={narrow.current} {@attach closeOnTapOff}>
    <svg class="wheel" viewBox="-53 -53 106 106" aria-label="Star Wheel" {@attach travel}>
        <defs>
            <linearGradient
                id="{id}-raised"
                x1="0.1"
                y1="0.1"
                x2="0.9"
                y2="0.9"
                gradientUnits="objectBoundingBox"
            >
                <stop offset="0" stop-color="#f4dc9c"></stop>
                <stop offset="0.45" stop-color="#b48c45"></stop>
                <stop offset="1" stop-color="#4a3416"></stop>
            </linearGradient>
            <linearGradient id="{id}-sunk" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#000" stop-opacity="0.55"></stop>
                <stop offset="0.55" stop-color="#000" stop-opacity="0.1"></stop>
                <stop offset="1" stop-color="#fff" stop-opacity="0.08"></stop>
            </linearGradient>
            <radialGradient id="{id}-pocket" r={OUTER} cx="0" cy="0" gradientUnits="userSpaceOnUse">
                <stop offset={INNER / OUTER} stop-color="#000" stop-opacity="0.45"></stop>
                <stop offset={(INNER + 5) / OUTER} stop-color="#000" stop-opacity="0"></stop>
                <stop offset={(OUTER - 4) / OUTER} stop-color="#000" stop-opacity="0"></stop>
                <stop offset="1" stop-color="#000" stop-opacity="0.4"></stop>
            </radialGradient>
            <radialGradient id="{id}-bowl" r={INNER} cx="0" cy="0" gradientUnits="userSpaceOnUse">
                <stop offset="0" stop-color="#3a2c5e"></stop>
                <stop offset="0.75" stop-color="#21183a"></stop>
                <stop offset="1" stop-color="#0d0818"></stop>
            </radialGradient>
            <clipPath id="{id}-well">
                <circle r={OUTER + 0.4}></circle>
            </clipPath>
        </defs>
        <circle r="52.5" class="rim" fill="url(#{id}-raised)"></circle>
        <circle r={OUTER + 0.4} class="rim-inside"></circle>
        {#each segments as segment (segment)}
            {@const choosable = interactive && open && session.zodiacOptions.includes(segment)}
            {@const label = centreOf(segment, GLYPH_R)}
            <path
                class="segment"
                class:choosable
                class:waiting={interactive && !choosable}
                role="button"
                tabindex={choosable ? 0 : -1}
                aria-disabled={!choosable}
                aria-label={signName(segment)}
                d={arc(segment, INNER, OUTER)}
                fill={deepen(tintOf(segment), 0.18)}
                onclick={() => session.moveZodiac(segment)}
                onkeydown={(event) => {
                    if (event.key === 'Enter') session.moveZodiac(segment)
                }}
            ></path>
            <path
                class="glyph"
                class:waiting={interactive && !choosable}
                d={zodiacGlyph(segment)}
                transform="translate({label.x.toFixed(2)} {label.y.toFixed(2)}) scale(0.44)"
            ></path>
        {/each}
        <g class="relief" clip-path="url(#{id}-well)">
            <circle
                r={(OUTER + INNER) / 2}
                fill="none"
                stroke="url(#{id}-pocket)"
                stroke-width={OUTER - INNER}
            ></circle>
            {#each FRETS as fret, index (index)}
                <path class="fret-shadow" d={fret} transform="translate(0.45 0.6)"></path>
                <path class="fret" d={fret}></path>
                <path class="fret-shine" d={fret} transform="translate(-0.25 -0.3)"></path>
            {/each}
        </g>
        {#each segments as segment (segment)}
            {#if interactive && open && session.zodiacOptions.includes(segment)}
                <path class="choice" d={markPath(segment)}></path>
            {/if}
        {/each}
        <path class="match" opacity="0" {@attach node((n) => (matchNode = n as SVGPathElement))}
        ></path>
        <circle r={INNER + 0.2} class="lip-shadow" transform="translate(0.6 0.8)"></circle>
        <circle r={INNER + 0.2} fill="url(#{id}-raised)"></circle>
        <circle r={INNER - 2.2} fill="url(#{id}-bowl)"></circle>
        <circle r={INNER - 2.2} fill="url(#{id}-sunk)"></circle>
        {#each markers as { faction, look } (faction.id)}
            {@const angle = angleOf(faction.zodiac ?? 1)}
            {@const nudge = nudges.get(faction.id) ?? 0}
            <g transform="rotate({angle})" data-angle={angle} {@attach marker(faction.id)}>
                <g transform="translate(0 {-MARKER_R}) rotate({-angle})">
                    {#if look}
                        <image
                            href={look.href}
                            x={look.x + nudge}
                            y={look.y}
                            width={look.width}
                            height={look.height}
                        ></image>
                    {/if}
                </g>
            </g>
        {/each}
        <g
            class="die"
            aria-label={face === undefined ? 'Not rolled yet' : `Rolled ${signName(face)}`}
        >
            <circle
                class="die-shadow"
                r={DIE_R * 0.9}
                transform="translate({SHADOW.x} {SHADOW.y})"
                {@attach node((n) => (shadowNode = n as SVGCircleElement))}
            ></circle>
            <g {@attach node((n) => (restingNode = n as SVGGElement))}>
                {#each restingFaces as drawn (drawn.sign)}
                    <polygon class="die-face" points={drawn.points} fill={faceFill(drawn.light)}
                    ></polygon>
                    {#if face !== undefined && drawn.glyph}
                        <path class="die-glyph" d={zodiacGlyph(drawn.sign)} transform={drawn.glyph}
                        ></path>
                    {/if}
                {/each}
            </g>
            <g opacity="0" {@attach node((n) => (tumblingNode = n as SVGGElement))}>
                {#each POOL as index (index)}
                    <polygon class="die-face" display="none"></polygon>
                    <path class="die-glyph" display="none"></path>
                {/each}
            </g>
        </g>
    </svg>
    {#if narrow.current && !open}
        <button
            type="button"
            class="opener"
            aria-label="Open the Star Wheel"
            onclick={() => setOpen(true)}
        ></button>
    {:else if narrow.current}
        <button
            type="button"
            class="close"
            aria-label="Close the Star Wheel"
            onclick={() => setOpen(false)}
        >
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                <path d="M3 3 L9 9 M9 3 L3 9"></path>
            </svg>
        </button>
    {/if}
</div>

<style>
    .dock {
        position: relative;
        width: 132px;
        height: 132px;
        transition:
            width 180ms ease,
            height 180ms ease;
    }

    .dock.narrow {
        width: min(300px, calc(100vw - 40px));
        height: min(300px, calc(100vw - 40px));
    }

    .dock.narrow.small {
        width: 64px;
        height: 64px;
    }

    .wheel {
        display: block;
        width: 100%;
        height: 100%;
    }

    .rim {
        stroke: #2a1d0c;
        stroke-width: 0.5;
    }

    .rim-inside {
        fill: #0d0818;
    }

    .relief {
        pointer-events: none;
    }

    .fret-shadow {
        stroke: rgb(0 0 0 / 0.55);
        stroke-width: 1.3;
    }

    .fret {
        stroke: #a07c3a;
        stroke-width: 1.1;
    }

    .fret-shine {
        stroke: #f6e2a8;
        stroke-width: 0.35;
    }

    .lip-shadow {
        fill: rgb(0 0 0 / 0.5);
    }

    .segment {
        stroke: none;
        outline: none;
    }

    .segment.waiting,
    .glyph.waiting {
        fill-opacity: 0.4;
        stroke-opacity: 0.55;
    }

    .segment.choosable {
        cursor: pointer;
    }

    .glyph {
        fill: none;
        stroke: var(--gn-parchment);
        stroke-width: 2.6;
        stroke-linecap: round;
        stroke-linejoin: round;
        paint-order: stroke;
        pointer-events: none;
    }

    .choice {
        fill: none;
        stroke: var(--gn-mark);
        stroke-width: 2px;
        vector-effect: non-scaling-stroke;
        stroke-linejoin: round;
        pointer-events: none;
    }

    .match {
        fill: none;
        stroke: var(--gn-gold);
        stroke-width: 2.4;
        stroke-linejoin: round;
        pointer-events: none;
    }

    .die {
        pointer-events: none;
    }

    .die-shadow {
        fill: rgb(0 0 0 / 0.42);
    }

    .die-face {
        stroke: #d6b568;
        stroke-width: 0.5;
        stroke-linejoin: round;
    }

    .die-glyph {
        fill: none;
        stroke: #efe6d0;
        stroke-width: 2.8;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .opener {
        position: absolute;
        inset: 0;
        border-radius: 999px;
        cursor: pointer;
    }

    .close {
        position: absolute;
        top: 2px;
        right: 2px;
        display: grid;
        place-items: center;
        width: 26px;
        height: 26px;
        border-radius: 999px;
        background: var(--gn-panel);
        box-shadow: inset 0 0 0 1px var(--gn-gold);
        color: var(--gn-ink);
    }

    .close path {
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
    }
</style>
