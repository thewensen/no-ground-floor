// Builds blocks away from the main thread, so walking stays smooth.
import { createCity } from './city.js'; import { buildMesh, pack } from './mesh.js'; import { roomOf } from './indoors.js'; import { buildRoom } from './rooms.js';
const city = createCity(1200);
onmessage = e => { const { id, X, Y, Z, lod, room, rays } = e.data; try { const m = room ? buildRoom(roomOf(city, X, Y, Z), { rays }) : pack(buildMesh(city, X, Y, Z, lod)); postMessage({ id, lod, room, ...m }, [m.pos.buffer, m.nm.buffer, m.look.buffer, m.index.buffer]); } catch (q) { postMessage({ id, X, Y, Z, fail: String(q) }); } };
