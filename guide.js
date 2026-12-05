// Ръководство на AquaAssist — съдържание (български и английски).
// Зарежда се при първо отваряне на „Ръководство“ (не при старт). Описва само функции, които съществуват в приложението.
// Блокове: ["p", текст] — абзац; ["ul", [текст, ...]] — списък; ["h", текст] — подзаглавие.
window.GUIDE = {
  bg: {
    title: "Ръководство",
    tocLabel: "Съдържание",
    sections: [
      { id: "start", title: "Как да започнеш", blocks: [
        ["p", "Първо създай аквариум (или ползвай вече създадения), после попълни параметрите на водата и добави обитателите. Приложението показва какво е наред и какво трябва да направиш."],
        ["ul", [
          "Аквариумът се задава в „Аквариум → Конфигурация на аквариума“: име, вид, форма и обем.",
          "Параметрите се записват в „Аквариум → Параметри на водата“ (бутон „Редактирай“, после „Запис“).",
          "Обитатели и растения се добавят в таб „Добави“.",
          "Картата „Първи стъпки“ на „Начало“ показва стъпките за нов потребител."
        ]]
      ]},
      { id: "home", title: "Начало", blocks: [
        ["p", "Тук виждаш най-важното за днес."],
        ["ul", [
          "Моментен статус: Температура, pH, Амоняк (NH3) и Нитрити (NO2). Цветът показва състоянието (вж. „Параметри на водата“). Стрелката показва посоката на последната промяна. Ако няма записи, пише „няма история“.",
          "Здравен банер „Отлично състояние“, когато няма проблем.",
          "Блок за смяната на водата: показва кога е следващата смяна и препоръчителния процент според нитратите. Запиши смяна с бутона „Отчети сменена вода“ в този блок.",
          "Рутинна поддръжка („Още направено“): отметни какво си направил днес (филтър, стъкла, растения, торове, сифон, медия), избери дата и натисни „Запиши отметнатите“."
        ]],
        ["p", "Бутонът „+“ в долния десен ъгъл отваря меню с бързи действия (вж. „Бутонът +“)."]
      ]},
      { id: "config", title: "Аквариум: настройки", blocks: [
        ["ul", [
          "Име: бутонът с молив до името преименува аквариума.",
          "Вид: общ, растителен, нано или биотопен аквариум.",
          "Форма: правоъгълен, куб, панорамен (извит), кръгъл / цилиндричен или друга.",
          "Обем: в литри или галони (според избраната мерна единица). Бутонът „Редактирай“ отключва полето, „Запис“ го запазва.",
          "Калкулатор за обем по размери: за правоъгълен и куб аквариум въвеждаш дължина, ширина и височина в см.",
          "Заетост от био-товар: показва колко е натоварен аквариумът от риби и безгръбначни.",
          "Снимка на аквариума: „Избери снимка“ я поставя като банер. Снимката се пази само на това устройство (IndexedDB)."
        ]]
      ]},
      { id: "params", title: "Параметри на водата", blocks: [
        ["p", "Параметрите са: Температура, pH ниво, Амоняк (NH3), Нитрити (NO2), Нитрати (NO3), Обща твърдост (GH), Карбонатна твърдост (KH) и Хлор (Cl2)."],
        ["ul", [
          "Записване: натисни „Редактирай“, попълни стойностите в картите и натисни „Запис“. Празната стойност „—“ се изчиства, щом натиснеш полето. Ако напуснеш полето празно, „—“ се връща.",
          "Цветове: зелено — в норма; оранжево — близо до нормата; червено — извън нормата. Иконата показва същото и за хора с цветова слепота.",
          "Стрелка до стойността: показва дали стойността е нараснала или намаляла спрямо предишния запис.",
          "Иконката ⓘ до името на параметъра показва кратко обяснение (на телефон — с тап).",
          "Температурата се показва в °C или °F (според настройката). Записва се винаги в °C.",
          "Концентрациите се показват в mg/l или в ppm (при избран gal)."
        ]],
        ["p", "Всеки запис се добавя в историята на параметрите, която се вижда в таб „История“."]
      ]},
      { id: "co2", title: "CO2 (разтворен)", blocks: [
        ["p", "CO2 не се въвежда. Приложението го изчислява от pH и KH по формула и показва ориентировъчна стойност: ниско за растения, добро или опасно за рибите. Това не заменя измерване с тест."]
      ]},
      { id: "equipment", title: "Оборудване", blocks: [
        ["p", "В „Аквариум → Управление на оборудването“ добавяш филтър, осветление, нагревател, помпа и други (лампа, филтърна медия, CO2, дозираща система, скимер, помпа за циркулация, термометър, въздушна помпа, UV стерилизатор, таймер, автоматична хранилка, охладител, друго)."],
        ["ul", [
          "За всяко оборудване се записват дата на покупка и последна смяна."
        ]]
      ]},
      { id: "history", title: "История и графики", blocks: [
        ["p", "Таб „История“ показва записаното във времето."],
        ["ul", [
          "История на параметрите: графики за избран период — Всичко, 7, 30 или 90 дни.",
          "Дневник на смените на водата: всяка смяна с литри или процент.",
          "Дневник на обитателите: кога си добавил или махнал риба или растение.",
          "Анализ и прогнози (вж. следващата тема).",
          "Графици и напомняния и График за дозиране (вж. по-долу)."
        ]]
      ]},
      { id: "insights", title: "Анализ и прогнози", blocks: [
        ["ul", [
          "Прогноза за нитратите: при достатъчно записи показва след колко дни нитратите ще достигнат 40 mg/l при сегашната тенденция. Над 40 приложението препоръчва смяна на водата.",
          "Ефект от смяната на водата: как са се променили параметрите преди и след смяната (до 7 дни след записа).",
          "Цикъл на нов аквариум: включи го, ако аквариумът е нов и още няма риби. Показва фазите амоняк → нитрити → нитрати и кога е безопасно да добавиш риби.",
          "Напомняния: показва какво е следващото и кое е просрочено."
        ]],
        ["p", "Прогнозите са ориентировъчни и зависят от въведените записи."]
      ]},
      { id: "reminders", title: "Графици и напомняния", blocks: [
        ["p", "Приложението има пет редовни задачи с препоръчителен интервал:"],
        ["ul", [
          "Смяна на вода: 7 дни.",
          "Почистване на стъкла: 7 дни.",
          "Добавяне на торове: 7 дни.",
          "Подрязване на растения: 14 дни.",
          "Почистване на филтър: 28 дни."
        ]],
        ["ul", [
          "Интервалът на всяка задача се сменя (от 1 до 365 дни).",
          "„Отбележи“ записва, че задачата е направена днес.",
          "„Изключи това напомняне“ / „Включи това напомняне“ спира или връща напомнянето.",
          "Напомнянията са в таб „История“ (Графици и напомняния). Просрочените задачи се виждат в „График за поддръжка“ на „Начало“."
        ]]
      ]},
      { id: "dosing", title: "График за дозиране", blocks: [
        ["ul", [
          "Добавяш торове или добавки: име, количество, мерна единица, честота в дни (от 1 до 60) и час.",
          "„Отбележи като дадено“ записва, че си дозирал днес.",
          "Всяко дозиране може да се изключи и да се включи отново.",
          "Когато дозирането е просрочено, това се показва в графика за дозиране."
        ]]
      ]},
      { id: "add", title: "Добави риби и растения", blocks: [
        ["ul", [
          "Риба или безгръбначно: избери вид от енциклопедията, въведи брой (рибки, охлюви, скариди) и натисни „Добави Риба / Безгръбначно“.",
          "Отметката „Само подходящи за моя аквариум“ показва само видовете, които подхождат на аквариума.",
          "Растение: избери растение и количество (корени или стръкове) и натисни „Добави Растение“.",
          "Приложението проверява съвместимостта на обитателите и показва предупреждение, ако има конфликт."
        ]]
      ]},
      { id: "inhabitants", title: "Обитатели", blocks: [
        ["ul", [
          "Риби и безгръбначни: списък с обитателите и броя им.",
          "Растения и флора: списък с растенията.",
          "Предупреждения: показват се при проблеми (например несъвместими видове или твърде малък обем).",
          "Диагностика на здравето: избери видими симптоми и приложението показва ориентировъчна причина и какво да направиш. Това не е ветеринарна диагноза.",
          "Сравнение на аквариуми: сравни два аквариума."
        ]]
      ]},
      { id: "encyclopedia", title: "Енциклопедия на видовете", blocks: [
        ["ul", [
          "Търсене: напиши част от името (на български или английски).",
          "За всеки вид: температура, pH, минимален обем, храна и съвместимост.",
          "Данните са ориентировъчни. Преди покупка провери и при специалист или зоомагазин."
        ]]
      ]},
      { id: "timeline", title: "Визуален дневник", blocks: [
        ["ul", [
          "„Добави запис“: бележка за аквариума, по желание със снимка.",
          "Записите се показват по дата. Снимките се пазят само на това устройство."
        ]]
      ]},
      { id: "budget", title: "Финансов дневник", blocks: [
        ["ul", [
          "Добавяш разход: категория (храна, тестове, растения, риби, консумативи или друго), описание и сума в евро (€).",
          "Общата сума се показва в заглавието на дневника."
        ]]
      ]},
      { id: "backup", title: "Данни, резервно копие и синхронизация", blocks: [
        ["ul", [
          "Експорт (JSON): запазва всички аквариуми заедно със снимките в файл. Препоръчително е да правиш това редовно.",
          "Импорт (JSON): възстановява данните от файл, направен с експорта.",
          "История като CSV: таблица с историята на параметрите за Excel или Google Sheets.",
          "QR за бърз трансфер: QR кодът носи кода за синхронизация, за да изтеглиш аквариумите на друг телефон.",
          "Сподели аквариум (само преглед): създава линк с текущите параметри и рибите — който го отвори, вижда само преглед.",
          "Синхронизация между устройства: „Създай код“ качва аквариумите в облака и връща код. Другите устройства изтеглят с този код. Няма имейл и парола. Ако загубиш кода, няма начин да го възстановим."
        ]],
        ["p", "Данните се пазят в браузъра на това устройство. Облакът се ползва само при синхронизация и при докладите за бъг."]
      ]},
      { id: "multi", title: "Няколко аквариума", blocks: [
        ["ul", [
          "Създаване: „Нов аквариум“ — приложението предлага автоматично име, което можеш да промениш. Имената трябва да са различни.",
          "Избор: падащото меню в горната част смени активния аквариум.",
          "Преименуване: бутонът с молив до името.",
          "Изтриване: бутонът с кошче. Трябва да остане поне един аквариум. Изтриването изисква потвърждение."
        ]]
      ]},
      { id: "fab", title: "Бутонът +", blocks: [
        ["p", "Бутонът „+“ в долния десен ъгъл отваря меню според таба, на който си:"],
        ["ul", [
          "Начало: добавяне на обитател, отчет за смяна на вода, запис на параметри, бележка или снимка, нов разход, диагностика на здравето.",
          "История: отчет за смяна на вода и бележка или снимка.",
          "Аквариум: редакция на аквариума, смяна на вода, ново измерване, добавяне на риба или растение.",
          "Още: нова бележка, докладване на проблем, моите доклади."
        ]]
      ]},
      { id: "settings", title: "Настройки", blocks: [
        ["ul", [
          "Език: български или English.",
          "Температура: °C или °F.",
          "Обем: L (литри) или gal (галони).",
          "Тема: шест цветови теми (Океанско Синьо, Растителен Зелен, Тъмен Нощен, Коралов Риф, Дълбоко Море, Сладководна Джунгла).",
          "Фонова снимка: снимка зад приложението. Пази се само на това устройство.",
          "Известия: вж. следващата тема.",
          "Инсталиране: когато браузърът го позволява, може да инсталираш приложението от бутона „Инсталирай приложението“."
        ]]
      ]},
      { id: "notifications", title: "Известия", blocks: [
        ["p", "Известията са два вида."],
        ["ul", [
          "Напомнянията за аквариума (смяна на вода, високи нитрати, дозиране) се показват само докато приложението е отворено. На телефон може да не се показват.",
          "Отговор на твой доклад: точка на „Още“ и на „Моите доклади“, кратко съобщение при отваряне на приложението и, ако си включил известията, известие на телефона.",
          "Не са push известия: когато приложението е затворено, не получаваш известие."
        ]]
      ]},
      { id: "report", title: "Докладване на проблем и моите доклади", blocks: [
        ["ul", [
          "„Докладвай бъг“ изпраща доклад анонимно: без име и имейл. Изпраща се описанието, раздела, версията на приложението, езикът и грубо описание на устройството.",
          "Описанието е от 10 до 1000 знака. Може да се пусне един доклад на минута.",
          "След изпращане получаваш код на доклада. Запази го.",
          "„Още → Моите доклади“ показва твоите кодове, статуса и отговора, ако има такъв. Отговорите се проверяват най-много веднъж на ден.",
          "Докладите, изпратени през резервния път (копиране), нямат код и не получават отговор."
        ]]
      ]},
      { id: "privacy", title: "Данни и поверителност", blocks: [
        ["ul", [
          "Аквариумите, параметрите, снимките и списъкът с доклади се пазят на това устройство.",
          "Облакът се ползва само при синхронизация и при докладите за бъг.",
          "Приложението не показва реклами и не изисква регистрация."
        ]],
        ["p", "Пълният текст е в „Политика за поверителност“ във футъра."]
      ]}
    ]
  },
  en: {
    title: "User guide",
    tocLabel: "Contents",
    sections: [
      { id: "start", title: "Getting started", blocks: [
        ["p", "First create an aquarium (or use the one that exists), then enter the water parameters and add the inhabitants. The app shows what is fine and what needs your attention."],
        ["ul", [
          "The aquarium is set in \"Aquarium → Aquarium settings\": name, type, shape and volume.",
          "Parameters are saved in \"Aquarium → Water parameters\" (press \"Edit\", then \"Save\").",
          "Fish, invertebrates and plants are added in the \"Add\" tab.",
          "The \"First steps\" card on \"Home\" shows the steps for a new user."
        ]]
      ]},
      { id: "home", title: "Home", blocks: [
        ["p", "Here you see the most important things for today."],
        ["ul", [
          "Live status: Temperature, pH, Ammonia (NH3) and Nitrite (NO2). The colour shows the state (see \"Water parameters\"). The arrow shows the direction of the last change. If there are no records, it says \"no history\".",
          "A health banner \"Excellent condition\" when there is no problem.",
          "Water change block: shows when the next change is due and the recommended percentage based on nitrates. Record a water change with the Report water change button in this block.",
          "Routine maintenance (\"Already done\"): tick what you did today (filter, glass, plants, fertilizer, siphon, media), choose a date and press \"Save ticked\"."
        ]],
        ["p", "The \"+\" button in the bottom right corner opens a menu of quick actions (see \"The + button\")."]
      ]},
      { id: "config", title: "Aquarium: settings", blocks: [
        ["ul", [
          "Name: the pencil button next to the name renames the aquarium.",
          "Type: community, planted, nano or biotope aquarium.",
          "Shape: rectangular, cube, panoramic (curved), round / cylindrical or other.",
          "Volume: in litres or gallons (according to the chosen unit). \"Edit\" unlocks the field, \"Save\" stores it.",
          "Volume calculator by dimensions: for rectangular and cube aquariums enter length, width and height in cm.",
          "Bio-load: shows how loaded the aquarium is with fish and invertebrates.",
          "Aquarium photo: \"Choose photo\" sets it as a banner. The photo is kept only on this device (IndexedDB)."
        ]]
      ]},
      { id: "params", title: "Water parameters", blocks: [
        ["p", "The parameters are: Temperature, pH level, Ammonia (NH3), Nitrite (NO2), Nitrate (NO3), General hardness (GH), Carbonate hardness (KH) and Chlorine (Cl2)."],
        ["ul", [
          "Saving: press \"Edit\", fill in the values in the cards and press \"Save\". An empty value \"—\" is cleared as soon as you tap the field. If you leave the field empty, \"—\" comes back.",
          "Colours: green — within range; orange — close to the limit; red — out of range. The icon shows the same thing, for colour-blind users too.",
          "Arrow next to the value: shows whether the value went up or down compared with the previous record.",
          "The ⓘ icon next to a parameter name shows a short explanation (on a phone — tap it).",
          "Temperature is shown in °C or °F (according to the setting). It is always stored in °C.",
          "Concentrations are shown in mg/l or ppm (when gal is selected)."
        ]],
        ["p", "Every record is added to the parameter history, which you see in the \"History\" tab."]
      ]},
      { id: "co2", title: "CO2 (dissolved)", blocks: [
        ["p", "CO2 is not entered. The app calculates it from pH and KH with a formula and shows an approximate value: low for plants, good, or dangerous for fish. This does not replace a test."]
      ]},
      { id: "equipment", title: "Equipment", blocks: [
        ["p", "In \"Aquarium → Equipment management\" you add a filter, lighting, heater, pump and others (lamp, filter media, CO2, dosing system, skimmer, circulation pump, thermometer, air pump, UV steriliser, timer, automatic feeder, chiller, other)."],
        ["ul", [
          "For each item the purchase date and the last service date are recorded."
        ]]
      ]},
      { id: "history", title: "History and charts", blocks: [
        ["p", "The \"History\" tab shows what has been recorded over time."],
        ["ul", [
          "Parameter history: charts for a chosen period — All, 7, 30 or 90 days.",
          "Water change log: every change with litres or percentage.",
          "Inhabitants log: when you added or removed a fish or plant.",
          "Analysis and forecasts (see the next topic).",
          "Reminders schedule and dosing schedule (see below)."
        ]]
      ]},
      { id: "insights", title: "Analysis and forecasts", blocks: [
        ["ul", [
          "Nitrate forecast: with enough records it shows how many days until nitrates reach 40 mg/l at the current trend. Above 40 the app recommends a water change.",
          "Effect of the water change: how the parameters changed before and after the change (up to 7 days after the record).",
          "New aquarium cycle: turn it on if the aquarium is new and has no fish yet. It shows the phases ammonia → nitrite → nitrate and when it is safe to add fish.",
          "Reminders: shows what is next and what is overdue."
        ]],
        ["p", "Forecasts are approximate and depend on the records you enter."]
      ]},
      { id: "reminders", title: "Reminders schedule", blocks: [
        ["p", "The app has five routine tasks with a recommended interval:"],
        ["ul", [
          "Water change: 7 days.",
          "Glass cleaning: 7 days.",
          "Adding fertilizers: 7 days.",
          "Plant trimming: 14 days.",
          "Filter cleaning: 28 days."
        ]],
        ["ul", [
          "The interval of each task can be changed (from 1 to 365 days).",
          "\"Mark\" records that the task was done today.",
          "\"Turn off this reminder\" / \"Turn on this reminder\" stops or restores the reminder.",
          "Reminders are in the History tab (Reminders schedule). Overdue tasks are shown in the Maintenance schedule card on Home."
        ]]
      ]},
      { id: "dosing", title: "Dosing schedule", blocks: [
        ["ul", [
          "Add a fertilizer or supplement: name, amount, unit, frequency in days (from 1 to 60) and time.",
          "\"Mark as given\" records that you dosed today.",
          "Each dosing can be switched off and on again.",
          "When a dosing is overdue, it is shown in the dosing schedule."
        ]]
      ]},
      { id: "add", title: "Add fish and plants", blocks: [
        ["ul", [
          "Fish or invertebrate: choose a species from the encyclopedia, enter the count (fish, snails, shrimp) and press \"Add fish / invertebrate\".",
          "The tick \"Only suitable for my aquarium\" shows only species that suit the aquarium.",
          "Plant: choose a plant and the quantity (roots or stems) and press \"Add plant\".",
          "The app checks whether the inhabitants are compatible and shows a warning if there is a conflict."
        ]]
      ]},
      { id: "inhabitants", title: "Inhabitants", blocks: [
        ["ul", [
          "Fish and invertebrates: a list of the inhabitants and their count.",
          "Plants and flora: a list of the plants.",
          "Warnings: shown when there is a problem (for example incompatible species or too small a volume).",
          "Health diagnosis: choose visible symptoms and the app shows an approximate cause and what to do. This is not a veterinary diagnosis.",
          "Compare aquariums: compare two aquariums."
        ]]
      ]},
      { id: "encyclopedia", title: "Species encyclopedia", blocks: [
        ["ul", [
          "Search: type part of the name (in Bulgarian or English).",
          "For each species: temperature, pH, minimum volume, food and compatibility.",
          "The data is approximate. Check with a specialist or a pet shop before buying."
        ]]
      ]},
      { id: "timeline", title: "Visual diary", blocks: [
        ["ul", [
          "\"Add entry\": a note about the aquarium, optionally with a photo.",
          "Entries are shown by date. Photos are kept only on this device."
        ]]
      ]},
      { id: "budget", title: "Expense log", blocks: [
        ["ul", [
          "Add an expense: category (food, tests, plants, fish, supplies or other), description and amount in euro (€).",
          "The total is shown in the header of the log."
        ]]
      ]},
      { id: "backup", title: "Data, backup and sync", blocks: [
        ["ul", [
          "Export (JSON): saves all aquariums together with their photos to a file. It is advisable to do this regularly.",
          "Import (JSON): restores the data from a file made by the export.",
          "History as CSV: a table of the parameter history for Excel or Google Sheets.",
          "QR for quick transfer: the QR code carries the sync code, so you can download your aquariums on another phone.",
          "Share aquarium (view only): creates a link with the current parameters and fish — whoever opens it can only view it.",
          "Sync between devices: \"Create code\" uploads the aquariums to the cloud and gives you a code. Other devices download with this code. There is no email and no password. If you lose the code, we cannot recover it."
        ]],
        ["p", "The data is kept in the browser on this device. The cloud is used only for sync and for bug reports."]
      ]},
      { id: "multi", title: "Several aquariums", blocks: [
        ["ul", [
          "Create: \"New aquarium\" — the app suggests an automatic name, which you can change. Names must be different.",
          "Choose: the drop-down menu at the top switches the active aquarium.",
          "Rename: the pencil button next to the name.",
          "Delete: the bin button. At least one aquarium must remain. Deleting asks for confirmation."
        ]]
      ]},
      { id: "fab", title: "The + button", blocks: [
        ["p", "The \"+\" button in the bottom right corner opens a menu depending on the tab you are on:"],
        ["ul", [
          "Home: add an inhabitant, record a water change, record parameters, a note or photo, a new expense, health diagnosis.",
          "History: record a water change and a note or photo.",
          "Aquarium: edit the aquarium, water change, new measurement, add a fish or plant.",
          "More: new note, report a problem, my reports."
        ]]
      ]},
      { id: "settings", title: "Settings", blocks: [
        ["ul", [
          "Language: Bulgarian or English.",
          "Temperature: °C or °F.",
          "Volume: L (litres) or gal (gallons).",
          "Theme: six colour themes (Ocean Blue, Plant Green, Dark Night, Coral Reef, Deep Sea, Freshwater Jungle).",
          "Background photo: a picture behind the app. It is kept only on this device.",
          "Notifications: see the next topic.",
          "Install: when the browser allows it, you can install the app with the Install app button."
        ]]
      ]},
      { id: "notifications", title: "Notifications", blocks: [
        ["p", "There are two kinds of notifications."],
        ["ul", [
          "Reminders about your aquarium (water change, high nitrates, dosing) appear only while the app is open. On a phone they may not be shown.",
          "A reply to your report: a dot on More and on My reports, a short message when you open the app and, if you have turned on notifications, a phone notification.",
          "They are not push notifications: when the app is closed, you get no notification."
        ]]
      ]},
      { id: "report", title: "Reporting a problem and my reports", blocks: [
        ["ul", [
          "\"Report a bug\" sends a report anonymously: no name and no email. The description, the section, the app version, the language and a rough device description are sent.",
          "The description must be 10 to 1000 characters. One report can be sent per minute.",
          "After sending you get a report code. Keep it.",
          "\"More → My reports\" shows your codes, the status and the reply, if there is one. Replies are checked at most once a day.",
          "Reports sent through the fallback (copying) have no code and do not get a reply."
        ]]
      ]},
      { id: "privacy", title: "Data and privacy", blocks: [
        ["ul", [
          "Aquariums, parameters, photos and the list of reports are kept on this device.",
          "The cloud is used only for sync and for bug reports.",
          "The app shows no ads and requires no registration."
        ]],
        ["p", "The full text is in \"Privacy policy\" in the footer."]
      ]}
    ]
  }
};
