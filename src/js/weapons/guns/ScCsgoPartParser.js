const MAGIC = 'SCK2PART';
const SUPPORTED_VERSION = 1;
const textDecoder = new TextDecoder('utf-8');

/**
 * Parses a binary `.cs2.parts` (`SCK2PART` v1) buffer matching Cs2RigidMesh.cs.
 *
 * @param {ArrayBuffer|Uint8Array} input
 */
export function parseCs2Parts(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;

  if (bytes.byteLength < 12) {
    throw new Error('Invalid .cs2.parts: file too small');
  }
  const magic = textDecoder.decode(bytes.subarray(0, 8));
  offset += 8;
  if (magic !== MAGIC) {
    throw new Error(`Invalid .cs2.parts magic: "${magic}"`);
  }
  const version = view.getUint32(offset, true);
  offset += 4;
  if (version !== SUPPORTED_VERSION) {
    throw new Error(`Unsupported .cs2.parts version: ${version}`);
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
  }

  const partCount = view.getUint16(offset, true);
  offset += 2;
  const parts = new Array(partCount);
  for (let i = 0; i < partCount; i++) {
    const joint = view.getUint16(offset, true);
    offset += 2;
    const material = readString();
    const indexCount = view.getInt32(offset, true);
    offset += 4;
    const indices = new Uint32Array(indexCount);
    for (let k = 0; k < indexCount; k++) {
      indices[k] = view.getUint32(offset, true);
      offset += 4;
    }
    parts[i] = { joint, material, indices };
  }

  const blendedCount = view.getInt32(offset, true);
  offset += 4;
  let blended = null;
  if (blendedCount > 0) {
    const bPos = new Float32Array(blendedCount * 3);
    const bNorm = new Float32Array(blendedCount * 3);
    const bUv = new Float32Array(blendedCount * 2);
    const bJoints = new Uint8Array(blendedCount * 4);
    const bWeights = new Float32Array(blendedCount * 4);
    for (let v = 0; v < blendedCount; v++) {
      const p3 = v * 3, p2 = v * 2, p4 = v * 4;
      bPos[p3] = view.getFloat32(offset, true);
      bPos[p3 + 1] = view.getFloat32(offset + 4, true);
      bPos[p3 + 2] = view.getFloat32(offset + 8, true);
      offset += 12;
      bNorm[p3] = view.getFloat32(offset, true);
      bNorm[p3 + 1] = view.getFloat32(offset + 4, true);
      bNorm[p3 + 2] = view.getFloat32(offset + 8, true);
      offset += 12;
      bUv[p2] = view.getFloat32(offset, true);
      bUv[p2 + 1] = view.getFloat32(offset + 4, true);
      offset += 8;
      for (let k = 0; k < 4; k++) bJoints[p4 + k] = bytes[offset++];
      for (let k = 0; k < 4; k++) {
        bWeights[p4 + k] = view.getFloat32(offset, true);
        offset += 4;
      }
    }
    blended = { vertexCount: blendedCount, positions: bPos, normals: bNorm, uvs: bUv, skinIndices: bJoints, skinWeights: bWeights, primitives: [] };
  }

  const blendedPartCount = view.getUint16(offset, true);
  offset += 2;
  for (let i = 0; i < blendedPartCount; i++) {
    const material = readString();
    const indexCount = view.getInt32(offset, true);
    offset += 4;
    const indices = new Uint32Array(indexCount);
    for (let k = 0; k < indexCount; k++) {
      indices[k] = view.getUint32(offset, true);
      offset += 4;
    }
    if (blended) blended.primitives.push({ material, indices });
  }

  return {
    joints,
    inverseBinds,
    vertexCount,
    positions,
    normals,
    uvs,
    parts,
    blended,
  };
}
