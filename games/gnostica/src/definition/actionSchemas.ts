import type * as Type from 'typebox'
import { ActionType } from './actions.js'
import { Bid } from '../actions/bid.js'
import { RevealBids } from '../actions/revealBids.js'
import { TakeBidCards } from '../actions/takeBidCards.js'
import { MoveZodiac } from '../actions/moveZodiac.js'
import { PlacePyramid } from '../actions/placePyramid.js'
import { ActivateCard } from '../actions/activateCard.js'
import { PlayCard } from '../actions/playCard.js'
import { DrawCards } from '../actions/drawCards.js'
import { Orient } from '../actions/orient.js'
import { UsePower } from '../actions/usePower.js'
import { SkipPower } from '../actions/skipPower.js'
import { TurnOverCard } from '../actions/turnOverCard.js'
import { EndTurn } from '../actions/endTurn.js'
import { RollZodiac } from '../actions/rollZodiac.js'

export const GnosticaActionSchemas = {
    [ActionType.Bid]: Bid,
    [ActionType.RevealBids]: RevealBids,
    [ActionType.TakeBidCards]: TakeBidCards,
    [ActionType.MoveZodiac]: MoveZodiac,
    [ActionType.PlacePyramid]: PlacePyramid,
    [ActionType.ActivateCard]: ActivateCard,
    [ActionType.PlayCard]: PlayCard,
    [ActionType.DrawCards]: DrawCards,
    [ActionType.Orient]: Orient,
    [ActionType.UsePower]: UsePower,
    [ActionType.SkipPower]: SkipPower,
    [ActionType.TurnOverCard]: TurnOverCard,
    [ActionType.EndTurn]: EndTurn,
    [ActionType.RollZodiac]: RollZodiac
} satisfies Record<ActionType, Type.TSchema>
