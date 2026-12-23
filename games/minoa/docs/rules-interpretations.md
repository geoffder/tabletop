# Minoa rules interpretations

Source: Dieter Stein's rules at https://spielstein.com/games/minoa/rules (version of 1 February 2012) and their figures. RulesPal's copy of the nestorgames rulebook (https://rulespal.com/minoa/rulebook) agrees except where noted. Each reading below has a test in `src/definition/game.spec.ts` or `src/definition/competition.spec.ts`.

## The board

- **Geometry.** The board is a hexagon of 61 posts, five to a side, whose lines make 96 triangles: 24 edge lines on the outer bound and 132 inner lines. The coloured sticks (12, 8 or 6 each for two, three or four players) fill the 24 edge lines exactly. _Tests: has 61 posts, 156 lines of which 24 are edge lines, and 96 triangles; starts … with %i coloured sticks each._

## Placing sticks

- **One stick a turn, its colour set by the line.** Black sticks go only on inner lines and coloured sticks only on edge lines, so a line names the move: an edge line takes one of the player's own sticks, an inner line a black one. _Test: puts the player's own colour on an edge line and black on an inner line._
- **A player with no coloured sticks left** may still place black ones. _Test: offers no edge line to a player whose coloured sticks are all placed._
- **Closing a region.** A region is a set of triangles joined across lines without a black stick. A black stick may not leave any region touching no edge line (the third figure's thin red lines). A black stick that closes off a region with an edge line, or divides nothing, is allowed. _Tests: refuses a black stick that closes off a region touching no edge line; allows a black stick that closes off a region with an edge line; allows a black stick that divides nothing; finds the same black lines as trying each line in turn._

## Choices the rules leave open (agreed with the user, 2026-12-22)

- **Players and seats.** Two to four players, seated red, blue, yellow, green clockwise; red moves first. Four players play as partners facing each other, red with yellow and blue with green. A First player option (Random, Game creator, Opponent) chooses who takes red; with three or four players, Opponent gives it to the creator's left-hand neighbour, and the order round the table is otherwise drawn by lot. _Tests: Minoa setup; Minoa first player; Minoa tournaments._
- **No cap on black sticks.** The rules' "about 60" is all a game can use: every region keeps an edge line, so there are at most 24, and each stays joined, so at least 96 − 24 = 72 of the 132 inner lines stay open and at most 60 take a black stick. Black sticks are therefore limited only by the lines that take one. _Test: ends every random game … (never more than 60 black sticks)._
- **Scoring.** A region scores its triangles for a colour once every edge line it touches holds that colour. A region with a vacant edge line, or whose edge shows two colours, scores for no one; in the four-player game a region bordered by both partners' colours scores for neither. Partners add their scores. Scores only grow: a black stick dividing a scored region leaves both parts to the same colour. _Tests: Minoa regions._
- **Filling the edge.** As soon as a player places their last coloured stick and exactly one other player still holds coloured sticks, those sticks fill every vacant edge line at once, before the next turn. With two or more others still holding sticks, nothing is filled. _Tests: Minoa filling the edge._
- **End of the game.** The game ends after any move that leaves every region assigned to a colour, or when the player to move has no stick they can place (no coloured sticks and no inner line that takes a black one). The second ending can happen only with three or four players: with two, the last coloured sticks fill the edge. _Tests: ends when every region is assigned; ends when the player to move has no stick they can place._
- **Winning.** The side with the most triangles wins. Sides tied at the top share a draw (the platform records each tied player as a winner). The final score of each player is their side's total. _Tests: is a draw when the sides tie; shares a draw among the players tied at the top of three; gives partners their side total and the win together._
- **No swap rule**: the published rules have none.

## Notation

- Posts are named as Abalone names its spaces: rows A (the bottom) to I (the top), numbered along the diagonals 1–9. A stick is named by the posts at its ends (C3–D4). No other implementation's notation was found to follow.
