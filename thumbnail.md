# CourseIQ - Game Style Thumbnail Design Guide

This guide documents the prompt engineering templates and design rules to generate high-fidelity, game-style course thumbnails.

## 🎨 Aesthetic Rules
1. **Dark & Contrast-Rich Base**: Always use a very dark or black background (`#0b0c15`) to let neon accent colors glow.
2. **Central Focal Point**: Place a single 3D isometric asset in the center (e.g. a glowing book, a cybernetic brain, a futuristic citadel).
3. **Faceted / Low-Poly Style**: Use keywords like "isometric 3D render", "Blender style", "faceted low-poly", and "high-gloss plastic/metal".
4. **Neon Atmospheric Lighting**: Include primary accent glows in **Purple (`#a855f7`)**, **Cyan (`#38bdf8`)**, or **Emerald (`#10b981`)** to evoke game levels.

---

## 📝 Prompt Engineering Templates

When generating a thumbnail for a course, use the following base structure:

> `"An isometric 3D render of [Focal Object], [Aesthetic Modifiers], gaming asset style, dark background, cyberpunk neon [Color] glow, low-poly, highly detailed, octane render, Raytraced lighting"`

### Examples by Course Category:

#### 1. Artificial Intelligence / Tech
* **Focal Object**: "a glowing mechanical cyber-brain with digital synapse tracks"
* **Accent**: "cyan and violet neon"
* **Prompt**: 
  > `An isometric 3D render of a glowing mechanical cyber-brain with digital synapse tracks, game asset icon, dark atmospheric background, cyberpunk neon cyan and violet glow, low-poly, 8k, blender render, raytraced lighting`

#### 2. Databases / Storage
* **Focal Object**: "a glowing database obelisk/citadel with neon query pipelines"
* **Accent**: "emerald and amber"
* **Prompt**:
  > `An isometric 3D render of a glowing database obelisk citadel with neon query pipelines, game asset icon, pitch black background, neon emerald and amber glow, low-poly, 8k, blender render`

#### 3. Frontend / Design
* **Focal Object**: "a floating futuristic crystal prism projecting hologram screens"
* **Accent**: "pink and teal"
* **Prompt**:
  > `An isometric 3D render of a floating futuristic crystal prism projecting hologram screens, game asset icon, dark background, neon pink and teal glow, low-poly, 8k, blender render`

---

## ⚡ Integration in CourseIQ Scribe

The CourseIQ AI Scribe should automatically formulate these prompts under the `"imagePrompt"` key in the course payload so developers or automated agents can generate thumbnails dynamically.
