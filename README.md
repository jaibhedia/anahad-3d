# Veer and the Sun Temple

A four-level 3D adventure beta. Grahan steals the sun over Amara and sends his army to seal three shrines. Veer, a young Sadhak from the village, must recover the teachings and restore dharma. Open **[Veer.html](dist/Veer.html)** in a browser with WebGL 2. The entire game fits in this one file and works offline.

## Playing

Press any key or tap the cover to reach the main menu. Choose a difficulty with the left and right arrows, then select **Begin Journey**. **Characters** shows every character on a turntable. **Options** lets you adjust music, dialogue, effects, camera shake and graphics quality. Set **Dialogue** to zero for subtitles alone. Cutscenes play automatically. Tap **Skip** or press Space, Enter or Escape to skip one. Camera motion is reduced when the device requests reduced motion.

Progress is saved in the browser at every checkpoint, so **Continue** works after a reload. Finishing the game shows a rank from C to S, based on time, falls, hits taken, perfect dodges, best combo and coins.

**Valley Map** shows the four stops on the trail. Select a marker or use the arrow keys to see each level’s story and practise it with the earlier powers unlocked. Practice leaves the campaign checkpoint, best score and learned teachings alone. In a campaign the map opens after each shrine and from the journal. Only the next level advances the story.

**What you learned** collects the four teachings. Read it after victory or open **Saved teachings** on the main menu’s map. The journal stays on this device when you finish or restart. A new journey starts with Veer at level 1. Clearing app or browser storage removes the journal and the checkpoint.

Each field has an entrance, its own travel boundaries and a shrine. Move deeper into the courtyard and pavilion to find the later waves. The warden appears when you approach the shrine after the last wave. Defeat the warden to restore daylight, then answer the shrine’s question to learn a power and unlock the next field.

Veer is a Sadhak, a student of the sword. He starts at level 1 and gains a level for each trial and each optional mastery quest. Cast a new power, then open the journal with **M** or the map icon. Answer its question to gain 50 points and level II in that power. Its cooldown drops by four seconds. All three quests bring a fully trained Veer to level 7.

| Level | Warden | Power | Optional question |
| --- | --- | --- | --- |
| I · Forest Shrine | Briar pursues you. Dodge sideways. | Healing Leaf | Who receives the herbs in the Ramayana painting? |
| II · Stone Courtyard | Leave Rampart’s circle and dash through the ripple at half health. | Stone Shield | Which empire made Hampi its capital? |
| III · Sun Pavilion | Mirage fires three orbs, then five. Swing to reflect them. | Sun Burst | Which body of water lies off the coast of Konark? |
| IV · Sun Temple | Defeat the Senapati, then face Grahan beyond the Eclipse Gate. | Sun Blade | The eclipse question between the two fights is required. |

Follow the glowing book marker or wander off the trail to collect gold coins. Demons ambush each stretch of trail. They climb out of shadow gates at random places and in a random order, so no two runs play the same. Clear them all, then walk up to the glowing shrine to read its story and try a quiz. Wrong answers give hints. There is no timer or penalty.

**Demons.** Imps circle, then leap with both claws. Brutes ignore light cuts and slam a mace into the red circle. Sorcerers keep their distance and throw shadow orbs. Grahan’s Senapati commands the army. He smashes, sweeps, charges, throws fans of orbs and calls for help. Hit him hard enough and he is dazed.

**The Eclipse Gate.** When the Senapati falls, a gate rises inside the temple. Its lesson about eclipses lights the Sun Blade, and then every sword swing throws a wave of light. Step through to reach an island under a stolen sun and face Grahan, the Eclipse. He sends ripples to dash through, spirals of orbs, a sweeping ray and falling stars, and grows furious at half health.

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

A hit interrupts a charging sword. Release Charge before starting again. Stone Shield protects the windup.

The blast and beam come from Veer's open hand and use prana, the blue bar. Prana refills slowly on its own and quickly with sword hits and blue drops.

