// Basic chess rules written for this project (no chess library).
const ChessRules = (() => {
    const startingBoard = [
        ["bR", "bN", "bB", "bQ", "bK", "bB", "bN", "bR"],
        ["bP", "bP", "bP", "bP", "bP", "bP", "bP", "bP"],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        ["wP", "wP", "wP", "wP", "wP", "wP", "wP", "wP"],
        ["wR", "wN", "wB", "wQ", "wK", "wB", "wN", "wR"]
    ];

    const directions = {
        B: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
        R: [[-1, 0], [1, 0], [0, -1], [0, 1]],
        Q: [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]
    };

    function initial() {
        return {
            b: startingBoard.map(row => [...row]),
            turn: "w"
        };
    }

    function inside(row, col) {
        return row >= 0 && row < 8 && col >= 0 && col < 8;
    }

    function pieceColor(piece) {
        return piece ? piece[0] : null;
    }

    // Check whether a square is attacked by the given color.
    function isAttacked(game, row, col, byColor) {
        const board = game.b;
        const pawnDirection = byColor === "w" ? -1 : 1;
        const pawnRow = row - pawnDirection;

        for (const dc of [-1, 1]) {
            if (inside(pawnRow, col + dc) && board[pawnRow][col + dc] === byColor + "P") {
                return true;
            }
        }

        const knightMoves = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1]
        ];

        for (const [dr, dc] of knightMoves) {
            if (inside(row + dr, col + dc) && board[row + dr][col + dc] === byColor + "N") {
                return true;
            }
        }

        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;

                let r = row + dr;
                let c = col + dc;
                let distance = 1;

                while (inside(r, c)) {
                    const piece = board[r][c];

                    if (piece) {
                        if (pieceColor(piece) === byColor) {
                            const type = piece[1];
                            if (type === "Q" || (type === "K" && distance === 1)) return true;
                            if (type === "B" && dr !== 0 && dc !== 0) return true;
                            if (type === "R" && (dr === 0 || dc === 0)) return true;
                        }
                        break;
                    }

                    r += dr;
                    c += dc;
                    distance++;
                }
            }
        }

        return false;
    }

    function inCheck(game, color) {
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                if (game.b[row][col] === color + "K") {
                    return isAttacked(game, row, col, color === "w" ? "b" : "w");
                }
            }
        }
        return true;
    }

    // Generate moves before checking whether they leave the king in check.
    function possibleMoves(game, color) {
        const moves = [];
        const board = game.b;

        function add(fromRow, fromCol, toRow, toCol, promotion = null) {
            if (board[toRow][toCol] && board[toRow][toCol][1] === "K") return;
            moves.push({
                from: [fromRow, fromCol],
                to: [toRow, toCol],
                promotion
            });
        }

        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = board[row][col];
                if (pieceColor(piece) !== color) continue;

                const type = piece[1];

                if (type === "P") {
                    const step = color === "w" ? -1 : 1;
                    const startRow = color === "w" ? 6 : 1;
                    const lastRow = color === "w" ? 0 : 7;

                    if (inside(row + step, col) && !board[row + step][col]) {
                        add(row, col, row + step, col, row + step === lastRow ? "Q" : null);

                        if (row === startRow && !board[row + 2 * step][col]) {
                            add(row, col, row + 2 * step, col);
                        }
                    }

                    for (const dc of [-1, 1]) {
                        const targetRow = row + step;
                        const targetCol = col + dc;
                        if (inside(targetRow, targetCol) &&
                            board[targetRow][targetCol] &&
                            pieceColor(board[targetRow][targetCol]) !== color) {
                            add(row, col, targetRow, targetCol,
                                targetRow === lastRow ? "Q" : null);
                        }
                    }
                } else if (type === "N" || type === "K") {
                    const steps = type === "N"
                        ? [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
                        : [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

                    for (const [dr, dc] of steps) {
                        const r = row + dr;
                        const c = col + dc;
                        if (inside(r, c) && pieceColor(board[r][c]) !== color) {
                            add(row, col, r, c);
                        }
                    }
                } else {
                    for (const [dr, dc] of directions[type]) {
                        let r = row + dr;
                        let c = col + dc;

                        while (inside(r, c)) {
                            if (pieceColor(board[r][c]) === color) break;
                            add(row, col, r, c);
                            if (board[r][c]) break;
                            r += dr;
                            c += dc;
                        }
                    }
                }
            }
        }

        return moves;
    }

    function apply(game, move) {
        const next = {
            b: game.b.map(row => [...row]),
            turn: game.turn === "w" ? "b" : "w"
        };
        const [fromRow, fromCol] = move.from;
        const [toRow, toCol] = move.to;
        const piece = next.b[fromRow][fromCol];

        next.b[fromRow][fromCol] = null;
        next.b[toRow][toCol] = move.promotion ? piece[0] + move.promotion : piece;
        return next;
    }

    function legal(game, color = game.turn) {
        return possibleMoves(game, color).filter(move =>
            !inCheck(apply(game, move), color)
        );
    }

    function status(game) {
        const moves = legal(game);
        const check = inCheck(game, game.turn);

        if (moves.length === 0) {
            if (check) {
                return {
                    over: true,
                    text: game.turn === "w" ? "Checkmate. Black wins." : "Checkmate. White wins."
                };
            }
            return { over: true, text: "Draw by stalemate." };
        }

        return {
            over: false,
            text: (game.turn === "w" ? "White" : "Black") + " to move" + (check ? " — check" : "")
        };
    }

    function sameMove(first, second) {
        return first.from[0] === second.from[0] &&
            first.from[1] === second.from[1] &&
            first.to[0] === second.to[0] &&
            first.to[1] === second.to[1];
    }

    return { initial, legal, apply, status, same: sameMove };
})();

if (typeof module !== "undefined") module.exports = ChessRules;
