import { ActionCard, type Card, CunningCard, Faction, Region } from '@tabletop/king-is-dead'

export const CARD_NAMES: Record<Card, string> = {
    [ActionCard.ScottishSupport]: 'Scottish Support',
    [ActionCard.WelshSupport]: 'Welsh Support',
    [ActionCard.EnglishSupport]: 'English Support',
    [ActionCard.Assemble]: 'Assemble',
    [ActionCard.Negotiate]: 'Negotiate',
    [ActionCard.Manoeuvre]: 'Manoeuvre',
    [ActionCard.Outmanoeuvre]: 'Outmanoeuvre',
    [CunningCard.Spy]: 'Spy',
    [CunningCard.Ambush]: 'Ambush',
    [CunningCard.March]: 'March',
    [CunningCard.Plot]: 'Plot',
    [CunningCard.Aid]: 'Aid',
    [CunningCard.Influence]: 'Influence',
    [CunningCard.Dispute]: 'Dispute',
    [CunningCard.Edict]: 'Edict',
    [CunningCard.Resist]: 'Resist',
    [CunningCard.Quell]: 'Quell',
    [CunningCard.Muster]: 'Muster',
    [CunningCard.Suppress]: 'Suppress'
}

const reach = (people: string, home: string) =>
    `a region beside one the ${people} control, or beside ${home} while that is undecided`

// What each card does, in full.
export const CARD_RULES: Record<Card, string> = {
    [ActionCard.ScottishSupport]: `Bring two Scottish followers to ${reach('Scots', 'Moray')}.`,
    [ActionCard.WelshSupport]: `Bring two Welsh followers to ${reach('Welsh', 'Gwynedd')}.`,
    [ActionCard.EnglishSupport]: `Bring two English followers to ${reach('English', 'Essex')}.`,
    [ActionCard.Assemble]: 'Bring one follower of each faction to any regions, together or apart.',
    [ActionCard.Negotiate]:
        'Swap the places of two regions in the order of the struggles, and fix one of them where it now is.',
    [ActionCard.Manoeuvre]: 'Swap a follower in any region with one in any other.',
    [ActionCard.Outmanoeuvre]: 'Swap one follower in any region with two in a region bordering it.',
    [CunningCard.Spy]: 'Do what the latest card another player has played does.',
    [CunningCard.Ambush]:
        'Bring two Scottish followers to any region, then send one follower away from it.',
    [CunningCard.March]: 'Move two followers from one region to a region bordering it.',
    [CunningCard.Plot]:
        'Never played. At the end it counts as a follower of whichever faction serves you best, and it wins you a tie for the crown.',
    [CunningCard.Aid]:
        'Bring two followers of the faction with the most in the supply to any region.',
    [CunningCard.Influence]:
        'Swap an English follower in any region with two who are not English in another.',
    [CunningCard.Dispute]:
        'Swap a Welsh follower in any region with one who is not Welsh in another.',
    [CunningCard.Edict]:
        'Swap two Scottish followers in any region with two who are not Scottish in a region bordering it.',
    [CunningCard.Resist]: `Bring two followers who are not Scottish to ${reach('Scots', 'Moray')}.`,
    [CunningCard.Quell]: `Send a Welsh follower away from ${reach('Welsh', 'Gwynedd')}. Then bring any two to it.`,
    [CunningCard.Muster]: `Send a Scottish follower away from ${reach('Scots', 'Moray')}. Then bring any two to it.`,
    [CunningCard.Suppress]: `Send an English follower and one more away from ${reach('English', 'Essex')}. Then bring any one to it.`
}

export const REGION_NAMES: Record<Region, string> = {
    [Region.Moray]: 'Moray',
    [Region.Strathclyde]: 'Strathclyde',
    [Region.Lancaster]: 'Lancaster',
    [Region.Northumbria]: 'Northumbria',
    [Region.Gwynedd]: 'Gwynedd',
    [Region.Warwick]: 'Warwick',
    [Region.Essex]: 'Essex',
    [Region.Devon]: 'Devon'
}

export const FACTION_ADJECTIVES: Record<Faction, string> = {
    [Faction.Scottish]: 'Scottish',
    [Faction.Welsh]: 'Welsh',
    [Faction.English]: 'English'
}

export const FACTION_PEOPLES: Record<Faction, string> = {
    [Faction.Scottish]: 'Scots',
    [Faction.Welsh]: 'Welsh',
    [Faction.English]: 'English'
}

export function plural(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? '' : 's'}`
}