If Veer gets stuck, open the pause menu and choose **Retry checkpoint**. Your score, powers and defeated enemies carry over.

Each correct shrine answer gives 100 points, restores five hearts and unlocks a power. Imps give 20 points, sorcerers 30, brutes 50, the Senapati 250 and Grahan 500. Each hidden coin restores one heart and adds 10 points. Demons sometimes drop hearts. Retrying a fight returns you to the current checkpoint and keeps the rewards you earned.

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

The code is split by job. `src/battle.js` holds every combat rule and has no graphics, so it runs in tests. `src/moves.json` holds timings, damage and reach, and both the rules and the Blender animations read it. `src/figure.js` blends the animation clips and simulates cloth. `src/combat.js` draws the effects. `src/realm.js` builds the gate and the island behind it. `src/post.js` adds bloom and grading. `src/films.js` holds the cutscenes and the character gallery. `src/cinema.js` coordinates them with the menus. `src/air.js` draws the valley’s sunbeams, flickering lamps, leaves, fireflies and drifting petals.

Run `npm run test:layout` to exercise the menu, map and victory screen at ten viewport sizes. Run `npm test` for the level rules. One test finishes the whole campaign with a simple bot on 45 different random seeds. Another checks that every animation lasts as long as the rules expect. To run the browser playthrough, install Playwright Chromium, build the game, and start the development server at `http://127.0.0.1:5173`. Run `npm run test:browser` from a second terminal. Screenshots go to `playwright-report/`. The browser test checks the standalone build offline, then runs through the level using a controlled clock with the development server.

## Installing and testing on mobile

The opening eclipse and progress bar are in `index.html`. Set `studio` and `client` in [credits.json](src/credits.json) before building to credit the studio and client on the loading screen. Blank fields stay hidden.

Serve the contents of `dist/` from HTTPS or localhost. The first online visit installs a service worker and caches the local game, including models and audio. After installation, reopen the same URL offline. On iPhone or iPad, use Safari’s **Add to Home Screen**. The web app supports portrait and landscape play. The downloaded `Veer.html` also works separately from the hosted PWA.

Run `npm run mobile` to build, sync the included Capacitor projects, then produce the web and offline releases. Run `npm run test:pwa -- --mobile` to check offline startup, switching orientation, practice, settings and asset parity with both native bundles. The native app has its own copy of the game. No runtime API key is needed.

- **Android** uses SDK 37 and JDK 21. With the SDK configured, run `cd android && ./gradlew :app:assembleDebug` to create a test APK in `android/app/build/outputs/apk/debug/`. The system back gesture dismisses a dialog, pauses play or minimises the app at the title.
- **iOS** uses Swift Package Manager. Open `ios/App/App.xcodeproj` in Xcode, choose your team and an iPhone or simulator, then run the App scheme. The project targets iOS 16 and later.
- **Before store distribution** confirm ownership of the provisional application ID `com.anahad.veertemple`, set the release version and signing credentials, and test on physical devices. Check safe areas, simultaneous movement and attack, interruption and resume, sound, battery and frame pacing through the Eclipse.

## Art

The opening and main menu place Veer beside the Forest Shrine. Victory brings back the sun. A fall on the trail and a fall in the Eclipse each have their own illustration. The [five paintings and their generation prompts](src/paintings/README.md) are in the project. The game draws the lettering, ornaments and moving details separately. The character gallery and cutscenes use the live 3D level with separate character poses. Combat stays paused while the menus, gallery or cutscenes are open.

The scenery and icons are built in code. Veer and the demons are sculpted, rigged and animated in Blender by the scripts in [scripts/blender](scripts/blender). The editable [full cast scene](models/Cast.blend) and the [game model](src/cast/veer.glb) were rebuilt through Blender MCP. The Senapati keeps the internal asset ID `king` and has a 4.2 second command gesture. Veer has 20 skeletal clips including the hand-to-heart gesture and a moment of relief. Three face shapes control blinks, expression and speech. After changing a model, a pose or `src/moves.json`, rebuild with `npm run cast`, which needs Blender 5 on your path. To build through Blender MCP instead, use the command at the top of [scripts/build-cast.py](scripts/build-cast.py).

