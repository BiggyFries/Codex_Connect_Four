const BOARD_ROWS = 6;
const BOARD_COLS = 7;
const EMPTY_BOARD = () => Array.from({ length: BOARD_ROWS }, () => Array(BOARD_COLS).fill(0));

const state = {
  room: null,
  serverUrl: null,
  socket: null,
  playerNumber: 0,
  board: EMPTY_BOARD(),
  currentPlayer: 1,
  status: "waiting",
  winner: null,
  players: { 1: null, 2: null },
  lastMessage: "",
};

const elements = {
  board: document.getElementById("board"),
  cellTemplate: document.getElementById("cellTemplate"),
  serverUrl: document.getElementById("serverUrl"),
  roomCode: document.getElementById("roomCode"),
  createRoom: document.getElementById("createRoom"),
  joinRoom: document.getElementById("joinRoom"),
  copyLink: document.getElementById("copyLink"),
  resetGame: document.getElementById("resetGame"),
  connectionStatus: document.getElementById("connectionStatus"),
  gameStatus: document.getElementById("gameStatus"),
  turnStatus: document.getElementById("turnStatus"),
  playerOneStatus: document.getElementById("playerOneStatus"),
  playerTwoStatus: document.getElementById("playerTwoStatus"),
};

const renderBoard = () => {
  elements.board.innerHTML = "";
  state.board.forEach((row, rowIndex) => {
    row.forEach((cell, colIndex) => {
      const cellButton = elements.cellTemplate.content.firstElementChild.cloneNode(true);
      if (cell === 1) cellButton.classList.add("red");
      if (cell === 2) cellButton.classList.add("yellow");
      cellButton.dataset.column = colIndex;
      cellButton.dataset.row = rowIndex;
      cellButton.disabled = !canPlay() || !isColumnPlayable(colIndex);
      elements.board.appendChild(cellButton);
    });
  });
};

const setStatusText = (text, subtext = "") => {
  elements.gameStatus.textContent = text;
  elements.turnStatus.textContent = subtext;
};

const updatePlayersUI = () => {
  elements.playerOneStatus.textContent = state.players[1] ? "Connected" : "Open";
  elements.playerTwoStatus.textContent = state.players[2] ? "Connected" : "Open";
};

const canPlay = () => {
  if (state.status !== "playing") return false;
  return state.playerNumber === state.currentPlayer;
};

const isColumnPlayable = (colIndex) => {
  return state.board[0][colIndex] === 0;
};

const setConnectionStatus = (status) => {
  elements.connectionStatus.textContent = status;
};

const setRoom = (roomCode) => {
  state.room = roomCode;
  elements.roomCode.value = roomCode;
};

const persistServerUrl = (value) => {
  state.serverUrl = value;
  localStorage.setItem("connect4ServerUrl", value);
};

const loadServerUrl = () => {
  const saved = localStorage.getItem("connect4ServerUrl");
  if (saved) {
    elements.serverUrl.value = saved;
    state.serverUrl = saved;
  }
};

const connect = () => {
  if (!state.serverUrl || !state.room) {
    alert("Add both the server URL and room code.");
    return;
  }

  const websocketUrl = state.serverUrl.replace(/^http/, "ws").replace(/\/$/, "");
  const url = `${websocketUrl}/ws?room=${encodeURIComponent(state.room)}`;
  if (state.socket) {
    state.socket.close();
  }

  setConnectionStatus("Connecting…");
  const socket = new WebSocket(url);
  state.socket = socket;

  socket.addEventListener("open", () => {
    setConnectionStatus("Connected");
  });

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.type === "init") {
      state.playerNumber = message.playerNumber;
      state.board = message.state.board;
      state.currentPlayer = message.state.currentPlayer;
      state.status = message.state.status;
      state.winner = message.state.winner;
      state.players = message.state.players;
      updateGameStatus();
      updatePlayersUI();
      renderBoard();
    }
    if (message.type === "state") {
      state.board = message.state.board;
      state.currentPlayer = message.state.currentPlayer;
      state.status = message.state.status;
      state.winner = message.state.winner;
      state.players = message.state.players;
      updateGameStatus();
      updatePlayersUI();
      renderBoard();
    }
    if (message.type === "notice") {
      setStatusText(message.title, message.detail);
    }
  });

  socket.addEventListener("close", () => {
    setConnectionStatus("Disconnected");
    setStatusText("Disconnected", "Refresh or reconnect to play.");
  });

  socket.addEventListener("error", () => {
    setConnectionStatus("Error");
  });
};

const updateGameStatus = () => {
  if (state.status === "waiting") {
    setStatusText("Waiting for players…", "Invite a friend to join.");
    return;
  }
  if (state.status === "won") {
    const winnerText = state.winner ? `Player ${state.winner} wins!` : "We have a winner!";
    setStatusText(winnerText, "Press reset to play again.");
    return;
  }
  if (state.status === "draw") {
    setStatusText("Draw game", "Press reset to play again.");
    return;
  }
  const turnPlayer = state.currentPlayer === 1 ? "Player 1 (Red)" : "Player 2 (Yellow)";
  const yourTurn = state.playerNumber === state.currentPlayer ? "Your turn" : "Waiting for opponent";
  setStatusText(`${turnPlayer}'s move`, yourTurn);
};

const sendMessage = (payload) => {
  if (!state.socket || state.socket.readyState !== WebSocket.OPEN) return;
  state.socket.send(JSON.stringify(payload));
};

const handleBoardClick = (event) => {
  const target = event.target.closest(".cell");
  if (!target) return;
  if (!canPlay()) return;
  const column = Number(target.dataset.column);
  if (!isColumnPlayable(column)) return;
  sendMessage({ type: "drop", column });
};

const handleReset = () => {
  sendMessage({ type: "reset" });
};

const copyRoomLink = async () => {
  if (!state.serverUrl || !state.room) return;
  const url = new URL(window.location.href);
  url.searchParams.set("room", state.room);
  await navigator.clipboard.writeText(url.toString());
  elements.copyLink.textContent = "Copied!";
  setTimeout(() => {
    elements.copyLink.textContent = "Copy room link";
  }, 1500);
};

const createRoomCode = () => {
  const code = `biggy-${Math.random().toString(36).slice(2, 8)}`;
  setRoom(code);
  connect();
};

const joinRoom = () => {
  const code = elements.roomCode.value.trim();
  if (!code) return;
  setRoom(code);
  connect();
};

elements.board.addEventListener("click", handleBoardClick);
elements.createRoom.addEventListener("click", createRoomCode);
elements.joinRoom.addEventListener("click", joinRoom);
elements.copyLink.addEventListener("click", copyRoomLink);
elements.resetGame.addEventListener("click", handleReset);
elements.serverUrl.addEventListener("change", (event) => persistServerUrl(event.target.value.trim()));

const init = () => {
  loadServerUrl();
  const urlParams = new URLSearchParams(window.location.search);
  const roomParam = urlParams.get("room");
  if (roomParam) {
    setRoom(roomParam);
  }
  renderBoard();
  updateGameStatus();
};

init();
