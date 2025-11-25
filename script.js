const BOARD_SIZE = 14;
const VOID_SIZE = 3;

const COLORS = {
    RED: 'red',
    BLUE: 'blue',
    YELLOW: 'yellow',
    GREEN: 'green'
};

const PIECES = {
    PAWN: 'pawn',
    ROOK: 'rook',
    KNIGHT: 'knight',
    BISHOP: 'bishop',
    QUEEN: 'queen',
    KING: 'king'
};

// Piece definitions with Unicode characters
const PIECE_SYMBOLS = {
    [PIECES.PAWN]: '♟',
    [PIECES.ROOK]: '♜',
    [PIECES.KNIGHT]: '♞',
    [PIECES.BISHOP]: '♝',
    [PIECES.QUEEN]: '♛',
    [PIECES.KING]: '♚'
};

// --- Global State ---
const boardState = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));
let selectedCell = null;
let currentPlayer = COLORS.RED;
let pendingMoves = {};
let isAnimating = false;
const turnOrder = [COLORS.RED, COLORS.BLUE, COLORS.YELLOW, COLORS.GREEN];
let fogEnabled = false;
let eliminatedPlayers = new Set();

// let playerTypes = ... (Removed for multiplayer)


// --- Sound Manager ---
const SoundManager = {
    ctx: null,
    init: function () {
        window.AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
    },
    playTone: function (freq, type, duration, startTime = 0) {
        if (!this.ctx) this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + startTime);
        gain.gain.setValueAtTime(0.1, this.ctx.currentTime + startTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + startTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(this.ctx.currentTime + startTime);
        osc.stop(this.ctx.currentTime + startTime + duration);
    },
    playMove: function () { this.playTone(300, 'sine', 0.1); },
    playCapture: function () { this.playTone(600, 'triangle', 0.2); },
    playCrash: function () { this.playTone(100, 'sawtooth', 0.4); },
    playVictory: function () {
        const now = 0;
        this.playTone(523.25, 'square', 0.2, now);       // C5
        this.playTone(659.25, 'square', 0.2, now + 0.2); // E5
        this.playTone(783.99, 'square', 0.2, now + 0.4); // G5
        this.playTone(1046.50, 'square', 0.6, now + 0.6); // C6
    },
    playFanfare: function () {
        const now = 0;
        // Trumpet-like fanfare
        this.playTone(523.25, 'sawtooth', 0.15, now);        // C5
        this.playTone(523.25, 'sawtooth', 0.15, now + 0.15); // C5
        this.playTone(523.25, 'sawtooth', 0.15, now + 0.3);  // C5
        this.playTone(659.25, 'sawtooth', 0.4, now + 0.45);  // E5
        this.playTone(523.25, 'sawtooth', 0.15, now + 0.85); // C5
        this.playTone(659.25, 'sawtooth', 0.4, now + 1.0);   // E5
        this.playTone(783.99, 'sawtooth', 0.8, now + 1.4);   // G5

        // Final chord
        this.playTone(523.25, 'triangle', 1.5, now + 2.2); // C5
        this.playTone(659.25, 'triangle', 1.5, now + 2.2); // E5
        this.playTone(783.99, 'triangle', 1.5, now + 2.2); // G5
        this.playTone(1046.50, 'triangle', 1.5, now + 2.2); // C6
    }
};

// --- Helper Functions ---

function logMove(message) {
    const logContainer = document.getElementById('log-container');
    const entry = document.createElement('div');
    entry.classList.add('log-entry');
    entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    logContainer.prepend(entry);
}

function announceElimination(winner, loser) {
    const overlay = document.getElementById('announcement-overlay');
    overlay.textContent = `${winner.toUpperCase()} DEFEATS ${loser.toUpperCase()}!`;
    overlay.style.color = winner;
    overlay.className = 'visible'; // Reset classes

    SoundManager.playVictory();

    setTimeout(() => {
        overlay.className = 'hidden';
    }, 3000);
}

