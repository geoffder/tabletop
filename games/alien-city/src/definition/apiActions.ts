import { ActionType } from './actions.js'
import { Build } from '../actions/build.js'
import { CapTower } from '../actions/capTower.js'
import { SkipCap } from '../actions/skipCap.js'

export const AlienCityApiActions = {
    [ActionType.Build]: Build,
    [ActionType.CapTower]: CapTower,
    [ActionType.SkipCap]: SkipCap
}
