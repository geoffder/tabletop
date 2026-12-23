import type { BoardView } from '$lib/board/geometry.js'
import { DROP } from './motion.js'

export type StickPart = 'body' | 'shadow'

// Where a stick is while it moves: how high above the board, and how solid. Its setters write
// straight to the nodes, a `translate()` on the body and the shadow's opacity, so a seek leaves
// it right and nothing reactive changes on each frame. Nothing is drawn by a `matrix()`, which
// Firefox leaves out of the board's zoom.
export class StickPose {
    readonly nodes: Partial<Record<StickPart, SVGGElement>> = {}
    private height = 0
    private alpha = 1

    constructor(private readonly view: () => BoardView) {}

    get atRest(): boolean {
        return this.height === 0 && this.alpha === 1
    }

    get lift(): number {
        return this.height
    }

    set lift(lift: number) {
        this.height = lift
        this.write()
    }

    get opacity(): number {
        return this.alpha
    }

    set opacity(opacity: number) {
        this.alpha = opacity
        this.write()
    }

    reset() {
        this.height = 0
        this.alpha = 1
        this.write()
    }

    write() {
        const { body, shadow } = this.nodes
        const rise = this.view().height(this.height)
        if (body) {
            body.setAttribute('transform', `translate(0 ${round(-rise)})`)
            body.style.opacity = this.alpha === 1 ? '' : String(this.alpha)
        }
        if (shadow) {
            // The shadow fades as the stick rises off the board.
            const lifted = Math.min(1, this.height / DROP.height)
            const shade = this.alpha * (1 - 0.8 * lifted)
            shadow.style.opacity = shade === 1 ? '' : String(round(shade))
        }
    }
}

function round(value: number): number {
    return Math.round(value * 100) / 100
}
