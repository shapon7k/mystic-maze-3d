# model-uploads: 3D model upload folder

এখানে 3D model এর **zip** upload করো। Workflow নিজে unzip করে game এর assets এ সাজিয়ে দেবে।

## কীভাবে upload করবে
1. Category folder এ যাও: `car/`, `house/`, `character/` (অন্য category লাগলে নতুন folder, নিচে দেখো)।
2. **Add file → Upload files** এ zip দাও (এক zip = এক model, **zip এর নামই model এর নাম**)।
3. **Commit changes** (main এ)।
4. **Actions** tab এ "Unzip models" চলবে (প্রায় ১ মিনিট)। শেষ হলে zip মুছে যাবে আর model চলে আসবে এখানে:

```
model-uploads/car/red-sedan.zip   ->  src/assets/models/car/red-sedan/...
model-uploads/house/cottage.zip   ->  src/assets/models/house/cottage/...
model-uploads/character/guard.zip ->  src/assets/models/character/guard/...
model-uploads/rock.zip            ->  src/assets/models/other/rock/...   (folder ছাড়া হলে category = other)
```

## নতুন category (যেমন tree, weapon)
Upload এর সময় ফাইলের path এ `model-uploads/tree/` লিখে দিলে নতুন folder তৈরি হবে। Category নাম ছোট হাতের ইংরেজি (a-z, 0-9, `-`)।

## নিয়ম
- Zip এর ভিতরে একটা wrapper folder থাকলে সেটা বাদ দিয়ে ভিতরের ফাইল রাখা হয়।
- `.glb` সবচেয়ে ভালো (এক ফাইলে সব)। `.gltf` হলে তার `.bin` আর textures একই zip এ দাও।
- সঙ্গে `credits.txt` রাখো: model কোথা থেকে নেওয়া, কার, license কী। শুধু নিজের বানানো, CC0 বা কেনা model ব্যবহার করো (Mojang/ব্র্যান্ডের গাড়ি নয়)।
- Web থেকে upload এ একটা ফাইল সর্বোচ্চ **25 MB**। বড় হলে git দিয়ে push করো। আনপ্যাক হওয়ার পর কোনো ফাইল 95 MB এর বেশি হলে নেওয়া হবে না।
- একই নামে আবার upload করলে আগের model টা নতুনটা দিয়ে **বদলে যায়**।
- খারাপ/অনিরাপদ zip (ভাঙা, `../` path) unzip হবে না: zip এখানেই থাকবে আর Actions এ লাল ❌ দেখাবে, কারণ লেখা থাকবে।
- Unzip হওয়া zip git history তে থেকে যায়, দরকারে সেখান থেকে ফেরত পাওয়া যাবে।

## Model এর তালিকা
`src/assets/models/index.json` এ সব model আছে (category, নাম, ফাইল সংখ্যা, `.glb/.gltf/.fbx/.obj` ফাইলের path)। Game এর কোড সেখান থেকে খুঁজে নিতে পারবে।

Script: `tools/unzip-models.py`, workflow: `.github/workflows/unzip-models.yml` (হাতে চালাতে: Actions → Unzip models → Run workflow)।
