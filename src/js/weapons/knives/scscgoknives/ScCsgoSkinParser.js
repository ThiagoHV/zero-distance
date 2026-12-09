const MAGIC = 'SCK2SKIN';
const SUPPORTED_VERSION = 2;
const textDecoder = new TextDecoder('utf-8');

/**
 * Parses a binary `.cs2.skin` (`SCK2SKIN` v2) buffer into joints, inverse bind
 * matrices (row-major 4x4), vertex attributes, and indexed primitives.
 *
 * @param {ArrayBuffer|Uint8Array} input
 * @returns {{
 *   joints: string[],
 *   inverseBinds: Float32Array[],
 *   vertexCount: number,
 *   positions: Float32Array,
 *   normals: Float32Array,
 *   uvs: Float32Array,
 *   skinIndices: Uint8Array,
 *   skinWeights: Float32Array,
 *   primitives: Array<{ material: string, indices: Uint32Array }>
 * }}
 */
export function parseCs2Skin(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;

  if (bytes.byteLength < 12) {
    throw new Error('Invalid .cs2.skin: file too small');
  }

  const magic = textDecoder.decode(bytes.subarray(0, 8));
  offset += 8;
  if (magic !== MAGIC) {
    throw new Error(`Invalid .cs2.skin magic: "${magic}"`);
  }

  const version = view.getUint32(offset, true);
  offset += 4;
  if (version !== SUPPORTED_VERSION) {
    throw new Error(`Unsupported .cs2.skin version: ${version}`);
  }

  const readString = () => {
    const len = view.getUint16(offset, true);
    offset += 2;
    const str = textDecoder.decode(bytes.subarray(offset, offset + len));
    offset += len;
    return str;
  };

  const readMatrixRowMajor = () => {
    const m = new Float32Array(16);
    for (let i = 0; i < 16; i++) {
      m[i] = view.getFloat32(offset, true);
      offset += 4;
    }
    return m;
  };

  const jointCount = view.getUint16(offset, true);
  offset += 2;
  const joints = new Array(jointCount);
  const inverseBinds = new Array(jointCount);
  for (let i = 0; i < jointCount; i++) {
    joints[i] = readString();
    inverseBinds[i] = readMatrixRowMajor();
  }

  const vertexCount = view.getInt32(offset, true);
  offset += 4;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const skinIndices = new Uint8Array(vertexCount * 4);
  const skinWeights = new Float32Array(vertexCount * 4);

  for (let v = 0; v < vertexCount; v++) {
    const p3 = v * 3;
    positions[p3] = view.getFloat32(offset, true);
    positions[p3 + 1] = view.getFloat32(offset + 4, true);
    positions[p3 + 2] = view.getFloat32(offset + 8, true);
    offset += 12;

    normals[p3] = view.getFloat32(offset, true);
    normals[p3 + 1] = view.getFloat32(offset + 4, true);
    normals[p3 + 2] = view.getFloat32(offset + 8, true);
    offset += 12;

    const p2 = v * 2;
    uvs[p2] = view.getFloat32(offset, true);
    uvs[p2 + 1] = view.getFloat32(offset + 4, true);
    offset += 8;

    const p4 = v * 4;
    skinIndices[p4] = bytes[offset];
    skinIndices[p4 + 1] = bytes[offset + 1];
    skinIndices[p4 + 2] = bytes[offset + 2];
    skinIndices[p4 + 3] = bytes[offset + 3];
    offset += 4;

    skinWeights[p4] = view.getFloat32(offset, true);
    skinWeights[p4 + 1] = view.getFloat32(offset + 4, true);
    skinWeights[p4 + 2] = view.getFloat32(offset + 8, true);
    skinWeights[p4 + 3] = view.getFloat32(offset + 12, true);
    offset += 16;
  }

  const primitiveCount = view.getUint16(offset, true);
  offset += 2;
  const primitives = new Array(primitiveCount);
  for (let p = 0; p < primitiveCount; p++) {
    const material = readString();
    const indexCount = view.getInt32(offset, true);
    offset += 4;
    const indices = new Uint32Array(indexCount);
    for (let i = 0; i < indexCount; i++) {
      indices[i] = view.getUint32(offset, true);
      offset += 4;
    }
    primitives[p] = { material, indices };
  }

  return {
    joints,
    inverseBinds,
    vertexCount,
    positions,
    normals,
    uvs,
    skinIndices,
    skinWeights,
    primitives,
  };
}
