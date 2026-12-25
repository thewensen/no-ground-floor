// Builds blocks away from the main thread, so walking stays smooth.
import { createCity } from './city.js'; import { buildMesh } from './mesh.js';
const city = createCity(4000);
onmessage = e => { const { id, X, Y, Z, lod } = e.data, m = buildMesh(city, X, Y, Z, lod); postMessage({ id, lod, ...m }, [m.verts, m.index.buffer]); };
