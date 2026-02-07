const BOARD_ROWS = 6;
const BOARD_COLS = 7;

const createEmptyBoard = () =>
  Array.from({ length: BOARD_ROWS }, () => Array(BOARD_COLS).fill(0));

const createInitialState = () => ({
  board: createEmptyBoard(),
  currentPlayer: 1,
  status: "waiting",
  winner: null,
  players: { 1: null, 2: null },
});

const checkWinner = (board, player) => {
  const directions = [
    { dr: 0, dc: 1 },
    { dr: 1, dc: 0 },
    { dr: 1, dc: 1 },
    { dr: 1, dc: -1 },
  ];
  for (let row = 0; row < BOARD_ROWS; row += 1) {
    for (let col = 0; col < BOARD_COLS; col += 1) {
      if (board[row][col] !== player) continue;
      for (const { dr, dc } of directions) {
        let count = 1;
        let r = row + dr;
        let c = col + dc;
        while (
          r >= 0 &&
          r < BOARD_ROWS &&
          c >= 0 &&
          c < BOARD_COLS &&
          board[r][c] === player
        ) {
          count += 1;
          if (count === 4) return true;
          r += dr;
          c += dc;
        }
      }
    }
  }
  return false;
};

const boardIsFull = (board) => board[0].every((cell) => cell !== 0);

const dropDisc = (board, column, player) => {
  for (let row = BOARD_ROWS - 1; row >= 0; row -= 1) {
    if (board[row][column] === 0) {
      board[row][column] = player;
      return true;
    }
  }
  return false;
};

export class ConnectFourRoom {
  constructor(state) {
    this.state = state;
    this.storage = state.storage;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get("Upgrade") === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      const roomState = await this.loadState();
      const playerId = crypto.randomUUID();
      const playerNumber = this.assignPlayer(roomState, playerId);
      server.serializeAttachment({ playerId, playerNumber });
      this.state.acceptWebSocket(server);
      await this.saveState(roomState);

      server.send(
        JSON.stringify({
          type: "init",
          playerNumber,
          state: roomState,
        }),
      );

      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname === "/") {
      return new Response("BiggyFries Connect 4 worker is running.", {
        headers: { "Content-Type": "text/plain" },
      });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(webSocket, message) {
    const data = JSON.parse(message);
    const roomState = await this.loadState();
    const attachment = webSocket.deserializeAttachment();
    if (!attachment) return;

    if (data.type === "drop") {
      const { playerNumber } = attachment;
      if (roomState.status !== "playing") return;
      if (playerNumber !== roomState.currentPlayer) return;
      if (data.column < 0 || data.column >= BOARD_COLS) return;
      if (!dropDisc(roomState.board, data.column, playerNumber)) return;

      if (checkWinner(roomState.board, playerNumber)) {
        roomState.status = "won";
        roomState.winner = playerNumber;
      } else if (boardIsFull(roomState.board)) {
        roomState.status = "draw";
      } else {
        roomState.currentPlayer = roomState.currentPlayer === 1 ? 2 : 1;
      }
      await this.saveState(roomState);
      await this.broadcastState();
    }

    if (data.type === "reset") {
      const fresh = createInitialState();
      fresh.players = roomState.players;
      if (fresh.players[1] && fresh.players[2]) {
        fresh.status = "playing";
      }
      await this.saveState(fresh);
      await this.broadcastState();
    }
  }

  async webSocketClose(webSocket) {
    const attachment = webSocket.deserializeAttachment();
    if (!attachment) return;
    const roomState = await this.loadState();
    let changed = false;
    if (roomState.players[1] === attachment.playerId) {
      roomState.players[1] = null;
      changed = true;
    }
    if (roomState.players[2] === attachment.playerId) {
      roomState.players[2] = null;
      changed = true;
    }
    if (changed) {
      roomState.status = "waiting";
      roomState.winner = null;
      roomState.currentPlayer = 1;
      roomState.board = createEmptyBoard();
      await this.saveState(roomState);
      await this.broadcastState();
    }
  }

  async loadState() {
    const stored = await this.storage.get("roomState");
    if (stored) return stored;
    return createInitialState();
  }

  async saveState(state) {
    await this.storage.put("roomState", state);
  }

  assignPlayer(roomState, playerId) {
    if (!roomState.players[1]) {
      roomState.players[1] = playerId;
    } else if (!roomState.players[2]) {
      roomState.players[2] = playerId;
    }

    if (roomState.players[1] && roomState.players[2]) {
      roomState.status = "playing";
    } else {
      roomState.status = "waiting";
    }

    if (roomState.players[1] === playerId) return 1;
    if (roomState.players[2] === playerId) return 2;
    return 0;
  }

  async broadcastState() {
    const roomState = await this.loadState();
    const payload = JSON.stringify({ type: "state", state: roomState });
    const sockets = this.state.getWebSockets();
    for (const socket of sockets) {
      socket.send(payload);
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/ws")) {
      const roomId = url.searchParams.get("room") || "default";
      const id = env.CONNECT4_ROOM.idFromName(roomId);
      const stub = env.CONNECT4_ROOM.get(id);
      return stub.fetch(request);
    }

    if (url.pathname === "/") {
      return new Response("BiggyFries Connect 4 is online.", {
        headers: { "Content-Type": "text/plain" },
      });
    }

    return new Response("Not found", { status: 404 });
  },
};
