[Index](README.md) · Khmer glossary · [Decisions](DECISIONS.md)

# Khmer glossary

The words of the app in Khmer ([D42](DECISIONS.md#d42-khmer-beside-the-english), [phase 34](agent-plan/phase-34-khmer.md)), in two lists:

- **[Technical words](#technical-words-that-stay-in-english) stay in English** inside the Khmer sentences: the machines and their parts, the steps of the process, and what the laboratory and the control room say.
- **[Everyday words](#words-that-are-in-khmer) are in Khmer.** So are words that came from another language long ago and are written in Khmer letters: ស៊ីឡូ, ប៉ាឡែត, បាក់តេរី.

**Nobody who works with milk in Khmer has checked them yet.** The developer asked that technical words stay in English; which words those are was chosen for this project. The rest of the Khmer was written from the English. Lactose, germs and some more follow the Royal University of Phnom Penh's [biology dictionary](https://khmerologie.wordpress.com/wp-content/uploads/2015/04/bio_dictionary_4e.pdf). If your dairy says it another way, your dairy is right: please correct it.

## How to correct a word

1. **Find it.** Every text stands in a file of [`src/i18n/km/`](../src/i18n/km/), the English on the left and its Khmer on the right:

   ```json
   "Raw milk": "ទឹកដោះគោឆៅ",
   ```

2. **Change the Khmer only.** Leave the English as it is, for it is how the app finds the line. Keep the places in braces, `{0}`, `{1}`: the app puts a number or a name there. They may stand in another order, as Khmer needs it.
3. **A word that stands in many texts** has to change in each: search the folder for the old word. Then correct it in the lists below too.
4. **A technical word that you say in Khmer, or a Khmer word that you say in English,** moves from one list to the other. The Khmer that each technical word had before stands beside it.
5. **Check:** `npm test -- tests/i18n` says which line has lost a place, a number or its full stop, has English in it that is not on the list, or has a word of the list in its English and not in its Khmer.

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
| `start.json` | The start screen: the language, the guide and the line ([phase 36](agent-plan/phase-36-vina-and-the-start-screen.md)) |
| `guide.json` | What the tour guides, Vina and Dara, say at each stop ([phase 35](agent-plan/phase-35-tour-guide.md)). A line that changes must be recorded again by both: [`assets/guide`](../assets/guide/README.md) |
| `factory.json` | The Factory board |
| `sim.json` | What the model writes: the event log, the scenario log, the reasons why |
| `about.md` | About this model |

## How the Khmer is written

- **Numbers** are the same as in English, 1,234.5, so that they can be compared with the machine's own screen. The number stands before its noun: 24 កែវ.
- **Units** keep their signs: L/h, °C, bar, kg, kWh. Units that are words are in Khmer: min នាទី, h ម៉ោង, s វិនាទី, packs/h ប្រអប់/ម៉ោង, cans/h កំប៉ុង/ម៉ោង, cups/h កែវ/ម៉ោង.
- **The trade's abbreviations stay:** UHT, CIP, SIP, AIC, QA, HEPA, CCP, OEE, ATP, pH, F0, B\*, SSCC, P8, and so do AI and names: Elmar, Angelus, Let Report.
- **A technical word** is written as in the list: with a capital, without the plural's s, and with a space before and after it. What describes it follows it, as in Khmer: Buffer tank P8, Magazine កែវ, Effect ទីពីរ. To do it is ធ្វើ: ធ្វើ Homogenization. Two of them in a row have a comma between them: Checkweigher, Metal detector និងកាមេរ៉ា.
- **A time** reads ថ្ងៃទី 8 · 06:00. A decimal point, not a comma.
- **A button's name** inside a sentence stands in «…», as it is on the button.
- **No hidden characters between words.** Browsers know where a Khmer line may break.

## Technical words that stay in English

### Machines, tanks and their parts

| In the app | The Khmer it had |
|---|---|
| Separator, Vapour separator | ម៉ាស៊ីនបំបែកក្រែម, ធុងបំបែកចំហាយ |
| Heat exchanger, Plate heat exchanger | ឧបករណ៍ប្ដូរកម្ដៅ, ឧបករណ៍ប្ដូរកម្ដៅបន្ទះ |
| Preheater, Forewarmer | ឧបករណ៍កម្ដៅបឋម, ឧបករណ៍កម្ដៅមុន |
| Cooler, Plate cooler, Tubular cooler | ឧបករណ៍បញ្ចុះកម្ដៅ, ឧបករណ៍បញ្ចុះកម្ដៅបន្ទះ, ឧបករណ៍បញ្ចុះកម្ដៅបំពង់ |
| Flash cooler, Flash vessel | ឧបករណ៍បញ្ចុះកម្ដៅ Flash, ធុង Flash |
| Condenser, Deaerator | ឧបករណ៍កំណញើស, ឧបករណ៍បញ្ចេញខ្យល់ |
| Homogenizer | ម៉ាស៊ីនអូម៉ូសែន |
| Steam injector, Boiler, Economizer | ក្បាលបាញ់ចំហាយទឹក, ឡចំហាយ, ឧបករណ៍សន្សំកម្ដៅ |
| Holding tube, Holding cell | បំពង់រក្សាកម្ដៅ |
| Aseptic tank, Buffer tank | ធុងគ្មានមេរោគ, ធុងបម្រុង |
| Balance tank, Mix tank | ធុងលំនឹង, ធុងលាយ |
| Reject tank, Reprocess tank | ធុងបដិសេធ, ធុងកែច្នៃឡើងវិញ |
| Fermentation tank, Crystallizing tank | ធុងល្បើង, ធុងបង្កើតគ្រីស្តាល់ |
| Divert valve, Smoothing valve | វ៉ាល់បង្វែរ, វ៉ាល់ធ្វើឲ្យម៉ត់ |
| Double-seat valve, Valve matrix | វ៉ាល់ពីរជាន់, បណ្ដុំវ៉ាល់ |
| High-shear mixer, Rotor, Agitator | ម៉ាស៊ីនលាយល្បឿនលឿន, រ៉ូទ័រ, ប្រដាប់កូរ |
| Cooling jacket | ស្រោមទឹកត្រជាក់ |
| Standardization skid, Stabilizer skid, CIP/SIP skid | គ្រឿងកំណត់ស្តង់ដារ, គ្រឿងបន្ថែមសារធាតុរក្សាលំនឹង, គ្រឿង CIP/SIP |
| Stabilizer dosing, Culture dosing, Fruit dosing, Doser | គ្រឿងបន្ថែមសារធាតុរក្សាលំនឹង, គ្រឿងបន្ថែមមេជូរ, ការបន្ថែមផ្លែឈើ, គ្រឿងបន្ថែម |
| Chart recorder, Interlock | ឧបករណ៍កត់ត្រា, ប្រព័ន្ធការពារស្វ័យប្រវត្តិ |
| Probe, Load cell, Sight glass, Headspace | ឧបករណ៍ចាប់សីតុណ្ហភាព, ឧបករណ៍ចាប់ទម្ងន់, កញ្ចក់មើល, ខ្យល់ខាងលើ |
| Evaporator, Falling-film evaporator, Effect | ម៉ាស៊ីនរំហួត, ម៉ាស៊ីនរំហួតស្រទាប់ស្ដើង, វគ្គ |
| Thermocompressor, Density meter | ឧបករណ៍បង្ហាប់ចំហាយ, ឧបករណ៍វាស់ដង់ស៊ីតេ |
| Filler, Cup filler, Can filler, Piston filler, Rotary filler | ម៉ាស៊ីនច្រក, ម៉ាស៊ីនច្រកកែវ, ម៉ាស៊ីនច្រកកំប៉ុង, ម៉ាស៊ីនច្រកពីស្តុង, ម៉ាស៊ីនច្រកវិល |
| Elmar filler, Elmar piston filler, Elmar rotary filler, Elmar rotary piston filler | ម៉ាស៊ីនច្រក Elmar |
| Nozzle, Hopper, Manifold | ក្បាលច្រក, ធុងចែក |
| Stroke | ចម្ងាយរុញ |
| De-nester, Magazine | គ្រឿងបំបែកកែវ, កន្លែងផ្ទុកកែវ |
| Lidder, Sealing head, Sealing jaw | ម៉ាស៊ីនដាក់គម្រប, ក្បាលបិទគម្រប, ថ្គាមបិទ |
| HEPA cabin, HEPA hood, Sterile air unit | កាប៊ីន HEPA, គម្រប HEPA, គ្រឿងខ្យល់គ្មានមេរោគ |
| Seamer, Angelus seamer | ម៉ាស៊ីនបិទគម្រប, ម៉ាស៊ីនបិទគម្រប Angelus |
| Seaming head, Chuck, Seam bench | ក្បាលបិទ, ថាសទប់, តុពិនិត្យថ្នេរ |
| Star wheel, Timing screw | កង់ផ្កាយ, វីសតម្រៀប |
| Depalletizer, Can sterilizer | ម៉ាស៊ីនយកកំប៉ុងពីប៉ាឡែត, ម៉ាស៊ីនសម្លាប់មេរោគកំប៉ុង |
| Conveyor, Screw conveyor, Accumulation table | ខ្សែពាន, វីសបញ្ជូន, តុប្រមូល |
| Tray packer, Shrink tunnel | ម៉ាស៊ីនដាក់ថាស |
| Palletizer, Gantry palletizer, Stretch wrapper | ម៉ាស៊ីនរៀបប៉ាឡែត, ម៉ាស៊ីនរៀបប៉ាឡែតបែបស្ទូច, ម៉ាស៊ីនរុំប្លាស្ទិក |
| Robot, Gripper, Forklift | មនុស្សយន្ត, ដៃចាប់, រថយន្តលើកទំនិញ |
| Labeller, Coder | ម៉ាស៊ីនបិទស្លាក, ម៉ាស៊ីនបោះលេខ |
| Checkweigher, Metal detector, Vision check | ម៉ាស៊ីនថ្លឹងពិនិត្យ, ឧបករណ៍ចាប់លោហៈ, កាមេរ៉ាពិនិត្យ |
| Reject flap, Reject bin | បន្ទះច្រាន, ធុងកែវបដិសេធ |
| Blast chiller | ម៉ាស៊ីនបញ្ចុះត្រជាក់លឿន |

### Steps of the process

| In the app | The Khmer it had |
|---|---|
| Direct UHT, Indirect UHT | UHT ផ្ទាល់, UHT ប្រយោល |
| Standardization, Formulation | ការកំណត់ស្តង់ដារ, ការផ្សំ |
| Preheating, Forewarming, Regeneration | ការកម្ដៅបឋម, ការកម្ដៅមុន, ការយកកម្ដៅមកប្រើវិញ |
| Deaeration, Homogenization | ការបញ្ចេញខ្យល់, អូម៉ូសែនកម្ម |
| Holding time, Flash cooling | រយៈពេលរក្សាកម្ដៅ, ការបញ្ចុះកម្ដៅ Flash |
| Divert, Rework | ការបង្វែរ, កែច្នៃឡើងវិញ |
| Aseptic | គ្មានមេរោគ |
| Inoculation, Fermentation, Smoothing | ការដាក់មេជូរ, ល្បើង, ការធ្វើឲ្យម៉ត់ |
| Evaporation | ការរំហួត |
| Seeding, Lactose seeding, Seed, Lactose seed | ការដាក់គ្រាប់ពូជ, ការដាក់គ្រាប់ពូជឡាក់តូស, គ្រាប់ពូជ, គ្រាប់ពូជឡាក់តូស |
| Crystallization, Lactose crystallization | ការបង្កើតគ្រីស្តាល់, ការបង្កើតគ្រីស្តាល់ឡាក់តូស |
| Palletization, Changeover | ការរៀបប៉ាឡែត, ការប្ដូរផលិតផល |

### Laboratory, quality and control

| In the app | The Khmer it had |
|---|---|
| Batch, Lot, Quarantine | បាច់, ឡូត៍, ចត្តាឡីស័ក |
| Incubation, Incubator | ការបណ្ដុះ, ទូបណ្ដុះ |
| Sensory check, Seal test, ATP swab | ការពិនិត្យដោយញាណ, តេស្តភាពបិទជិត, តេស្តជូត ATP |
| Deviation, Critical control point | ការឃ្លាតពីស្តង់ដារ, ចំណុចត្រួតពិនិត្យសំខាន់ |
| Set point, KPI | តម្លៃកំណត់, សូចនាករ |
| Vacuum, Density, Conductivity | សុញ្ញកាស, ដង់ស៊ីតេ, ចរន្តចម្លង |
| Total solids, Solids-not-fat, Dry matter | ជាតិរឹងសរុប, ជាតិរឹងគ្មានខ្លាញ់, ជាតិស្ងួត |
| Culture, Stabilizer, Fruit preparation | មេជូរ, សារធាតុរក្សាលំនឹង, ផ្លែឈើរៀបចំរួច |
| Set yogurt, Set, Stirred yogurt, Stirred | ទឹកដោះគោជូរកក, កក, ទឹកដោះគោជូរកូរ, កូរ |
| Whey, Whey protein, Casein, denature | ទឹកវេ, ប្រូតេអ៊ីនវេ, ខេស៊ីន, លាតចេញ |
| Yeast, Spore, Bacteriophage, Phage | ដំបែ, ស្ប៉, បាក់តេរីយ៉ូផាស, ផាស |
| Milkstone | កករទឹកដោះគោ |
| Ionized air, Cold chain | ខ្យល់អ៊ីយ៉ុង, ខ្សែសង្វាក់ត្រជាក់ |
| Seam, Double seam, Teardown | ថ្នេរ, ថ្នេរពីរជាន់, ការវះពិនិត្យ |
| Hook, Overlap, Tightness | ទំពក់, ត្រួតគ្នា, ភាពតឹង |

### The app

| In the app | The Khmer it had |
|---|---|
| Simulation, Scenario, Fault scenario | ការត្រាប់តាម, ស្ថានភាព, ស្ថានភាពបញ្ហា |

## Words that are in Khmer

### Milk and products

| English | Khmer |
|---|---|
| milk, raw milk | ទឹកដោះគោ, ទឹកដោះគោឆៅ |
| skim milk, skim milk powder | ទឹកដោះគោគ្មានខ្លាញ់, ម្សៅទឹកដោះគោគ្មានខ្លាញ់ |
| cream | ក្រែម |
| yogurt | ទឹកដោះគោជូរ |
| plain, strawberry | ធម្មតា, ស្ត្របឺរី |
| mix, fruit | ល្បាយ, ផ្លែឈើ |
| sweetened condensed milk | ទឹកដោះគោខាប់ផ្អែម |
| sugar, sugar syrup | ស្ករ, ទឹកស៊ីរ៉ូស្ករ |
| fat, fat globules | ខ្លាញ់, គ្រាប់ខ្លាញ់ |
| protein, gel | ប្រូតេអ៊ីន, ជែល |
| lactose, crystal | ឡាក់តូស, គ្រីស្តាល់ |
| solids | ជាតិរឹង |
| sandy, smooth (to the tongue) | គ្រើមដូចខ្សាច់, ម៉ត់ |

### What is measured

| English | Khmer |
|---|---|
| temperature, room temperature | សីតុណ្ហភាព, សីតុណ្ហភាពបន្ទប់ |
| pressure, weight | សម្ពាធ, ទម្ងន់ |
| flow, level, rate | លំហូរ, កម្រិត, ល្បឿន |
| energy | ថាមពល |
| limit, in its limits, out of its limits | ដែនកំណត់, ក្នុងដែនកំណត់, ក្រៅដែនកំណត់ |
| at least, at most | យ៉ាងតិច, យ៉ាងច្រើន |
| under, over | ក្រោម, លើស |
| margin | គម្លាត |
| sterility | ភាពគ្មានមេរោគ |
| sugar ratio | អនុបាតស្ករ |

### How it stands

| English | Khmer |
|---|---|
| running, stopped, idle | កំពុងដំណើរការ, បានឈប់, ទំនេរ |
| waiting, ready, empty | រង់ចាំ, រួចរាល់, ទទេ |
| warning, alarm | ព្រមាន, សញ្ញាអាសន្ន |
| producing, diverting | កំពុងផលិត, កំពុងបង្វែរ |
| broken down, under repair | ខូច, កំពុងជួសជុល |
| on hold | ឃាត់ទុក |
| released, blocked, destroyed | បានអនុញ្ញាត, ហាមចេញ, កម្ទេច |
| shipped, shipped (beside a number) | បានដឹកចេញ, ដឹកចេញ |
| passed, failed | ជាប់, មិនជាប់ |
| rejected | បដិសេធ |
| under investigation | កំពុងស៊ើបអង្កេត |
| not judged yet | មិនទាន់វាយតម្លៃ |

### The plant

| English | Khmer |
|---|---|
| tank, silo | ធុង, ស៊ីឡូ |
| pump, valve, pipe | ស្នប់, វ៉ាល់, បំពង់ |
| steam, vapour | ចំហាយទឹក, ចំហាយ |
| heat treatment, cooling | ការកម្ដៅ, ការបញ្ចុះកម្ដៅ |
| too cool, under temperature | ក្ដៅមិនគ្រប់ |
| its own (silo, dock) | ដោយឡែក |
| sterile air, filtered air, air filter | ខ្យល់គ្មានមេរោគ, ខ្យល់ចម្រោះ, តម្រងខ្យល់ |
| piston, seaming rolls | ពីស្តុង, រ៉ូឡូ |
| warm room, cold room | បន្ទប់ក្ដៅ, បន្ទប់ត្រជាក់ |
| crane, stack light | ម៉ាស៊ីនស្ទូច, ភ្លើងសញ្ញា |

### Cleaning

| English | Khmer |
|---|---|
| cleaning, cleaning in place (CIP) | លាងសម្អាត, លាងសម្អាតនៅនឹងកន្លែង |
| intermediate clean (AIC) | ការលាងចន្លោះពេល |
| sterilizing | សម្លាប់មេរោគ |
| rinse, pre-rinse, final rinse | លាងទឹក, លាងទឹកដំបូង, លាងទឹកចុងក្រោយ |
| lye, sodium hydroxide | ស៊ូត, សូដ្យូមអ៊ីដ្រុកស៊ីត |
| acid, nitric acid | អាស៊ីត, អាស៊ីតនីទ្រិច |
| softened water | ទឹកទន់ |

### Filling, packing and dispatch

| English | Khmer |
|---|---|
| cup, foil lid | កែវ, គម្រប |
| can, canning line | កំប៉ុង, ខ្សែច្រកកំប៉ុង |
| pack, carton material | ប្រអប់, ក្រដាសវេចខ្ចប់ |
| tray, pallet | ថាស, ប៉ាឡែត |
| warehouse, rack, stock | ឃ្លាំង, ធ្នើរ, ស្តុក |
| truck, reefer, dock | រថយន្ត, រថយន្តទូត្រជាក់, ទ្វារផ្ទុកទំនិញ |
| shift, best before | វេន, ប្រើមុន |
| order, schedule | បញ្ជាទិញ, កាលវិភាគ |

### The laboratory

| English | Khmer |
|---|---|
| sample, culture plates | សំណាក, ចានបណ្ដុះ |
| blown pack | ប្រអប់ប៉ោង |
| germ, microorganism, bacteria | មេរោគ, អតិសុខុមប្រាណ, បាក់តេរី |
| mould | ផ្សិត |
| QA inspector | អ្នកត្រួតពិនិត្យគុណភាព |

### The app

| English | Khmer |
|---|---|
| production line, stage, process flow | ខ្សែផលិតកម្ម, ដំណាក់, លំហូរផលិតកម្ម |
| model | គំរូ |
| tour | ដំណើរទស្សនា |
| walk the plant, full view | ដើរក្នុងរោងចក្រ, ទិដ្ឋភាពពេញ |
| QA round, check | ជុំត្រួតពិនិត្យ, ចំណុចត្រួតពិនិត្យ |
| Factory board | ផ្ទាំងរោងចក្រ |
| light, dark (theme) | ភ្លឺ, ងងឹត |

## Look at these first

What we are least sure of:

- **Where one list ends and the other begins.** These are in Khmer, though a dairy may say them in English: steam ចំហាយទឹក, pump ស្នប់, valve វ៉ាល់, heat treatment ការកម្ដៅ, sample សំណាក, shift វេន, on hold ឃាត់ទុក. These are in English, though a dairy may say them in Khmer: Conveyor (ខ្សែពាន), Fermentation (ល្បើង), Culture (មេជូរ), Yeast (ដំបែ).
- **Set yogurt, Stirred yogurt:** the two kinds stay in English. What the yogurt does as it sets is in Khmer, កក.
- **denature** stands without a capital, for it is used as a verb.
- **Sterile:** គ្មានមេរោគ, "without germs", as the dictionary has it; the UHT trade means no germ that can grow at room temperature.

---

← [Decisions](DECISIONS.md) · [Index](README.md) →