function announceWinner(winner) {
    const overlay = document.getElementById('announcement-overlay');
    overlay.innerHTML = `GAME OVER!<br>${winner.toUpperCase()} WINS!`;
    overlay.style.color = winner;
    overlay.className = 'visible winner'; // Add winner class

    SoundManager.playFanfare();
    logMove(`GAME OVER! ${winner.toUpperCase()} WINS!`);
}

function isValidCell(row, col) {
    if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) return false;
    if (row < VOID_SIZE && col < VOID_SIZE) return false;
    if (row < VOID_SIZE && col >= BOARD_SIZE - VOID_SIZE) return false;
    if (row >= BOARD_SIZE - VOID_SIZE && col < VOID_SIZE) return false;
    if (row >= BOARD_SIZE - VOID_SIZE && col >= BOARD_SIZE - VOID_SIZE) return false;
    return true;
}

function getPieceAt(row, col) {
    if (!isValidCell(row, col)) return null;
    return boardState[row][col];
}

function initializeBoardState() {
    const placePiece = (row, col, color, type) => {
        boardState[row][col] = { color, type };
    };

    // Red (Bottom)
    for (let i = 3; i <= 10; i++) placePiece(12, i, COLORS.RED, PIECES.PAWN);
    placePiece(13, 3, COLORS.RED, PIECES.ROOK);
    placePiece(13, 4, COLORS.RED, PIECES.KNIGHT);
    placePiece(13, 5, COLORS.RED, PIECES.BISHOP);
    placePiece(13, 6, COLORS.RED, PIECES.KING);
    placePiece(13, 7, COLORS.RED, PIECES.QUEEN);
    placePiece(13, 8, COLORS.RED, PIECES.BISHOP);
    placePiece(13, 9, COLORS.RED, PIECES.KNIGHT);
    placePiece(13, 10, COLORS.RED, PIECES.ROOK);

    // Blue (Left)
    for (let i = 3; i <= 10; i++) placePiece(i, 1, COLORS.BLUE, PIECES.PAWN);
    placePiece(3, 0, COLORS.BLUE, PIECES.ROOK);
    placePiece(4, 0, COLORS.BLUE, PIECES.KNIGHT);
    placePiece(5, 0, COLORS.BLUE, PIECES.BISHOP);
    placePiece(6, 0, COLORS.BLUE, PIECES.KING);
    placePiece(7, 0, COLORS.BLUE, PIECES.QUEEN);
    placePiece(8, 0, COLORS.BLUE, PIECES.BISHOP);
    placePiece(9, 0, COLORS.BLUE, PIECES.KNIGHT);
    placePiece(10, 0, COLORS.BLUE, PIECES.ROOK);

    // Yellow (Top)
    for (let i = 3; i <= 10; i++) placePiece(1, i, COLORS.YELLOW, PIECES.PAWN);
    placePiece(0, 3, COLORS.YELLOW, PIECES.ROOK);
    placePiece(0, 4, COLORS.YELLOW, PIECES.KNIGHT);
    placePiece(0, 5, COLORS.YELLOW, PIECES.BISHOP);
    placePiece(0, 6, COLORS.YELLOW, PIECES.KING);
    placePiece(0, 7, COLORS.YELLOW, PIECES.QUEEN);
    placePiece(0, 8, COLORS.YELLOW, PIECES.BISHOP);
    placePiece(0, 9, COLORS.YELLOW, PIECES.KNIGHT);
    placePiece(0, 10, COLORS.YELLOW, PIECES.ROOK);

    // Green (Right)
    for (let i = 3; i <= 10; i++) placePiece(i, 12, COLORS.GREEN, PIECES.PAWN);
    placePiece(3, 13, COLORS.GREEN, PIECES.ROOK);
    placePiece(4, 13, COLORS.GREEN, PIECES.KNIGHT);
    placePiece(5, 13, COLORS.GREEN, PIECES.BISHOP);
    placePiece(6, 13, COLORS.GREEN, PIECES.KING);
    placePiece(7, 13, COLORS.GREEN, PIECES.QUEEN);
    placePiece(8, 13, COLORS.GREEN, PIECES.BISHOP);
    placePiece(9, 13, COLORS.GREEN, PIECES.KNIGHT);
    placePiece(10, 13, COLORS.GREEN, PIECES.ROOK);
}

