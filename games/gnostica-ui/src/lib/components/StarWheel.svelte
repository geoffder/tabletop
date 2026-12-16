<script lang="ts">
    import { SEGMENTS, segmentColor, signName, SegmentColor } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { gnosticaPlayerColorPalette } from '$lib/definitions/runtime.js'
    import type { Attachment } from 'svelte/attachments'
    import { prefersReducedMotion } from 'svelte/motion'
    import { gsap } from 'gsap'
    import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
    import type { HydratedGnosticaGameState } from '@tabletop/gnostica'
    import { ANIMATED_KINDS } from '$lib/animators/boardAnimator.svelte.js'
    import { TEMPO } from '$lib/animators/tempo.js'

    // The Star Wheel: twelve segments in the four colours, each colour's zodiac pyramid on its
    // segment. Tapping a segment moves the acting colour's pyramid there.
    let { interactive = false, size = 128 }: { interactive?: boolean; size?: number } = $props()

    const session = getGameSession()
    const FILLS: Record<SegmentColor, string> = {
        [SegmentColor.Red]: '#b8432f',
        [SegmentColor.Green]: '#3d8a4c',
        [SegmentColor.Yellow]: '#c9a227',
        [SegmentColor.Blue]: '#3a5fb0'
    }
    const segments = Array.from({ length: SEGMENTS }, (_, index) => index + 1)

    function arc(segment: number, inner: number, outer: number): string {
        const start = ((segment - 1) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        const end = (segment / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        const point = (radius: number, angle: number) =>
            `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`
        return `M${point(inner, start)} L${point(outer, start)} A${outer} ${outer} 0 0 1 ${point(outer, end)} L${point(inner, end)} A${inner} ${inner} 0 0 0 ${point(inner, start)} Z`
    }

    function centreOf(segment: number, radius: number) {
        const angle = ((segment - 0.5) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
    }

    // How far round from the top a segment's middle is, in degrees.
    function angleOf(segment: number) {
        return ((segment - 0.5) / SEGMENTS) * 360
    }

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
        node.firstElementChild?.setAttribute('transform', `translate(0 -26) rotate(${-angle})`)
    }
    let running: gsap.core.Timeline | undefined
    let moved: SVGGElement[] = []
    function stop() {
        running?.kill()
        running = undefined
        for (const node of moved) turnTo(node, Number(node.dataset.angle))
        moved = []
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

    const markers = $derived(
        session.gameState.factions
            .filter((faction) => faction.zodiac !== undefined && faction.isActive())
            .map((faction, index) => ({ faction, index }))
    )
</script>

<svg
    class="wheel"
    viewBox="-52 -52 104 104"
    width={size}
    height={size}
    aria-label="Star Wheel"
    {@attach travel}
>
    {#each segments as segment (segment)}
        {@const choosable = interactive && session.zodiacOptions.includes(segment)}
        {@const label = centreOf(segment, 36)}
        <path
            class="segment"
            class:choosable
            role="button"
            tabindex={choosable ? 0 : -1}
            aria-disabled={!choosable}
            aria-label={signName(segment)}
            d={arc(segment, 22, 50)}
            fill={FILLS[segmentColor(segment)]}
            onclick={() => session.moveZodiac(segment)}
            onkeydown={(event) => {
                if (event.key === 'Enter') session.moveZodiac(segment)
            }}
        ></path>
        <text x={label.x} y={label.y} dy="2.4" class="number">{segment}</text>
    {/each}
    <circle r="22" class="hub"></circle>
    {#each markers as { faction, index } (faction.id)}
        {@const angle = angleOf(faction.zodiac ?? 1)}
        {@const nudge = (index - (markers.length - 1) / 2) * 3}
        <g transform="rotate({angle})" data-angle={angle} {@attach marker(faction.id)}>
            <g transform="translate(0 -26) rotate({-angle})">
                <path
                    d="M{nudge} -5 L{nudge + 4} 3 L{nudge - 4} 3 Z"
                    fill={gnosticaPlayerColorPalette[faction.color]?.fill ?? faction.color}
                    stroke="#111"
                    stroke-width="0.8"
                ></path>
            </g>
        </g>
    {/each}
</svg>

<style>
    .wheel {
        display: inline-block;
        vertical-align: middle;
    }

    .segment {
        stroke: rgb(20 10 30 / 0.8);
        stroke-width: 0.8;
        opacity: 0.85;
        outline: none;
    }

    .segment.choosable {
        cursor: pointer;
        opacity: 1;
        stroke: var(--gn-mark);
        stroke-width: 1.4;
    }

    .hub {
        fill: var(--gn-panel);
        stroke: var(--gn-gold);
        stroke-width: 0.8;
    }

    .number {
        font-size: 7px;
        text-anchor: middle;
        fill: rgb(255 255 255 / 0.9);
        pointer-events: none;
    }
</style>
