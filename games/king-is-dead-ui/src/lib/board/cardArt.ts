import { ActionCard, type Card, CunningCard } from '@tabletop/king-is-dead'
import aid from '$lib/images/cards/aid.webp'
import ambush from '$lib/images/cards/ambush.webp'
import assemble from '$lib/images/cards/assemble.webp'
import back from '$lib/images/cards/back.webp'
import dispute from '$lib/images/cards/dispute.webp'
import edict from '$lib/images/cards/edict.webp'
import englishSupport from '$lib/images/cards/englishSupport.webp'
import influence from '$lib/images/cards/influence.webp'
import manoeuvre from '$lib/images/cards/manoeuvre.webp'
import march from '$lib/images/cards/march.webp'
import muster from '$lib/images/cards/muster.webp'
import negotiate from '$lib/images/cards/negotiate.webp'
import outmanoeuvre from '$lib/images/cards/outmanoeuvre.webp'
import plot from '$lib/images/cards/plot.webp'
import quell from '$lib/images/cards/quell.webp'
import resist from '$lib/images/cards/resist.webp'
import scottishSupport from '$lib/images/cards/scottishSupport.webp'
import spy from '$lib/images/cards/spy.webp'
import suppress from '$lib/images/cards/suppress.webp'
import welshSupport from '$lib/images/cards/welshSupport.webp'

// Painted by scripts/render-cards.mjs.
export const CARD_ART: Record<Card, string> = {
    [ActionCard.ScottishSupport]: scottishSupport,
    [ActionCard.WelshSupport]: welshSupport,
    [ActionCard.EnglishSupport]: englishSupport,
    [ActionCard.Assemble]: assemble,
    [ActionCard.Negotiate]: negotiate,
    [ActionCard.Manoeuvre]: manoeuvre,
    [ActionCard.Outmanoeuvre]: outmanoeuvre,
    [CunningCard.Spy]: spy,
    [CunningCard.Ambush]: ambush,
    [CunningCard.March]: march,
    [CunningCard.Plot]: plot,
    [CunningCard.Aid]: aid,
    [CunningCard.Influence]: influence,
    [CunningCard.Dispute]: dispute,
    [CunningCard.Edict]: edict,
    [CunningCard.Resist]: resist,
    [CunningCard.Quell]: quell,
    [CunningCard.Muster]: muster,
    [CunningCard.Suppress]: suppress
}
export const CARD_BACK = back

// Fetches every card ahead, so that one first seen as it is played does not come up blank.
export function fetchCardArt() {
    for (const url of [...Object.values(CARD_ART), CARD_BACK]) new Image().src = url
}
