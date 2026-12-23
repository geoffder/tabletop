import { parentPort } from 'node:worker_threads'
import { renderBoard } from './board.mjs'
import { renderPiece, renderShadow } from './pieces.mjs'

// Renders one task: a band of rows of a board's image, or a piece or its shadow.
parentPort.on('message', (task) => {
    if (task.kind === 'board') {
        parentPort.postMessage(renderBoard(task.size, task))
    } else if (task.kind === 'shadow') {
        parentPort.postMessage(renderShadow(task.piece, task))
    } else {
        parentPort.postMessage(renderPiece(task.piece, task.paint, task))
    }
})
