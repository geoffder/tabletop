export enum MachineState {
    // Move a pawn, build beside one without moving, or place a new pawn.
    TakingTurn = 'TakingTurn',
    // The pawn just moved builds its fence.
    BuildingFence = 'BuildingFence',
    EndOfGame = 'EndOfGame'
}
