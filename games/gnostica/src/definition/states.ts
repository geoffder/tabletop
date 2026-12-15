export enum MachineState {
    // Every colour bids a card face down for first place.
    Bidding = 'Bidding',
    // In reverse turn order, each colour takes bid cards back up to six.
    TakingBidCards = 'TakingBidCards',
    // A free discard and draw after the previous turn repeated a position.
    RefreshingFirst = 'RefreshingFirst',
    // The Star Wheel's zodiac pyramid is placed or moved.
    MovingZodiac = 'MovingZodiac',
    // The turn's one option: activate, play, draw, orient, or place a first pyramid.
    ChoosingOption = 'ChoosingOption',
    // The powers of the card being used, one at a time.
    UsingPowers = 'UsingPowers',
    // End the turn, or end it and call a challenge.
    FinishingTurn = 'FinishingTurn',
    EndOfGame = 'EndOfGame'
}