function getValidMoves(row, col) {
    const piece = getPieceAt(row, col);
    if (!piece) return [];

    const moves = [];
    const directions = {
        [PIECES.ROOK]: [[0, 1], [0, -1], [1, 0], [-1, 0]],
        [PIECES.BISHOP]: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
        [PIECES.KNIGHT]: [[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]],
        [PIECES.QUEEN]: [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]],
        [PIECES.KING]: [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]
    };

    if (piece.type === PIECES.PAWN) {
        // King-like movement: 1 step in any direction
        const offsets = [
            [0, 1], [0, -1], [1, 0], [-1, 0],
            [1, 1], [1, -1], [-1, 1], [-1, -1]
        ];

        for (const [dr, dc] of offsets) {
            const newRow = row + dr;
            const newCol = col + dc;

            if (isValidCell(newRow, newCol)) {
                const targetPiece = getPieceAt(newRow, newCol);
                // Move if empty or capture enemy
                if (!targetPiece || targetPiece.color !== piece.color) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        }
        return moves;
    }

    const pieceDirs = directions[piece.type];

    if (piece.type === PIECES.KNIGHT || piece.type === PIECES.KING) {
        for (const [dr, dc] of pieceDirs) {
            const newRow = row + dr;
            const newCol = col + dc;
            if (isValidCell(newRow, newCol)) {
                const targetPiece = getPieceAt(newRow, newCol);
                if (!targetPiece || targetPiece.color !== piece.color) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        }
    } else {
        // Sliding pieces (Rook, Bishop, Queen)
        for (const [dr, dc] of pieceDirs) {
            let newRow = row + dr;
            let newCol = col + dc;
            while (isValidCell(newRow, newCol)) {
                const targetPiece = getPieceAt(newRow, newCol);
                if (targetPiece) {
                    if (targetPiece.color !== piece.color) {
                        moves.push({ row: newRow, col: newCol });
                    }
                    break; // Blocked by a piece
                }
                moves.push({ row: newRow, col: newCol });
                newRow += dr;
                newCol += dc;
            }
        }
    }

    return moves;
}

function highlightValidMoves(moves) {
    document.querySelectorAll('.cell.valid-move').forEach(cell => cell.classList.remove('valid-move'));
    moves.forEach(move => {
        const cell = document.querySelector(`.cell[data-row='${move.row}'][data-col='${move.col}']`);
        if (cell) cell.classList.add('valid-move');
    });
}

function queueMove(fromRow, fromCol, toRow, toCol) {
    const piece = boardState[fromRow][fromCol];

    pendingMoves[currentPlayer] = {
        from: { row: fromRow, col: fromCol },
        to: { row: toRow, col: toCol },
        piece: piece
    };

    console.log(`${currentPlayer} planned move: ${PIECE_SYMBOLS[piece.type]} to ${toRow},${toCol}`);

    const targetCell = document.querySelector(`.cell[data-row='${toRow}'][data-col='${toCol}']`);
    if (targetCell) {
        targetCell.classList.add('pending-move');
        targetCell.style.borderColor = currentPlayer;
    }

    // Determine next player, skipping eliminated ones
    let nextIndex = (turnOrder.indexOf(currentPlayer) + 1) % 4;
    let attempts = 0;
    while (eliminatedPlayers.has(turnOrder[nextIndex]) && attempts < 4) {
        nextIndex = (nextIndex + 1) % 4;
        attempts++;
    }

    const activePlayers = turnOrder.filter(c => !eliminatedPlayers.has(c));
    const pendingCount = Object.keys(pendingMoves).length;

    // Emit move to server
    if (currentRoom && piece.color === myColor) {
        socket.emit('make_move', {
            roomName: currentRoom,
            moveData: {
                from: { row: fromRow, col: fromCol },
                to: { row: toRow, col: toCol }
            }
        });
    }

    if (pendingCount === activePlayers.length) {
        resolveRound();
    } else {
        currentPlayer = turnOrder[nextIndex];
        updateStatus();
        createBoard(); // Re-render for Fog of War updates
    }

    if (selectedCell) {
        selectedCell.classList.remove('selected');
        selectedCell = null;
        highlightValidMoves([]);
    }
}

function makeComputerMove() {
    if (eliminatedPlayers.has(currentPlayer)) return;

    const myPieces = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const p = boardState[r][c];
            if (p && p.color === currentPlayer) {
                myPieces.push({ r, c, p });
            }
        }
    }

    if (myPieces.length === 0) return;

    // Simple AI: Pick a random piece with valid moves
    // Shuffle pieces to be less predictable
    myPieces.sort(() => Math.random() - 0.5);

    for (const pieceObj of myPieces) {
        const moves = getValidMoves(pieceObj.r, pieceObj.c);
        if (moves.length > 0) {
            const randomMove = moves[Math.floor(Math.random() * moves.length)];
            queueMove(pieceObj.r, pieceObj.c, randomMove.row, randomMove.col);
            return;
        }
    }

    // If no moves possible (shouldn't happen often unless blocked), skip turn?
    // For now, just do nothing, which might hang the game if truly no moves.
    // But in 4 player chess, usually something can move.
}

