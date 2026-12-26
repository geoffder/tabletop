// Written by scripts/render-looks.mjs: the frame's pictures, by name.
import boardFace from '../images/looks/board-face.webp'
import boardFrame from '../images/looks/board-frame.webp'
import boardFrameFlat from '../images/looks/board-frame-flat.webp'
import boardShadow from '../images/looks/board-shadow.webp'
import boardShadowFlat from '../images/looks/board-shadow-flat.webp'
import tableSlate from '../images/looks/table-slate.webp'

export const LOOK_URLS: Record<string, string> = {
    'board-face': boardFace,
    'board-frame': boardFrame,
    'board-frame-flat': boardFrameFlat,
    'board-shadow': boardShadow,
    'board-shadow-flat': boardShadowFlat,
    'table-slate': tableSlate
}
