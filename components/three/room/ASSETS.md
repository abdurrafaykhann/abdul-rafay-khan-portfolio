# 3D room: asset checklist

Every object in the room, where it comes from, and where it is placed. Add or
change things here first, so the scene never collects random objects.

- **Source** `PH` = Poly Haven (CC0, https://polyhaven.com, 1k resolution),
  `Code` = built in `RoomScene.tsx` from primitives (rounded boxes, lathe,
  tubes), `Canvas` = drawn at runtime in `textures.ts`.
- Originals live in `tools/room-src/` (git-ignored, re-downloadable). The dev
  copy served to the page is `public/_room-preview/` (git-ignored). **Before the
  room ships, models and textures must be compressed and moved to a real
  `public/room/` folder; see "Before shipping".**

## Materials (Poly Haven PBR: diffuse, normal, roughness, AO)

| Surface | Asset | Notes |
|---|---|---|
| Walls (back, left, right) | `Canvas` (`wallpaperTextures`) | subtle warm-brown embossed wallpaper, world-aligned UVs so it is the same size on every wall |
| Floor | `dark_wooden_planks` | tinted, repeat 4x3 |
| Desk top and frame | `wood_table_001` | applied to the desk model, repeat 1.6x1 |
| Pegboard | `Canvas` (`pegboardTexture`) | holes as bump map |
| Plain metals, paint, fabric | `Code` | `MeshStandardMaterial`, no texture |

## Furniture and large pieces

| Item | Source | Id / builder | Position |
|---|---|---|---|
| Desk | PH model | `painted_wooden_table` (re-skinned with `wood_table_001`) | against the back wall, 1.95 m wide |
| Armchair | PH model | `modern_arm_chair_01` | right, mostly out of shot |
| Couch | PH model | `sofa_02` | left wall, facing the room |
| Coffee table | PH model | `modern_coffee_table_01` | in front of the couch, with 2 books and a candle (Code) |
| Rug | Canvas | `rugTexture` | under the couch and table |
| Bookshelf (whole right wall) | Code | shelf boards, uprights, ~1,000 instanced books in one draw call | right wall |
| 2 couch cushions | Code | rounded boxes | on the couch |
| Wall print above the couch | Canvas + Code | `posterTexture(2)` in a frame | left wall |
| Window frame, mullions, sill | Code | `fr()` rounded boxes | back wall, right |
| Curtain | Code | folded plane | right of the window |
| String lights | Code | emissive bulbs on a wire | top of the window |
| Baseboard, crown moulding | Code | rounded boxes | all three walls |
| Wall slabs (real depth around the window) | Code | `slab()` | back wall |
| Side walls, ceiling, floor | Code | planes | room is 4.5 m wide, open at the front |

## Desk accessories

| Item | Source | Id / builder |
|---|---|---|
| CRT computer | PH model | `television_02` (screen plane: live canvas, types the tagline) |
| Desk lamp (warm light pool) | PH model | `desk_lamp_arm_01` |
| Potted plant | PH model | `potted_plant_02` |
| Alarm clock | PH model | `alarm_clock_01` |
| Keyboard | Code + Canvas | rounded box + `keyboardTexture` |
| Mouse | Code | rounded box |
| Speakers (pair) | Code + Canvas | `speakerTexture` |
| Books (stack of 3) | Code + Canvas | `bookTexture` |
| Coffee cup and saucer | Code | lathe + cylinders |
| Pen holder with 5 pens | Code | open cylinder + cylinders |
| Small standing photo frame | Code + Canvas | rounded box + `noteTexture` |
| Vintage camera | Code | rounded boxes + cylinders |
| Notebook and pen | Code | rounded box + cylinder |
| Loose paper notes (2) | Code + Canvas | `noteTexture` |
| Cables (3) | Code | `TubeGeometry` along a curve |
| Contact shadows under objects | Canvas | `blobTexture` planes |

## Wall decoration

| Item | Source | Id / builder |
|---|---|---|
| Neon sign "Hey, I'm Rafay" | Code + Canvas | `neonTexture`, board + inset + 4 standoffs |
| Framed photograph (my photo) | Code | large frame + mat + unlit photo plane (no glow), `photo-frame.webp` cropped from the original |
| Art print on the right wall | Canvas | `posterTexture(1)` in a frame |
| Pegboard with border | Code + Canvas | `pegboardTexture` |
| 3 posters | Canvas | `posterTexture(0/1/2)` |
| 3 sticky notes | Canvas | `noteTexture` |
| Illuminated display panel | Code + Canvas | `panelTexture` |
| Gauge | Code + Canvas | cylinder + canvas face |
| Hooks | Code | cylinders |
| Floating shelf, brackets, 4 books, small globe | Code + Canvas | `bookTexture` |

## The city outside

| Item | Source | Builder |
|---|---|---|
| 4 layers of buildings (59 boxes) | Code + Canvas | `facade()` per layer: lit-window emissive map, UVs scaled per building |
| Antenna masts and red beacons | Code | on tall buildings |
| Haze between layers | Code | transparent planes |
| Sky | Canvas | `skyTexture` gradient |
| Glass and reflection streak | Code + Canvas | `reflectionTexture` |

## Lights

Warm moody set: warm hemisphere and ambient | desk lamp (spot, shadows) | faint cool city light (spot, shadows) | warm wash on the pegboard wall | warm glow on the right wall | string-light glow | soft light on the photo frame (the photo itself is unlit) | small neon light | CRT screen glow.

## Camera

Opening shot: the whole room (wide, side walls in view). Scroll zooms to the workspace shot (photo to window). Both ends fit the viewport's aspect ratio; phones get a width-fitted shot.

## Before shipping

1. Compress models: Draco + resize textures to 1k webp (target under 6 MB total).
2. Move to `public/room/` and change `BASE` in `RoomScene.tsx`.
3. Replace the temporary `photo.webp` with the final portrait crop.
4. Add the still-image fallback for phones, plain mode and no-WebGL.
