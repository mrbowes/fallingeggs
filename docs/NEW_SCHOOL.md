# New school style (parked)

The realistic "New school" look is kept in the repo but switched off, so none of it ships with the web
version or the apps.

- **Code:** `src/hd.js` (photo-textured materials, sky lighting, soft shadows, frame-rate watch, realistic
  butter/bacon/fried eggs). It isn't imported anywhere, so the build leaves it out.
- **Assets:** `extras/hd-assets/` (Poly Haven CC0 textures and sky, about 7 MB). It sits outside `public/`,
  so it isn't deployed.
- **Hooks still in place:** surface materials are tagged (`userData.surf`), and pan, butter, bacon and splat
  meshes carry `userData.hdSwap`. These tags do nothing on their own.

## Bringing it back
1. Move `extras/hd-assets` back to `public/hd`.
2. In `src/main.js`, import `HD`, `defaultStyle` and `STYLE_KEY` from `./hd.js`. Then restore the calls from
   commit "New school visual style…": `hd.dressCourse` after building a course, `hd.dressEgg`,
   `hd.dressSplat`, `hd.watch` in the frame loop, and `hd.render()`. Also bring back the Style button in
   `index.html`.
