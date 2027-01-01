import * as Type from 'typebox'

export enum ActionCard {
    ScottishSupport = 'scottishSupport',
    WelshSupport = 'welshSupport',
    EnglishSupport = 'englishSupport',
    Assemble = 'assemble',
    Negotiate = 'negotiate',
    Manoeuvre = 'manoeuvre',
    Outmanoeuvre = 'outmanoeuvre'
}

export enum CunningCard {
    Spy = 'spy',
    Ambush = 'ambush',
    March = 'march',
    Plot = 'plot',
    Aid = 'aid',
    Influence = 'influence',
    Dispute = 'dispute',
    Edict = 'edict',
    Resist = 'resist',
    Quell = 'quell',
    Muster = 'muster',
    Suppress = 'suppress'
}

export type Card = Type.Static<typeof Card>
export const Card = Type.Union([Type.Enum(ActionCard), Type.Enum(CunningCard)])

export const CUNNING_CARDS: readonly CunningCard[] = [
    CunningCard.Spy,
    CunningCard.Ambush,
    CunningCard.March,
    CunningCard.Plot,
    CunningCard.Aid,
    CunningCard.Influence,
    CunningCard.Dispute,
    CunningCard.Edict,
    CunningCard.Resist,
    CunningCard.Quell,
    CunningCard.Muster,
    CunningCard.Suppress
]

export const CARDS_PER_PLAYER = 8
export const CUNNING_CARDS_PER_PLAYER = 3

const SUPPORT_CARDS = [
    ActionCard.ScottishSupport,
    ActionCard.WelshSupport,
    ActionCard.EnglishSupport
] as const

// The cards everyone holds, in the order they are held. With cunning actions they take the place
// of the three supports.
export function commonHand(cunningActions: boolean): ActionCard[] {
    return [
        ...(cunningActions ? [] : SUPPORT_CARDS),
        ActionCard.Assemble,
        ActionCard.Assemble,
        ActionCard.Negotiate,
        ActionCard.Manoeuvre,
        ActionCard.Outmanoeuvre
    ]
}

export function isCunningCard(card: Card): card is CunningCard {
    return CUNNING_CARDS.some((cunning) => cunning === card)
}
