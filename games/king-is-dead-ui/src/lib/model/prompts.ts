import { ActionCard, type Card, CunningCard } from '@tabletop/king-is-dead'
import type { Choice } from './choices.js'

const SWAP_FIRST: Partial<Record<Card, string>> = {
    [ActionCard.Manoeuvre]: 'Choose a follower to swap',
    [ActionCard.Outmanoeuvre]: 'Choose followers to swap: one for two next door',
    [CunningCard.Influence]: 'Choose who to swap: one English for two others',
    [CunningCard.Dispute]: 'Choose who to swap: one Welsh for another',
    [CunningCard.Edict]: 'Choose who to swap: two Scots for two others next door'
}

// What to choose next for a card, once `made` choices have been made for it.
export function promptFor(card: Card, next: readonly Choice[], made: number): string {
    const [choice] = next
    switch (choice?.kind) {
        case 'region':
            return regionPrompt(card)
        case 'follower':
            return followerPrompt(card, made)
        case 'supply':
            if (card === CunningCard.Aid) return 'Choose which faction to bring'
            return card === CunningCard.Suppress || made > 1
                ? 'Choose who comes from the supply'
                : 'Choose two to come from the supply'
        case 'place':
            return (
                ['Choose a region to trade its place', 'Choose the region to trade with'][made] ??
                'Choose which of the two to fix'
            )
        case undefined:
            return ''
    }
}

function regionPrompt(card: Card): string {
    switch (card) {
        case ActionCard.ScottishSupport:
        case CunningCard.Ambush:
            return 'Choose where two Scots go'
        case ActionCard.WelshSupport:
            return 'Choose where two Welsh go'
        case ActionCard.EnglishSupport:
            return 'Choose where two English go'
        case CunningCard.March:
            return 'Choose where they march'
        case CunningCard.Resist:
            return 'Choose where two come who are not Scots'
        case CunningCard.Quell:
            return 'Choose where a Welsh follower makes way'
        case CunningCard.Muster:
            return 'Choose where a Scot makes way'
        case CunningCard.Suppress:
            return 'Choose where the English are put down'
        default:
            return 'Choose where they go'
    }
}

function followerPrompt(card: Card, made: number): string {
    switch (card) {
        case CunningCard.March:
            return made === 0 ? 'Choose two in a region to march' : 'Choose who marches with them'
        case CunningCard.Ambush:
            return 'Choose who is sent away from there'
        case CunningCard.Suppress:
            return 'Choose who else is sent away'
        case ActionCard.Manoeuvre:
        case CunningCard.Dispute:
            return made === 0 ? (SWAP_FIRST[card] ?? '') : 'Choose who to swap them with'
        default:
            return made === 0 ? (SWAP_FIRST[card] ?? '') : 'Choose the next to swap'
    }
}
