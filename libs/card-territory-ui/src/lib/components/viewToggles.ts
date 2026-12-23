// The icons the view menu draws by its rows.
export type ToggleIcon =
    | 'flat'
    | 'square'
    | 'turn'
    | 'plain'
    | 'wash'
    | 'names'
    | 'index'
    | 'coins'
    | 'coinSize'
    | 'recent'
    | 'auto'

// A row of the view menu that turns a setting on or off.
export type ViewToggle = {
    label: string
    icon: ToggleIcon
    pressed: () => boolean
    onToggle: () => void
    // Left out of the menu while it would do nothing.
    hidden?: () => boolean
}
