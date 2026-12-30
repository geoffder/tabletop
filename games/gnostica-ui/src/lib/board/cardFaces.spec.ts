import { describe, expect, it } from 'vitest'
import { lookUrl, PYRAMID_LOOKS } from '@tabletop/card-territory-ui'
import { useGnosticaCards } from './cardFaces.js'

describe("Gnostica's pyramids", () => {
    it('have a picture for every way they point', () => {
        useGnosticaCards()
        expect(PYRAMID_LOOKS.filter((look) => lookUrl(look) === undefined)).toEqual([])
    })
})
