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
    `a region next to one the ${people} control, or next to ${home} while ${home} is undecided`

// What each card does, in full.
export const CARD_RULES: Record<Card, string> = {
    [ActionCard.ScottishSupport]: `Bring two Scottish followers from the supply to ${reach('Scots', 'Moray')}.`,
    [ActionCard.WelshSupport]: `Bring two Welsh followers from the supply to ${reach('Welsh', 'Gwynedd')}.`,
    [ActionCard.EnglishSupport]: `Bring two English followers from the supply to ${reach('English', 'Essex')}.`,
    [ActionCard.Assemble]:
        'Bring one follower of each faction from the supply. Each goes to any region you like, the same one or different ones.',
    [ActionCard.Negotiate]:
        'Swap two undecided regions in the order of the struggles. Then lock one of the two in its new place, so that it cannot be swapped again.',
    [ActionCard.Manoeuvre]: 'Swap one follower in any region with one in any other region.',
    [ActionCard.Outmanoeuvre]: 'Swap one follower in any region with two in a region next to it.',
    [CunningCard.Spy]: 'Copy the latest card of any other player: do what it says.',
    [CunningCard.Ambush]:
        'Bring two Scottish followers from the supply to any region. Then send any one follower from that region back to the supply.',
    [CunningCard.March]: 'Move two followers together from any region to a region next to it.',
    [CunningCard.Plot]:
        'Never played. When the game ends, it counts as one more follower at your court, of whichever faction helps you most. If you are tied for the crown, it wins you the tie.',
    [CunningCard.Aid]:
        'Find the faction with the most followers in the supply, and bring two of them to any one region. If factions are level, choose between them.',
    [CunningCard.Influence]:
        'Swap one English follower in any region with two followers in any other region, each of them Scottish or Welsh.',
    [CunningCard.Dispute]:
        'Swap one Welsh follower in any region with one Scottish or English follower in any other region.',
    [CunningCard.Edict]:
        'Swap two Scottish followers in any region with two followers in a region next to it, each of them Welsh or English.',
    [CunningCard.Resist]: `Bring two followers from the supply, each Welsh or English, to ${reach('Scots', 'Moray')}.`,
    [CunningCard.Quell]: `Choose ${reach('Welsh', 'Gwynedd')}. Send one Welsh follower from there back to the supply, then bring any two followers to it.`,
    [CunningCard.Muster]: `Choose ${reach('Scots', 'Moray')}. Send one Scottish follower from there back to the supply, then bring any two followers to it.`,
    [CunningCard.Suppress]: `Choose ${reach('English', 'Essex')}. Send one English follower and any one other from there back to the supply, then bring any one follower to it.`
}

const near = (people: string, home: string) =>
    `next to a region the ${people} control, or next to ${home} while undecided`

const beside = (people: string, home: string) =>
    `Next to a region the ${people} control, or to undecided ${home}`

// The same in few enough words for the scroll, whose height never changes.
export const CARD_BRIEFS: Record<Card, string> = {
    [ActionCard.ScottishSupport]: `Bring two Scots ${near('Scots', 'Moray')}.`,
    [ActionCard.WelshSupport]: `Bring two Welsh ${near('Welsh', 'Gwynedd')}.`,
    [ActionCard.EnglishSupport]: `Bring two English ${near('English', 'Essex')}.`,
    [ActionCard.Assemble]: 'Bring one follower of each faction, each to any region.',
    [ActionCard.Negotiate]:
        'Swap two regions in the order of the struggles, then lock one in its new place.',
    [ActionCard.Manoeuvre]: 'Swap one follower in any region with one in any other region.',
    [ActionCard.Outmanoeuvre]: 'Swap one follower in any region with two in a region next to it.',
    [CunningCard.Spy]: 'Copy the latest card of any other player.',
    [CunningCard.Ambush]:
        'Bring two Scots to any region, then send any one follower there back to the supply.',
    [CunningCard.March]: 'Move two followers together from any region to a region next to it.',
    [CunningCard.Plot]:
        'Never played. At the end it is one more follower for you, and wins you a tie for the crown.',
    [CunningCard.Aid]:
        'Bring two followers of the faction with the most in the supply to any one region.',
    [CunningCard.Influence]:
        'Swap one English follower with two Scottish or Welsh ones in any other region.',
    [CunningCard.Dispute]:
        'Swap one Welsh follower with one Scottish or English one in any other region.',
    [CunningCard.Edict]:
        'Swap two Scots in any region with two Welsh or English followers in a region next to it.',
    [CunningCard.Resist]: `Bring two Welsh or English followers ${near('Scots', 'Moray')}.`,
    [CunningCard.Quell]: `${beside('Welsh', 'Gwynedd')}: one Welsh follower leaves, then any two come.`,
    [CunningCard.Muster]: `${beside('Scots', 'Moray')}: one Scottish follower leaves, then any two come.`,
    [CunningCard.Suppress]: `${beside('English', 'Essex')}: one English follower and any other leave, then any one comes.`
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
