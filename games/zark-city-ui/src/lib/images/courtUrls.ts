import { ZarkSuit } from '@tabletop/zark-city'
import jackOfStars from './courts/jack_of_stars.webp'
import queenOfStars from './courts/queen_of_stars.webp'
import kingOfStars from './courts/king_of_stars.webp'
import jackOfSpades from './courts/jack_of_spades.webp'
import queenOfSpades from './courts/queen_of_spades.webp'
import kingOfSpades from './courts/king_of_spades.webp'
import jackOfHearts from './courts/jack_of_hearts.webp'
import queenOfHearts from './courts/queen_of_hearts.webp'
import kingOfHearts from './courts/king_of_hearts.webp'
import jackOfClubs from './courts/jack_of_clubs.webp'
import queenOfClubs from './courts/queen_of_clubs.webp'
import kingOfClubs from './courts/king_of_clubs.webp'
import jackOfDiamonds from './courts/jack_of_diamonds.webp'
import queenOfDiamonds from './courts/queen_of_diamonds.webp'
import kingOfDiamonds from './courts/king_of_diamonds.webp'

// Every court figure's size in pixels, as cut to its frame.
export const COURT_SIZE = { width: 199, height: 380 }

// The court figures: Dmitry Fomin's English pattern courts (Wikimedia Commons, CC0), their pips
// and indices taken off and cut to their frames; the Stars' are the Diamonds' mirrored, their
// red turned amber.
export const COURT_URLS: Record<ZarkSuit, Record<number, string>> = {
    [ZarkSuit.Stars]: { 11: jackOfStars, 12: queenOfStars, 13: kingOfStars },
    [ZarkSuit.Spades]: { 11: jackOfSpades, 12: queenOfSpades, 13: kingOfSpades },
    [ZarkSuit.Hearts]: { 11: jackOfHearts, 12: queenOfHearts, 13: kingOfHearts },
    [ZarkSuit.Clubs]: { 11: jackOfClubs, 12: queenOfClubs, 13: kingOfClubs },
    [ZarkSuit.Diamonds]: { 11: jackOfDiamonds, 12: queenOfDiamonds, 13: kingOfDiamonds }
}
