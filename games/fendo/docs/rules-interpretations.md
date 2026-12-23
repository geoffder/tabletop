# Fendo rules interpretations

Source: Dieter Stein's rules at https://spielstein.com/games/fendo/rules (first version 27 April 2014, last edited 17 September 2014) and their figures. RulesPal's copy (https://rulespal.com/fendo/rulebook) agrees. Each reading below has a test in `src/definition/game.spec.ts` or `src/definition/competition.spec.ts`.

## The board

- **A 7×7 board**, squares named A1–G7: letters for the columns from White's left, numbers for the rows from White's side. No other implementation's notation was found to follow. A groove between two squares is named by them, as D4-D5. _Tests: names squares A1 to G7…; has a groove between every two neighbouring squares and none on the rim._
- **Setup.** Each player puts one pawn on the middle square of their own side: White on D1, Orange on D7. The rules' figure shows the two pawns on facing sides; which pair of sides is a matter of how the board is turned. The rest of each set (six pawns) is the player's reserve. _Test: starts each player with one pawn on the middle square of their side._
- **Fences are unlimited.** The rules call for "a sufficient number of sticks (about 50)", not a cap, and the larger boards need more.

## A turn

White moves first. A turn is one of two actions.

- **Move a pawn (optionally) and build a fence.** Choose one of your pawns in the open area. It may move in a straight line along a row or column, any distance, turning once at a right angle if you like, never onto or over a pawn and never across a fence. Then build a fence in an empty groove beside the square it stands on. The pawn may also stay where it is and build beside its own square. _Tests: moves any distance…; stops before a pawn…; never crosses a fence…; then builds with the pawn it moved…; may build without moving._
- **A move needs a fence to follow.** The rules: "a selection and/or move is not possible, if no fence can be built legally at the target space." A pawn may move only to a square where some fence would be legal, and a pawn with no such square, and no legal fence where it stands, cannot be chosen. _Test: needs a fence it can build at the square it stops on._
- **Pawns in closed areas** cannot be chosen. _Test: refuses a pawn in a closed area._
- **Each step is its own action** (move, then build), so Undo takes back the fence before the move, and history shows the turn as one entry.
- **Place a pawn.** Put a pawn from your reserve on an empty square that one of your pawns in the open area could reach in one move (the same straight line with at most one turn). No fence is built. Pawns come out of the reserve lowest id first. _Tests: goes on an empty square one move from a pawn of yours…; takes the next pawn from the reserve and builds no fence; is refused off the reach of your pawns, and once the reserve is empty._

## Fences and areas

- **Areas.** Squares joined across grooves without a fence form an area. An area holding one pawn is closed and belongs to that pawn's colour; the area holding more is the open area. The rules allow no empty areas.
- **A legal fence** either divides nothing, or divides an area so that one side holds exactly one pawn. A fence that would leave an empty area, or two areas each holding several pawns, is illegal. A fence that splits the last open area into two areas of one pawn each is legal and ends the game. _Tests: may divide nothing; may close off an area round exactly one pawn; may not close off an empty area; may not part the open area into two holding several pawns each; may close the last open area into two closed ones._
- **The board's rim** is already a boundary: no fence goes there. _Test: refuses fractional and far-off squares and grooves._

## Passing

- **A player with no action passes**, as the rules say. This happens whenever all of a player's pawns are closed in: they can neither build nor place (placing needs a pawn of theirs in the open area). The pass is recorded on the action that ended the opponent's turn (`passedPlayerId`), and the opponent moves again. _Tests: passes a player with no action…; records no pass when the opponent can act._
- **Neither player stuck at once cannot happen.** The rules do not say what happens if neither player can act, and we agreed with the user (2026-12-23) to end and score the game as it stood. It turns out it can never arise: in any open area, some pawn can build without moving. If a pawn's square has an unfenced side that is not a bridge of the area's grooves, a fence there divides nothing. Otherwise every pawn's square has only bridges; root the area's bridge tree at one pawn and take the pawn furthest from it: the groove leading back towards the root leaves that pawn alone on its side and every other pawn on the other, which is legal. So whoever owns that pawn can act. The turn flow asserts it rather than keeping an ending that never fires. _Test: always leaves some pawn in an open area able to build._

## End of the game

- **The game ends when the last open area is closed**: every area holds one pawn. Each player scores the squares of the areas their pawns hold, and the higher score wins. Players may still have pawns in reserve. _Test: ends when the last fence closes the open area…_
- **No draws.** At the end every square lies in a closed area, so the two scores add up to the board's squares, an odd number on every size.
- **Final scores** are each player's squares. _Tests: ends when the last fence closes…; ends every random game of every size with a single winner._

## Options (agreed with the user, 2026-12-23)

- **Board size**: 7×7 (the default), 9×9 or 11×11, as the rules' variant gives them, still with seven pawns each. On the larger boards the first player to hold a majority of the board (41 of 81, 61 of 121 squares) wins at once. On 7×7 the game plays out even once one colour holds 25 squares: the rules give the early win only to the larger boards. _Tests: ends a 9×9 game as soon as a colour holds 41 squares; plays 7×7 on past a majority._
- **Handicap**: the rules let the stronger player use only 6 or even 5 pawns. The game offers a White's pawns and an Orange's pawns option, each 7 (the default), 6 or 5; the White option decides who plays which colour. _Test: keeps the rest of each set in reserve, fewer under a handicap._
- **Who plays White** at game creation: Random (the default), the game creator, or the opponent. The creator is the seat whose user created the game; in a local game, where every seat belongs to that user, it is the first seat. If the creator does not play, White is drawn by lot. _Tests: gives White to the creator or the opponent when asked; draws White at random when the creator does not play._
- **Tournaments** seat players in order: seat one plays White whatever the option says; the tournament and league forms show the option as "Seat one". _Tests: Fendo tournaments…; The White option at a seated table._
- **No swap rule**: the published rules have none.
