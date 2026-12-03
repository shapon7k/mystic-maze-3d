3D Models Pack (units: metres, Y up, front/nose faces +Z)

uk_house/        UK style house. Use uk_house.glb, or .obj + .mtl together.
skin_character/  Minecraft-skin character. skin_character.glb has the texture inside.
                 For .obj keep .obj + .mtl + skin_texture.png together.
helicopter/      helicopter.glb has rotor spin animation (clip: RotorSpin).
                 OBJ parts (body, main_rotor, tail_rotor) share helicopter.mtl and are
                 positioned in world space; main rotor spins on Y, tail rotor on X.
previews/        Reference renders.

lambo_style_supercar/  Low wedge yellow supercar (Lamborghini-style, no badges).
bmw_style_sedan/       Blue sedan (BMW-style kidney grille, no badges).
  *.glb                Body + 4 separate wheel nodes (Wheel_FL/FR/RL/RR), animation clip: WheelSpin.
  *_full.obj           Static car with wheels placed. *_body.obj / *_wheel_front.obj / *_wheel_rear.obj
                       are the separate parts (wheels centred at their own origin, axis = X).
  Material "paint" is the body colour - change it to recolour the car.

*_hq/  High-detail versions (~19k body tris + ~6.5k per wheel mesh): smooth shading, real wheel arches,
       detailed wheels (tyre tread, rim, spokes, brake disc + caliper), lights, grille, interior.
       Same structure: .glb with WheelSpin animation, *_full.obj + separate parts.
       Paint material uses KHR_materials_clearcoat (glossy in viewers/engines that support it).
       The non-hq folders are the light low-poly versions (~2.7k tris) - use them for far/many cars.
