
## Art upgrade (code-built)
- `shared/athlete3d.js`: posed 3D mannequin (run / ride / recover) lit in a studio and rendered offscreen with three.js; feeds `duotoneFrame(kind,{figure})` and `heatRunner3d()` (thermal shader body, vessels, band on wrist). Falls back to the old silhouettes if WebGL fails.
- `shared/band3d.js`: clearcoat graphite with sheen, metal lip, glass lens over the 96 emitters, extra top key light.
- Still placeholders: stylised mannequins, not photography; band is procedural, not a CAD render.
