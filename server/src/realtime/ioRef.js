// Small shared reference to the active Socket.IO server instance.
// This lets non-socket modules (e.g., notifications) emit realtime updates.

let _io = null;

export function setIO(io) {
  _io = io;
}

export function getIO() {
  return _io;
}
