# Veer and the Sun Temple

A single-level 3D adventure for children. Open **[Veer.html](dist/Veer.html)** in a browser with WebGL 2. The entire game fits in this one file and works offline.

## Playing

Press any key on the cover to reach the live menu. Choose a difficulty with the left and right arrows, then **Play**. **Heroes and demons** shows every character on a turntable. **Settings** has music, effects, camera shake and a faster graphics mode. Cutscenes play automatically. Tap **Skip** or press Space, Enter or Escape to skip one. Camera motion is reduced when the device requests reduced motion.

Progress is saved in the browser at every checkpoint, so **Continue** works after a reload. Finishing the game shows a rank from C to S, based on time, falls, hits taken, perfect dodges, best combo and coins.

Follow the glowing book marker or wander off the trail to collect gold coins. Demons ambush each stretch of trail. They climb out of shadow gates at random places and in a random order, so no two runs play the same. Clear them all, then walk up to the glowing shrine to read its story and try a quiz. Wrong answers give hints. There is no timer or penalty.

**Demons.** Imps circle, then leap with both claws. Brutes ignore light cuts and slam a mace into the red circle. Sorcerers keep their distance and throw shadow orbs. The Shadow King smashes, sweeps, charges, throws fans of orbs and calls for help. Hit him hard enough and he is dazed.

**The Eclipse Gate.** When the King falls, a gate rises inside the temple. Its lesson about eclipses lights the Sun Blade, and then every sword swing throws a wave of light. Step through to reach an island under a stolen sun and face Grahan, the Eclipse. He sends ripples to dash through, spirals of orbs, a sweeping ray and falling stars, and grows furious at half health.

**Fighting.** Hold attack for a four part combo: two cuts, a spin and a leaping smash that calls down lightning. Each swing steps towards the demon you are facing. Dash away in the last quarter second for a perfect dodge, which slows time and refills prana. Cut a shadow orb to send it back to its owner.

| Action | Keyboard or mouse | Touch |
| --- | --- | --- |
| Pick a menu option | Up or down, then Enter | Tap an option |
| Skip a cutscene | Space, Enter or Escape | Skip |
| Move | WASD or arrow keys | Left stick |
| Turn the camera | Drag or Q and E | Drag on the world |
| Sword combo | Hold Space or J, or click | Hold the sword |
| Palm blast | B, K or right click | Tap Blast |
| Power beam | Hold B, K or right click | Hold Blast |
| Dash cut | Tap F or L | Tap Charge |
| Thunder slam | Hold F or L, release when full | Hold Charge, then let go |
| Dash and dodge | Shift | Arrow button |
| Use powers | 1, 2, 3 | Tap the matching symbol |
| Review the route and stories | M | Map button |
| Mute or unmute | V | Speaker button |
| Pause | Escape or P | Pause button |

The blast and beam come from Veer's open hand and use prana, the blue bar. Prana refills slowly on its own and quickly with sword hits and blue drops.

If Veer gets stuck, open the pause menu and choose **Return to the trail**. Your score, powers and defeated enemies carry over.

Each correct answer gives 100 points, restores five hearts and unlocks a power. Imps give 20 points, sorcerers 30, brutes 50, the Shadow King 250 and Grahan 500. Each hidden coin restores one heart and adds 10 points. Demons sometimes drop hearts. Losing a fight returns you to the last shrine and keeps the rewards you earned.

## Learning trail

The valley and its magic are fictional. The first checkpoint tells an episode from a Hindu epic. The next two explore real places in India. The last explains what an eclipse really is. Grahan is an invented character, named after the Hindi word for eclipse.

