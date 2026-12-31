import {
    type CardId,
    CARDS_TO_TURN_OUT,
    cardsOf,
    compensationDue,
    type Emblem,
    emblemAt,
    emblemsDue,
    EMBLEMS,
    type Garrison,
    payFrom,
    type Province,
    type SpaceId
} from '@tabletop/alexandros'

// What a player brings to a province.
export type Means = {
    hand: readonly CardId[]
    guards: number
    playerCount: number
}

export type OccupationPlan = {
    guards: readonly SpaceId[]
    cards: readonly CardId[]
    // How many of the cards the player turned out keeps.
    owed: number
}

// What stops a player from taking a province: cards still wanted by emblem, and guards.
export type Shortfall = { cards: readonly Emblem[]; guards: number }

function oustedSpaces(garrison: Garrison | undefined): SpaceId[] {
    return garrison?.guards.map((guard) => guard.spaceId) ?? []
}

export function planWith(
    province: Province,
    garrison: Garrison | undefined,
    means: Means,
    guards: readonly SpaceId[]
): OccupationPlan | undefined {
    if (guards.length === 0 || guards.length > means.guards) return undefined
    const cards = payFrom(
        means.hand,
        emblemsDue(province.emblemSpaces, oustedSpaces(garrison), guards)
    )
    if (cards === undefined) return undefined
    return { guards, cards, owed: garrison ? compensationDue(cards.length, means.playerCount) : 0 }
}

// The fewest guards that will do: one for every card wanting. With none wanting, one guard, on the
// emblem the hand is then best left to levy taxes with.
export function fewestGuards(
    province: Province,
    garrison: Garrison | undefined,
    hand: readonly CardId[]
): SpaceId[] {
    const ousted = oustedSpaces(garrison)
    const guards: SpaceId[] = []
    let spare: { space: SpaceId; left: number } | undefined
    for (const emblem of EMBLEMS) {
        const spaces = province.emblemSpaces.filter((space) => emblemAt(space) === emblem)
        const turnedOut = ousted.filter((space) => emblemAt(space) === emblem).length
        const left = cardsOf(hand, emblem).length - turnedOut * CARDS_TO_TURN_OUT - spaces.length
        guards.push(...spaces.slice(0, Math.max(0, -left)))
        const [space] = spaces
        if (space !== undefined && (spare === undefined || left > spare.left)) {
            spare = { space, left }
        }
    }
    return guards.length > 0 || spare === undefined ? guards : [spare.space]
}

export function shortfall(
    province: Province,
    garrison: Garrison | undefined,
    means: Means
): Shortfall {
    const guards = fewestGuards(province, garrison, means.hand)
    const lacking = EMBLEMS.flatMap((emblem) => {
        const turnedOut = oustedSpaces(garrison).filter((space) => emblemAt(space) === emblem)
        const wanting = turnedOut.length * CARDS_TO_TURN_OUT - cardsOf(means.hand, emblem).length
        return Array<Emblem>(Math.max(0, wanting)).fill(emblem)
    })
    const beyond = guards.slice(means.guards).flatMap((space) => emblemAt(space) ?? [])
    return {
        cards: [...lacking, ...beyond],
        guards: means.guards === 0 ? 1 : 0
    }
}

// Stands a guard on a space. One that a card can stand in for comes away, so a single guard moves;
// with none to spare another is posted. Pressing a guard takes it away if the rest will do.
export function pressedSpace(
    province: Province,
    garrison: Garrison | undefined,
    means: Means,
    guards: readonly SpaceId[],
    pressed: SpaceId
): readonly SpaceId[] {
    const works = (posted: readonly SpaceId[]) =>
        planWith(province, garrison, means, posted) !== undefined
    if (guards.includes(pressed)) {
        const without = guards.filter((space) => space !== pressed)
        return works(without) ? without : guards
    }
    for (const relieved of guards) {
        const moved = [...guards.filter((space) => space !== relieved), pressed]
        if (works(moved)) return moved
    }
    return works([...guards, pressed]) ? [...guards, pressed] : guards
}

// Another guard in place of a card, on the first space one still pays for.
export function anotherGuard(
    province: Province,
    garrison: Garrison | undefined,
    means: Means,
    guards: readonly SpaceId[]
): readonly SpaceId[] | undefined {
    const space = province.emblemSpaces.find((candidate) => !guards.includes(candidate))
    if (space === undefined) return undefined
    const more = [...guards, space]
    return planWith(province, garrison, means, more) ? more : undefined
}
