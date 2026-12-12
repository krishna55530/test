// Simple Express server, JSON accounts, and online chess games.
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const fs = require("fs");
const path = require("path");
const ChessRules = require("./public/chess-rules.js");

const app = express();
const server = http.createServer(app);
const sockets = new WebSocket.Server({ server });
const usersFile = path.join(__dirname, "users.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Read and write the accounts in users.json.
function readUsers() {
    return JSON.parse(fs.readFileSync(usersFile, "utf8"));
}

function saveUsers(users) {
    fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
}

// Create an account.
app.post("/api/register", (req, res) => {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");

    if (!username || !password) {
        return res.status(400).json({ error: "Enter a username and password." });
    }

    const users = readUsers();
    const key = username.toLowerCase();

    if (users[key]) {
        return res.status(409).json({ error: "That username is already taken." });
    }

    users[key] = { username, password };
    saveUsers(users);
    res.json({ username });
});

// Log in to an existing account.
app.post("/api/login", (req, res) => {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");
    const user = readUsers()[username.toLowerCase()];

    if (!user || user.password !== password) {
        return res.status(401).json({ error: "Incorrect username or password." });
    }

    res.json({ username: user.username });
});

// Send a message if the player is still connected.
function send(player, message) {
    if (player && player.readyState === WebSocket.OPEN) {
        player.send(JSON.stringify(message));
    }
}

// Start a game between two connected players.
let waitingPlayer = null;

function startGame(white, black) {
    const game = { white, black, state: ChessRules.initial() };
    white.game = game;
    black.game = game;
    white.color = "w";
    black.color = "b";

    send(white, { type: "start", color: "w", opponent: black.username });
    send(black, { type: "start", color: "b", opponent: white.username });
}

sockets.on("connection", (player, request) => {
    const url = new URL(request.url, "http://localhost");
    const mode = url.searchParams.get("mode");
    player.username = url.searchParams.get("name") || "Guest";

    // Pair players in the order they connect.
    if (mode === "pvp") {
        if (waitingPlayer) {
            startGame(waitingPlayer, player);
            waitingPlayer = null;
        } else {
            waitingPlayer = player;
            send(player, { type: "waiting" });
        }
    } else {
        send(player, { type: "ready" });
    }

    player.on("message", data => {
        if (!player.game) return;

        let message;
        try {
            message = JSON.parse(data.toString());
        } catch {
            return;
        }

        const game = player.game;
        const opponent = player.color === "w" ? game.black : game.white;

        if (message.type === "move" && game.state.turn === player.color) {
            const move = ChessRules.legal(game.state).find(item =>
                ChessRules.same(item, message.move)
            );

            if (!move) return;

            game.state = ChessRules.apply(game.state, move);
            const update = {
                type: "move",
                state: game.state,
                status: ChessRules.status(game.state)
            };

            send(game.white, update);
            send(game.black, update);
        }

        if (message.type === "resign") {
            send(player, { type: "ended", text: "You resigned." });
            send(opponent, { type: "ended", text: "Your opponent resigned. You win!" });
            game.white.game = null;
            game.black.game = null;
        }
    });

    player.on("close", () => {
        if (waitingPlayer === player) waitingPlayer = null;

        if (player.game) {
            const game = player.game;
            const opponent = player.color === "w" ? game.black : game.white;
            send(opponent, { type: "ended", text: "Your opponent disconnected." });
            game.white.game = null;
            game.black.game = null;
        }
    });
});

const PORT = 3000;
server.listen(PORT, () => console.log(`Chess is running at http://localhost:${PORT}`));