function resolveRound() {
    console.log("Resolving round...");
    const moves = Object.values(pendingMoves);
    const targets = {};
    const origins = {};

    // 1. Map targets and origins
    moves.forEach(move => {
        const targetKey = `${move.to.row},${move.to.col}`;
        if (!targets[targetKey]) targets[targetKey] = [];
        targets[targetKey].push(move);

        const originKey = `${move.from.row},${move.from.col}`;
        origins[originKey] = move;
    });

    const eliminatedPieces = new Set();

    // 2. Detect Crashes
    for (const key in targets) {
        if (targets[key].length > 1) {
            console.log(`Crash at ${key}!`);
            targets[key].forEach(move => eliminatedPieces.add(move.piece));
        }
    }

    // 3. Detect Head-on Collisions
    moves.forEach(move => {
        const targetKey = `${move.to.row},${move.to.col}`;
        if (origins[targetKey] && origins[targetKey].to.row === move.from.row && origins[targetKey].to.col === move.from.col) {
            console.log(`Head-on collision between ${move.piece.color} and ${origins[targetKey].piece.color}`);
            eliminatedPieces.add(move.piece);
            eliminatedPieces.add(origins[targetKey].piece);
        }
    });

    // 4. Animate Moves
    isAnimating = true;
    const pixelSize = 41;

    moves.forEach(move => {
        const pieceEl = document.querySelector(`.cell[data-row='${move.from.row}'][data-col='${move.from.col}'] .piece`);
        if (pieceEl) {
            const dRow = move.to.row - move.from.row;
            const dCol = move.to.col - move.from.col;
            pieceEl.style.transform = `translate(${dCol * pixelSize}px, ${dRow * pixelSize}px)`;
        }
    });

    if (moves.length > 0) SoundManager.playMove();

    // 5. Execute Logic after Animation
    setTimeout(() => {
        // Remove moving pieces from source
        moves.forEach(move => {
            boardState[move.from.row][move.from.col] = null;
        });

        // Place at destination (unless eliminated)
        moves.forEach(move => {
            if (!eliminatedPieces.has(move.piece)) {
                const targetPiece = boardState[move.to.row][move.to.col];
                if (targetPiece) {
                    logMove(`${move.piece.color} ${move.piece.type} captured ${targetPiece.color} ${targetPiece.type}`);
                    SoundManager.playCapture();
                    if (targetPiece.type === PIECES.KING) {
                        const loserColor = targetPiece.color;
                        const winnerColor = move.piece.color;

                        logMove(`${loserColor} ELIMINATED by ${winnerColor}`);
                        eliminatedPlayers.add(loserColor);
                        announceElimination(winnerColor, loserColor);

                        for (let r = 0; r < BOARD_SIZE; r++) {
                            for (let c = 0; c < BOARD_SIZE; c++) {
                                const p = boardState[r][c];
                                if (p && p.color === loserColor) {
                                    p.color = winnerColor;
                                }
                            }
                        }
                        moves.forEach(m => {
                            if (m.piece.color === loserColor) {
                                m.piece.color = winnerColor;
                            }
                        });
                    }
                }

                boardState[move.to.row][move.to.col] = move.piece;

                // Promotion
                if (move.piece.type === PIECES.PAWN) {
                    let promote = false;
                    if (move.piece.color === COLORS.RED && move.to.row === 3) promote = true;
                    if (move.piece.color === COLORS.BLUE && move.to.col === 10) promote = true;
                    if (move.piece.color === COLORS.YELLOW && move.to.row === 10) promote = true;
                    if (move.piece.color === COLORS.GREEN && move.to.col === 3) promote = true;

                    if (promote) {
                        move.piece.type = PIECES.QUEEN;
                        logMove(`${move.piece.color} Pawn promoted to Queen!`);
                        SoundManager.playTone(800, 'sine', 0.5);
                    }
                }
            } else {
                logMove(`${move.piece.color} piece crashed and was eliminated.`);
                SoundManager.playCrash();
            }
        });

        // Cleanup
        pendingMoves = {};

        // Check for Game Over
        if (eliminatedPlayers.size === 3) {
            const winner = turnOrder.find(c => !eliminatedPlayers.has(c));
            announceWinner(winner);
            updateStatus();
            isAnimating = false;
            return;
        }

        // Find next valid player
        let nextIndex = (turnOrder.indexOf(currentPlayer) + 1) % 4;
        let attempts = 0;
        while (eliminatedPlayers.has(turnOrder[nextIndex]) && attempts < 4) {
            nextIndex = (nextIndex + 1) % 4;
            attempts++;
        }
        currentPlayer = turnOrder[nextIndex];

        createBoard();
        updateStatus();
        isAnimating = false;

        // Check for AI
        if (playerTypes[currentPlayer] === 'computer') {
            setTimeout(makeComputerMove, 1000);
        }
    }, 600);
}

