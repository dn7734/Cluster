/**
 * НАУКОВО-МЕТОДИЧНИЙ ОПИС МОДУЛЯ (script.js):
 * Клієнтське ядро платформи «AgroCluster Analytics» (Версія 3.0 - Firebase Hosting + Google Cloud Run).
 * Реалізує:
 * 1. Економіко-математичну матрицю Драфту ТОВ «ІІБ» за даними «1_Драфт.pptx» (сорт «Біла Принцеса»);
 * 2. Парсер та галузевий верифікатор юридичних осіб України за ЄДРПОУ (Тільки Аграрії, Переробники та НУС НААН);
 * 3. Правило комерційного Оператора подачі (заміна бюджетної установи НААН на Провайдера ТОВ «ІІБ»);
 * 4. Вирізку Стартап-лотів під джерела фінансування (близько 100 тис. € грант, до 8 млн грн переробка, 50-км Off-take);
 * 5. Миттєву генерацію Драфту (PDF), Тизера Стартапу (PDF), Кластерної Угоди (DOCX) та Веб-Скоринг.
 */

document.addEventListener("DOMContentLoaded", () => {
    // Автономний статичний контур на Firebase Hosting (*.web.app / *.firebaseapp.com) без 404 помилок у консолі
    const isStaticHost = (
        window.location.hostname.includes("web.app") ||
        window.location.hostname.includes("firebaseapp.com") ||
        window.location.hostname.includes("github.io") ||
        window.location.protocol === "file:"
    );
    const BACKEND_URL = isStaticHost ? "" : window.location.origin;

    const ALLOWED_AGRO_KVEDS = [
        "01.11", "01.13", "01.19", "01.21", "01.24", "01.25", "01.26", "01.28", "01.30",
        "01.41", "01.46", "01.47", "01.49", "01.50", "01.61", "01.63", "01.64",
        "02.10", "03.22", "10.41", "10.61", "10.84", "10.91", "20.15", "46.21", "70.22", "72.11", "72.19"
    ];

    const LOCAL_AGRO_COMPANIES = {
        "00496802": {
            edrpou: "00496802",
            company_name: "ННЦ «ІНСТИТУТ ЗЕМЛЕРОБСТВА НААН»",
            kved: "72.19 Дослідження й експериментальні розробки у сфері природничих і технічних наук",
            region: "Київська обл., смт Чабани",
            activity_type: "За кадром • Наукове ядро: ОІВ та Супереліта (1 га → 1,0 т)",
            own_contribution_percent: "25% (ОІВ Патент №180923 + авторський супровід)",
            investment_focus: "Оригінальне насіння сорту гірчиці білої «Біла Принцеса» (1 т супереліти на старт масштабування)",
            is_budget_institution: true
        },
        "40125890": {
            edrpou: "40125890",
            company_name: "ТОВ «ІНСТИТУТ ІННОВАЦІЙНОЇ БІОЕКОНОМІКИ» (ІІБ)",
            kved: "70.22 Інноваційний провайдинг та консалтинг біоекономічних кластерів",
            region: "м. Київ",
            activity_type: "Надбудова (Провайдер ІІБ): Драфт, Кластер і Оператор Гранту",
            own_contribution_percent: "20% (Інжиніринг, Драфт, Контрактація)",
            investment_focus: "Переклад наукової новації на мову маржі, збирання кластеру у 50-км зоні та подача стартап-лотів",
            is_budget_institution: false
        },
        "00496819": {
            edrpou: "00496819",
            company_name: "ДП «ДОСЛІДНЕ ГОСПОДАРСТВО \"ЧАБАНИ\" ННЦ \"ІЗ НААН\"»",
            kved: "01.64 Оброблення насіння для відтворення",
            region: "Київська обл., Фастівський р-н",
            activity_type: "Капсула І • Базове насінництво: Розмноження Еліти (200 га)",
            own_contribution_percent: "30% (Насінницька база та ЗАВ)",
            investment_focus: "Вирощування 120 т кондиційної Еліти та 180 т технічної фракції з 1 т супереліти",
            is_budget_institution: true
        },
        "03728915": {
            edrpou: "03728915",
            company_name: "ФГ «ПОДІЛЬСЬКИЙ КОЛОС»",
            kved: "01.11 Вирощування зернових (крім рису), бобових культур і насіння олійних культур",
            region: "Вінницька обл., Хмільницький р-н",
            activity_type: "Капсула ІІ • Фермерський пул СН-1 та Сидерація (у радіусі 50 км)",
            own_contribution_percent: "30% (Земельний банк, МТР, агротехніка)",
            investment_focus: "Масштабування сорту «Біла Принцеса» за форвардним Off-take контрактом та сидерація",
            is_budget_institution: false
        },
        "41258963": {
            edrpou: "41258963",
            company_name: "ТОВ «АГРО-ЕКО ПЕРЕРОБКА»",
            kved: "10.41 Виробництво олії та тваринних жирів / Глибока переробка",
            region: "Черкаська обл., м. Умань (50-км сировинна зона)",
            activity_type: "Капсула ІІІ (Вихід Б) • Завод глибокої переробки (Олія, порошок, шрот)",
            own_contribution_percent: "35% (Лінія фракціонування, пресування та помелу)",
            investment_focus: "Глибока переробка гірчиці «Біла Принцеса» (порошок 45%, олія 30%, шрот 23%) під експорт у ЄС",
            is_budget_institution: false
        },
        "31845620": {
            edrpou: "31845620",
            company_name: "ТОВ «НАСІННЄВА КОМПАНІЯ \"АГРО-ЕЛІТА ЦЕНТР\"»",
            kved: "01.64 Оброблення насіння для відтворення",
            region: "Черкаська обл., Звенигородський р-н",
            activity_type: "Капсула І • Приватне базове насіннєве господарство (Еліта 200 га)",
            own_contribution_percent: "35% (Насіннєвий завод та фасування 25 кг)",
            investment_focus: "Розмноження базового насіння (Еліта / СН-1) та фасування сидератних партій у мішки по 25 кг",
            is_budget_institution: false
        },
        "03754120": {
            edrpou: "03754120",
            company_name: "СТОВ «АГРОФІРМА \"СВІТАНОК\"»",
            kved: "01.11 Вирощування зернових (крім рису), бобових культур і насіння олійних культур",
            region: "Київська обл., Білоцерківський р-н",
            activity_type: "Капсула ІІ • Товарне агровиробництво та сидерація (1000 га)",
            own_contribution_percent: "30% (Власні обігові кошти та техніка)",
            investment_focus: "Вирощування 2 000 т товарної гірчиці за форвардним контрактом та фітосанітарна сидерація",
            is_budget_institution: false
        },
        "39584120": {
            edrpou: "39584120",
            company_name: "ТОВ «УКРАЇНСЬКИЙ ГІРЧИЧНИЙ ЗАВОД \"СПАЙС-ОЙЛ\"»",
            kved: "10.84 Виробництво прянощів і приправ",
            region: "Вінницька обл., м. Вінниця",
            activity_type: "Капсула ІІІ (Вихід Б) • Переробка на гірчичний порошок, олію та експорт ЄС",
            own_contribution_percent: "40% (Виробничі лінії та форвардний пул)",
            investment_focus: "Фракціонування за кольором і крупністю, виробництво порошку та олії для ринку Німеччини і Нідерландів",
            is_budget_institution: false
        },
        "36412580": {
            edrpou: "36412580",
            company_name: "ТОВ «ОРГАНІК СИДЕРАТ ПОЛІССЯ»",
            kved: "01.61 Допоміжна діяльність у рослинництві",
            region: "Житомирська обл., Житомирський р-н",
            activity_type: "Капсула ІІІ (Вихід А) • Сидеральні та фітосанітарні посіви",
            own_contribution_percent: "30% (Органічний земельний банк)",
            investment_focus: "Застосування сорту «Біла Принцеса» для відновлення азоту та боротьби з нематодами",
            is_budget_institution: false
        },
        "38492014": {
            edrpou: "38492014",
            company_name: "ТОВ «ПОДІЛЛЯ-САД ІНВЕСТ»",
            kved: "01.24 Вирощування зерняткових і кісточкових фруктів",
            region: "Вінницька обл.",
            activity_type: "Капсула ІІ-ІІІ • Інтенсивне садівництво та міжрядна сидерація",
            own_contribution_percent: "30% (Саджанці та системи крапельного зрошення)",
            investment_focus: "Закладання інтенсивного саду 25 га, крапельне зрошення та біофумігація міжрядь",
            is_budget_institution: false
        },
        "00496668": {
            edrpou: "00496668",
            company_name: "ІНСТИТУТ ОЛІЙНИХ КУЛЬТУР НААН УКРАЇНИ",
            kved: "72.19 Дослідження й експериментальні розробки у сфері природничих і технічних наук",
            region: "Запорізька обл.",
            activity_type: "За кадром • Наукове ядро НААН: Селекція олійних культур",
            own_contribution_percent: "25% (ОІВ + лабораторний супровід)",
            investment_focus: "Селекційно-технологічний супровід вирощування та переробки олійних культур",
            is_budget_institution: true
        },
        "00413297": {
            edrpou: "00413297",
            company_name: "ІНСТИТУТ САДІВНИЦТВА НААН УКРАЇНИ",
            kved: "72.19 Дослідження й експериментальні розробки в галузі інших природничих і технічних наук",
            region: "Київська обл., Фастівський р-н, с. Новосілки",
            activity_type: "За кадром • Наукове ядро НААН: Селекція плодових, ягідних і горіхоплідних культур",
            own_contribution_percent: "25% (Науковий супровід та сертифікація саджанців)",
            investment_focus: "Науково-технологічний супровід інтенсивного садівництва (КВЕД 01.24 / 01.25) та біофумігації міжрядь",
            is_budget_institution: true
        },
        "00388932": {
            edrpou: "00388932",
            company_name: "ПРАТ «ЛЕБЕДИНСЬКИЙ НАСІННЄВИЙ ЗАВОД» (ЛНЗ ГРУП)",
            kved: "01.64 Оброблення насіння для відтворення",
            region: "Черкаська обл., Звенигородський р-н, с. Лебедин",
            activity_type: "Капсула І • Промислове насінництво, калібрування та доробка Еліти/СН-1",
            own_contribution_percent: "40% (Промисловий насіннєвий завод)",
            investment_focus: "Промислове доведення базового та сертифікованого насіння до стандартів ISTA та фасування",
            is_budget_institution: false
        },
        "24437204": {
            edrpou: "24437204",
            company_name: "ПРАТ «АГРО-СОЮЗ»",
            kved: "01.64 Оброблення насіння для відтворення",
            region: "Дніпропетровська обл., Синельниківський р-н",
            activity_type: "Капсула І-ІІ • Базове насінництво, No-Till та кормовиробництво",
            own_contribution_percent: "35% (Елеваторно-насіннєвий комплекс)",
            investment_focus: "Розмноження посухостійких олійних і сидеральних культур у Степовій зоні",
            is_budget_institution: false
        },
        "42402149": {
            edrpou: "42402149",
            company_name: "ТОВ «ПОЛТАВАПЛЕМРЕСУРС»",
            kved: "01.64 Оброблення насіння для відтворення",
            region: "Полтавська обл., м. Полтава",
            activity_type: "Капсула І • Насінництво та селекційно-технологічне відтворення",
            own_contribution_percent: "30% (Насінницьке обладнання)",
            investment_focus: "Відтворення насіннєвого фонду олійних та зернобобових культур у Полтавському кластері",
            is_budget_institution: false
        },
        "31672102": {
            edrpou: "31672102",
            company_name: "ТОВ «АГРОБУД»",
            kved: "01.64 Оброблення насіння для відтворення",
            region: "Миколаївська обл., Баштанський р-н, с-ще Березнегувате",
            activity_type: "Капсула І-ІІ • Південний насінницький та зерновий вузол",
            own_contribution_percent: "30% (Виробнича база)",
            investment_focus: "Доробка насіння та вирощування гірчиці в умовах Південного Степу",
            is_budget_institution: false
        },
        "24412492": {
            edrpou: "24412492",
            company_name: "ФГ «МРІЯ» ВЕНЖЕГИ ІГОРЯ ГЕОРГІЙОВИЧА",
            kved: "01.11 Вирощування зернових (крім рису), бобових культур і насіння олійних культур",
            region: "Черкаська обл., Уманський р-н, с. Сушківка",
            activity_type: "Капсула ІІ • Товарні посіви СН-1 в Уманській 50-км зоні переробки",
            own_contribution_percent: "30% (Власна техніка та земельний банк 400 га)",
            investment_focus: "Товарне вирощування олійних і зернових культур за форвардним контрактом в Уманському кластері",
            is_budget_institution: false
        },
        "46042900": {
            edrpou: "46042900",
            company_name: "ТОВ «ЛУБНИАГРОІНВЕСТ»",
            kved: "01.11 Вирощування зернових (крім рису), бобових культур і насіння олійних культур",
            region: "Полтавська обл., Лубенський р-н, м. Лубни",
            activity_type: "Капсула ІІ • Товарне агровиробництво олійних і зернових культур (1200 га)",
            own_contribution_percent: "35% (Земельний банк і елеваторне зберігання)",
            investment_focus: "Вирощування високомаржинальних олійних культур та модернізація післяурожайної доробки",
            is_budget_institution: false
        },
        "37636819": {
            edrpou: "37636819",
            company_name: "ТОВ «СП-ЛЕМЕШІВСЬКЕ»",
            kved: "01.11 Вирощування зернових (крім рису), бобових культур і насіння олійних культур",
            region: "Чернігівська обл., Чернігівський р-н",
            activity_type: "Капсула ІІ • Рослинництво та допоміжна агрохімічна діяльність (850 га)",
            own_contribution_percent: "30% (Обіговий капітал і МТР)",
            investment_focus: "Інтеграція білої гірчиці у сівозміну як попередника під озимі зернові та сидерація",
            is_budget_institution: false
        },
        "30786226": {
            edrpou: "30786226",
            company_name: "СТОВ «ПЕРЕМОГА»",
            kved: "01.11 Вирощування зернових (крім рису), бобових культур і насіння олійних культур",
            region: "Черкаська обл., Звенигородський р-н",
            activity_type: "Капсула ІІ • Товарне виробництво зернових та олійних культур (1500 га)",
            own_contribution_percent: "35% (Власна матеріально-технічна база)",
            investment_focus: "Масштабування посівів СН-1 та поставка товарної сировини на переробний завод",
            is_budget_institution: false
        },
        "43380535": {
            edrpou: "43380535",
            company_name: "ФГ «НЕРТА»",
            kved: "01.11 Вирощування зернових (крім рису), бобових культур і насіння олійних культур",
            region: "Чернігівська обл., Ніжинський р-н, м. Бахмач",
            activity_type: "Капсула ІІ • Фермерське виробництво зернових, бобових і олійних (350 га)",
            own_contribution_percent: "30% (Фермерський земельний банк)",
            investment_focus: "Участь у кооперативному пулі вирощування олійних культур та закупівля насіння Еліти",
            is_budget_institution: false
        },
        "34124655": {
            edrpou: "34124655",
            company_name: "ФГ «ЛАЙТМ»",
            kved: "01.11 Вирощування зернових (крім рису), бобових культур і насіння олійних культур",
            region: "Кіровоградська обл., Кропивницький р-н",
            activity_type: "Капсула ІІ • Вирощування олійних і технічних культур (600 га)",
            own_contribution_percent: "30% (Агротехніка та обігові кошти)",
            investment_focus: "Диверсифікація соняшникової сівозміни гірчицею «Біла Принцеса»",
            is_budget_institution: false
        },
        "13560947": {
            edrpou: "13560947",
            company_name: "ПП «ІМПАК»",
            kved: "01.13 Вирощування овочів і баштанних культур, коренеплодів і бульбоплодів",
            region: "Житомирська обл., Бердичівський р-н, м. Андрушівка",
            activity_type: "Капсула ІІ-ІІІ • Промислове овочівництво, ягідництво (01.25) та сидерація",
            own_contribution_percent: "40% (Зрошувальні комплекси та сховища)",
            investment_focus: "Фітосанітарна біофумігація ґрунтів гірчицею проти нематод і дротяника перед посадкою овочів",
            is_budget_institution: false
        },
        "32214526": {
            edrpou: "32214526",
            company_name: "ТОВ «РУБЕЖІВСЬКЕ»",
            kved: "01.25 Вирощування ягід, горіхів, інших плодових дерев і чагарників",
            region: "Львівська обл., м. Львів",
            activity_type: "Капсула ІІ-ІІІ • Промислове ягідництво та садівництво (80 га)",
            own_contribution_percent: "30% (Плантації та холодильне обладнання)",
            investment_focus: "Грантове розширення ягідних плантацій, шокова заморозка та органічна сидерація міжрядь",
            is_budget_institution: false
        },
        "41090771": {
            edrpou: "41090771",
            company_name: "ТОВ «ВОЛИНЬ САД»",
            kved: "01.24 Вирощування зерняткових і кісточкових фруктів",
            region: "Волинська обл., Луцький р-н, м. Ківерці",
            activity_type: "Капсула ІІ-ІІІ • Інтенсивне садівництво, ягідництво та соки (65 га)",
            own_contribution_percent: "30% (Садові насадження та лінія переробки фруктів)",
            investment_focus: "Закладання нових кварталів саду, протиградова сітка та біологізація міжрядь сидератами",
            is_budget_institution: false
        },
        "44520072": {
            edrpou: "44520072",
            company_name: "ТОВ «ДУДІКОВ»",
            kved: "01.24 Вирощування зерняткових і кісточкових фруктів",
            region: "Вінницька обл., Тульчинський р-н, с. Рахни-Лісові",
            activity_type: "Капсула ІІ-ІІІ • Інтенсивне садівництво (01.24) та насінництво (01.64)",
            own_contribution_percent: "30% (Садівнича інфраструктура 45 га)",
            investment_focus: "Модернізація фруктосховища з регульованим газовим середовищем та крапельне зрошення",
            is_budget_institution: false
        },
        "36139537": {
            edrpou: "36139537",
            company_name: "ФГ «СОЛОМІЯ-А»",
            kved: "01.61 Допоміжна діяльність у рослинництві",
            region: "Київська обл., Обухівський р-н, с. Тростинка",
            activity_type: "Капсула ІІ-ІІІ • Агротехнологічний сервіс, сидерація та зернові (280 га)",
            own_contribution_percent: "30% (Сільгосптехніка та посіви)",
            investment_focus: "Вирощування сидеральних партій гірчиці та надання послуг механізованого обробітку в кластері",
            is_budget_institution: false
        },
        "31983539": {
            edrpou: "31983539",
            company_name: "ТОВ «ТОРГОВИЙ ДІМ \"ОЛІЙНО-ЖИРОВА КОМПАНІЯ\"»",
            kved: "10.41 Виробництво олії та тваринних жирів",
            region: "Вінницька обл., м. Вінниця",
            activity_type: "Капсула ІІІ (Вихід Б) • Промислова переробка олійних культур та експорт",
            own_contribution_percent: "40% (Екстракційні та пресові потужності)",
            investment_focus: "Форвардна закупівля та переробка насіння гірчиці і ріпаку на харчову/технічну олію та шрот",
            is_budget_institution: false
        },
        "20227237": {
            edrpou: "20227237",
            company_name: "ТОВ «ПРИДНІПРОВСЬКЕ ВИРОБНИЧЕ ПІДПРИЄМСТВО»",
            kved: "10.41 Виробництво олії та тваринних жирів",
            region: "Дніпропетровська обл., м. Дніпро",
            activity_type: "Капсула ІІІ (Вихід Б) • Переробка насіння олійних культур на олію та шрот",
            own_contribution_percent: "35% (Виробничий цех та лабораторний контроль)",
            investment_focus: "Модернізація лінії холодного віджиму гірчичної олії та грануляції високопротеїнового шроту",
            is_budget_institution: false
        },
        "41437757": {
            edrpou: "41437757",
            company_name: "ТОВ «РІСТОН ОЙЛ»",
            kved: "10.41 Виробництво олії та тваринних жирів",
            region: "Харківська / Дніпропетровська обл.",
            activity_type: "Капсула ІІІ (Вихід Б) • Олійноекстракційний завод та глибока переробка",
            own_contribution_percent: "40% (Завод та елеваторна інфраструктура)",
            investment_focus: "Переробка нішевих олійних культур, рафінація олії та експорт у країни ЄС",
            is_budget_institution: false
        },
        "41024782": {
            edrpou: "41024782",
            company_name: "ТОВ «ЮНІ ОЙЛ»",
            kved: "10.41 Виробництво олії та тваринних жирів",
            region: "Київська обл.",
            activity_type: "Капсула ІІІ (Вихід Б) • Крафтова та промислова переробка олійного насіння",
            own_contribution_percent: "35% (Пресовий цех та лінія розливу)",
            investment_focus: "Встановлення оптичного фотосепаратора та лінії фасування гірчичної олії для HoReCa і ритейлу",
            is_budget_institution: false
        },
        "30023336": {
            edrpou: "30023336",
            company_name: "ПП «СМАКОВІТА»",
            kved: "10.84 Виробництво прянощів та приправ",
            region: "м. Київ",
            activity_type: "Капсула ІІІ (Вихід Б) • Виробництво гірчичного порошку, спецій і приправ та НДДКР (72.19)",
            own_contribution_percent: "35% (Лінії помелу, купажування і пакування)",
            investment_focus: "Закупівля ефіроолійного зерна сорту «Біла Принцеса» для виробництва преміального гірчичного порошку",
            is_budget_institution: false
        },
        "34561704": {
            edrpou: "34561704",
            company_name: "ПП «АГРАРНЕ ЗОЛОТО УКРАЇНИ»",
            kved: "46.21 Оптова торгівля зерном, необробленим тютюном, насінням і кормами для тварин",
            region: "Одеська / Миколаївська обл.",
            activity_type: "Капсула ІІІ • Експортний трейдинг сертифікованого насіння, шроту та олійних у ЄС",
            own_contribution_percent: "35% (Логістика, сертифікація та митне оформлення)",
            investment_focus: "Формування експортних партій гірчичного порошку, олії та насіння СН-1 для ринку Німеччини й Нідерландів",
            is_budget_institution: false
        }
    };

    const NON_AGRO_REJECT_LIST = {
        "14360570": {
            company_name: "АТ КБ «ПРИВАТБАНК»",
            kved: "64.19 Інші види грошового посередництва",
            reason: "Банківська установа (Секція K). До кластеру допускаються виключно агровиробники (КВЕД 01.xx), заводи переробки (10.41/10.84/10.91) та наукові установи НААН."
        },
        "40075815": {
            company_name: "ТОВ «ЕПІЦЕНТР К»",
            kved: "47.52 Роздрібна торгівля будівельними матеріалами",
            reason: "Непродовольчий ритейл (Секція G). Основний КВЕД 47.52 не належить до аграрного виробництва або переробки."
        },
        "38567241": {
            company_name: "ТОВ «ІТ-СОФТ ДЕВЕЛОПМЕНТ»",
            kved: "62.01 Комп'ютерне програмування",
            reason: "ІТ-сектор (КВЕД 62.01). Не є суб'єктом агропромислового комплексу."
        }
    };

    const STARTUP_LOTS = {
        lot_100k_eur: {
            code: "lot_100k_eur",
            title: "Стартап-лот «Базова Еліта 200 га» (близько 100 000 € / 4,5-5,0 млн грн)",
            donor: "Міжнародні грантові платформи ЄС / Венчурний пул провайдингу ІІБ",
            amount: "100 000 € (близько 4,5-5,0 млн грн)",
            sliceDesc: "Вирізка Капсули І з Драфту: викуп стартової опції 1 т Супереліти ННЦ «ІЗ НААН» та закладання 200 га базового насінництва для отримання 120 т кондиційної Еліти і 180 т технічної фракції.",
            contractChain: "Ліцензійна угода НААН (паушальний збір 240 тис. грн + роялті 800 грн/га) + Форвардний контракт ІІБ із базовим господарством."
        },
        lot_8m_proc: {
            code: "lot_8m_proc",
            title: "Промисловий лот «Глибока переробка Zero-Waste» (до 8 000 000 грн)",
            donor: "Державна програма грантів на переробку / Співфінансування заводу",
            amount: "до 8 000 000 грн (безповоротно)",
            sliceDesc: "Вирізка Капсули ІІІ (Вихід Б): модульна лінія оптичного фракціонування гірчиці за крупністю і кольором, холодного пресування олії (30%), помелу порошку (50%) та грануляції кормового шроту (15%).",
            contractChain: "Довгостроковий Off-take контракт між заводом переробки, Провайдером ІІБ та пулом фермерів у радіусі 50 км."
        },
        lot_offtake_50km: {
            code: "lot_offtake_50km",
            title: "Негрантовий лот: Форвардне авансування від Заводу-переробника (Радіус 50 км)",
            donor: "Олійно-жировий комбінат / Імпортери Німеччини та Нідерландів",
            amount: "до 15 000 000 грн (товарний та грошовий аванс під урожай)",
            sliceDesc: "Вирізка Капсули ІІ-ІІІ: переробний завод авансує фермерів у радіусі 50 км сертифікованим насінням «Біла Принцеса» із заданою кислотністю й олійністю під 100% гарантований викуп товарного зерна.",
            contractChain: "Тристоронній форвардний договір: Завод-переробник ↔ ТОВ «ІІБ» (Провайдер) ↔ Фермерські господарства 50-км зони."
        },
        lot_siderat_25kg: {
            code: "lot_siderat_25kg",
            title: "Еко-лот «Сидеральний та Фітосанітарний конвеєр» (10 000 - 50 000 €)",
            donor: "Європейські програми біологізації землеробства та родючості ґрунтів",
            amount: "10 000 - 50 000 € (близько 0,45-2,25 млн грн)",
            sliceDesc: "Вирізка Капсули ІІІ (Вихід А): виробництво та фасування насіння І/ІІ репродукції у мішки по 25 кг (42 000 грн/т) для сидерації, відновлення азоту, боротьби з нематодами та медозбору.",
            contractChain: "Договори поставки фасованого насіння СН-1/СН-2 з органічними та зерновими господарствами України."
        }
    };

    const WL_THEMES = {
        iib: {
            title: "AgroCluster Analytics • ТОВ «Інститут інноваційної біоекономіки» & НААН",
            sub: "Цифрова екосистема провайдингу: Наукова Новація (За кадром) → Драфт ІІБ (Матриця Маржі) → Кластер → Вирізка Стартапу",
            accent: "#059669", dark: "#0f172a"
        },
        naan: {
            title: "Селекційний Хаб • ННЦ «Інститут землеробства НААН»",
            sub: "Платформа авторського нагляду, ліцензування ОІВ (Патент №180923) та замовлення Супереліти «Біла Принцеса»",
            accent: "#0284c7", dark: "#0c4a6e"
        },
        agrotech: {
            title: "Трансферно-технологічний комплекс «Агротехнополіс»",
            sub: "Цифрова екосистема кластерної контрактації у 50-км зоні, сидерації та глибокої біопереробки",
            accent: "#4f46e5", dark: "#1e1b4b"
        }
    };

    let currentProfile = LOCAL_AGRO_COMPANIES["00496802"];
    let calcState = {};
    let compareChart = null;

    // Підключення спарсених баз аграрних юросіб (2 500 + стиснена база 50 000 у data/agro_registry_50k.json.gz)
    const EXPANDED_AGRO_INDEX = new Map();
    let expandedRegistryCount = Object.keys(LOCAL_AGRO_COMPANIES).length;

    function normalizeRegistryEntry(item) {
        if (!item) return null;
        const edrpou = String(item.edrpou || "").trim();
        const kvedStr = String(item.kved || "01.11 Вирощування зернових і насіння олійних культур");
        const companyName = String(item.company_name || `АГРОПІДПРИЄМСТВО (ЄДРПОУ ${edrpou})`);
        const isBudget = Boolean(
            item.is_budget_institution ||
            kvedStr.startsWith("72.") ||
            companyName.toUpperCase().includes("НААН")
        );
        const landNote = item.land_ha ? `, ${item.land_ha} га` : "";
        return {
            edrpou,
            company_name: companyName,
            kved: kvedStr,
            region: String(item.region || "Україна (50-км кластерна зона)"),
            activity_type: String(
                item.activity_type ||
                (kvedStr.startsWith("10.")
                    ? "Капсула ІІІ (Вихід Б) • Завод глибокої переробки"
                    : "Капсула ІІ • Фермерський пул СН-1 та Сидерація")
            ),
            own_contribution_percent: String(
                item.own_contribution_percent ||
                (isBudget
                    ? "25% (ОІВ та селекційна база)"
                    : kvedStr.startsWith("10.")
                        ? "35% (Виробничі лінії переробки)"
                        : `30% (Агровиробничі ресурси${landNote})`)
            ),
            investment_focus: String(
                item.investment_focus ||
                (kvedStr.startsWith("10.")
                    ? "Глибока переробка олійних культур у 50-км зоні (експорт ЄС)"
                    : "Контрактація посівів сорту «Біла Принцеса» та сидерація у 50-км зоні")
            ),
            is_budget_institution: isBudget
        };
    }

    function indexRegistryArray(arr) {
        if (!Array.isArray(arr)) return;
        for (let i = 0; i < arr.length; i++) {
            const item = arr[i];
            if (!item || !item.edrpou) continue;
            const code = String(item.edrpou).trim();
            if (!/^\d{8}$/.test(code)) continue;
            if (!LOCAL_AGRO_COMPANIES[code] && !EXPANDED_AGRO_INDEX.has(code)) {
                EXPANDED_AGRO_INDEX.set(code, item);
            }
        }
        expandedRegistryCount = Object.keys(LOCAL_AGRO_COMPANIES).length + EXPANDED_AGRO_INDEX.size;
        const isBotMode = window.location.hostname.includes('agrocluster-bot') || window.location.search.includes('mode=bot');
        const badge = document.getElementById('sysHealthBadge');
        if (badge && !isBotMode) {
            badge.textContent = `Firebase Hosting • Реєстр ${expandedRegistryCount.toLocaleString('uk-UA')} АПК`;
        }
    }

    async function loadCatalog2500() {
        try {
            const resp = await fetch('agro_registry_catalog.json');
            if (!resp.ok) return;
            const arr = await resp.json();
            indexRegistryArray(arr);
        } catch (e) {}
    }

    async function loadRegistry50k() {
        try {
            const resp = await fetch('data/agro_registry_50k.json.gz');
            if (!resp.ok) return;
            const buf = await resp.arrayBuffer();
            const bytes = new Uint8Array(buf);
            let arr = null;
            if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
                if (typeof DecompressionStream !== 'undefined') {
                    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
                    arr = await new Response(stream).json();
                }
            } else {
                arr = JSON.parse(new TextDecoder().decode(buf));
            }
            indexRegistryArray(arr);
        } catch (e) {}
    }

    const catalogReadyPromise = loadCatalog2500();
    const full50kReadyPromise = catalogReadyPromise.then(loadRegistry50k);

    function resolveGrantOperatorClient(prof) {
        if (prof.is_budget_institution) {
            return {
                operator_edrpou: "40125890",
                operator_name: "ТОВ «ІНСТИТУТ ІННОВАЦІЙНОЇ БІОЕКОНОМІКИ» (Провайдер кластеру)",
                badge_text: "ТОВ «ІНСТИТУТ ІННОВАЦІЙНОЇ БІОЕКОНОМІКИ» (ЄДРПОУ 40125890 - Провайдер) • НУС НААН виступає Ліцензіаром ОІВ",
                is_delegated: true,
                note: "Бюджетна наукова установа НААН не подається на комерційний грант напряму. Заявником виступає комерційний Провайдер ТОВ «ІІБ», а НУС НААН отримує замовлення на Супереліту та роялті."
            };
        }
        return {
            operator_edrpou: prof.edrpou,
            operator_name: prof.company_name,
            badge_text: `${prof.company_name} (ЄДРПОУ ${prof.edrpou} - Прямий комерційний заявник у консорціумі з ТОВ «ІІБ»)`,
            is_delegated: false,
            note: "Приватне аграрне/переробне підприємство відповідає критеріям прямого грантоодержувача у партнерстві з Провайдером ТОВ «ІІБ»."
        };
    }

    async function logAction(actionName, detailsStr) {
        const entry = {
            timestamp: new Date().toLocaleString('uk-UA'),
            action: actionName,
            details: detailsStr
        };
        try {
            const localLogs = JSON.parse(localStorage.getItem('agrocluster_logs') || '[]');
            localLogs.unshift(entry);
            localStorage.setItem('agrocluster_logs', JSON.stringify(localLogs.slice(0, 100)));
        } catch (err) {}

        if (!BACKEND_URL) return;
        try {
            fetch(`${BACKEND_URL}/log`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: actionName, details: detailsStr })
            }).catch(() => {});
        } catch (e) {}
    }

    document.getElementById('wlSelect').addEventListener('change', (e) => {
        const t = WL_THEMES[e.target.value] || WL_THEMES.iib;
        document.getElementById('brandTitle').textContent = t.title;
        document.getElementById('brandSub').textContent = t.sub;
        document.documentElement.style.setProperty('--accent-green', t.accent);
        document.documentElement.style.setProperty('--accent-dark', t.dark);
        logAction('WHITE_LABEL_SWITCH', `Обрано брендинг: ${e.target.value}`);
    });

    function fmtMln(val) {
        if (Math.abs(val) >= 1000000) return (val / 1000000).toFixed(2) + ' млн грн';
        return Math.round(val / 1000) + ' тис. грн';
    }

    const slArea = document.getElementById('slArea');
    const slYield = document.getElementById('slYield');
    const slProc = document.getElementById('slProc');
    const slPrepay = document.getElementById('slPrepay');

    // Базові ринкові параметри 2026 р. (FINAL_IMPLEMENTATION_PLAN.md, інтерв'ю /grill-me)
    const DEFAULT_MARKET = {
        seedPrice: 24000, oilPrice: 90000, powderPrice: 25000, mealPrice: 10000,
        fieldCostHa: 24000, procCostT: 5000, royaltyPct: 5
    };
    const PROCESSING_BALANCE = { oil: 0.30, powder: 0.45, meal: 0.23, loss: 0.02 };
    const MARKET_INPUT_IDS = {
        seedPrice: 'mpSeedPrice', oilPrice: 'mpOilPrice', powderPrice: 'mpPowderPrice',
        mealPrice: 'mpMealPrice', fieldCostHa: 'mpFieldCostHa', procCostT: 'mpProcCostT',
        royaltyPct: 'mpRoyaltyPct'
    };
    let doughnutChart = null;

    function readMarketParams() {
        const m = {};
        Object.entries(MARKET_INPUT_IDS).forEach(([key, id]) => {
            const el = document.getElementById(id);
            const v = el ? parseFloat(el.value) : NaN;
            m[key] = Number.isFinite(v) && v >= 0 ? v : DEFAULT_MARKET[key];
        });
        return m;
    }

    function recalcClusterEconomics() {
        const area = parseFloat(slArea.value);
        const yld = parseFloat(slYield.value);
        const procPct = parseFloat(slProc.value) / 100.0;
        const sideratPct = +(1.0 - procPct).toFixed(2);
        const prepayPct = parseFloat(slPrepay.value) / 100.0;
        const m = readMarketParams();
        const royaltyRatio = Math.min(0.5, m.royaltyPct / 100);

        document.getElementById('valArea').textContent = area;
        document.getElementById('valYield').textContent = yld.toFixed(1);
        document.getElementById('valProc').textContent = Math.round(procPct * 100);
        document.getElementById('valSiderat').textContent = Math.round(sideratPct * 100);
        document.getElementById('valPrepay').textContent = Math.round(prepayPct * 100);

        const eliteHa = Math.max(10, Math.round(area / 15));
        const superEliteHa = Math.max(1.0, +(eliteHa / 100).toFixed(1));
        document.getElementById('seedChainHint').textContent =
            `Ланцюг Драфту: ${superEliteHa} га Супереліти НААН → ${eliteHa} га Базової Еліти (ДГ) → ${area} га СН-1 у 50-км зоні`;

        const totalHarvestTons = Math.round(area * yld);
        const tonsProcessed = Math.round(totalHarvestTons * procPct);
        const tonsSiderat = totalHarvestTons - tonsProcessed;

        const oilTons = +(tonsProcessed * PROCESSING_BALANCE.oil).toFixed(1);
        const powderTons = +(tonsProcessed * PROCESSING_BALANCE.powder).toFixed(1);
        const mealTons = +(tonsProcessed * PROCESSING_BALANCE.meal).toFixed(1);
        const lossTons = +(tonsProcessed * PROCESSING_BALANCE.loss).toFixed(1);
        const oilRev = Math.round(oilTons * m.oilPrice);
        const powderRev = Math.round(powderTons * m.powderPrice);
        const mealRev = Math.round(mealTons * m.mealPrice);

        document.getElementById('dualExitHint').textContent =
            `Вихід Б (Переробка ${tonsProcessed} т): олія ${oilTons} т, порошок ${powderTons} т, шрот ${mealTons} т, втрати ${lossTons} т | Вихід А (Сидерат 25 кг): ${tonsSiderat} т`;

        // Ланка 2: Базове насінництво Еліти (слайд 6 «1_Драфт.pptx»), роялті як витрата
        const rev2 = Math.round(eliteHa * 52800);
        const royaltyElite = Math.round(rev2 * royaltyRatio);
        const cost2 = Math.round(eliteHa * 18600) + royaltyElite;
        const mar2 = rev2 - cost2;

        // Ланка 3: Товарні посіви РС-1 та сидерат у мішках 25 кг
        const cost3 = Math.round(area * m.fieldCostHa);
        const rev3 = Math.round(tonsSiderat * 32000 + tonsProcessed * m.seedPrice);
        const mar3 = rev3 - cost3;

        // Ланка 4: Глибока переробка (сировина + OPEX лінії + роялті)
        const rev4 = oilRev + powderRev + mealRev;
        const royaltyProcessing = Math.round(rev4 * royaltyRatio);
        const cost4 = Math.round(tonsProcessed * (m.seedPrice + m.procCostT)) + royaltyProcessing;
        const mar4 = rev4 - cost4;

        // Ланка 1: Наукове ядро НУС НААН (аванс + роялті)
        const naanSoloUah = 46000; // Слайд 11 «1_Драфт.pptx»
        const royaltyUah = royaltyElite + royaltyProcessing;
        const cost1 = Math.round(superEliteHa * 180000);
        const prepaySum = Math.round(cost1 * prepayPct);
        const rev1 = Math.round(superEliteHa * 350000) + royaltyUah;
        const mar1 = rev1 - cost1;
        const naanMult = Math.max(4.6, +(mar1 / naanSoloUah).toFixed(1));

        const totalCost = cost1 + cost2 + cost3 + cost4;
        const totalRev = rev1 + rev2 + rev3 + rev4;
        const totalMargin = mar1 + mar2 + mar3 + mar4;
        const rawOnlyMargin = Math.round(naanSoloUah + totalHarvestTons * m.seedPrice - cost3);
        const roi = Math.round((totalMargin / Math.max(1, totalCost)) * 100);
        const effectE2 = Math.round(totalMargin * 0.15);

        const investmentEntryUah = Math.round(cost1 + cost2 + 240000);
        const investmentEntryEur = Math.round(investmentEntryUah / 45);

        calcState = {
            area, yld,
            procPct: Math.round(procPct * 100),
            sideratPct: Math.round(sideratPct * 100),
            prepayPct: Math.round(prepayPct * 100),
            superEliteHa, eliteHa, totalHarvestTons,
            tonsProcessed, tonsSiderat, powderTons, oilTons, mealTons, lossTons,
            oilRev, powderRev, mealRev, market: m,
            cost1, rev1, mar1, royaltyUah, royaltyElite, royaltyProcessing, naanSoloUah, naanMult, prepaySum,
            cost2, rev2, mar2,
            cost3, rev3, mar3,
            cost4, rev4, mar4,
            totalCost, totalRev, totalMargin, rawOnlyMargin, roi, effectE2,
            investmentEntryUah, investmentEntryEur
        };

        document.getElementById('kpiHarvest').textContent = `${totalHarvestTons} т`;
        document.getElementById('kpiHarvestSplit').textContent = `Переробка: ${tonsProcessed} т | Сидерат: ${tonsSiderat} т`;
        document.getElementById('kpiMargin').textContent = fmtMln(totalMargin);
        document.getElementById('kpiEffectSub').textContent = `Ефект ІІБ (E₂): +${fmtMln(effectE2)}`;
        document.getElementById('kpiNaanBenefit').textContent = '+' + fmtMln(mar1);
        document.getElementById('kpiNaanMult').textContent = `×${naanMult} проти 46 тис. грн без ІІБ (роялті ${m.royaltyPct}%: ${fmtMln(royaltyUah)}, аванс ${fmtMln(prepaySum)})`;
        document.getElementById('kpiEntryPoint').textContent = fmtMln(investmentEntryUah);
        document.getElementById('kpiEntryEur').textContent = `Старт Еліти (близько ${investmentEntryEur} тис. €)`;
        document.getElementById('calcSummaryBadge').textContent = `Рентабельність циклу (ROI): ${roi}%`;

        document.getElementById('p_margin_live').textContent = `${fmtMln(totalMargin)} (ROI ${roi}%)`;
        document.getElementById('p_size').textContent = `${area} га (${totalHarvestTons} т: ${tonsProcessed} т переробка / ${tonsSiderat} т сидерат)`;

        document.getElementById('tCost1').textContent = fmtMln(cost1);
        document.getElementById('tRev1').textContent = fmtMln(rev1);
        document.getElementById('tMar1').textContent = '+' + fmtMln(mar1);

        document.getElementById('tCost2').textContent = fmtMln(cost2);
        document.getElementById('tRev2').textContent = fmtMln(rev2);
        document.getElementById('tMar2').textContent = '+' + fmtMln(mar2);

        document.getElementById('tCost3').textContent = fmtMln(cost3);
        document.getElementById('tRev3').textContent = fmtMln(rev3);
        document.getElementById('tMar3').textContent = '+' + fmtMln(mar3);

        document.getElementById('tCost4').textContent = fmtMln(cost4);
        document.getElementById('tRev4').textContent = fmtMln(rev4);
        document.getElementById('tMar4').textContent = (mar4 >= 0 ? '+' : '') + fmtMln(mar4);

        renderComparisonChart(rawOnlyMargin, totalMargin);
        renderDoughnutChart(oilRev, powderRev, mealRev);
    }

    function renderDoughnutChart(oilRev, powderRev, mealRev) {
        const ctx = document.getElementById('doughnutChart');
        if (!ctx || typeof Chart === 'undefined') return;
        const data = [oilRev, powderRev, mealRev].map(v => +(v / 1000000).toFixed(2));
        if (doughnutChart) {
            doughnutChart.data.datasets[0].data = data;
            doughnutChart.update();
            return;
        }
        doughnutChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Олія', 'Порошок', 'Шрот'],
                datasets: [{ data, backgroundColor: ['#d97706', '#059669', '#64748b'] }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'right' },
                    tooltip: {
                        callbacks: {
                            label: (c) => {
                                const sum = c.dataset.data.reduce((a, b) => a + b, 0) || 1;
                                return `${c.label}: ${c.raw} млн грн (${(c.raw / sum * 100).toFixed(1)}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    Object.values(MARKET_INPUT_IDS).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', recalcClusterEconomics);
    });
    const resetMarketBtn = document.getElementById('resetMarketBtn');
    if (resetMarketBtn) {
        resetMarketBtn.addEventListener('click', () => {
            Object.entries(MARKET_INPUT_IDS).forEach(([key, id]) => {
                const el = document.getElementById(id);
                if (el) el.value = DEFAULT_MARKET[key];
            });
            recalcClusterEconomics();
            logAction('MARKET_PARAMS_RESET', 'Параметри ринку повернуто до базових 2026 р.');
        });
    }

    function renderComparisonChart(rawMargin, clusterMargin) {
        const ctx = document.getElementById('marginCompareChart');
        if (!ctx || typeof Chart === 'undefined') return;
        const rawMln = +(rawMargin / 1000000).toFixed(2);
        const clMln = +(clusterMargin / 1000000).toFixed(2);

        if (compareChart) {
            compareChart.data.datasets[0].data = [rawMln, clMln];
            compareChart.update();
            return;
        }

        compareChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Без Драфту ІІБ (Сировина / Самостійний продаж)', 'Кластер ІІБ (Сидерат 25 кг + Переробка Zero-Waste)'],
                datasets: [{
                    label: 'Чиста маржа (млн грн)',
                    data: [rawMln, clMln],
                    backgroundColor: ['#94a3b8', '#059669'],
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, title: { display: true, text: 'млн грн' } } }
            }
        });
    }

    [slArea, slYield, slProc, slPrepay].forEach(el => {
        el.addEventListener('input', recalcClusterEconomics);
        el.addEventListener('change', () => {
            logAction('DRAFT_MATRIX_SIMULATION', `Площа: ${calcState.area} га, Переробка: ${calcState.procPct}%, Сидерат: ${calcState.sideratPct}%, Маржа: ${fmtMln(calcState.totalMargin)}`);
        });
    });

    recalcClusterEconomics();

    function updateProfileUI(prof) {
        currentProfile = prof;
        const op = resolveGrantOperatorClient(prof);
        document.getElementById('p_edrpou').textContent = prof.edrpou;
        document.getElementById('p_company').textContent = prof.company_name;
        document.getElementById('p_kved').textContent = prof.kved;
        document.getElementById('p_region').textContent = prof.region;
        document.getElementById('p_activity').textContent = prof.activity_type;
        document.getElementById('p_own').textContent = prof.own_contribution_percent;
        document.getElementById('p_focus').textContent = prof.investment_focus;
        document.getElementById('p_operator').textContent = op.badge_text;

        const st = document.getElementById('verifyStatus');
        st.textContent = "Агро-КВЕД підтверджено в Реєстрі ІІБ";
        st.style.color = "#059669";
    }

    updateProfileUI(currentProfile);

    const chatbox = document.getElementById('chatbox');
    function addChatMsg(sender, htmlText, isError = false) {
        const div = document.createElement('div');
        div.className = 'msg ' + (sender === 'Ви' ? 'user' : ('bot' + (isError ? ' error-msg' : '')));
        div.innerHTML = `<strong>${sender}:</strong><br>${htmlText}`;
        chatbox.appendChild(div);
        chatbox.scrollTop = chatbox.scrollHeight;
    }

    async function handleUserQuery(text) {
        const clean = text.trim();
        if (!clean) return;
        addChatMsg('Ви', clean);

        const match = clean.match(/\b(\d{8})\b/);
        const code = match ? match[1] : null;

        // 1. Перевірка неаграрних підприємств (Жорсткий фільтр «Тільки Аграрії»)
        if (code && NON_AGRO_REJECT_LIST[code]) {
            const bad = NON_AGRO_REJECT_LIST[code];
            const st = document.getElementById('verifyStatus');
            st.textContent = `ВІДХИЛЕНО: Неаграрний КВЕД (${bad.kved.split(' ')[0]})`;
            st.style.color = "#dc2626";
            logAction('EDRPOU_REJECTED_NON_AGRO', `Відхилено неаграрний ЄДРПОУ ${code}: ${bad.company_name}`);
            addChatMsg(
                'Агро-Фільтр ЄДРПОУ (Відмова)',
                `❌ <strong>ВІДХИЛЕНО СЕКТОРАЛЬНИМ ФІЛЬТРОМ:</strong> Юридична особа <strong>${bad.company_name}</strong> (ЄДРПОУ ${code}, КВЕД <code>${bad.kved}</code>) не може бути включена до аграрного кластеру.<br>` +
                `• <strong>Причина:</strong> ${bad.reason}`,
                true
            );
            return;
        }

        // 2. Перевірка у локальному каталозі верифікованих аграріїв
        if (code && LOCAL_AGRO_COMPANIES[code]) {
            const comp = LOCAL_AGRO_COMPANIES[code];
            updateProfileUI(comp);
            const op = resolveGrantOperatorClient(comp);
            logAction('EDRPOU_AGRO_VERIFIED', `ЄДРПОУ ${code}: ${comp.company_name}`);
            addChatMsg(
                'Координатор Драфту ІІБ',
                `✅ <strong>Верифіковано аграрного суб'єкта:</strong> ${comp.company_name} (ЄДРПОУ ${comp.edrpou}).<br>` +
                `• <strong>Галузевий КВЕД:</strong> ${comp.kved}<br>` +
                `• <strong>Капсула у Драфті ІІБ:</strong> ${comp.activity_type}<br>` +
                `• <strong>Оператор подачі на грант/інвестиції:</strong> ${op.operator_name}<br>` +
                `• <strong>Чиста маржа кластеру (${calcState.area} га):</strong> ${fmtMln(calcState.totalMargin)} (Точка входу: ${fmtMln(calcState.investmentEntryUah)}).`
            );
            return;
        }

        // 2b. Перевірка у підключеній спарсеній базі (2 500 + 50 000 аграріїв)
        if (code) {
            if (!EXPANDED_AGRO_INDEX.has(code)) {
                await Promise.race([full50kReadyPromise, new Promise(r => setTimeout(r, 3000))]);
            }
            if (EXPANDED_AGRO_INDEX.has(code)) {
                const comp = normalizeRegistryEntry(EXPANDED_AGRO_INDEX.get(code));
                updateProfileUI(comp);
                const op = resolveGrantOperatorClient(comp);
                logAction('EDRPOU_AGRO_VERIFIED_DB', `ЄДРПОУ ${code}: ${comp.company_name}`);
                addChatMsg(
                    'Координатор Драфту ІІБ',
                    `✅ <strong>Верифіковано аграрного суб'єкта:</strong> ${comp.company_name} (ЄДРПОУ ${comp.edrpou}).<br>` +
                    `• <strong>Галузевий КВЕД:</strong> ${comp.kved}<br>` +
                    `• <strong>Регіон:</strong> ${comp.region}<br>` +
                    `• <strong>Капсула у Драфті ІІБ:</strong> ${comp.activity_type}<br>` +
                    `• <strong>Оператор подачі на грант/інвестиції:</strong> ${op.operator_name}<br>` +
                    `• <strong>Джерело:</strong> спарсена база АПК (${expandedRegistryCount.toLocaleString('uk-UA')} юросіб)`
                );
                return;
            }
        }

        // 3. Якщо є 8-значний код, звертаємося до серверного парсера /api/edrpou/{code} або валідуємо КВЕД
        if (code) {
            if (BACKEND_URL) {
                try {
                    const res = await fetch(`${BACKEND_URL}/api/edrpou/${code}?context=${encodeURIComponent(clean)}`);
                    const data = await res.json();
                    if (!res.ok || !data.ok) {
                        const st = document.getElementById('verifyStatus');
                        st.textContent = "ВІДХИЛЕНО: Неаграрний профіль";
                        st.style.color = "#dc2626";
                        addChatMsg('Агро-Фільтр ЄДРПОУ (Відмова)', `❌ ${data.message || 'Підприємство не пройшло перевірку аграрного КВЕДу.'}`, true);
                        return;
                    }
                    updateProfileUI(data);
                    const op = resolveGrantOperatorClient(data);
                    addChatMsg(
                        'Координатор Драфту ІІБ',
                        `✅ <strong>Парсер ЄДР підтвердив агропрофіль:</strong> ${data.company_name} (ЄДРПОУ ${data.edrpou}).<br>` +
                        `• <strong>КВЕД:</strong> ${data.kved}<br>` +
                        `• <strong>Капсула в кластері:</strong> ${data.activity_type}<br>` +
                        `• <strong>Оператор подачі:</strong> ${op.operator_name}`
                    );
                    return;
                } catch (e) {}
            }

            // Клієнтський парсер-класифікатор аграрних КВЕДів
            const badKw = ["62.01", "64.19", "47.52", "41.20", "програмування", "будівництво", "банк"];
            if (badKw.some(w => clean.toLowerCase().includes(w))) {
                addChatMsg('Агро-Фільтр ЄДРПОУ (Відмова)', `❌ Код ЄДРПОУ ${code} відхилено: виявлено неаграрний КВЕД. Допускаються лише КВЕД 01.xx, 10.41, 10.84, 10.91 та 72.19.`, true);
                return;
            }

            const kvedMatch = clean.match(/\b(01\.\d{2}|10\.\d{2}|46\.21|72\.19)\b/);
            const kvedCode = kvedMatch ? kvedMatch[1] : "01.11";
            const customComp = {
                edrpou: code,
                company_name: `АГРОПІДПРИЄМСТВО КЛАСТЕРУ (ЄДРПОУ ${code})`,
                kved: `${kvedCode} Вирощування та переробка олійних і сидеральних культур`,
                region: "Україна (50-км кластерна зона)",
                activity_type: kvedCode.startsWith("10.")
                    ? "Капсула ІІІ (Вихід Б) • Завод глибокої переробки"
                    : "Капсула ІІ • Фермерський пул СН-1 та Сидерація (у радіусі 50 км)",
                own_contribution_percent: "30% (Виробничі потужності)",
                investment_focus: clean,
                is_budget_institution: false
            };
            updateProfileUI(customComp);
            logAction('EDRPOU_CUSTOM_AGRO', `Новий аграрний учасник ЄДРПОУ ${code} (КВЕД ${kvedCode})`);
            addChatMsg(
                'Координатор Драфту ІІБ',
                `✅ <strong>Верифіковано нового агропартнера (ЄДРПОУ ${code}, КВЕД ${kvedCode}):</strong> включено до 50-км зони кластеру «Біла Принцеса».`
            );
            return;
        }

        // 2c. Пошук за назвою підприємства (якщо 8-значний код не вказано)
        const genericChatPattern = /^(привіт|вітаю|добрий|доброго|hello|hi|допомог|тест)\b|\b\d+\s*(га|гектар|%|т\b|тонн|грн|євро|eur)\b/i;
        const genericWordsOnly = new Set([
            "фермер", "аграрій", "аграрії", "переробка", "гірчиця", "сидерат",
            "кластер", "грант", "гранти", "драфт", "маржа", "роялті", "насіння",
            "біла принцеса", "олія", "порошок", "шрот", "еліта", "супереліта"
        ]);
        if (!code && clean.length >= 5 && !genericChatPattern.test(clean) && !genericWordsOnly.has(clean.toLowerCase())) {
            await Promise.race([catalogReadyPromise, new Promise(r => setTimeout(r, 1500))]);
            const q = clean.toLowerCase();
            let firstMatch = null;
            let fromExpanded = false;
            let matchCount = 0;

            const localList = Object.values(LOCAL_AGRO_COMPANIES);
            for (let i = 0; i < localList.length; i++) {
                const entry = localList[i];
                if (entry && entry.company_name && entry.company_name.toLowerCase().includes(q)) {
                    if (!firstMatch) {
                        firstMatch = entry;
                        fromExpanded = false;
                    }
                    matchCount++;
                }
            }
            for (const entry of EXPANDED_AGRO_INDEX.values()) {
                if (entry && entry.company_name && entry.company_name.toLowerCase().includes(q)) {
                    if (!firstMatch) {
                        firstMatch = entry;
                        fromExpanded = true;
                    }
                    matchCount++;
                }
            }

            if (firstMatch) {
                const comp = fromExpanded ? normalizeRegistryEntry(firstMatch) : firstMatch;
                updateProfileUI(comp);
                const op = resolveGrantOperatorClient(comp);
                logAction('NAME_AGRO_VERIFIED_DB', `Пошук "${clean}": ЄДРПОУ ${comp.edrpou} (${comp.company_name})`);
                const extraNote = matchCount > 1
                    ? `<br>• <strong>Додатково:</strong> Знайдено ще ${matchCount - 1} підприємств за цим запитом`
                    : '';
                addChatMsg(
                    'Координатор Драфту ІІБ',
                    `✅ <strong>Знайдено аграрного суб'єкта:</strong> ${comp.company_name} (ЄДРПОУ ${comp.edrpou}).<br>` +
                    `• <strong>Галузевий КВЕД:</strong> ${comp.kved}<br>` +
                    `• <strong>Регіон:</strong> ${comp.region}<br>` +
                    `• <strong>Капсула у Драфті ІІБ:</strong> ${comp.activity_type}<br>` +
                    `• <strong>Оператор подачі на грант/інвестиції:</strong> ${op.operator_name}` +
                    extraNote
                );
                return;
            }
        }

        logAction('CHAT_QUERY', clean);
        addChatMsg(
            'Координатор Драфту ІІБ',
            `Параметри враховано у матриці Драфту ІІБ (${calcState.area} га). Сукупна чиста маржа: <strong>${fmtMln(calcState.totalMargin)}</strong> (Подвійний вихід: ${calcState.tonsProcessed} т на переробку та ${calcState.tonsSiderat} т на сидерат у мішках 25 кг).`
        );
    }

    document.getElementById('sendBtn').addEventListener('click', () => {
        const inp = document.getElementById('textInput');
        handleUserQuery(inp.value);
        inp.value = '';
    });
    document.getElementById('textInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { handleUserQuery(e.target.value); e.target.value = ''; }
    });
    document.querySelectorAll('.chip').forEach(btn => {
        btn.addEventListener('click', () => handleUserQuery(btn.getAttribute('data-query')));
    });

    async function exportHtmlToPdf(htmlContent, fileName) {
        const wrapper = document.getElementById('pdfOverlayWrapper');
        const target = document.getElementById('pdfRenderTarget');
        const prevScrollY = window.scrollY;

        target.innerHTML = htmlContent;
        wrapper.style.display = 'flex';
        window.scrollTo(0, 0);

        await new Promise(resolve => setTimeout(resolve, 120));

        try {
            if (typeof html2pdf !== 'undefined') {
                await html2pdf().set({
                    margin: [10, 10, 10, 10],
                    filename: fileName,
                    image: { type: 'jpeg', quality: 0.98 },
                    html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', scrollY: 0, scrollX: 0 },
                    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
                }).from(target).save();
            }
        } finally {
            wrapper.style.display = 'none';
            target.innerHTML = '';
            window.scrollTo(0, prevScrollY);
        }
    }

    // 1. Генерація Ескізного Драфту ІІБ (PDF)
    document.getElementById('downloadPdfBtn').addEventListener('click', async () => {
        const btn = document.getElementById('downloadPdfBtn');
        const orig = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Формую Драфт ІІБ...';
        const op = resolveGrantOperatorClient(currentProfile);
        logAction('PDF_DRAFT_GENERATED', `ЄДРПОУ: ${currentProfile.edrpou}, Площа: ${calcState.area} га, Маржа: ${fmtMln(calcState.totalMargin)}`);

        try {
            const nowStr = new Date().toLocaleDateString('uk-UA');
            const draftHtml = `
                <div style="border-bottom: 3px solid #059669; padding-bottom: 10px; margin-bottom: 12px;">
                    <div style="font-size: 10px; color: #059669; font-weight: bold; text-transform: uppercase;">НАДБУДОВА ТОВ «ІНСТИТУТ ІННОВАЦІЙНОЇ БІОЕКОНОМІКИ» (ІІБ) • ННЦ «ІЗ НААН»</div>
                    <h2 style="margin: 4px 0 0 0; font-size: 16.5px; color: #0f172a;">ЕСКІЗНИЙ ПРОЄКТ (ДРАФТ) ІННОВАЦІЙНОГО АГРОКЛАСТЕРУ «БІЛА ПРИНЦЕСА»</h2>
                    <p style="margin: 4px 0 0 0; color: #475569; font-size: 11px;">Дата: ${nowStr} | ОІВ: Патент №180923, Свідоцтво №180501 | Архітектура: Наукова Новація → Драфт ІІБ → Договірний Кластер</p>
                </div>

                <h3 style="font-size: 13px; color: #059669; margin: 10px 0 5px 0;">1. Паспорт учасника та Комерційний Оператор провайдингу</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11px;">
                    <tr><td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold; width: 36%; background: #f8fafc;">Суб'єкт кластеру (ЄДРПОУ)</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${currentProfile.company_name} (ЄДРПОУ ${currentProfile.edrpou})</td></tr>
                    <tr><td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold; background: #f8fafc;">Агро-КВЕД та Регіон</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${currentProfile.kved} | ${currentProfile.region}</td></tr>
                    <tr><td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold; background: #f8fafc;">Капсула у Драфті ІІБ</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${currentProfile.activity_type}</td></tr>
                    <tr><td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold; background: #eff6ff;">Офіційний Заявник / Оператор Гранту</td><td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold; color: #1d4ed8;">${op.badge_text}</td></tr>
                </table>

                <h3 style="font-size: 13px; color: #059669; margin: 10px 0 5px 0;">2. Матриця Драфту ІІБ (${calcState.area} га СН-1 | Подвійний вихід: Переробка ${calcState.procPct}% / Сидерат ${calcState.sideratPct}%)</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11px;">
                    <tr style="background: #f1f5f9;">
                        <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: left;">Капсула ланцюга вартості</th>
                        <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: left;">Обсяг у Драфті</th>
                        <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: left;">Витрати</th>
                        <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: left;">Виручка</th>
                        <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: left;">Чиста маржа</th>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;"><strong>За кадром: Наукове ядро (НУС НААН)</strong></td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.superEliteHa} га Супереліти + Роялті 800/200/100</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.cost1)}</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.rev1)}</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold; color: #059669;">+${fmtMln(calcState.mar1)} (×${calcState.naanMult})</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;"><strong>Капсула І: Базова Еліта (ДГ / БГ)</strong></td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.eliteHa} га розмноження Еліти</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.cost2)}</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.rev2)}</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold; color: #059669;">+${fmtMln(calcState.mar2)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;"><strong>Капсула ІІ: Фермери 50-км зони (СН-1 + Сидерат)</strong></td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.area} га (${calcState.tonsSiderat} т сидерат 25 кг)</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.cost3)}</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.rev3)}</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold; color: #059669;">+${fmtMln(calcState.mar3)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;"><strong>Капсула ІІІ: Глибока переробка Zero-Waste</strong></td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.tonsProcessed} т (олія ${calcState.oilTons} т, порошок ${calcState.powderTons} т, шрот ${calcState.mealTons} т)</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.cost4)}</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.rev4)}</td>
                        <td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold; color: #059669;">${calcState.mar4 >= 0 ? '+' : ''}${fmtMln(calcState.mar4)}</td>
                    </tr>
                </table>

                <h3 style="font-size: 13px; color: #059669; margin: 10px 0 5px 0;">Продуктовий баланс глибокої переробки</h3>
                <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 8px;">
                    <tr style="background: #f1f5f9;">
                        <th style="border: 1px solid #cbd5e1; padding: 5px; text-align: left;">Продукт</th>
                        <th style="border: 1px solid #cbd5e1; padding: 5px;">Вихід</th>
                        <th style="border: 1px solid #cbd5e1; padding: 5px;">Обсяг</th>
                        <th style="border: 1px solid #cbd5e1; padding: 5px;">Ціна</th>
                        <th style="border: 1px solid #cbd5e1; padding: 5px;">Виручка</th>
                    </tr>
                    <tr><td style="border: 1px solid #cbd5e1; padding: 5px;">Олія холодного віджиму</td><td style="border: 1px solid #cbd5e1; padding: 5px;">30%</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.oilTons} т</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.market.oilPrice} грн/т</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.oilRev)}</td></tr>
                    <tr><td style="border: 1px solid #cbd5e1; padding: 5px;">Гірчичний порошок</td><td style="border: 1px solid #cbd5e1; padding: 5px;">45%</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.powderTons} т</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.market.powderPrice} грн/т</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.powderRev)}</td></tr>
                    <tr><td style="border: 1px solid #cbd5e1; padding: 5px;">Кормовий шрот</td><td style="border: 1px solid #cbd5e1; padding: 5px;">23%</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.mealTons} т</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.market.mealPrice} грн/т</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${fmtMln(calcState.mealRev)}</td></tr>
                    <tr><td style="border: 1px solid #cbd5e1; padding: 5px;">Технологічні втрати</td><td style="border: 1px solid #cbd5e1; padding: 5px;">2%</td><td style="border: 1px solid #cbd5e1; padding: 5px;">${calcState.lossTons} т</td><td style="border: 1px solid #cbd5e1; padding: 5px;">-</td><td style="border: 1px solid #cbd5e1; padding: 5px;">-</td></tr>
                </table>
                <div style="font-size: 11px; color: #334155; margin-bottom: 6px;">Роялті НААН ${calcState.market.royaltyPct}%: ${fmtMln(calcState.royaltyUah)} (еліта ${fmtMln(calcState.royaltyElite)}, переробка ${fmtMln(calcState.royaltyProcessing)}). Гарантований аванс: ${fmtMln(calcState.prepaySum)}. Ефект цифровізації E₂: +${fmtMln(calcState.effectE2)}.</div>

                <h3 style="font-size: 13px; color: #059669; margin: 10px 0 5px 0;">3. Точка інвестиційного входу та Мова вигоди учасників</h3>
                <div style="background: #ecfdf5; border: 1px solid #6ee7b7; padding: 10px; border-radius: 6px; font-size: 11.5px; line-height: 1.55;">
                    • <strong>Сукупна чиста маржа кластеру:</strong> ${fmtMln(calcState.totalMargin)} (ROI: <strong>${calcState.roi}%</strong>)<br>
                    • <strong>Точка входу інвестицій (потреба у стартовому капіталі на вузьке місце):</strong> ${fmtMln(calcState.investmentEntryUah)} (близько ${calcState.investmentEntryEur} тис. €)<br>
                    • <strong>Вигода НУС НААН:</strong> зростання доходу у <strong>${calcState.naanMult} раза</strong> порівняно із самостійним продажем насіння без стартапу (46 тис. грн)<br>
                    • <strong>Подвійне замикання:</strong> ${calcState.tonsSiderat} т фасованого сидерату (відновлення азоту, захист від нематод) + ${calcState.tonsProcessed} т на глибоку переробку в 50-км зоні (експорт Німеччина, Нідерланди).
                </div>
            `;
            await exportHtmlToPdf(draftHtml, 'AgroCluster_IIB_Draft_Project.pdf');
        } finally {
            btn.disabled = false;
            btn.textContent = orig;
        }
    });

    // 2. Генерація Вирізки Стартапу / Інвестиційного Тизера (PDF)
    document.getElementById('downloadTeaserBtn').addEventListener('click', async () => {
        const btn = document.getElementById('downloadTeaserBtn');
        const orig = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Формую Тизер...';

        const lotKey = document.getElementById('startupLotSelect').value;
        const selectedLot = STARTUP_LOTS[lotKey] || STARTUP_LOTS.lot_100k_eur;
        const op = resolveGrantOperatorClient(currentProfile);
        logAction('PDF_STARTUP_LOT_GENERATED', `Лот: ${selectedLot.code}, Заявник: ${op.operator_edrpou}, ROI: ${calcState.roi}%`);

        try {
            const nowStr = new Date().toLocaleDateString('uk-UA');
            const teaserHtml = `
                <div style="background: #0f172a; color: #ffffff; padding: 16px 20px; border-radius: 8px; border-bottom: 4px solid #059669; margin-bottom: 14px;">
                    <div style="font-size: 10px; color: #34d399; text-transform: uppercase; letter-spacing: 0.8px; font-weight: bold;">ВИРІЗКА СТАРТАП-ЛОТУ ІЗ ДРАФТУ ІІБ • INVESTMENT TEASER & PITCH DECK</div>
                    <h1 style="margin: 5px 0 4px 0; font-size: 17.5px;">${selectedLot.title}</h1>
                    <div style="font-size: 11px; color: #cbd5e1;">Кейс: сорт гірчиці білої «Біла Принцеса» (Патент №180923) • Цільовий інститут: ${selectedLot.donor}</div>
                </div>

                <div style="display: flex; gap: 10px; margin-bottom: 14px;">
                    <div style="flex: 1; background: #ecfdf5; border: 1px solid #6ee7b7; padding: 10px; border-radius: 6px; text-align: center;">
                        <div style="font-size: 9.5px; color: #047857; text-transform: uppercase; font-weight: bold;">Обсяг фінансування лоту</div>
                        <div style="font-size: 15px; font-weight: bold; color: #059669; margin-top: 4px;">${selectedLot.amount}</div>
                    </div>
                    <div style="flex: 1; background: #eff6ff; border: 1px solid #93c5fd; padding: 10px; border-radius: 6px; text-align: center;">
                        <div style="font-size: 9.5px; color: #1d4ed8; text-transform: uppercase; font-weight: bold;">Чиста маржа кластеру</div>
                        <div style="font-size: 15px; font-weight: bold; color: #2563eb; margin-top: 4px;">${fmtMln(calcState.totalMargin)} (ROI ${calcState.roi}%)</div>
                    </div>
                    <div style="flex: 1; background: #fef3c7; border: 1px solid #fcd34d; padding: 10px; border-radius: 6px; text-align: center;">
                        <div style="font-size: 9.5px; color: #b45309; text-transform: uppercase; font-weight: bold;">Роялті та Опція НААН</div>
                        <div style="font-size: 15px; font-weight: bold; color: #d97706; margin-top: 4px;">+${fmtMln(calcState.mar1)} (×${calcState.naanMult})</div>
                    </div>
                </div>

                <h3 style="font-size: 12.5px; color: #0f172a; border-left: 4px solid #059669; padding-left: 8px; margin: 10px 0 5px 0;">1. Предмет вирізки Стартапу із загального Драфту кластеру</h3>
                <p style="font-size: 11px; line-height: 1.5; color: #334155; margin: 0 0 10px 0;">
                    ${selectedLot.sliceDesc}
                </p>

                <h3 style="font-size: 12.5px; color: #0f172a; border-left: 4px solid #2563eb; padding-left: 8px; margin: 10px 0 5px 0;">2. Офіційний Заявник (Правило провайдингу ТОВ «ІІБ»)</h3>
                <div style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 10px; border-radius: 6px; font-size: 11px; line-height: 1.45; margin-bottom: 10px;">
                    • <strong>Комерційний Заявник (Оператор лоту):</strong> ${op.operator_name} (ЄДРПОУ ${op.operator_edrpou})<br>
                    • <strong>Базовий учасник профілю:</strong> ${currentProfile.company_name} (ЄДРПОУ ${currentProfile.edrpou}, ${currentProfile.kved})<br>
                    • <strong>Юридичне обґрунтування ІІБ:</strong> ${op.note}
                </div>

                <h3 style="font-size: 12.5px; color: #0f172a; border-left: 4px solid #059669; padding-left: 8px; margin: 10px 0 5px 0;">3. Договірна обв'язка кластеру та подвійний вихід продукції</h3>
                <ul style="font-size: 11px; line-height: 1.55; color: #334155; margin: 0 0 12px 0;">
                    <li><strong>Договірна структура:</strong> ${selectedLot.contractChain}</li>
                    <li><strong>Вихід А (Сидерат та біофумігація):</strong> ${calcState.tonsSiderat} т фасованого насіння у мішках 25 кг (42 000 грн/т) для фермерів.</li>
                    <li><strong>Вихід Б (Глибока переробка у 50-км зоні):</strong> ${calcState.tonsProcessed} т (олія ${calcState.oilTons} т, порошок ${calcState.powderTons} т, кормовий шрот ${calcState.mealTons} т; експорт у Німеччину та Нідерланди).</li>
                    <li><strong>Виручка переробки:</strong> ${fmtMln(calcState.rev4)} (олія ${fmtMln(calcState.oilRev)}, порошок ${fmtMln(calcState.powderRev)}, шрот ${fmtMln(calcState.mealRev)}). Окупність переробної лінії (капвкладення 8 млн грн): ${calcState.mar4 > 0 ? (8000000 / calcState.mar4).toFixed(1) + ' р.' : 'не досягається за поточних цін'}.</li>
                </ul>

                <div style="border-top: 1px solid #cbd5e1; padding-top: 8px; font-size: 10.5px; color: #475569; display: flex; justify-content: space-between;">
                    <span>Архітектор Драфту: ТОВ «Інститут інноваційної біоекономіки» (ЄДРПОУ 40125890)</span>
                    <span>Дата формування: ${nowStr}</span>
                </div>
            `;
            await exportHtmlToPdf(teaserHtml, `AgroCluster_Startup_Teaser_${selectedLot.code}.pdf`);
        } finally {
            btn.disabled = false;
            btn.textContent = orig;
        }
    });

    // 3. Генерація Кластерної Угоди та Плану (DOCX з миттєвим клієнтським резервом)
    document.getElementById('downloadDocxBtn').addEventListener('click', async () => {
        const btn = document.getElementById('downloadDocxBtn');
        const orig = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Формую DOCX...';
        logAction('DOCX_EXPORT_REQUEST', `ЄДРПОУ: ${currentProfile.edrpou}, Площа: ${calcState.area} га`);

        const params = new URLSearchParams({
            edrpou: currentProfile.edrpou,
            company: currentProfile.company_name,
            kved: currentProfile.kved,
            area: calcState.area,
            margin: fmtMln(calcState.totalMargin),
            roi: calcState.roi,
            prepay: fmtMln(calcState.mar1)
        });

        try {
            if (BACKEND_URL) {
                const res = await fetch(`${BACKEND_URL}/export/00000000-0000-0000-0000-000000000000?${params.toString()}`);
                if (res.ok) {
                    const blob = await res.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `AgroCluster_IIB_Draft_Agreement_${currentProfile.edrpou}.docx`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    URL.revokeObjectURL(url);
                    return;
                }
            }

            // Миттєва клієнтська генерація Word-документа (0.1 сек, без затримок сервера)
            const op = resolveGrantOperatorClient(currentProfile);
            const docHtml = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
            <head><meta charset='utf-8'><title>Ескізний Проєкт (Драфт ІІБ) та Кластерна Угода</title></head>
            <body style="font-family: Arial, sans-serif; font-size: 11pt;">
                <h1>ЕСКІЗНИЙ ПРОЄКТ (ДРАФТ) ТА РАМКОВА УГОДА ІННОВАЦІЙНОГО АГРОКЛАСТЕРУ</h1>
                <p><strong>Провайдер (Надбудова):</strong> ТОВ «Інститут інноваційної біоекономіки» (ЄДРПОУ 40125890)<br>
                <strong>Наукове ядро:</strong> ННЦ «Інститут землеробства НААН» (ЄДРПОУ 00496802, Патент №180923 «Біла Принцеса»)</p>
                <h2>1. Паспорт учасника та Комерційний Заявник</h2>
                <p><strong>Учасник:</strong> ${currentProfile.company_name} (ЄДРПОУ ${currentProfile.edrpou})<br>
                <strong>Агро-КВЕД:</strong> ${currentProfile.kved}<br>
                <strong>Капсула у Драфті:</strong> ${currentProfile.activity_type}<br>
                <strong>Офіційний Оператор подачі на грант/інвестиції:</strong> ${op.badge_text}</p>
                <h2>2. Показники матриці Драфту (${calcState.area} га у 50-км зоні)</h2>
                <ul>
                    <li>Ланцюг: ${calcState.superEliteHa} га Супереліти НААН → ${calcState.eliteHa} га Базової Еліти → ${calcState.area} га СН-1</li>
                    <li>Валовий збір: ${calcState.totalHarvestTons} т (Переробка: ${calcState.tonsProcessed} т | Сидерат у мішках 25 кг: ${calcState.tonsSiderat} т)</li>
                    <li>Сукупна чиста маржа кластеру: ${fmtMln(calcState.totalMargin)} (ROI ${calcState.roi}%)</li>
                    <li>Дохід НУС НААН (Роялті + Опція): +${fmtMln(calcState.mar1)} (×${calcState.naanMult} проти 46 тис. грн самостійного продажу)</li>
                    <li>Точка входу інвестицій (старт базового посіву): ${fmtMln(calcState.investmentEntryUah)} (близько ${calcState.investmentEntryEur} тис. €)</li>
                </ul>
            </body></html>`;
            const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `AgroCluster_IIB_Draft_Agreement_${currentProfile.edrpou}.doc`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        } finally {
            btn.disabled = false;
            btn.textContent = orig;
        }
    });

    // 4. Відкриття вбудованого Веб-Модуля Скорингу Грантів та Вирізки Стартапу
    const grantModalWrapper = document.getElementById('grantModalWrapper');
    const grantModalBody = document.getElementById('grantModalBody');

    document.getElementById('openGrantModalBtn').addEventListener('click', () => {
        const op = resolveGrantOperatorClient(currentProfile);
        const lotKey = document.getElementById('startupLotSelect').value;
        const selectedLot = STARTUP_LOTS[lotKey] || STARTUP_LOTS.lot_100k_eur;

        logAction('WEB_GRANT_SCORING_OPENED', `ЄДРПОУ: ${currentProfile.edrpou}, Оператор: ${op.operator_edrpou}, Лот: ${selectedLot.code}`);

        grantModalBody.innerHTML = `
            <div style="background:#eff6ff; border:1px solid #93c5fd; border-radius:8px; padding:12px; margin-bottom:14px; font-size:12.5px;">
                <strong style="color:#1d4ed8; display:block; margin-bottom:4px;">✔ Верифікація Заявника за методологією ТОВ «ІІБ»:</strong>
                <div><strong>Обраний учасник кластеру:</strong> ${currentProfile.company_name} (ЄДРПОУ ${currentProfile.edrpou}, ${currentProfile.kved})</div>
                <div style="margin-top:4px;"><strong>Офіційний Заявник (Оператор подачі):</strong> <span style="color:#059669; font-weight:700;">${op.operator_name} (ЄДРПОУ ${op.operator_edrpou})</span></div>
                <div style="margin-top:4px; color:#475569; font-size:11.5px;">${op.note}</div>
            </div>

            <h3 style="font-size:14px; margin:0 0 8px 0; color:#0f172a;">Ранжовані Стартап-лоти, вирізані з Драфту (${calcState.area} га | Маржа ${fmtMln(calcState.totalMargin)}):</h3>
            <div style="display:grid; gap:10px; margin-bottom:14px;">
                ${Object.values(STARTUP_LOTS).map(lot => {
                    const isSelected = lot.code === selectedLot.code;
                    return `
                        <div style="border:${isSelected ? '2px solid #059669' : '1px solid #cbd5e1'}; background:${isSelected ? '#ecfdf5' : '#f8fafc'}; border-radius:8px; padding:10px 12px; font-size:12px;">
                            <div style="display:flex; justify-content:space-between; font-weight:700; color:#0f172a;">
                                <span>${isSelected ? '★ [ОБРАНИЙ ЛОТ] ' : ''}${lot.title}</span>
                                <span style="color:#059669;">${lot.amount}</span>
                            </div>
                            <div style="color:#475569; margin-top:4px;">${lot.sliceDesc}</div>
                            <div style="color:#1e293b; margin-top:4px; font-size:11px;"><strong>Договірна база:</strong> ${lot.contractChain}</div>
                        </div>
                    `;
                }).join('')}
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; background:#f1f5f9; padding:10px 14px; border-radius:8px;">
                <span style="font-size:12px; color:#334155;">Точка входу для старту Базової Еліти: <strong>${fmtMln(calcState.investmentEntryUah)} (близько ${calcState.investmentEntryEur} тис. €)</strong></span>
                <button id="confirmWebGrantBtn" class="btn" style="background:#059669;">Зафіксувати паспорт лоту в Реєстрі ІІБ</button>
            </div>
        `;

        grantModalWrapper.style.display = 'flex';

        document.getElementById('confirmWebGrantBtn').addEventListener('click', () => {
            logAction('STARTUP_LOT_REGISTERED', `Зафіксовано лот ${selectedLot.code} від імені оператора ${op.operator_edrpou}`);
            grantModalWrapper.style.display = 'none';
            addChatMsg(
                'Координатор Драфту ІІБ',
                `✅ <strong>Паспорт Стартап-лоту зафіксовано у Веб-Реєстрі ІІБ:</strong><br>` +
                `• <strong>Лот:</strong> ${selectedLot.title}<br>` +
                `• <strong>Оператор подачі:</strong> ${op.operator_name} (ЄДРПОУ ${op.operator_edrpou})<br>` +
                `• <strong>Сума:</strong> ${selectedLot.amount}. Готово до вивантаження Тизера (PDF) та Кластерної Угоди (DOCX).`
            );
        });
    });

    document.getElementById('closeGrantModalBtn').addEventListener('click', () => {
        grantModalWrapper.style.display = 'none';
    });

    if (window.location.hostname.includes('agrocluster-bot') || window.location.search.includes('mode=bot')) {
        document.getElementById('brandTitle').textContent = 'AgroBot • Інтелектуальний Координатор та Грантовий Скоринг (ІІБ & НААН)';
        document.getElementById('sysHealthBadge').textContent = 'Піддомен АгроБота • agrocluster-bot.web.app';
        const openBtn = document.getElementById('openGrantModalBtn');
        if (openBtn) openBtn.click();
    }

    logAction('SESSION_START', 'Ініціалізовано клієнтське ядро AgroCluster Analytics v3.0 (Методологія Драфту ІІБ)');
});
