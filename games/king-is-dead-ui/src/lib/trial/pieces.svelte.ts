// A trial, to be taken out once one of the two is chosen: followers as crests or as cubes.
export type Pieces = 'crests' | 'cubes'

const KEY = 'kd-trial-pieces'

function remembered(): Pieces {
    try {
        const asked = new URLSearchParams(window.location.search).get('pieces')
        return (asked ?? localStorage.getItem(KEY)) === 'cubes' ? 'cubes' : 'crests'
    } catch {
        return 'crests'
    }
}

class Trial {
    pieces: Pieces = $state(remembered())

    choose(pieces: Pieces) {
        this.pieces = pieces
        localStorage.setItem(KEY, pieces)
    }
}

export const trial = new Trial()