function updateStatus() {
    const statusEl = document.getElementById('status');
    if (eliminatedPlayers.size === 3) {
        const winner = turnOrder.find(c => !eliminatedPlayers.has(c));
        statusEl.textContent = `GAME OVER! ${winner.toUpperCase()} WINS!`;
        statusEl.style.color = winner;
    } else {
        const type = playerTypes[currentPlayer] === 'computer' ? ' (AI)' : '';
        statusEl.textContent = `${currentPlayer.charAt(0).toUpperCase() + currentPlayer.slice(1)}'s Turn${type}`;
        statusEl.style.color = currentPlayer;
    }
}

function handleCellClick(event) {
    if (isAnimating) return;

    // Multiplayer restriction
    if (currentRoom && currentPlayer !== myColor) return;

    // if (playerTypes[currentPlayer] === 'computer') return; // AI check removed for now

    const cell = event.currentTarget;
    const row = parseInt(cell.dataset.row);
    const col = parseInt(cell.dataset.col);

    if (!isValidCell(row, col)) return;

    const clickedPiece = getPieceAt(row, col);

    if (selectedCell) {
        const fromRow = parseInt(selectedCell.dataset.row);
        const fromCol = parseInt(selectedCell.dataset.col);

        if (fromRow === row && fromCol === col) {
            selectedCell.classList.remove('selected');
            selectedCell = null;
            highlightValidMoves([]);
            return;
        }

        const validMoves = getValidMoves(fromRow, fromCol);
        const isValidMove = validMoves.some(move => move.row === row && move.col === col);

        if (isValidMove) {
            queueMove(fromRow, fromCol, row, col);
            return;
        }

        if (clickedPiece && clickedPiece.color === currentPlayer) {
            selectedCell.classList.remove('selected');
            selectedCell = cell;
            cell.classList.add('selected');
            const moves = getValidMoves(row, col);
            highlightValidMoves(moves);
            return;
        }

        selectedCell.classList.remove('selected');
        selectedCell = null;
        highlightValidMoves([]);
    } else {
        if (clickedPiece && clickedPiece.color === currentPlayer) {
            selectedCell = cell;
            cell.classList.add('selected');
            const moves = getValidMoves(row, col);
            highlightValidMoves(moves);
        }
    }
}



