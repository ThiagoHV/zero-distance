/**
 * Parses and indexes a `.cs2.animation.json` document.
 * Preserves original skeleton hierarchy, units ("inch"), rest poses, and clip curves.
 *
 * @param {object} json
 * @returns {{
 *   format: string,
 *   units: string,
 *   skinned: string,
 *   skeleton: Array<{ index: number, name: string, parent: number, translation: number[], rotation: number[], scale: number[] }>,
 *   boneIndexByName: Map<string, number>,
 *   clips: Map<string, object>,
 *   clipsByAlias: Map<string, string[]>,
 *   defaultIdleClip: string|null
 * }}
 */
export function parseCs2Animation(json) {
  if (!json || typeof json !== 'object') {
    throw new Error('Invalid .cs2.animation.json payload');
  }
  const skeletonRaw = Array.isArray(json.Skeleton) ? json.Skeleton : [];
  const skeleton = skeletonRaw.map((b, i) => ({
    index: b.Index ?? i,
    name: b.Name,
    parent: b.Parent ?? -1,
    translation: Array.isArray(b.Translation) ? b.Translation : [0, 0, 0],
    rotation: Array.isArray(b.Rotation) ? b.Rotation : [0, 0, 0, 1],
    scale: Array.isArray(b.Scale) ? b.Scale : [1, 1, 1],
  }));

  const boneIndexByName = new Map();
  for (const b of skeleton) {
    boneIndexByName.set(b.name, b.index);
  }

  const clips = new Map();
  const clipsByAlias = new Map();
  const rawClips = json.Clips && typeof json.Clips === 'object' ? json.Clips : {};

  for (const [clipName, raw] of Object.entries(rawClips)) {
    const alias = raw.Alias || clipName;
    const duration = Number.isFinite(raw.Duration) && raw.Duration > 0 ? raw.Duration : 1;
    const clip = {
      name: clipName,
      alias,
      duration,
      frameRate: raw.FrameRate || 30,
      frameCount: raw.FrameCount || 1,
      events: Array.isArray(raw.Events) ? raw.Events : [],
      bones: raw.Bones || {},
    };
    clips.set(clipName, clip);
    if (!clipsByAlias.has(alias)) clipsByAlias.set(alias, []);
    clipsByAlias.get(alias).push(clipName);
  }

  const defaultIdleClip =
    clipsByAlias.get('idle')?.[0] ||
    clipsByAlias.get('idle2')?.[0] ||
    [...clips.keys()].find((k) => k.toLowerCase().includes('idle')) ||
    clips.keys().next().value ||
    null;

  return {
    format: json.Format || '',
    units: json.Units || 'inch',
    skinned: json.Skinned || '',
    skeleton,
    boneIndexByName,
    clips,
    clipsByAlias,
    defaultIdleClip,
  };
}
