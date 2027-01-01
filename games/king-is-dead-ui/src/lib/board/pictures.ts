import { ActionCard, type Card, CunningCard, Faction } from '@tabletop/king-is-dead'

// A follower in a card's picture; `any` stands for one of whichever faction you like.
export type Figure = Faction | 'any'

// What a card's picture shows: followers coming to a region or leaving it, or two regions whose
// followers change places.
export type Picture =
    | { kind: 'arrive'; figures: readonly Figure[]; leaving?: readonly Figure[] }
    | {
          kind: 'swap'
          figures: readonly Figure[]
          others: readonly Figure[]
          // The two regions have to border each other.
          bordering: boolean
      }
    | { kind: 'march'; figures: readonly Figure[] }
    | { kind: 'negotiate' }
    | { kind: 'spy' }
    | { kind: 'plot' }

const { Scottish, Welsh, English } = Faction

export const PICTURES: Record<Card, Picture> = {
    [ActionCard.ScottishSupport]: { kind: 'arrive', figures: [Scottish, Scottish] },
    [ActionCard.WelshSupport]: { kind: 'arrive', figures: [Welsh, Welsh] },
    [ActionCard.EnglishSupport]: { kind: 'arrive', figures: [English, English] },
    [ActionCard.Assemble]: { kind: 'arrive', figures: [Scottish, Welsh, English] },
    [ActionCard.Negotiate]: { kind: 'negotiate' },
    [ActionCard.Manoeuvre]: {
        kind: 'swap',
        figures: ['any'],
        others: ['any'],
        bordering: false
    },
    [ActionCard.Outmanoeuvre]: {
        kind: 'swap',
        figures: ['any'],
        others: ['any', 'any'],
        bordering: true
    },
    [CunningCard.Spy]: { kind: 'spy' },
    [CunningCard.Ambush]: { kind: 'arrive', figures: [Scottish, Scottish], leaving: ['any'] },
    [CunningCard.March]: { kind: 'march', figures: ['any', 'any'] },
    [CunningCard.Plot]: { kind: 'plot' },
    [CunningCard.Aid]: { kind: 'arrive', figures: ['any', 'any'] },
    [CunningCard.Influence]: {
        kind: 'swap',
        figures: [English],
        others: ['any', 'any'],
        bordering: false
    },
    [CunningCard.Dispute]: { kind: 'swap', figures: [Welsh], others: ['any'], bordering: false },
    [CunningCard.Edict]: {
        kind: 'swap',
        figures: [Scottish, Scottish],
        others: ['any', 'any'],
        bordering: true
    },
    [CunningCard.Resist]: { kind: 'arrive', figures: [Welsh, English] },
    [CunningCard.Quell]: { kind: 'arrive', figures: ['any', 'any'], leaving: [Welsh] },
    [CunningCard.Muster]: { kind: 'arrive', figures: ['any', 'any'], leaving: [Scottish] },
    [CunningCard.Suppress]: { kind: 'arrive', figures: ['any'], leaving: [English, 'any'] }
}

// Each card's pigment: its faction's for a support, and a colour of its own for the others.
export const CARD_PIGMENTS: Record<Card, string> = {
    [ActionCard.ScottishSupport]: '#2d5da3',
    [ActionCard.WelshSupport]: '#a8322b',
    [ActionCard.EnglishSupport]: '#b57d16',
    [ActionCard.Assemble]: '#3f7467',
    [ActionCard.Negotiate]: '#5d4379',
    [ActionCard.Manoeuvre]: '#8a5a2e',
    [ActionCard.Outmanoeuvre]: '#8c4a5f',
    [CunningCard.Spy]: '#33313c',
    [CunningCard.Ambush]: '#33313c',
    [CunningCard.March]: '#33313c',
    [CunningCard.Plot]: '#33313c',
    [CunningCard.Aid]: '#33313c',
    [CunningCard.Influence]: '#33313c',
    [CunningCard.Dispute]: '#33313c',
    [CunningCard.Edict]: '#33313c',
    [CunningCard.Resist]: '#33313c',
    [CunningCard.Quell]: '#33313c',
    [CunningCard.Muster]: '#33313c',
    [CunningCard.Suppress]: '#33313c'
}
