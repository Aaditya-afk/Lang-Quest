# Low-Poly Rigged Avatar (.glb) – Production Prompt

Goal: Create a semi-realistic, soft-stylized, friendly tutor/guide character (Duolingo vibe but unique), optimized for mouth-sync in WebGL.

Requirements
- Style: semi-realistic low-poly, soft stylized, approachable tutor.
- Topology: clean, low-poly suitable for real-time.
- Rig:
  - Head and jaw bones.
  - 5 blendshapes/morph targets named exactly:
    - M_neutral
    - M_open (open_AE for A/E vowels)
    - M_wide (I/E wide mouth)
    - M_smile
    - M_frown
  - Optional: M_narrowO for O/U vowels, but keep naming above canonical.
- Textures:
  - 2K PBR maps: albedo (BaseColor), roughness (Roughness). Keep simple, baked from high-poly if available.
  - UVs non-overlapping; single material preferred. Keep texture count minimal.
- LODs:
  - LOD0 (high): ~10k–15k tris.
  - LOD1 (medium): ~4k–7k tris.
- Animations (exported in GLTF as clips):
  - idle: subtle breathing and blinking (loopable, 3–5s).
  - speak: loop-ready mouth morph timeline animating M_open/M_wide/M_smile/M_neutral.
  - nod: small nod (1–2s).
- Export:
  - GLB (.glb) with named morph targets exactly as above.
  - Origin at feet, facing +Z, meters scale (height ~1.7m).
  - Include embedded textures.

Mouth-sync guidance
- Ensure morph targets produce clear silhouettes for vowels and consonants.
- Neutral is relaxed closed mouth.
- Open has vertical aperture (A/E), Wide has horizontal stretch (I/E), Smile affects corners, Frown for negative feedback.

Deliverables
- One .glb containing: rig, morph targets, LODs, idle/speak/nod clips, embedded 2K textures.
- Provide a JSON phoneme mapping example (included separately at assets/prompts/phoneme_map.json).

QA checklist
- Check blendshape names and direction.
- Confirm loopability of idle and speak.
- Validate LOD switching retains morph targets.
- Confirm file size < 15MB.

