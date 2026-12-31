# Scenarios

Written by `scripts/build-scenarios.mjs`. Alice moves next unless it says otherwise. The positions with a history were played by a simple greedy player, so Undo and the history work in them.

- **Midgame**: three players, about to march. Choose a face-up card, then one of the marked corners: the walls the march would add, the provinces they would close off and what those would be worth are drawn before you commit. Other way steps through every way as short, and so does choosing one of the small dots.
- **Four governors**: four players with taxes worth levying. Levy shows what each player would take in, on the map and in the prompt; levying counts every score up.
- **Take over**: Alice holds the cards to turn Bartholomew out of a province worth 8. Choose it, press another of its emblems to stand the guard there, and press a card to change which ones Bartholomew keeps.
- **Last walls**: two dark walls or fewer are left. A march that needs a red one says that this is the last turn; the turn's two actions still follow it, and then the game ends.
- **Near a hundred**: Alice has 95 points. Levying taxes takes her past 100 and ends the game at once.
- **Any emblem**: no lyre space is free, so the face-up lyre may lead Alexander to the nearest space of any other emblem. The lyre in Alice's hand may not.
- **Finished game**: a game ended by the red walls, to look over the ending and the history.
