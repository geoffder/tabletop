import type * as Type from 'typebox'
import { ActionType } from './actions.js'
import { March } from '../actions/march.js'
import { DrawCard } from '../actions/drawCard.js'
import { TakeCard } from '../actions/takeCard.js'
import { Occupy } from '../actions/occupy.js'
import { LevyTaxes } from '../actions/levyTaxes.js'
import { RecallGuard } from '../actions/recallGuard.js'
import { EndTurn } from '../actions/endTurn.js'
import { FillMarket } from '../actions/fillMarket.js'

export const AlexandrosActionSchemas = {
    [ActionType.March]: March,
    [ActionType.DrawCard]: DrawCard,
    [ActionType.TakeCard]: TakeCard,
    [ActionType.Occupy]: Occupy,
    [ActionType.LevyTaxes]: LevyTaxes,
    [ActionType.RecallGuard]: RecallGuard,
    [ActionType.EndTurn]: EndTurn,
    [ActionType.FillMarket]: FillMarket
} satisfies Record<ActionType, Type.TSchema>
