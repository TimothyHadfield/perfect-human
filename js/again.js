// One dropped download must not cost the visitor the picture: ask again after 1 and after 4 seconds, then give up
// (the last error is thrown). gone() = nobody is waiting for it any more.
export async function again(get, gone = () => false, waits = [1000, 4000]) {
  for (let i = 0; ; i++) {
    try { return await get(); } catch (e) { if (i >= waits.length || gone()) throw e; }
    await new Promise((r) => setTimeout(r, waits[i]));
    if (gone()) throw new Error('no longer wanted');
  }
}
// A model file as bytes. The whole download is inside the try: a connection that drops half way counts too.
export const fetchModel = (url, gone) => again(async () => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('model ' + res.status);
  return res.arrayBuffer();
}, gone);