The portrait in [public/veer.png](public/veer.png) was created with the built-in image generation tool using this prompt.

> Use case: stylized-concept. Create one square game HUD character portrait for a gorgeous family adventure set in mythical ancient India. A closeup from the shoulders up of a brave smiling young Indian boy warrior facing slightly to the right, warm medium brown skin, big dark brown eyes, wild glossy almost black tousled hair in a high small topknot tied with a gold cuff, a thin gold headband with a ruby red diamond centerpiece sitting on forehead, small saffron tilak, round golden earrings. He wears a vivid red scarf around the neck and a rich turquoise blue tunic, golden shoulder plates just barely visible. Expressive, kind, confident. Beautiful high-end animated feature concept art meets polished hand painted RPG game icon, bold clean contour shapes, dramatic cel shading and warm golden sunlight edge highlights. Very large head centered, hair reaches the top edge, face fills the image, view in slight three quarter profile. Flat light amber-orange background. No text, no borders, no frames, no UI, no objects in front.

The standalone file includes license notices for Three.js and the Nunito and Cinzel fonts.

## Music and sound

All 58 effects in [src/sounds](src/sounds) were generated with ElevenLabs Sound Effects v3 via the signed-in ElevenLabs MCP plugin, one take per event. See [the prompts and timing manifest](scripts/audio/effects.mjs). The portal, blade charge and beam have sustained loops. The charge has a separate rise, full-power bell and interruption sound. Sandals strike earth or stone according to the field.

The [score](src/music) has 16 cues arranged from original ElevenLabs Music v2.5 recordings. The temple overture opens with the horns from the victory theme. Every warden has a distinct theme. A separate prologue plays under the narration and the Eclipse Gate keeps its own music until Veer steps through. Grahan’s theme begins in a lower register, then switches to its fastest passage when he unleashes the meteor shower. The [score manifest](scripts/audio/score.json) records the source file, generation ID, arrangement and prompt for each cue.

Run `npm run sfx:import -- --list` to view the prompts without network access or generation fees. To remaster the existing recordings, place the original MP3s by effect name in the ignored `.elevenlabs-cache/` folder, then run `npm run sfx:import` with FFmpeg installed. It trims attack delays, crossfades the loop edges, checks for silent recordings and exports mono PCM WAVs at 32 kHz. The older experimental synthesis script writes only to `dist/legacy-sounds/`.

Extract `releases/Veer-Cinematic-Originals.zip` into `.elevenlabs-cache/`, keeping its `epic/` subfolder. Use `npm run score:import` to remaster the original score MP3s. The importer aligns the overlapping ends of each loop and sets the mix level. The prologue, victory and defeat play once. The player decodes music on demand and caches two pieces. The older Python score script only writes to `dist/legacy-music/`.

Seven ElevenLabs voices perform 27 English lines in the five story films, three warden duels and four power unlocks. The [script and cast](scripts/audio/dialogue.json) list each speaker, direction and selected take. The game lowers music and effects during dialogue. Veer’s mouth follows the volume of his recorded syllables even if voices are muted.

Use the same archive and run `npm run dialogue:import` with FFmpeg installed to remaster the voice tracks. The importer gives each speaker a different stereo space, then writes the clips and animation data to `src/dialogue/` and `src/dialogue.json`. The animation uses the dry voice so Veer’s mouth closes before the echo fades. The script defaults to take 1. Specify `"take": 2` to use the alternate and update the generation ID when changing takes.

Run `npm run audio:library` to create the offline players at `releases/Veer-Sounds.html` and `releases/Veer-Dialogue.html`. Use `npm run test:audio` to check the voice tracks, subtitles, skips, volume control, music, footsteps, charge interruption and portal playback in Chrome. Builds and tests make no generation requests.
