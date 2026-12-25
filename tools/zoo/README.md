# How the animals are made
`build.py` sculpts each animal from soft blended shapes, works out its paint and joints, thins it for three distances (with meshoptimizer, through `lod.mjs`) and writes `out/zoo.bin`, which goes in `game/a/`. Run it as `python3 build.py`; it needs numpy, scikit-image and meshoptimizer.
