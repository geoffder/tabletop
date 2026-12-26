import { describe, expect, it } from 'vitest'
import { parseLot } from '@tabletop/alien-city'
import { streetPlan } from './streets.js'

// A city whose only empty lots are those named.
function cityWithStreets(names: string[]) {
    const open = new Set(names.map(parseLot))
    return (lot: number) => open.has(lot)
}

const count = (path: string, command: string) => path.split(command).length - 1

// A disc is two arcs; a band or a fillet is a polygon of straight lines.
const discs = (path: string) => count(path, 'A') / 2
const polygons = (path: string) => count(path, 'Z') - discs(path)

describe('The street plan', () => {
    it('draws a straight run as one band, round at each lot, with a lane dash across each joint', () => {
        const plan = streetPlan(cityWithStreets(['B2', 'C2', 'D2']))
        expect(polygons(plan.areas.surface)).toBe(1)
        expect(discs(plan.areas.surface)).toBe(3)
        expect(count(plan.dashes, 'M')).toBe(2)
    })

    it('rounds the kerb into the corner where two roads meet, but not the crown', () => {
        const plan = streetPlan(cityWithStreets(['B2', 'C2', 'B3']))
        for (const layer of [plan.areas.shadow, plan.areas.kerb, plan.areas.surface]) {
            expect(polygons(layer)).toBe(3)
        }
        expect(polygons(plan.areas.crown)).toBe(2)
    })

    it('paves a lone street lot as a round plaza', () => {
        const plan = streetPlan(cityWithStreets(['D5']))
        expect(plan.areas.surface).toMatch(/^M145.25 220A5.25 5.25 0 1 1 134.75 220/)
        expect(polygons(plan.areas.surface)).toBe(0)
        expect(plan.dashes).toBe('')
    })

    it('widens only the icon lots among the streets into plazas', () => {
        const plan = streetPlan(cityWithStreets(['D5']), ['D5', 'E5'].map(parseLot))
        expect(discs(plan.areas.surface)).toBe(2)
        expect(discs(plan.areas.crown)).toBe(1)
    })
})
