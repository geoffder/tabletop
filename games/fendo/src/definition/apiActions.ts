import { ActionType } from './actions.js'
import { MovePawn } from '../actions/movePawn.js'
import { BuildFence } from '../actions/buildFence.js'
import { PlacePawn } from '../actions/placePawn.js'

export const FendoApiActions = {
    [ActionType.MovePawn]: MovePawn,
    [ActionType.BuildFence]: BuildFence,
    [ActionType.PlacePawn]: PlacePawn
}
