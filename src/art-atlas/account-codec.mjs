// The frozen catalogue alone is several MB. Keep the original JSON order
// (some older instruments compare serialized definitions) through jsonb.
export async function pack(snapshot) {
  if (snapshot.kind !== 'study' || !globalThis.CompressionStream || !globalThis.DecompressionStream) return snapshot;
  const raw = JSON.stringify(snapshot.value);
  const compressed = new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(compressed).arrayBuffer());
  let binary = '';
  for (let i=0; i<bytes.length; i+=16384) binary += String.fromCharCode(...bytes.subarray(i,i+16384));
  return {...snapshot, value:{encoding:'gzip-json-v1', payload:btoa(binary)}};
}

export async function unpack(snapshot) {
  if (snapshot?.kind !== 'study' || snapshot.value?.encoding !== 'gzip-json-v1') return snapshot;
  if (!globalThis.DecompressionStream) throw Error('Open this quiz in a browser that supports gzip decompression.');
  const bytes = Uint8Array.from(atob(snapshot.value.payload), c=>c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return {...snapshot, value:await new Response(stream).json()};
}
