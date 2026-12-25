# How the residents are made
`build1.py` mixes 14 bodies from the MakeHuman base mesh and targets and fits clothes, hair and shoes on each. `build2.py` puts outfits together and packs the pictures. `build3.py` thins the shapes for three distances (with meshoptimizer, through `lod.mjs`) and writes `people.bin`, `wear.webp` and `skin.webp`, which go in `game/a/`.

The scripts read MakeHuman's data from `/tmp/mh`: the CC0 base mesh, targets and rig (as shipped in the `anny` Python package) and the clothes, hair and skins (Ubuntu's `makehuman-data` package). The MakeHuman community releases these core assets as CC0.
