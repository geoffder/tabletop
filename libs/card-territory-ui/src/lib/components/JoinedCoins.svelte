<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import type { Point } from '@tabletop/common'
    import { cardRules, type CoinPlace } from '../board/cardRules.js'
    import { coinRadius, coinSlots, coinSpots } from '../board/coins.js'
    import { coinLook } from '../board/coinLook.svelte.js'
    import { type CoinFace, faceTint } from '../board/icons.js'
    import type { CollisionParts, FlyingCoin } from '../animators/coinCollision.js'
    import { getTableSession } from '../model/tableContext.svelte.js'
    import PowerCoin from './PowerCoin.svelte'

    // Two cards of the hand played together, seen with the coin they are played for: over them,
    // their own coins as they crash together into it (animators/coinCollision.ts), and the coin.
    let {
        cards,
        kind
    }: {
        // Each card, how it leans, and where it counts as being, for its coins.
        cards: readonly { cardId: number; lean: number; place: CoinPlace }[]
        kind: CoinFace
    } = $props()

    const session = getTableSession()
    // In the units of a card 140 wide, from the middle of the cards' place, a little larger than
    // a card; the coin is laid a little above it.
    const COIN = 40
    const long = cardRules.tallLong
    const place = { width: 144, height: long + 4 }
    const centre: Point = { x: 0, y: -0.04 * place.height }

    // A point of a card as it lies leaning on the middle of its foot.
    function leaning(point: Point, lean: number): Point {
        const angle = (lean * Math.PI) / 180
        const foot = place.height / 2
        const up = point.y - foot
        return {
            x: point.x * Math.cos(angle) - up * Math.sin(angle),
            y: foot + point.x * Math.sin(angle) + up * Math.cos(angle)
        }
    }

    const coins = $derived(
        cards.flatMap(({ cardId, lean, place }) => {
            const slots = coinSlots(cardId, place)
            return coinSpots({ width: 140, height: long }, slots.length).map((at, index) => ({
                kind: slots[index],
                flying: {
                    at: leaning(at, lean),
                    turn: lean,
                    side: lean < 0 ? -1 : 1,
                    row: (index - (slots.length - 1) / 2) * coinRadius() * 1.2,
                    r: coinRadius()
                } satisfies FlyingCoin
            }))
        })
    )
    const tints = $derived(coins.flatMap((coin) => (coin.kind && faceTint(coin.kind)) ?? []))

    const collide: Attachment<HTMLElement> = (layer) => {
        const part = (name: string) => layer.querySelector<SVGPathElement>(`.${name}`)
        const flash = part('flash')
        const ring = part('ring')
        const sparks = part('sparks')
        const glints = part('glints')
        const joined = layer.querySelector<SVGElement>('.joined-coin')
        if (!flash || !ring || !sparks || !glints || !joined) return
        const parts: CollisionParts = {
            coins: [...layer.querySelectorAll<SVGGElement>('.flying')],
            flash,
            ring,
            sparks,
            glints,
            joined
        }
        return session.handMotion.joining({
            parts,
            coins: coins.map((coin) => coin.flying),
            centre
        })
    }
</script>

<div class="joined" aria-hidden="true" {@attach collide}>
    <svg viewBox="{-place.width / 2} {-place.height / 2} {place.width} {place.height}">
        {#each coins as { kind, flying }, index (index)}
            <g class="flying" opacity="0">
                <PowerCoin {kind} r={flying.r} thickness={coinLook.thickness} />
            </g>
        {/each}
        <path class="flash" fill="#fff3c4" stroke="#ffb347" stroke-width="2.5"></path>
        <path class="ring" fill="none" stroke={tints[0] ?? '#ffb347'}></path>
        <path class="sparks" stroke="#ffc24a" stroke-width="3" stroke-linecap="round"></path>
        <path class="glints" fill="#fffaf0"></path>
    </svg>
    <svg class="joined-coin" viewBox="{-COIN} {-COIN} {2 * COIN} {2 * COIN}">
        <PowerCoin {kind} r={COIN} thickness={coinLook.thickness * 0.6} />
    </svg>
</div>

<style>
    .joined {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .joined > svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: visible;
    }

    /* Laid where the two cards overlap, about the middle of each. */
    .joined > .joined-coin {
        inset: auto;
        top: 46%;
        left: 50%;
        width: calc(100% * 80 / 144);
        height: auto;
        translate: -50% -50%;
    }
</style>
