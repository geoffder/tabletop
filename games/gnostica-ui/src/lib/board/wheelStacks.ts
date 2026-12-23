// Where each zodiac pyramid stands on its Star Wheel sign. A sign has three places, taken in
// order; with all three taken, more stand on those there, nested as players stack pyramids. A
// pyramid arriving then goes under the shortest stack (the first on a tie), the pyramid already
// there standing on it, so the pyramids that came first, and so move first, stay on top. One
// leaving lets those above it down, and a stack beside an empty place gives its top one to that
// place. The stacks are worked out from the moves in order, so they stay the same however the
// game is reached.

export type Arrival = { factionId: number; segment: number }

export const PLACES = 3

export type WheelSpot = {
    segment: number
    // Which of the sign's places it stands in.
    place: number
    // How many pyramids it stands on.
    level: number
}

export function wheelSpots(
    arrivals: readonly Arrival[],
    present: ReadonlyMap<number, number>
): Map<number, WheelSpot> {
    const signs = new Map<number, number[][]>()
    const at = new Map<number, number>()
    const placesOf = (segment: number): number[][] => {
        let places = signs.get(segment)
        if (!places) {
            places = Array.from({ length: PLACES }, () => [])
            signs.set(segment, places)
        }
        return places
    }
    const leave = (factionId: number) => {
        const segment = at.get(factionId)
        if (segment === undefined) return
        at.delete(factionId)
        const places = placesOf(segment)
        for (const stack of places) {
            const index = stack.indexOf(factionId)
            if (index >= 0) stack.splice(index, 1)
        }
        const empty = places.find((stack) => stack.length === 0)
        const tallest = places.reduce((most, stack) => (stack.length > most.length ? stack : most))
        const top = tallest.length > 1 ? tallest.pop() : undefined
        if (empty && top !== undefined) empty.push(top)
    }
    const arrive = (factionId: number, segment: number) => {
        leave(factionId)
        at.set(factionId, segment)
        const places = placesOf(segment)
        const empty = places.find((stack) => stack.length === 0)
        if (empty) {
            empty.push(factionId)
            return
        }
        const shortest = places.reduce((least, stack) =>
            stack.length < least.length ? stack : least
        )
        shortest.unshift(factionId)
    }

    // Pyramids standing where no move put them came first.
    const moved = new Set(arrivals.map(({ factionId }) => factionId))
    for (const [factionId, segment] of present) {
        if (!moved.has(factionId)) arrive(factionId, segment)
    }
    for (const { factionId, segment } of arrivals) arrive(factionId, segment)
    // Then as the state has them: gone, or where the moves did not put them.
    for (const factionId of [...at.keys()]) {
        if (present.get(factionId) !== at.get(factionId)) leave(factionId)
    }
    for (const [factionId, segment] of present) {
        if (at.get(factionId) !== segment) arrive(factionId, segment)
    }

    const spots = new Map<number, WheelSpot>()
    for (const [segment, places] of signs) {
        places.forEach((stack, place) =>
            stack.forEach((factionId, level) => spots.set(factionId, { segment, place, level }))
        )
    }
    return spots
}
