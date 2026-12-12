// Board display and controls for computer and online games.
const board = document.getElementById("board");
const status = document.getElementById("status");
const message = document.getElementById("message");
const mode = new URLSearchParams(location.search).get("mode");

const pieces = {
    wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
    bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟"
};

let game = ChessRules.initial();
let selected = null;
let myColor = "w";
let waiting = false;
let ended = false;
let socket = null;

// Draw all 64 squares.
function drawBoard() {
    board.innerHTML = "";

    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const square = document.createElement("button");
            const piece = game.b[row][col];

            square.className = "square " + ((row + col) % 2 ? "dark" : "light");
            square.textContent = piece ? pieces[piece] : "";
            square.type = "button";

            if (selected && selected[0] === row && selected[1] === col) {
                square.classList.add("selected");
            }

            square.onclick = () => clickSquare(row, col);
            board.appendChild(square);
        }
    }

    if (!ended) status.textContent = ChessRules.status(game).text;
}

// Select a piece, or move the selected piece to a square.
function clickSquare(row, col) {
    if (ended || waiting || game.turn !== myColor) return;

    const piece = game.b[row][col];

    if (selected) {
        const move = ChessRules.legal(game).find(item =>
            item.from[0] === selected[0] &&
            item.from[1] === selected[1] &&
            item.to[0] === row &&
            item.to[1] === col
        );

        if (move) {
            makeMove(move);
            return;
        }
    }

    selected = piece && piece[0] === myColor ? [row, col] : null;
    drawBoard();
}

// Apply a move and send it to the other player when online.
function makeMove(move) {
    game = ChessRules.apply(game, move);
    selected = null;

    if (mode === "pvp" && socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "move", move }));
    }

    drawBoard();

    const result = ChessRules.status(game);
    if (result.over) {
        ended = true;
        message.textContent = result.text;
        status.textContent = result.text;
    } else if (mode !== "pvp" && game.turn === "b") {
        setTimeout(computerMove, 400);
    }
}

// The computer chooses any legal move at random.
function computerMove() {
    if (ended) return;

    const moves = ChessRules.legal(game);
    if (moves.length) {
        const randomMove = moves[Math.floor(Math.random() * moves.length)];
        makeMove(randomMove);
    }
}

// Connect to the server for online games.
function connect() {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const username = localStorage.getItem("chessUsername") || "Guest";

    socket = new WebSocket(
        `${protocol}//${location.host}?mode=${mode}&name=${encodeURIComponent(username)}`
    );

    socket.onmessage = event => {
        const data = JSON.parse(event.data);

        if (data.type === "waiting") {
            waiting = true;
            status.textContent = "Waiting for another player...";
        }

        if (data.type === "start") {
            waiting = false;
            myColor = data.color;
            game = ChessRules.initial();
            status.textContent = `Playing ${data.opponent}. You are ${myColor === "w" ? "White" : "Black"}.`;
            drawBoard();
        }

        if (data.type === "move") {
            game = data.state;
            selected = null;
            drawBoard();

            if (data.status.over) {
                ended = true;
                message.textContent = data.status.text;
                status.textContent = data.status.text;
            }
        }

        if (data.type === "ended") {
            ended = true;
            message.textContent = data.text;
            status.textContent = data.text;
        }
    };

    socket.onclose = () => {
        if (mode === "pvp" && !ended) {
            waiting = true;
            status.textContent = "Disconnected. Refresh to reconnect.";
        }
    };

    socket.onerror = () => {
        status.textContent = "Could not connect to the server.";
    };
}

document.getElementById("resign").onclick = () => {
    if (ended) return;

    if (mode === "pvp" && socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "resign" }));
    }

    ended = true;
    message.textContent = "You resigned.";
    status.textContent = message.textContent;
};

document.getElementById("restart").onclick = () => {
    if (mode === "pvp") {
        location.reload();
        return;
    }

    game = ChessRules.initial();
    selected = null;
    ended = false;
    message.textContent = "";
    myColor = "w";
    drawBoard();
};

if (mode === "pvp") {
    document.getElementById("restart").hidden = true;
    connect();
} else status.textContent = "You are White. The computer is Black.";
drawBoard();
