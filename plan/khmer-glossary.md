[Index](README.md) · Khmer glossary · [Decisions](DECISIONS.md)

# Khmer glossary

The words the app uses in Khmer, beside the English they stand for ([D42](DECISIONS.md#d42-khmer-beside-the-english), [phase 34](agent-plan/phase-34-khmer.md)).

**Nobody who works with milk in Khmer has checked them yet.** The Khmer was written from the English for this project. Evaporation, fermentation, lactose, casein, whey, germs, spores and some more follow the Royal University of Phnom Penh's [biology dictionary](https://khmerologie.wordpress.com/wp-content/uploads/2015/04/bio_dictionary_4e.pdf). For most of the machines no Khmer source was found, and their names say what the machine does. If your dairy says it another way, your dairy is right: please correct it.

## How to correct a word

1. **Find it.** Every text stands in a file of [`src/i18n/km/`](../src/i18n/km/), the English on the left and its Khmer on the right:

   ```json
   "Raw milk": "ទឹកដោះគោឆៅ",
   ```

2. **Change the Khmer only.** Leave the English as it is, for it is how the app finds the line. Keep the places in braces, `{0}`, `{1}`: the app puts a number or a name there. They may stand in another order, as Khmer needs it.
3. **A word that stands in many texts** has to change in each: search the folder for the old Khmer word. Then correct it in the list below too.
4. **Check:** `npm test -- tests/i18n` says which line has lost a place, a number or its full stop, still has English in it, or no longer matches this list.

On GitHub this needs no tools: open the file, press the pencil, change the line and propose the change.

| File | What it holds |
|---|---|
| `common.json` | Words that several parts share: units, states, the names of the halls |
| `screen.json` | The top bar, the stage list, the KPI strip, the event log, the buttons over the 3D view |
| `stages.json` | The 22 stages: names, descriptions, the names of their values, the tours' captions |
| `panel.json`, `yogurt.json`, `scm.json` | What the panel shows of the UHT line, the yogurt line and the condensed milk line |
| `flow.json` | The process flows, step by step |
| `notes.json` | The machines explained |
| `scene.json` | The names and signs in the 3D view |
| `scenarios.json` | The fault scenarios, and the report to Let Report |
| `walk.json` | The QA walk: its screen, the 27 checks, the machines' cards |
| `factory.json` | The Factory board |
| `sim.json` | What the model writes: the event log, the scenario log, the reasons why |
| `about.md` | About this model |

## How the Khmer is written

- **Numbers** are the same as in English, 1,234.5, so that they can be compared with the machine's own screen. The number stands before its noun: 24 កែវ.
- **Units** keep their signs: L/h, °C, bar, kg, kWh. Units that are words are in Khmer: min នាទី, h ម៉ោង, s វិនាទី, packs/h ប្រអប់/ម៉ោង, cans/h កំប៉ុង/ម៉ោង, cups/h កែវ/ម៉ោង.
- **The trade's abbreviations stay:** UHT, CIP, SIP, AIC, QA, HEPA, CCP, OEE, ATP, pH, F0, B\*, SSCC, P8, and so do names: Elmar, Angelus, Flash, Let Report.
- **A time** reads ថ្ងៃទី 8 · 06:00. A decimal point, not a comma.
- **A button's name** inside a sentence stands in «…», as it is on the button.
- **No hidden characters between words.** Browsers know where a Khmer line may break.

## Milk and products

| English | Khmer |
|---|---|
| milk, raw milk | ទឹកដោះគោ, ទឹកដោះគោឆៅ |
| skim milk, skim milk powder | ទឹកដោះគោគ្មានខ្លាញ់, ម្សៅទឹកដោះគោគ្មានខ្លាញ់ |
| cream | ក្រែម |
| yogurt | ទឹកដោះគោជូរ |
| stirred, set (yogurt) | កូរ, កក |
| plain, strawberry | ធម្មតា, ស្ត្របឺរី |
| yogurt mix, set mix | ល្បាយ, ល្បាយសម្រាប់កក |
| starter culture | មេជូរ, មេទឹកដោះគោជូរ |
| fruit preparation | ផ្លែឈើរៀបចំរួច |
| stabilizer | សារធាតុរក្សាលំនឹង |
| sweetened condensed milk | ទឹកដោះគោខាប់ផ្អែម |
| sugar, sugar syrup | ស្ករ, ទឹកស៊ីរ៉ូស្ករ |
| lactose, lactose seed | ឡាក់តូស, គ្រាប់ពូជឡាក់តូស |
| fat, fat globules | ខ្លាញ់, គ្រាប់ខ្លាញ់ |
| protein, whey protein | ប្រូតេអ៊ីន, ប្រូតេអ៊ីនវេ |
| solids, total solids, solids-not-fat | ជាតិរឹង, ជាតិរឹងសរុប, ជាតិរឹងគ្មានខ្លាញ់ |
| dry matter | ជាតិស្ងួត |

## What is measured

| English | Khmer |
|---|---|
| temperature, room temperature | សីតុណ្ហភាព, សីតុណ្ហភាពបន្ទប់ |
| pressure, vacuum | សម្ពាធ, សុញ្ញកាស |
| flow, level, rate | លំហូរ, កម្រិត, ល្បឿន |
| weight, density | ទម្ងន់, ដង់ស៊ីតេ |
| conductivity | ចរន្តចម្លង |
| energy | ថាមពល |
| set point | តម្លៃកំណត់ |
| limit, in its limits, out of its limits | ដែនកំណត់, ក្នុងដែនកំណត់, ក្រៅដែនកំណត់ |
| at least, at most | យ៉ាងតិច, យ៉ាងច្រើន |
| under, over | ក្រោម, លើស |
| margin | គម្លាត |
| sterility | ភាពគ្មានមេរោគ |
| sugar ratio | អនុបាតស្ករ |

## How it stands

| English | Khmer |
|---|---|
| running, stopped, idle | កំពុងដំណើរការ, បានឈប់, ទំនេរ |
| waiting, ready, empty | រង់ចាំ, រួចរាល់, ទទេ |
| warning, alarm | ព្រមាន, សញ្ញាអាសន្ន |
| producing, diverting | កំពុងផលិត, កំពុងបង្វែរ |
| broken down, under repair | ខូច, កំពុងជួសជុល |
| on hold, quarantine | ឃាត់ទុក, ចត្តាឡីស័ក |
| released, blocked, destroyed | បានអនុញ្ញាត, ហាមចេញ, កម្ទេច |
| passed, failed | ជាប់, មិនជាប់ |
| rejected | បដិសេធ |
| under investigation | កំពុងស៊ើបអង្កេត |
| not judged yet | មិនទាន់វាយតម្លៃ |

## Cleaning

| English | Khmer |
|---|---|
| cleaning, cleaning in place (CIP) | លាងសម្អាត, លាងសម្អាតនៅនឹងកន្លែង |
| intermediate clean (AIC) | ការលាងចន្លោះពេល |
| sterilizing | សម្លាប់មេរោគ |
| rinse, pre-rinse, final rinse | លាងទឹក, លាងទឹកដំបូង, លាងទឹកចុងក្រោយ |
| lye, sodium hydroxide | ស៊ូត, សូដ្យូមអ៊ីដ្រុកស៊ីត |
| acid, nitric acid | អាស៊ីត, អាស៊ីតនីទ្រិច |
| milkstone | កករទឹកដោះគោ |
| softened water | ទឹកទន់ |

## The liquid lines

| English | Khmer |
|---|---|
| tank, silo | ធុង, ស៊ីឡូ |
| pump, valve | ស្នប់, វ៉ាល់ |
| divert valve, flow-diversion valve | វ៉ាល់បង្វែរ, វ៉ាល់បង្វែរទិស |
| valve matrix | បណ្ដុំវ៉ាល់ |
| steam, vapour, boiler | ចំហាយទឹក, ចំហាយ, ឡចំហាយ |
| standardization | ការកំណត់ស្តង់ដារ |
| separator | ម៉ាស៊ីនបំបែកក្រែម |
| mix tank, balance tank | ធុងលាយ, ធុងលំនឹង |
| plate heat exchanger | ឧបករណ៍ប្ដូរកម្ដៅបន្ទះ |
| preheater, forewarmer | ឧបករណ៍កម្ដៅបឋម, ឧបករណ៍កម្ដៅមុន |
| regeneration (of heat) | ការយកកម្ដៅមកប្រើវិញ |
| cooler, condenser | ឧបករណ៍បញ្ចុះកម្ដៅ, ឧបករណ៍កំណញើស |
| deaerator | ឧបករណ៍បញ្ចេញខ្យល់ |
| homogenizer, homogenization | ម៉ាស៊ីនអូម៉ូសែន, អូម៉ូសែនកម្ម |
| steam injector | ក្បាលបាញ់ចំហាយទឹក |
| holding tube, holding cell | បំពង់រក្សាកម្ដៅ |
| flash vessel | ធុងបញ្ចុះកម្ដៅ Flash |
| aseptic tank, buffer tank | ធុងគ្មានមេរោគ, ធុងបម្រុង |
| sterile air, filtered air, air filter | ខ្យល់គ្មានមេរោគ, ខ្យល់ចម្រោះ, តម្រងខ្យល់ |
| reject tank, reprocess tank | ធុងបដិសេធ, ធុងកែច្នៃឡើងវិញ |
| high-shear mixer | ម៉ាស៊ីនលាយល្បឿនលឿន |
| agitator, cooling jacket | ប្រដាប់កូរ, ស្រោមទឹកត្រជាក់ |
| chart recorder | ឧបករណ៍កត់ត្រា |
| interlock | ប្រព័ន្ធការពារស្វ័យប្រវត្តិ |

## Yogurt

| English | Khmer |
|---|---|
| fermentation, fermentation tank | ល្បើង, ធុងល្បើង |
| inoculation | ការដាក់មេជូរ |
| bacteriophage | បាក់តេរីយ៉ូផាស, ផាស |
| smoothing | ធ្វើឲ្យម៉ត់ |
| denatured (protein) | លាតចេញ |
| cup, foil lid | កែវ, គម្រប |
| cup magazine | កន្លែងផ្ទុកកែវ |
| de-nester | គ្រឿងបំបែកកែវ |
| lidder, sealing heads | ម៉ាស៊ីនដាក់គម្រប, ក្បាលបិទគម្រប |
| seal test, ATP swab | តេស្តភាពបិទជិត, តេស្តជូត ATP |
| HEPA cabin | កាប៊ីន HEPA |
| warm room, cold room | បន្ទប់ក្ដៅ, បន្ទប់ត្រជាក់ |
| blast chiller | ម៉ាស៊ីនបញ្ចុះត្រជាក់លឿន |
| cold chain, reefer | ខ្សែសង្វាក់ត្រជាក់, រថយន្តទូរត្រជាក់ |

## Condensed milk

| English | Khmer |
|---|---|
| evaporator, falling-film evaporator | ម៉ាស៊ីនរំហួត, ម៉ាស៊ីនរំហួតស្រទាប់ស្ដើង |
| effect (of an evaporator) | វគ្គ |
| thermocompressor | ឧបករណ៍បង្ហាប់ចំហាយ |
| density meter | ឧបករណ៍វាស់ដង់ស៊ីតេ |
| crystal, crystallizing tank | គ្រីស្តាល់, ធុងបង្កើតគ្រីស្តាល់ |
| sandy, smooth (to the tongue) | គ្រើមដូចខ្សាច់, ម៉ត់ |
| can, canning line | កំប៉ុង, ខ្សែច្រកកំប៉ុង |
| Angelus can seamer | ម៉ាស៊ីនបិទគម្រប Angelus |
| seam, double seam | ថ្នេរ, ថ្នេរពីរជាន់ |
| seam hooks, overlap, tightness | ទំពក់ថ្នេរ, ត្រួតគ្នា, ភាពតឹង |
| seaming rolls, star wheel | រ៉ូឡូ, កង់ផ្កាយ |
| piston, stroke | ពីស្តុង, ចម្ងាយរុញ |
| can depalletizer | ម៉ាស៊ីនយកកំប៉ុងពីប៉ាឡែត |
| culture plates | ចានបណ្ដុះ |

## Filling, packing and dispatch

| English | Khmer |
|---|---|
| filler | ម៉ាស៊ីនច្រក |
| sealing jaw | ថ្គាមបិទ |
| pack, carton material | ប្រអប់, ក្រដាសវេចខ្ចប់ |
| conveyor belt | ខ្សែពាន |
| tray, tray packer | ថាស, ម៉ាស៊ីនដាក់ថាស |
| pallet, palletizer | ប៉ាឡែត, ម៉ាស៊ីនរៀបប៉ាឡែត |
| robot, gripper | មនុស្សយន្ត, ដៃចាប់ |
| stretch wrapper | ម៉ាស៊ីនរុំប្លាស្ទិក |
| labeller, coder | ម៉ាស៊ីនបិទស្លាក, ម៉ាស៊ីនបោះលេខ |
| checkweigher, metal detector, vision check | ម៉ាស៊ីនថ្លឹងពិនិត្យ, ឧបករណ៍ចាប់លោហៈ, កាមេរ៉ាពិនិត្យ |
| warehouse, rack, stock | ឃ្លាំង, ធ្នើរ, ស្តុក |
| forklift, truck, dock | រថយន្តលើកទំនិញ, រថយន្ត, ទ្វារផ្ទុកទំនិញ |
| batch, lot, shift | បាច់, ឡូត៍, វេន |
| best before | ប្រើមុន |
| order, schedule | បញ្ជាទិញ, កាលវិភាគ |

## The laboratory

| English | Khmer |
|---|---|
| sample | សំណាក |
| incubation, incubator | បណ្ដុះ, ទូបណ្ដុះ |
| blown pack | ប្រអប់ប៉ោង |
| sensory check | ការពិនិត្យដោយញាណ |
| germ, microorganism, bacteria | មេរោគ, អតិសុខុមប្រាណ, បាក់តេរី |
| spore, mould, yeast | ស្ប៉, ផ្សិត, ដំបែ |
| QA inspector | អ្នកត្រួតពិនិត្យគុណភាព |
| critical control point | ចំណុចត្រួតពិនិត្យសំខាន់ |

## The app

| English | Khmer |
|---|---|
| production line, stage, process flow | ខ្សែផលិតកម្ម, ដំណាក់, លំហូរផលិតកម្ម |
| simulation, model | ការត្រាប់តាម, គំរូ |
| fault scenario | ស្ថានភាព |
| tour | ដំណើរទស្សនា |
| walk the plant, full view | ដើរក្នុងរោងចក្រ, ទិដ្ឋភាពពេញ |
| QA round, check | ជុំត្រួតពិនិត្យ, ចំណុចត្រួតពិនិត្យ |
| Factory board | ផ្ទាំងរោងចក្រ |
| light, dark (theme) | ភ្លឺ, ងងឹត |

## Look at these first

The words we are least sure of, because we made them up or chose one of several:

- **The can seam:** ថ្នេរ (a seam, as in cloth), ទំពក់ថ្នេរ (its hooks), ត្រួតគ្នា (overlap), ភាពតឹង (tightness).
- **The evaporator:** វគ្គ for "effect", one of its three stages in a row; ឧបករណ៍បង្ហាប់ចំហាយ for the thermocompressor.
- **Homogenizing:** អូម៉ូសែនកម្ម, after the French and the English word. Milk people may simply say what it does: it breaks the fat up small.
- **Sterile:** គ្មានមេរោគ, "without germs", as the dictionary has it; the UHT trade means no germ that can grow at room temperature.
- **Yeast:** ដំបែ, with "(yeast)" after it where it first appears. The dictionary gives មេនំប៉័ង, which is baker's yeast; here it is the wild yeast that spoils sweet milk.
- **The fault scenarios:** ស្ថានភាព, "situations", for the menu's name.
- **P8's small machines:** គ្រឿងបំបែកកែវ (de-nester), បន្ទះច្រាន (reject paddle), វីសតម្រៀប (timing screw).

---

← [Decisions](DECISIONS.md) · [Index](README.md) →