| Shrine | Lesson and source | Power in the game |
| --- | --- | --- |
| Forest Shrine | [Hanuman and the healing herbs in the Ramayana, The Metropolitan Museum of Art](https://www.metmuseum.org/art/collection/search/37988) | Healing Leaf restores every heart and all prana, keeps healing for eight seconds and traps nearby demons in vines. |
| Stone Courtyard | [The Vijayanagara capital and the stone chariot at Hampi, UNESCO](https://whc.unesco.org/en/list/241/) | Stone Shield sends four stone wheels round Veer for eight seconds. They block every hit and grind demons. |
| Sun Pavilion | [Surya’s chariot and the 24 wheels at Konark, UNESCO](https://whc.unesco.org/en/list/246/) | Sun Burst strikes every demon within 30 metres, then sets the sword alight for ten seconds. |
| Eclipse Gate | [Aryabhata and the cause of eclipses, MacTutor, University of St Andrews](https://mathshistory.st-andrews.ac.uk/Biographies/Aryabhata_I/) | The Sun Blade throws a wave of light with every swing. |

## Development

Run `npm ci`, then `npm run dev`. Run `npm run build` to regenerate the web distribution and the self-contained HTML file. All sound effects, visual assets, fonts and code ship locally. Sound starts after keyboard, mouse or touch input.

The code is split by job. `src/battle.js` holds every combat rule and has no graphics, so it runs in tests. `src/moves.json` holds timings, damage and reach, and both the rules and the Blender animations read it. `src/figure.js` blends the animation clips and simulates cloth. `src/combat.js` draws the effects. `src/realm.js` builds the gate and the island behind it. `src/post.js` adds bloom and grading. `src/films.js` holds the cutscenes and the live menu.

Run `npm test` for the level rules. One test finishes the whole level with a simple bot on six different random seeds. Another checks that every animation lasts as long as the rules expect. To run the browser playthrough, install Playwright Chromium, build the game, and start the development server at `http://127.0.0.1:5173`. Run `npm run test:browser` from a second terminal. Screenshots go to `playwright-report/`. The browser test checks the standalone build offline, then runs through the level using a controlled clock with the development server.

## Art

The cover artwork in [src/valley.jpg](src/valley.jpg) was generated using Veer’s portrait as the character reference. It shows Veer above a river valley with a sunlit temple. The game draws the lettering, ornaments and fireflies separately. The menu, results and cutscenes use the live 3D level and its own copy of the character poses. They pause combat and leave the player's position, health and powers intact.

The scenery and icons are built in code. Veer and the demons are sculpted, rigged and animated in Blender by the scripts in [scripts/blender](scripts/blender). [models/Cast.blend](models/Cast.blend) holds the result. After changing a model, a pose or `src/moves.json`, rebuild with `npm run cast`, which needs Blender 5 on your path. To build through Blender MCP instead, use the command at the top of [scripts/build-cast.py](scripts/build-cast.py).

The portrait in [public/veer.png](public/veer.png) was created with the built-in image generation tool using this prompt.

> Use case: stylized-concept. Create one square game HUD character portrait for a gorgeous family adventure set in mythical ancient India. A closeup from the shoulders up of a brave smiling young Indian boy warrior facing slightly to the right, warm medium brown skin, big dark brown eyes, wild glossy almost black tousled hair in a high small topknot tied with a gold cuff, a thin gold headband with a ruby red diamond centerpiece sitting on forehead, small saffron tilak, round golden earrings. He wears a vivid red scarf around the neck and a rich turquoise blue tunic, golden shoulder plates just barely visible. Expressive, kind, confident. Beautiful high-end animated feature concept art meets polished hand painted RPG game icon, bold clean contour shapes, dramatic cel shading and warm golden sunlight edge highlights. Very large head centered, hair reaches the top edge, face fills the image, view in slight three quarter profile. Flat light amber-orange background. No text, no borders, no frames, no UI, no objects in front.

The standalone file includes license notices for Three.js and the Nunito and Cinzel fonts.

## Music and sound

The score and 42 sound effects are synthesised by the Python scripts in [scripts/audio](scripts/audio), with no samples. One theme runs through every piece. The valley and battle tracks share the same bars, so the game fades between them as demons arrive. To rebuild, run `uv run --with numpy --with scipy scripts/audio/score.py` and the same for `effects.py`. The score also needs ffmpeg.

## Sound credits

These nonmusical CC0 recordings were downloaded through the [Open Game SFX Index](https://github.com/Mcamento8/open-game-sfx-index). They were trimmed, level matched and converted to mono WAV for offline use.

- The three sword swishes and magic effect use swing2, swing3, swing and magic1 from [artisticdude’s RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack).
- The coin, story and enemy attack effects use handleCoins, bookOpen and chop from [Kenney’s RPG Audio](https://kenney.nl/assets/rpg-audio).
- Weapon hits use impactPunch_heavy_000 and impactMetal_light_002 from [Kenney’s Impact Sounds](https://kenney.nl/assets/impact-sounds).
- Lightning, power and beam effects use explosionCrunch_000, lowFrequency_explosion_001, laserLarge_002 and forceField_000 from [Kenney’s Sci-Fi Sounds](https://kenney.nl/assets/sci-fi-sounds).
