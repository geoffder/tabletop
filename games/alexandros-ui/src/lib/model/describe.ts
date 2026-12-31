import { type Emblem, emblemsOf, EMBLEMS, type Province } from '@tabletop/alexandros'

export function plural(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? '' : 's'}`
}

// Emblems counted, in their usual order: "2 temples, 1 horse".
export function countedEmblems(emblems: readonly Emblem[]): { emblem: Emblem; count: number }[] {
    return EMBLEMS.map((emblem) => ({
        emblem,
        count: emblems.filter((candidate) => candidate === emblem).length
    })).filter(({ count }) => count > 0)
}

export function describeProvince(province: Province, holder?: string): string {
    const emblems = countedEmblems(emblemsOf(province.emblemSpaces))
        .map(({ emblem, count }) => plural(count, emblem))
        .join(', ')
    const whose = holder === undefined ? 'Free province' : `${holder}’s province`
    return `${whose} worth ${province.value}, with ${emblems}`
}
