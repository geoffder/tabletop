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

// What stops a player from taking a province: cards they lack whatever they do; `anyOf` more of some
// others, the guards they have standing in for the rest; or a guard, with none to post.
export type Shortfall = {
    cards: readonly Emblem[]
    anyOf: { count: number; emblems: readonly Emblem[] } | undefined
    noGuard: boolean
    // The cards of the hand that would go towards it.
    held: readonly CardId[]
}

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
    const cards: Emblem[] = []
    const open: Emblem[] = []
    const held: CardId[] = []
    for (const emblem of EMBLEMS) {
        const count = (spaces: readonly SpaceId[]) =>
            spaces.filter((space) => emblemAt(space) === emblem).length
        const turnOut = count(oustedSpaces(garrison)) * CARDS_TO_TURN_OUT
        const spaces = count(province.emblemSpaces)
        const own = cardsOf(means.hand, emblem).toSorted((a, b) => a - b)
        held.push(...own.slice(0, turnOut + spaces))
        cards.push(...Array<Emblem>(Math.max(0, turnOut - own.length)).fill(emblem))
        const left = Math.max(0, own.length - turnOut)
        open.push(...Array<Emblem>(Math.max(0, spaces - left)).fill(emblem))
    }
    // A guard stands in for any card but those that turn another out.
    const count = Math.max(0, open.length - means.guards)
    const noChoice = count === open.length || new Set(open).size === 1
    if (noChoice) cards.push(...open.slice(0, count))
    return {
        cards,
        anyOf: count > 0 && !noChoice ? { count, emblems: open } : undefined,
        noGuard: means.guards === 0,
        held
    }
}

// The emblems whose card a player could keep by standing a guard there instead, each with the space
// to stand it on. Another card is paid where the guard now stands.
export function spared(
    province: Province,
    garrison: Garrison | undefined,
    means: Means,
    plan: OccupationPlan
): Map<Emblem, SpaceId> {
    const spaces = new Map<Emblem, SpaceId>()
    const paid = (cards: readonly CardId[], emblem: Emblem) => cardsOf(cards, emblem).length
    for (const space of province.emblemSpaces) {
        const emblem = emblemAt(space)
        if (emblem === undefined || plan.guards.includes(space) || spaces.has(emblem)) continue
        const guards = pressedSpace(province, garrison, means, plan.guards, space)
        const cards = planWith(province, garrison, means, guards)?.cards
        if (cards === undefined || guards.length !== plan.guards.length) continue
        if (paid(cards, emblem) < paid(plan.cards, emblem)) spaces.set(emblem, space)
    }
    return spaces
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
