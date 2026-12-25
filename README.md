# Veer and the Sun Temple

A single-level 3D adventure for children. Open **[Veer.html](dist/Veer.html)** in a browser with WebGL 2. The entire game fits in this one file and works offline.

## Playing

Choose **Play** on the title screen, or open **How to play** for controls. The opening scene, Shadow King encounter and victory scene play automatically. Tap **Skip** or press Space, Enter or Escape to skip the current scene. Camera motion is reduced when the device requests reduced motion.

Open the pause menu and select **Main menu** to take a break. **Continue** restores your current run while the tab stays open. Choose **New game** and confirm to reset. The results screen shows points, completed shrines, defeated demons and coins collected. After a loss you can retry from the latest checkpoint. After victory you can play again.

Follow the glowing book marker or wander off the trail to collect gold coins. Hold Space or the sword button to chain two fast cuts into an overhead lightning strike. The third strike reaches farther and does double damage to ordinary guards. Move outside red circles before they fill. Each shrine has two waves of demons. Once both waves are gone, walk up to the glowing shrine to read its story and try a quiz. Wrong answers give hints. There is no timer or penalty.

| Action | Keyboard or mouse | Touch |
| --- | --- | --- |
| Pick a menu option | Up or down, then Enter | Tap an option |
| Skip a cutscene | Space, Enter or Escape | Skip |
| Move | WASD or arrow keys | Left stick |
| Turn the camera | Drag or Q and E | Drag on the world |
| Attack with selected weapon | Hold Space or click | Hold the sword or beam |
| Switch sword and power beam | X | Tap Beam or Sword |
| Power blast | B | Tap Blast |
| Yellow lightning | Hold F | Hold the lightning button |
| Dash | Shift | Arrow button |
| Use powers | 1, 2, 3 | Tap the matching symbol |
| Review the route and stories | M | Map button |
| Mute or unmute | V | Speaker button |
| Pause | Escape or P | Pause button |

The beam automatically aims at the nearest enemy within 18 metres and pierces enemies lined up behind it. Blast pushes nearby guards away. Hold the lightning button for just over a second to strike every enemy within 15 metres. Release earlier for a quicker, weaker strike.

If Veer gets stuck, open the pause menu and choose **Return to the trail**. Your score, powers and defeated enemies carry over.

Each correct answer gives 100 points, restores five hearts and unlocks a power. Each guard gives 20 points. Each hidden coin restores one heart and adds 10 points. The Shadow King gives 250 points. Losing a fight returns you to the last shrine and keeps the rewards you earned. Progress lasts for the current play session. Reloading starts a new game.

## Learning trail

The valley and its magic are fictional. The first checkpoint tells an episode from a Hindu epic. The next two explore real places in India.

| Shrine | Lesson and source | Power in the game |
| --- | --- | --- |
| Forest Shrine | [Hanuman and the healing herbs in the Ramayana, The Metropolitan Museum of Art](https://www.metmuseum.org/art/collection/search/37988) | Healing Leaf restores up to three hearts. |
| Stone Courtyard | [The Vijayanagara capital and the stone chariot at Hampi, UNESCO](https://whc.unesco.org/en/list/241/) | Stone Shield blocks attacks for five seconds. |
| Sun Pavilion | [Surya’s chariot and the 24 wheels at Konark, UNESCO](https://whc.unesco.org/en/list/246/) | Sun Burst damages enemies within 14 metres. |

## Development

Run `npm ci`, then `npm run dev`. Run `npm run build` to regenerate the web distribution and the self-contained HTML file. All sound effects, visual assets, fonts and code ship locally. Sound starts after keyboard, mouse or touch input.

Run `npm test` for the level rules. To run the browser playthrough, install Playwright Chromium, build the game, and start the development server at `http://127.0.0.1:5173`. Run `npm run test:browser` from a second terminal. Screenshots go to `playwright-report/`. The browser test checks the standalone build offline, then runs through the level using a controlled clock with the development server.

## Art

The full-screen title and results artwork in [src/valley.jpg](src/valley.jpg) was generated using Veer’s portrait as the character reference. It shows Veer above a river valley with a sunlit temple. The game draws the lettering, ornaments and fireflies separately. The cutscenes use the live 3D level and its own copy of the character poses. They pause combat and leave the player's position, health and powers intact.

The scene, characters, animation and icons are built in code. The portrait in [public/veer.png](public/veer.png) was created with the built-in image generation tool using this prompt.

> Use case: stylized-concept. Create one square game HUD character portrait for a gorgeous family adventure set in mythical ancient India. A closeup from the shoulders up of a brave smiling young Indian boy warrior facing slightly to the right, warm medium brown skin, big dark brown eyes, wild glossy almost black tousled hair in a high small topknot tied with a gold cuff, a thin gold headband with a ruby red diamond centerpiece sitting on forehead, small saffron tilak, round golden earrings. He wears a vivid red scarf around the neck and a rich turquoise blue tunic, golden shoulder plates just barely visible. Expressive, kind, confident. Beautiful high-end animated feature concept art meets polished hand painted RPG game icon, bold clean contour shapes, dramatic cel shading and warm golden sunlight edge highlights. Very large head centered, hair reaches the top edge, face fills the image, view in slight three quarter profile. Flat light amber-orange background. No text, no borders, no frames, no UI, no objects in front.

The standalone file includes license notices for Three.js and the Nunito and Cinzel fonts.

## Sound credits

These nonmusical CC0 recordings were downloaded through the [Open Game SFX Index](https://github.com/Mcamento8/open-game-sfx-index). They were trimmed, level matched and converted to mono WAV for offline use.

- The three sword swishes and magic effect use swing2, swing3, swing and magic1 from [artisticdude’s RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack).
- The coin, story and enemy attack effects use handleCoins, bookOpen and chop from [Kenney’s RPG Audio](https://kenney.nl/assets/rpg-audio).
- Weapon hits use impactPunch_heavy_000 and impactMetal_light_002 from [Kenney’s Impact Sounds](https://kenney.nl/assets/impact-sounds).
- Lightning, power and beam effects use explosionCrunch_000, lowFrequency_explosion_001, laserLarge_002 and forceField_000 from [Kenney’s Sci-Fi Sounds](https://kenney.nl/assets/sci-fi-sounds).