function updateVision() {
    if (!fogEnabled) return null;
    const visibleCells = new Set();
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const piece = boardState[r][c];
            if (piece && piece.color === currentPlayer) {
                for (let dr = -2; dr <= 2; dr++) {
                    for (let dc = -2; dc <= 2; dc++) {
                        if (isValidCell(r + dr, c + dc)) {
                            visibleCells.add(`${r + dr},${c + dc}`);
                        }
                    }
                }
            }
        }
    }
    return visibleCells;
}

function createBoard() {
    const boardElement = document.getElementById('board');
    boardElement.innerHTML = '';

    const visibleCells = updateVision();

    for (let row = 0; row < BOARD_SIZE; row++) {
        for (let col = 0; col < BOARD_SIZE; col++) {
            const cell = document.createElement('div');
            cell.classList.add('cell');
            cell.dataset.row = row;
            cell.dataset.col = col;

            if (!isValidCell(row, col)) {
                cell.classList.add('void');
            } else {
                if (fogEnabled && visibleCells && !visibleCells.has(`${row},${col}`)) {
                    cell.classList.add('fog');
                } else {
                    const isWhite = (row + col) % 2 === 0;
                    cell.classList.add(isWhite ? 'white' : 'black');
                    cell.addEventListener('click', handleCellClick);

                    const piece = boardState[row][col];
                    if (piece) {
                        const pieceElement = document.createElement('div');
                        pieceElement.classList.add('piece');
                        pieceElement.textContent = PIECE_SYMBOLS[piece.type];
                        pieceElement.classList.add(piece.color);
                        cell.appendChild(pieceElement);
                    }
                }
            }
            boardElement.appendChild(cell);
        }
    }

    for (const p in pendingMoves) {
        const m = pendingMoves[p];
        const targetCell = document.querySelector(`.cell[data-row='${m.to.row}'][data-col='${m.to.col}']`);
        if (targetCell && !targetCell.classList.contains('fog')) {
            targetCell.classList.add('pending-move');
            targetCell.style.borderColor = p;
        }
    }
}

// --- Multiplayer State ---
const socket = io();
let currentRoom = null;
let myPlayerId = null;
let myColor = null;
let isHost = false;

// --- Socket Events ---
socket.on('connect', () => {
    console.log('Connected to server');
    myPlayerId = socket.id;
});

socket.on('error_message', (msg) => {
    document.getElementById('lobby-error').textContent = msg;
});

socket.on('room_joined', ({ roomName, playerId }) => {
    currentRoom = roomName;
    document.getElementById('lobby-modal').classList.add('hidden');
    document.getElementById('waiting-room').classList.remove('hidden');
    document.getElementById('current-room-name').textContent = roomName;
    document.getElementById('lobby-error').textContent = '';
});

