export enum MachineState {
    // Play a card, or pass.
    TakingTurn = 'TakingTurn',
    // A card played, its player summons a follower.
    Summoning = 'Summoning',
    // Everyone has passed.
    PowerStruggle = 'PowerStruggle',
    EndOfGame = 'EndOfGame'
}
