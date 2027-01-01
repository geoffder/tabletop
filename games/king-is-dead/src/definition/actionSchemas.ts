import type * as Type from 'typebox'
import { ActionType } from './actions.js'
import { Pass } from '../actions/pass.js'
import { PlayCard } from '../actions/playCard.js'
import { ResolveStruggle } from '../actions/resolveStruggle.js'
import { SummonFollower } from '../actions/summonFollower.js'

export const KingIsDeadActionSchemas = {
    [ActionType.PlayCard]: PlayCard,
    [ActionType.SummonFollower]: SummonFollower,
    [ActionType.Pass]: Pass,
    [ActionType.ResolveStruggle]: ResolveStruggle
} satisfies Record<ActionType, Type.TSchema>
