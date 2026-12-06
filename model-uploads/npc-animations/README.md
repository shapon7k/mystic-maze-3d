# NPC animation upload folder

এখানে ৮টা NPC animation `.gltf` ফাইল upload করো (প্রতিটা আলাদা ফাইল, সর্বোচ্চ 25 MB, প্রতিটা প্রায় 5 MB):

| ফাইল | game এ নাম | কাজ |
| --- | --- | --- |
| `hapy_walkimg_for_npc.gltf` | `NPC_HappyWalk` | পথচারীর খুশি হাঁটা |
| `panic_run_for_npc.gltf` | `NPC_PanicRun` | ভয়ে দৌড় |
| `look_back_run_for_NPC.gltf` | `NPC_LookBackRun` | পিছনে তাকিয়ে পালানো |
| `waiting.gltf` | `NPC_Waiting` | দাঁড়িয়ে অপেক্ষা |
| `defensive_position_for_NPC.gltf` | `NPC_Defensive` | ভয়ে নিচু হয়ে আত্মরক্ষা |
| `waving.gltf` | `NPC_Wave` | হাত নাড়া (hero কে দেখে) |
| `jump_up.gltf` | `NPC_JumpUp` | লাফ |
| `action_side_kicks.gltf` | `NPC_SideKicks` | side kick |

## কী হয়
1. **Add file → Upload files** এ ৮টা `.gltf` দাও, **Commit changes** (`main` এ)।
2. **Actions → "Pack NPC animations"** চলবে (প্রায় ১ মিনিট)। এটা `tools/pack_npc_animations.py` দিয়ে ৮টা ফাইলকে **একটা ছোট** `src/assets/models/character/npc_animations/npc_animations.glb` (প্রায় 1 MB) বানায়। শুধু animation থাকে, মডেল বা texture থাকে না।
3. বড় `.gltf` গুলো মুছে যায় (git history তে থেকে যায়)।
4. Game নিজে থেকে `npc_animations.glb` খুঁজে নেয়। ফাইল না থাকলে কিছু ভাঙে না, পথচারীরা সাধারণ হাঁটা ব্যবহার করে।

Clip গুলো **in place** করা হয় (শরীর সামনে এগোয় না, game actor কে সরায়), তাই মডেল জায়গায় আটকে থাকে না, পিছলায়ও না। কোড: `src/story/npcAnimations.ts`, `src/story/npcMind.ts`। বিস্তারিত: `Docs/npc-animations.md`।
