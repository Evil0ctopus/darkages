# Skill specializations

The seven gathering/production skills have different content profiles:

| Skill | Existing progression | Specialization tradeoff |
|---|---|---|
| Woodcutting | Two gathering activities, highest unlock Lv 3 | 20% faster cycles or +1 log per cycle |
| Mining | Seven gathering activities, rare drops on five tiers | 20% faster cycles or 50% better rare-drop chances |
| Fishing | Six gathering activities, rare drops on two tiers | 20% faster cycles or +1 fish per cycle |
| Foraging | Three gathering activities, one rare-drop tier | 20% faster cycles or +1 item per cycle |
| Smithing | 37 recipes, no gathering activities | 20% faster recipes or 25% more Smithing XP |
| Cooking | Four recipes, no gathering activities | 20% faster recipes or +1 serving per cycle |
| Alchemy | Nine recipes, no gathering activities | 20% faster recipes or 25% more Alchemy XP |

At skill level 3, the player picks one of two paths for free. A player can switch
paths while idle at either market for 100g. Choices cannot change while traveling,
gathering, or crafting. The effect applies to completed cycles only: it changes
cycle speed, base yield, the existing rare-drop chance, or skill XP. Existing
tools and gatherer perks continue stacking with specialization speed.

The selection is an optional `specializations` map in the existing save object.
Older saves without the field still load as-is, so no migration or reset is
needed. Export/import preserves the optional field.
