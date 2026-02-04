import { v4 as uuidv4 } from 'uuid';
import { GameEngine } from './engine.js';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 6;
const SHORT_CODE_LENGTH = 6;
const SHORT_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateShortCode() {
  let code = '';
  for (let i = 0; i < SHORT_CODE_LENGTH; i++) {
    code += SHORT_CODE_CHARS[Math.floor(Math.random() * SHORT_CODE_CHARS.length)];
  }
  return code;
}

export class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();
    this.shortCodeToRoomId = new Map();
    this.socketToRoom = new Map();
    this.socketToPlayerName = new Map();
  }

  getOrCreateTable(tableIdOrCode, createNew = false) {
    const normalized = (tableIdOrCode || '').trim().toUpperCase();
    const isShortCode = normalized.length === SHORT_CODE_LENGTH && /^[A-Z0-9]+$/.test(normalized);

    if (createNew) {
      const id = uuidv4();
      let shortCode = generateShortCode();
      while (this.shortCodeToRoomId.has(shortCode)) shortCode = generateShortCode();
      const room = {
        id,
        shortCode,
        engine: new GameEngine(),
        sockets: [],
        playerNames: new Map(),
      };
      this.rooms.set(id, room);
      this.shortCodeToRoomId.set(shortCode, id);
      return room;
    }

    if (isShortCode && this.shortCodeToRoomId.has(normalized)) {
      const id = this.shortCodeToRoomId.get(normalized);
      return this.rooms.get(id) || null;
    }
    if (tableIdOrCode && this.rooms.has(tableIdOrCode)) return this.rooms.get(tableIdOrCode);
    if (tableIdOrCode && isShortCode) return null;
    const id = tableIdOrCode || uuidv4();
    let shortCode = generateShortCode();
    while (this.shortCodeToRoomId.has(shortCode)) shortCode = generateShortCode();
    const room = {
      id,
      shortCode,
      engine: new GameEngine(),
      sockets: [],
      playerNames: new Map(),
    };
    this.rooms.set(id, room);
    this.shortCodeToRoomId.set(shortCode, id);
    return room;
  }

  findWaitingTable() {
    for (const room of this.rooms.values()) {
      if (!room.engine.started && room.sockets.length < MAX_PLAYERS) return room;
    }
    return null;
  }

  /** Find a table for reassignment after game over (not the current room, so players explore). */
  findTableForReassign(excludeRoomId) {
    const candidates = [];
    for (const room of this.rooms.values()) {
      if (room.id === excludeRoomId) continue;
      if (!room.engine.started && room.sockets.length < MAX_PLAYERS) candidates.push(room);
    }
    if (candidates.length > 0) {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    return this.getOrCreateTable();
  }

  handleJoinLobby(socket, playerName, tableIdOrCode, options = {}) {
    const name = (playerName || '').trim().slice(0, 32) || 'Player';
    this.socketToPlayerName.set(socket.id, name);

    const createNew = options.createNew === true;
    let room;
    if (createNew) {
      room = this.getOrCreateTable(null, true);
    } else if (tableIdOrCode) {
      room = this.getOrCreateTable(tableIdOrCode);
      if (!room) {
        socket.emit('lobby-error', { message: 'Invalid or expired room code' });
        return;
      }
    } else {
      room = this.findWaitingTable();
    }
    if (!room) room = this.getOrCreateTable();

    if (room.sockets.length >= MAX_PLAYERS) {
      socket.emit('lobby-error', { message: 'Table is full' });
      return;
    }

    const added = room.engine.addPlayer(socket.id, name);
    if (!added) {
      socket.emit('lobby-error', { message: 'Could not join table' });
      return;
    }

    room.sockets.push(socket.id);
    room.playerNames.set(socket.id, name);
    this.socketToRoom.set(socket.id, room.id);
    socket.join(room.id);

    const peers = room.sockets.filter((id) => id !== socket.id);
    const state = this.getRoomState(room);
    socket.emit('joined-table', {
      tableId: room.id,
      roomCode: room.shortCode,
      playerId: socket.id,
      playerName: name,
      peers,
      state,
      gameState: room.engine.started ? room.engine.getPublicState() : null,
      hand: room.engine.started ? room.engine.getHand(socket.id) : null,
    });

    this.io.to(room.id).except(socket.id).emit('player-joined', {
      socketId: socket.id,
      playerName: name,
      peers: room.sockets,
      state,
    });

    if (room.engine.started) {
      socket.emit('game-state', room.engine.getPublicState());
      socket.emit('hand', room.engine.getHand(socket.id));
    } else if (room.sockets.length >= MIN_PLAYERS) {
      room.engine.start();
      this.broadcastGameState(room);
      this.io.to(room.id).emit('game-started');
    }
  }

  getRoomState(room) {
    return {
      tableId: room.id,
      roomCode: room.shortCode,
      players: room.engine.players.map((p) => ({
        id: p.id,
        name: p.name,
        cardCount: room.engine.started ? p.cards.length : 0,
      })),
      gameStarted: room.engine.started,
      minPlayers: MIN_PLAYERS,
      maxPlayers: MAX_PLAYERS,
    };
  }

  broadcastGameState(room) {
    const publicState = room.engine.getPublicState();
    this.io.to(room.id).emit('game-state', publicState);
    for (const sid of room.sockets) {
      this.io.to(sid).emit('hand', room.engine.getHand(sid));
    }
  }

  relaySignal(fromSocketId, toSocketId, signal, type) {
    const roomId = this.socketToRoom.get(fromSocketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || !room.sockets.includes(toSocketId)) return;
    this.io.to(toSocketId).emit('webrtc-signal', { from: fromSocketId, signal, type });
  }

  handlePlayCard(socket, cardIndex, wildColor) {
    const roomId = this.socketToRoom.get(socket.id);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || !room.engine.started) return;

    const result = room.engine.playCard(socket.id, cardIndex, wildColor);
    if (!result.ok) {
      socket.emit('play-error', { reason: result.reason });
      return;
    }
    this.broadcastGameState(room);
    if (result.winnerId) this.reassignTablesAfterGameOver(room, result.winnerId);
  }

  /** On game over: tell each player a next table and remove them from current room (shuffle to explore). */
  reassignTablesAfterGameOver(room, winnerId) {
    const socketIds = [...room.sockets];
    const nameBySocket = new Map();
    for (const sid of socketIds) {
      nameBySocket.set(sid, room.playerNames.get(sid) || 'Player');
    }
    for (const socketId of socketIds) {
      const nextRoom = this.findTableForReassign(room.id);
      const socket = this.io.sockets.sockets.get(socketId);
      if (socket) {
        socket.emit('game-over', { winnerId, nextTableId: nextRoom.id });
      }
      this.removePlayerFromRoom(socketId, room);
    }
    if (room.sockets.length === 0) {
      if (room.shortCode) this.shortCodeToRoomId.delete(room.shortCode);
      this.rooms.delete(room.id);
    }
  }

  removePlayerFromRoom(socketId, room) {
    room.engine.removePlayer(socketId);
    room.sockets = room.sockets.filter((id) => id !== socketId);
    room.playerNames.delete(socketId);
    this.socketToRoom.delete(socketId);
    this.socketToPlayerName.delete(socketId);
    const socket = this.io.sockets.sockets.get(socketId);
    if (socket) socket.leave(room.id);
  }

  handleDrawCard(socket) {
    const roomId = this.socketToRoom.get(socket.id);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || !room.engine.started) return;

    const result = room.engine.drawCard(socket.id);
    if (!result.ok) return;
    this.broadcastGameState(room);
  }

  handleSayUno(socket) {
    const roomId = this.socketToRoom.get(socket.id);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room) return;
    room.engine.setUno(socket.id);
    this.io.to(room.id).emit('uno-said', { playerId: socket.id });
  }

  handleDisconnect(socketId) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room) return;

    room.engine.removePlayer(socketId);
    room.sockets = room.sockets.filter((id) => id !== socketId);
    room.playerNames.delete(socketId);
    this.socketToRoom.delete(socketId);
    this.socketToPlayerName.delete(socketId);

    const state = this.getRoomState(room);
    this.io.to(room.id).emit('player-left', { socketId, state });
    if (room.engine.started) {
      this.broadcastGameState(room);
    }

    if (room.sockets.length === 0) {
      if (room.shortCode) this.shortCodeToRoomId.delete(room.shortCode);
      this.rooms.delete(room.id);
      return;
    }

    if (room.engine.started && room.engine.players.length >= 2) {
      this.broadcastGameState(room);
    } else if (room.engine.started && room.engine.players.length < 2) {
      room.engine.started = false;
      this.io.to(room.id).emit('game-cancelled', { reason: 'Not enough players', state: this.getRoomState(room) });
    }
  }
}