socket.on('update_room', ({ players, gameStarted }) => {
    const list = document.getElementById('players-list');
    list.innerHTML = '';

    const me = players.find(p => p.id === socket.id);
    if (me) {
        myColor = me.color;
        isHost = me.isHost;
        document.getElementById('fog-check').disabled = !isHost;
        document.getElementById('start-game-btn').disabled = !isHost;
        if (isHost) {
            document.getElementById('start-game-btn').textContent = "Start Game";
        } else {
            document.getElementById('start-game-btn').textContent = "Waiting for Host...";
        }
    }

    players.forEach(p => {
        const div = document.createElement('div');
        div.classList.add('player-item');
        div.innerHTML = `<span>${p.name}</span> <span style="color:${p.color}">${p.color.toUpperCase()}</span>`;
        if (p.id === socket.id) div.style.border = "1px solid white";
        list.appendChild(div);
    });
});

socket.on('game_start', ({ players, settings }) => {
    document.getElementById('waiting-room').classList.add('hidden');

    // Setup game
    fogEnabled = settings.fogEnabled;

    // Set player types based on room data
    // For now, everyone is 'human' but we only control OUR color
    // We need to know which colors are controlled by OTHERS

    // Reset board
    resetGame(true); // true = don't show setup

    // Update playerTypes to reflect who is who
    // Actually, in multiplayer, we only care if *I* can move.
    // So we can set all to 'human' but block input if it's not my turn OR not my color.

    logMove("Game Started!");
});

socket.on('remote_move', (moveData) => {
    // moveData: { from: {row, col}, to: {row, col} }
    // We need to queue this move as if the player clicked it
    queueMove(moveData.from.row, moveData.from.col, moveData.to.row, moveData.to.col);
});

// --- Lobby Functions ---

function createRoom() {
    const roomName = document.getElementById('room-name').value;
    const password = document.getElementById('room-password').value;
    const playerName = document.getElementById('player-name').value || "Player";

    if (!roomName) {
        document.getElementById('lobby-error').textContent = "Room name required";
        return;
    }

    socket.emit('create_room', { roomName, password, playerName });
}

function joinRoom() {
    const roomName = document.getElementById('room-name').value;
    const password = document.getElementById('room-password').value;
    const playerName = document.getElementById('player-name').value || "Player";

    if (!roomName) {
        document.getElementById('lobby-error').textContent = "Room name required";
        return;
    }

    socket.emit('join_room', { roomName, password, playerName });
}

function claimColor(color) {
    if (!currentRoom) return;
    socket.emit('claim_color', { roomName: currentRoom, color });
}

function requestStartGame() {
    if (!currentRoom || !isHost) return;
    const fog = document.getElementById('fog-check').checked;
    socket.emit('start_game', { roomName: currentRoom, settings: { fogEnabled: fog } });
}

// --- Modified Game Functions ---

function startGame() {
    // This is now handled by requestStartGame and socket event
}

function resetGame(skipModal = false) {
    // If modal is visible, don't reset fully, just wait for start
    if (!skipModal && !document.getElementById('lobby-modal').classList.contains('hidden')) return;

    for (let i = 0; i < BOARD_SIZE; i++) {
        for (let j = 0; j < BOARD_SIZE; j++) {
            boardState[i][j] = null;
        }
    }

    pendingMoves = {};
    selectedCell = null;
    currentPlayer = COLORS.RED;
    eliminatedPlayers = new Set();
    document.getElementById('log-container').innerHTML = '';
    const overlay = document.getElementById('announcement-overlay');
    overlay.className = 'hidden'; // Reset class

    initializeBoardState();
    createBoard();
    updateStatus();
    highlightValidMoves([]);

    logMove("Game Reset");
    SoundManager.playTone(400, 'sine', 0.3);
}

// Start
// initializeBoardState();
// createBoard();
// Don't auto-start, wait for setup
document.getElementById('status').textContent = "Join a Room...";
