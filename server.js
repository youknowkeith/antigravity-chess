const express = require('express');
const app = express();
const http = require('http');
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server);
const path = require('path');

app.use(express.static(__dirname));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Game State
const rooms = {};

io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    socket.on('create_room', ({ roomName, password, playerName }) => {
        if (rooms[roomName]) {
            socket.emit('error_message', 'Room already exists');
            return;
        }

        rooms[roomName] = {
            password,
            players: {}, // socketId -> { color, name, ready }
            playerCount: 0,
            gameStarted: false,
            turnOrder: ['red', 'blue', 'yellow', 'green'],
            currentPlayerIndex: 0,
            eliminatedPlayers: [],
            boardState: null // Could sync full state if needed, but for now just relay moves
        };

        joinRoom(socket, roomName, playerName);
    });

    socket.on('join_room', ({ roomName, password, playerName }) => {
        const room = rooms[roomName];
        if (!room) {
            socket.emit('error_message', 'Room not found');
            return;
        }
        if (room.password && room.password !== password) {
            socket.emit('error_message', 'Incorrect password');
            return;
        }
        if (room.playerCount >= 4) {
            socket.emit('error_message', 'Room is full');
            return;
        }
        if (room.gameStarted) {
            socket.emit('error_message', 'Game already started');
            return;
        }

        joinRoom(socket, roomName, playerName);
    });

    socket.on('claim_color', ({ roomName, color }) => {
        const room = rooms[roomName];
        if (!room) return;

        // Check if color is taken
        const isTaken = Object.values(room.players).some(p => p.color === color);
        if (isTaken) {
            socket.emit('error_message', 'Color already taken');
            return;
        }

        if (room.players[socket.id]) {
            room.players[socket.id].color = color;
            io.to(roomName).emit('update_room', getRoomPublicData(room));
        }
    });

    socket.on('start_game', ({ roomName, settings }) => {
        const room = rooms[roomName];
        if (!room) return;

        // Basic validation: need at least 1 player? Or just let them start.
        room.gameStarted = true;
        room.fogEnabled = settings.fogEnabled;

        // Assign unassigned colors to 'computer' or just leave them empty?
        // For now, let's assume unassigned colors are AI or empty.
        // Actually, the client handles AI. We just need to know which colors are HUMAN.

        io.to(roomName).emit('game_start', {
            players: room.players,
            settings: settings
        });
    });

    socket.on('make_move', ({ roomName, moveData }) => {
        const room = rooms[roomName];
        if (!room) return;

        // Relay move to everyone else
        socket.to(roomName).emit('remote_move', moveData);
    });

    socket.on('update_game_state', ({ roomName, state }) => {
        // Optional: Sync full state for late joiners or validation
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        // Find room user was in
        for (const roomName in rooms) {
            const room = rooms[roomName];
            if (room.players[socket.id]) {
                delete room.players[socket.id];
                room.playerCount--;

                if (room.playerCount === 0) {
                    delete rooms[roomName];
                } else {
                    io.to(roomName).emit('update_room', getRoomPublicData(room));
                    // If game started, might need to handle player leaving (turn skipping etc)
                    if (room.gameStarted) {
                        io.to(roomName).emit('player_left', socket.id);
                    }
                }
                break;
            }
        }
    });
});

function joinRoom(socket, roomName, playerName) {
    const room = rooms[roomName];
    socket.join(roomName);

    // Auto-assign first available color
    const colors = ['red', 'blue', 'yellow', 'green'];
    const takenColors = Object.values(room.players).map(p => p.color);
    const availableColor = colors.find(c => !takenColors.includes(c));

    room.players[socket.id] = {
        id: socket.id,
        name: playerName || `Player ${room.playerCount + 1}`,
        color: availableColor,
        isHost: room.playerCount === 0
    };
    room.playerCount++;

    socket.emit('room_joined', { roomName, playerId: socket.id });
    io.to(roomName).emit('update_room', getRoomPublicData(room));
}

function getRoomPublicData(room) {
    return {
        players: Object.values(room.players),
        gameStarted: room.gameStarted
    };
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
