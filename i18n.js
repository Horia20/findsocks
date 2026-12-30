// FindSocks – toate traducerile. Cheia este textul românesc; valoarea: [engleză, ucraineană].
"use strict";

const LANGS = { ro: { name: "RO", locale: "ro-RO" }, en: { name: "EN", locale: "en-GB" }, uk: { name: "УК", locale: "uk-UA" } };
const TR = {
  // acasă
  "Găsește perechea": ["Find its match", "Знайди пару"],
  "Pozele rămân pe telefonul tău. Fără cont.": ["Photos stay on your phone. No account.", "Фото лишаються на твоєму телефоні. Без акаунта."],
  "🔬 Încearcă pe poze": ["🔬 Try it on photos", "🔬 Спробувати на фото"],
  "Mașina de spălat e suspectul principal. Noi strângem dovezi.": ["The washing machine is the prime suspect. We gather the evidence.", "Пральна машина – головна підозрювана. Ми збираємо докази."],
  "Undeva, în grămada aceea, cineva o așteaptă.": ["Somewhere in that pile, someone is waiting for it.", "Десь у тій купі на неї хтось чекає."],
  "Agenția matrimonială pentru șosete singure.": ["The dating agency for single socks.", "Шлюбна агенція для самотніх шкарпеток."],
  // împerechează tot
  "Împerechează tot": ["Pair them all", "Спарувати всі"], "🖼 Din galerie": ["🖼 From gallery", "🖼 З галереї"], "📸 Fă poza": ["📸 Take photo", "📸 Сфотографувати"], "📸 Altă poză": ["📸 New photo", "📸 Інше фото"],
  "Prinde toate șosetele în poză": ["Get all the socks in the photo", "Візьми всі шкарпетки в кадр"],
  "De sus, împrăștiate, pe o podea de altă culoare. Pot să se atingă, dar nu să se acopere.": ["From above, spread out, on a floor of another colour. They may touch, but not overlap.", "Згори, розкидані, на підлозі іншого кольору. Можуть торкатися, але не накривати одна одну."],
  "Hopa!": ["Oops!", "Ой!"], "Iau declarații de la fiecare șosetă…": ["Questioning every sock…", "Допитую кожну шкарпетку…"], "Durează o clipă.": ["This takes a moment.", "Це на мить."],
  "Nu văd destule șosete": ["I can't see enough socks", "Бачу замало шкарпеток"], "Pune-le pe o podea de altă culoare, puțin depărtate, și fă poza de sus.": ["Put them on a floor of another colour, slightly apart, and shoot from above.", "Поклади їх на підлогу іншого кольору, трохи окремо, і зніми згори."],
  "O pereche!": ["One pair!", "Одна пара!"], "Perechi: {0}": ["Pairs: {0}", "Пар: {0}"], "Nicio pereche. Ce tragedie!": ["Not a single pair. What a tragedy!", "Жодної пари. Яка трагедія!"], "Văduve: {0} 💔": ["Widows: {0} 💔", "Вдів: {0} 💔"],
  "Am văzut {0} șosete. Lipsește vreuna? Mut-o pe ceva de altă culoare.": ["Socks I can see: {0}. One missing? Move it onto another colour.", "Бачу шкарпеток: {0}. Якоїсь бракує? Поклади її на інший колір."],
  "Ia-le pe rând": ["One by one", "По черзі"], "Perechea {0} din {1}": ["Pair {0} of {1}", "Пара {0} з {1}"], "Toate": ["All", "Усі"], "Următoarea →": ["Next →", "Далі →"], "Gata!": ["Done!", "Готово!"],
  "Astea două sunt făcute una pentru alta.": ["These two are made for each other.", "Ці дві створені одна для одної."], "Simple și fără culoare: compară-le tu la lumină.": ["Plain and colourless: compare them yourself in good light.", "Прості й без кольору: порівняй їх на світлі."],
  "Mai e una care seamănă la fel de bine. Verifică-le.": ["Another one looks just as similar. Check them.", "Є ще одна така ж схожа. Перевір їх."],
  "Asta e văduvă 💔": ["This one's a widow 💔", "Це вдова 💔"], "Perechea ei nu e în poză. Mașina de spălat refuză să comenteze.": ["Its partner isn't in the photo. The washing machine declined to comment.", "Її пари немає на фото. Пральна машина відмовилася коментувати."],
  "Proba pe podea: perechi": ["Floor test: pairs", "Перевірка на підлозі: пари"],
  "Podele: {0}. Șosete văzute: {1} din {2}. Perechi corecte: {3} din {4}. Perechi greșite: {5}, din care spuse cu siguranță: {6}.": ["Floors: {0}. Socks seen: {1} of {2}. Right pairs: {3} of {4}. Wrong pairs: {5}, of which stated as sure: {6}.", "Підлог: {0}. Побачено шкарпеток: {1} з {2}. Правильних пар: {3} з {4}. Хибних пар: {5}, з них упевнено: {6}."],
  // ajutorul lui Claude
  "✨ Ajutor de la Claude": ["✨ Help from Claude", "✨ Допомога від Claude"],
  "Claude vede mai bine șosetele care se ating. Îl folosește doar „Împerechează tot”.": ["Claude is better at socks that touch. Only “Pair them all” uses it.", "Claude краще бачить шкарпетки, що торкаються. Його використовує лише «Спарувати всі»."],
  "Poza pleacă de pe telefon la Anthropic, firma care face Claude.": ["The photo leaves your phone and goes to Anthropic, the company behind Claude.", "Фото надсилається з телефону до Anthropic, компанії, що створює Claude."],
  "Fiecare poză costă cam 2 cenți de dolar, din contul cheii.": ["Each photo costs about 2 US cents, charged to the key's account.", "Кожне фото коштує близько 2 центів США з рахунку ключа."],
  "Cheia rămâne doar pe acest telefon.": ["The key stays on this phone only.", "Ключ лишається тільки на цьому телефоні."],
  "Cheia Claude": ["Claude key", "Ключ Claude"],
  "Pornește": ["Turn on", "Увімкнути"],
  "Oprește": ["Turn off", "Вимкнути"],
  "Nu acum": ["Not now", "Не зараз"],
  "Renunță": ["Cancel", "Скасувати"],
  "✨ Claude: pornit": ["✨ Claude: on", "✨ Claude: увімкнено"],
  "✨ Claude: oprit": ["✨ Claude: off", "✨ Claude: вимкнено"],
  "„Împerechează tot” trimite poza la Claude. Restul rămâne pe telefon.": ["“Pair them all” sends the photo to Claude. The rest stays on your phone.", "«Спарувати всі» надсилає фото до Claude. Решта лишається на телефоні."],
  "Cheia e salvată. Lipește alta doar dacă vrei s-o schimbi.": ["The key is saved. Paste another only to change it.", "Ключ збережено. Встав інший, лише якщо хочеш змінити."],
  "Cheia începe cu „sk-ant-”. Mai copiaz-o o dată, întreagă.": ["The key starts with “sk-ant-”. Copy it again, all of it.", "Ключ починається з «sk-ant-». Скопіюй його ще раз повністю."],
  "Verific cheia…": ["Checking the key…", "Перевіряю ключ…"],
  "Telefonul nu mă lasă să păstrez cheia. Ieși din modul privat.": ["Your phone won't let me keep the key. Leave private mode.", "Телефон не дає зберегти ключ. Вийди з приватного режиму."],
  "Claude nu recunoaște cheia. Mai copiaz-o o dată, întreagă.": ["Claude doesn't recognise the key. Copy it again, all of it.", "Claude не впізнає ключ. Скопіюй його ще раз повністю."],
  "Claude nu recunoaște cheia. Verific-o pe prima pagină.": ["Claude doesn't recognise the key. Check it on the first page.", "Claude не впізнає ключ. Перевір його на першій сторінці."],
  "Contul Claude nu mai are credit.": ["The Claude account is out of credit.", "На рахунку Claude закінчилися кошти."],
  "Claude a atins limita. Mai încearcă peste un minut.": ["Claude hit its limit. Try again in a minute.", "Claude досяг ліміту. Спробуй за хвилину."],
  "Claude e ocupat acum.": ["Claude is busy right now.", "Claude зараз зайнятий."],
  "Claude nu a răspuns la timp.": ["Claude didn't answer in time.", "Claude не відповів вчасно."],
  "Nu ajung la Claude. Verifică internetul.": ["Can't reach Claude. Check your internet.", "Не можу зв'язатися з Claude. Перевір інтернет."],
  "Claude nu a putut citi poza.": ["Claude couldn't read the photo.", "Claude не зміг прочитати фото."],
  "Am ghicit singur, fără Claude.": ["I guessed on my own, without Claude.", "Я вгадував сам, без Claude."],
  "Claude ia declarații de la fiecare șosetă…": ["Claude is questioning every sock…", "Claude допитує кожну шкарпетку…"],
  "Durează cam 10 secunde.": ["This takes about 10 seconds.", "Це триває близько 10 секунд."],
  "Claude a văzut {0} șosete. Atinge una ca să-i vezi perechea.": ["Socks Claude can see: {0}. Tap one to see its match.", "Claude бачить шкарпеток: {0}. Торкнись однієї, щоб побачити її пару."],
  // instalare
  "📲 Instalează pe telefon": ["📲 Install on your phone", "📲 Встановити на телефон"],
  "O deschizi ca pe orice aplicație și merge și fără internet. E gratuită.": ["Opens like any other app and works offline too. It's free.", "Відкривається як звичайний застосунок і працює без інтернету. Безкоштовно."],
  "De aici nu se poate instala. Deschide pagina în browserul telefonului:": ["It can't be installed from here. Open the page in your phone's browser:", "Звідси встановити не можна. Відкрий сторінку в браузері телефону:"],
  "Gata! Caută șoseta printre aplicațiile tale.": ["Done! Look for the sock among your apps.", "Готово! Шукай шкарпетку серед своїх застосунків."],
  "Apasă pe „…” sau „⋮”, sus sau jos pe ecran.": ["Tap “…” or “⋮”, at the top or bottom of the screen.", "Натисни «…» або «⋮» вгорі чи внизу екрана."],
  "Alege „Deschide în Safari”.": ["Choose “Open in Safari”.", "Вибери «Відкрити в Safari»."],
  "Alege „Deschide în Chrome”.": ["Choose “Open in Chrome”.", "Вибери «Відкрити в Chrome»."],
  "Apasă din nou „Instalează pe telefon”.": ["Tap “Install on your phone” again.", "Знову натисни «Встановити на телефон»."],
  "Apasă Partajează: pătratul cu săgeată în sus. Dacă nu îl vezi, caută-l sub „…”.": ["Tap Share: the square with an up arrow. If you can't see it, look under “…”.", "Натисни «Поділитися»: квадрат зі стрілкою вгору. Якщо не бачиш, шукай під «…»."],
  "Alege „Adaugă pe ecranul principal”.": ["Choose “Add to Home Screen”.", "Вибери «На початковий екран»."],
  "Apasă „Adaugă”.": ["Tap “Add”.", "Натисни «Додати»."],
  "Apasă „⋮”, sus în dreapta.": ["Tap “⋮” at the top right.", "Натисни «⋮» вгорі праворуч."],
  "Alege „Adaugă pe ecranul principal” sau „Instalează aplicația”.": ["Choose “Add to Home screen” or “Install app”.", "Вибери «Додати на головний екран» або «Встановити додаток»."],
  "Confirmă cu „Instalează”.": ["Confirm with “Install”.", "Підтверди: «Встановити»."],
  "Deschide linkul acesta pe telefon.": ["Open this link on your phone.", "Відкрий це посилання на телефоні."],
  "Instalează": ["Install", "Встановити"],
  "Am înțeles": ["Got it", "Зрозуміло"],
  "De verificat: {0}": ["To check: {0}", "Перевірити: {0}"],
  "Sunt pereche?": ["Are they a pair?", "Це пара?"],
  "Nu": ["No", "Ні"],
  "Da, pereche!": ["Yes, a pair!", "Так, пара!"],
  "La cele cu „?” nu sunt sigur. Ia-le pe rând și spune-mi tu.": ["I'm not sure about the ones with “?”. Go one by one and tell me.", "Щодо тих, що з «?», я не впевнений. Переглянь їх по черзі й скажи мені."],
  "La cele cu „?” doar bănuiesc. Cu Claude pornit, pe prima pagină, nimeresc mai bine.": ["The ones with “?” are only guesses. I do better with Claude turned on, on the first page.", "Ті, що з «?», лише здогади. З Claude, увімкненим на першій сторінці, виходить краще."],
  // butoanele camerei
  "Înapoi": ["Back", "Назад"], "Sunet": ["Sound", "Звук"], "Micșorează": ["Zoom out", "Зменшити"], "Mărește": ["Zoom in", "Збільшити"], "Lanternă": ["Torch", "Ліхтарик"], "Pauză": ["Pause", "Пауза"],
  // camera
  "Pornesc camera…": ["Starting the camera…", "Вмикаю камеру…"],
  "Camera face nazuri": ["The camera is being difficult", "Камера вередує"],
  "Camera nu poate porni aici. Deschide pagina în Safari sau Chrome, nu din alt program.": ["The camera can't start here. Open the page in Safari or Chrome, not inside another app.", "Тут камера не працює. Відкрий сторінку в Safari або Chrome, а не в іншій програмі."],
  "Nu am voie la cameră. Pe iPhone: Setări → Safari → Cameră → Permite, apoi redeschide.": ["I'm not allowed to use the camera. On iPhone: Settings → Safari → Camera → Allow, then reopen.", "Немає доступу до камери. На iPhone: Параметри → Safari → Камера → Дозволити, потім відкрий знову."],
  "Nu am voie la cameră. Dă-mi voie din setările telefonului, promit că mă uit doar la șosete.": ["I'm not allowed to use the camera. Allow it in your phone settings; I promise to look only at socks.", "Немає доступу до камери. Дозволь у налаштуваннях телефону, обіцяю дивитися лише на шкарпетки."],
  "Nu găsesc nicio cameră aici. Poți încerca pe poze.": ["I can't find a camera here. You can try it on photos.", "Не бачу тут камери. Можна спробувати на фото."],
  "Camera nu pornește. Închide alte aplicații care o folosesc și mai încearcă.": ["The camera won't start. Close other apps using it and try again.", "Камера не вмикається. Закрий інші програми, що її використовують, і спробуй ще раз."],
  "Pe poze": ["Use photos", "На фото"], "Mai încearcă": ["Try again", "Ще раз"],
  // 1. învață
  "Pune o șosetă în cadru": ["Put one sock in the frame", "Поклади шкарпетку в рамку"],
  "Întinsă, pe ceva de altă culoare. Să ocupe cât mai mult din cadru.": ["Laid flat, on something of another colour. Let it fill most of the frame.", "Рівно, на чомусь іншого кольору. Хай займає більшість рамки."],
  "📸 Ține-o minte": ["📸 Remember it", "📸 Запам'ятай її"],
  "Camera încă se trezește": ["The camera is still waking up", "Камера ще прокидається"], "Mai încearcă o dată într-o secundă.": ["Try again in a second.", "Спробуй ще раз за секунду."],
  "Văd mai multe șosete": ["I see several socks", "Бачу кілька шкарпеток"], "Arată-mi doar una, de aproape.": ["Show me just one, up close.", "Покажи лише одну, зблизька."],
  "Vino mai aproape": ["Come closer", "Підійди ближче"], "Șoseta trebuie să umple cadrul. Dacă îl umple deja, pune-o pe ceva de altă culoare.": ["The sock should fill the frame. If it already does, put it on something of another colour.", "Шкарпетка має заповнити рамку. Якщо вже заповнює, поклади її на щось іншого кольору."],
  "Nu văd nicio șosetă": ["I can't see a sock", "Не бачу шкарпетки"], "Mai adu-o puțin în cadru și încearcă iar.": ["Move it further into the frame and try again.", "Посунь її в рамку і спробуй ще раз."],
  // 2. confirmă
  "📸 Mai fac o poză": ["📸 Retake", "📸 Перезняти"], "🔎 Caută perechea": ["🔎 Find the match", "🔎 Шукати пару"], "Merge și așa": ["Good enough", "І так піде"],
  "Nu văd unde se termină șoseta": ["I can't tell where the sock ends", "Не бачу, де закінчується шкарпетка"],
  "Pune-o pe ceva de altă culoare, ca să o învăț bine.": ["Put it on something of another colour so I can learn it properly.", "Поклади її на щось іншого кольору, щоб я добре її запам'ятав."],
  "Ți-o prezint pe {0}": ["Meet {0}", "Знайомся: {0}"],
  "E simplă și fără culoare, deci va fi greu: îți arăt variante, nu certitudini.": ["It's plain and colourless, so this will be hard: I'll show options, not certainties.", "Вона проста й без кольору, тож буде важко: покажу варіанти, а не певність."],
  "Se vede bine toată șoseta? Pune-o deoparte, ca să nu o găsesc tot pe ea.": ["Is the whole sock visible? Set it aside so I don't find the same one again.", "Видно всю шкарпетку? Відклади її, щоб я не знайшов її ж."],
  "Dungulescu": ["Stripy McStripe", "Смугаренко"], "Zebra de Serviciu": ["Zebra on Duty", "Чергова Зебра"], "Marinarul Pierdut": ["The Lost Sailor", "Загублений Морячок"],
  "Domnișoara Model": ["Miss Pattern", "Панна Візерунок"], "Artista": ["The Artist", "Мисткиня"], "Fantezista": ["Fancy Foot", "Вигадниця"],
  "Bicolora": ["Two-Tone", "Двоколірка"], "Vârf-de-Fală": ["Proud Toe", "Гордий Носок"],
  "Simpluța": ["Plain Jane", "Простачка"], "Modesta": ["Modesty", "Скромниця"], "Clasica": ["The Classic", "Класика"],
  "Umbra Nopții": ["Night Shadow", "Тінь Ночі"], "Agentul Negru": ["Agent Black", "Чорний Агент"], "Fulgușor": ["Snowflake", "Сніжинка"], "Albă-ca-Rufa": ["Snow Whitewash", "Білосніжка з Прання"],
  "Norișor": ["Little Cloud", "Хмаринка"], "Șoricel": ["Mousey", "Мишка"],
  // 3. caută
  "Altă șosetă": ["Another sock", "Інша шкарпетка"], "Asta e!": ["That's it!", "Це вона!"],
  "Ține telefonul la două palme deasupra șosetelor.": ["Hold the phone about 40 cm above the socks.", "Тримай телефон приблизно за 40 см над шкарпетками."],
  "Plimbă încet telefonul peste grămadă…": ["Slowly move the phone over the pile…", "Повільно води телефоном над купою…"],
  "Caut… cineva de aici minte.": ["Searching… someone here is lying.", "Шукаю… хтось тут бреше."],
  "Verific alibiul fiecărei șosete…": ["Checking every sock's alibi…", "Перевіряю алібі кожної шкарпетки…"],
  "Mașina de spălat neagă tot.": ["The washing machine denies everything.", "Пральна машина все заперечує."],
  "Răbdare, dragostea cere timp.": ["Patience, love takes time.", "Терпіння, кохання потребує часу."],
  "Prea aproape!": ["Too close!", "Заблизько!"], "Ridică puțin telefonul, ca să văd șosete, nu ață.": ["Lift the phone a little so I see socks, not threads.", "Підніми трохи телефон, щоб я бачив шкарпетки, а не нитки."],
  "Stai așa! Cred că ea e…": ["Hold it! I think that's the one…", "Стій! Здається, це вона…"], "Ține telefonul nemișcat o clipă.": ["Keep the phone still for a moment.", "Потримай телефон нерухомо."],
  "Hmm, seamănă. Dar și celelalte seamănă…": ["Hmm, it looks alike. But so do the others…", "Хм, схожа. Але й інші схожі…"],
  "Poate… apropie-te puțin": ["Maybe… get a bit closer", "Можливо… підійди ближче"], "Dacă tu ești sigur, apasă „Asta e!”.": ["If you're sure, tap “That's it!”.", "Якщо впізнаєш її, натисни «Це вона!»."],
  "A fugit într-acolo!": ["It ran that way!", "Вона втекла туди!"], "Mută telefonul după săgeată.": ["Move the phone along the arrow.", "Веди телефон за стрілкою."],
  // 4. găsită
  "Niciuna": ["None of them", "Жодна"], "Am găsit-o!": ["Found it!", "Знайшлася!"],
  "Nu e ea": ["Not that one", "Не вона"], "🧦 Încă o șosetă": ["🧦 Another sock", "🧦 Ще одна"],
  "Reuniți după atâtea spălări!": ["Reunited after all those washes!", "Знову разом після стількох прань!"], "Se cunosc de la fabrică!": ["They've known each other since the factory!", "Вони знайомі ще з фабрики!"],
  "Pot să vă declar pereche!": ["I now pronounce you a pair!", "Оголошую вас парою!"],
  "Dosar închis. Mașina de spălat e liberă… deocamdată.": ["Case closed. The washing machine walks free… for now.", "Справу закрито. Пральна машина на волі… поки що."],
  "Nunta e în sertar, la ora opt!": ["The wedding is in the drawer, at eight!", "Весілля в шухляді, о восьмій!"], "Știam eu că nu a plecat de tot!": ["I knew it hadn't left for good!", "Я знав, що вона не пішла назавжди!"],
  "Toate sunt negre, dragostea e oarbă. Uite cele mai bune variante:": ["They're all black, love is blind. Here are the best options:", "Усі чорні, кохання сліпе. Ось найкращі варіанти:"],
  "Alb pe alb… nici mama lor nu le deosebește. Uite cele mai bune variante:": ["White on white… not even their mother can tell. Here are the best options:", "Біле на білому… і рідна мама не розрізнить. Ось найкращі варіанти:"],
  "Cincizeci de nuanțe de gri. Uite cele mai bune variante:": ["So many shades of grey. Here are the best options:", "Стільки відтінків сірого. Ось найкращі варіанти:"],
  "Seamănă, dar nu bag mâna în foc.": ["It looks alike, but I wouldn't swear to it.", "Схожа, але руку на відсіч не дам."],
  "Pune-le una lângă alta la lumină și hotărăște tu.": ["Put them side by side in good light and decide.", "Поклади їх поруч на світлі й виріши."],
  "Am văzut două la fel de potrivite. Verifică-le pe amândouă.": ["I saw two equally good matches. Check them both.", "Я бачив дві однаково схожі. Перевір обидві."],
  "Verifică și tu, eu sunt doar un telefon.": ["Double-check, I'm only a phone.", "Перевір і ти, я лише телефон."],
  // pagina de probe
  "← Înapoi la aplicație": ["← Back to the app", "← Назад до застосунку"], "Alege poze din galerie. Nu pleacă de pe telefon.": ["Pick photos from your gallery. They never leave your phone.", "Вибери фото з галереї. Вони не залишають телефон."],
  "1. Poza cu o șosetă": ["1. Photo of one sock", "1. Фото однієї шкарпетки"], "2. Poza cu grămada": ["2. Photo of the pile", "2. Фото купи"],
  "Nu ai poze la îndemână?": ["No photos at hand?", "Немає фото під рукою?"], "Alege o șosetă desenată:": ["Pick a drawn sock:", "Вибери намальовану шкарпетку:"],
  "Proba automată": ["Automatic test", "Автоматична перевірка"], "Desenează grămezi de șosete și numără de câte ori aplicația nimerește. Durează cam un minut.": ["Draws piles of socks and counts how often the app gets it right. Takes about a minute.", "Малює купи шкарпеток і рахує, як часто застосунок вгадує. Триває близько хвилини."],
  "Pornește proba": ["Start the test", "Почати перевірку"], "Cu dungi": ["Striped", "Смугаста"], "Cu model": ["Patterned", "З візерунком"], "Bucăți de culori": ["Blocks of colour", "Шматки кольору"], "Simplă, colorată": ["Plain, coloured", "Проста, кольорова"],
  "Nu văd unde se termină șoseta. Am luat mijlocul pozei.": ["I can't tell where the sock ends. I used the middle of the photo.", "Не бачу, де закінчується шкарпетка. Узяв середину фото."],
  "Simplă, neagră/albă/gri: va fi greu.": ["Plain black/white/grey: this will be hard.", "Проста чорна/біла/сіра: буде важко."], "Alege și poza cu o șosetă.": ["Pick the photo of one sock too.", "Вибери ще й фото однієї шкарпетки."],
  "Nu o văd aici.": ["I don't see it here.", "Не бачу її тут."], "Poate… dar nu sunt sigur.": ["Maybe… but I'm not sure.", "Можливо… але я не певен."],
  "Seamănă mai multe. Uite variantele, hotărăște tu.": ["Hard to tell apart. Here are the options, you decide.", "Важко розрізнити. Ось варіанти, вирішуй ти."], "Cred că asta e!": ["I think that's the one!", "Здається, це вона!"],
  "(Culoarea umple poza: e fundalul sau e prea aproape.)": ["(The colour fills the photo: it's the background, or too close.)", "(Колір заповнює фото: це тло або занадто близько.)"],
  "Nu pot citi poza. Încearcă una JPG sau PNG.": ["I can't read this photo. Try a JPG or PNG.", "Не можу прочитати фото. Спробуй JPG або PNG."],
  "Șoseta": ["Sock", "Шкарпетка"], "Arătată prima": ["Shown first", "Показана першою"], "Sigur și corect": ["Sure and right", "Певен і правильно"], "Sigur, dar greșit": ["Sure but wrong", "Певен, але хибно"],
  "Pe jumătate acoperită": ["Half covered", "Наполовину прикрита"], "Alarmă falsă fără pereche": ["False alarm, no match there", "Хибна тривога без пари"],
  "Gata. La șosetele negre, albe și gri aplicația nu spune niciodată „sigur”: arată doar variante.": ["Done. For black, white and grey socks the app never says “sure”: it only shows options.", "Готово. Для чорних, білих і сірих шкарпеток застосунок ніколи не каже «певен», а лише показує варіанти."],
  "roșie simplă": ["plain red", "проста червона"], "bleumarin simplă": ["plain navy", "проста темно-синя"], "verde simplă": ["plain green", "проста зелена"], "roz simplă": ["plain pink", "проста рожева"], "albastru deschis": ["light blue", "блакитна"],
  "roșu cu dungi albe": ["red with white stripes", "червона в білу смужку"], "bleumarin cu dungi albe": ["navy with white stripes", "темно-синя в білу смужку"], "negru cu dungi galbene": ["black with yellow stripes", "чорна в жовту смужку"], "gri cu dungi subțiri roz": ["grey with thin pink stripes", "сіра в тонку рожеву смужку"],
  "albastru cu buline": ["blue with dots", "синя в горошок"], "roșu cu buline": ["red with dots", "червона в горошок"], "romburi verde-crem": ["green and cream diamonds", "зелено-кремові ромби"], "gri cu vârf roșu": ["grey with red toe", "сіра з червоним носком"],
  "neagră simplă": ["plain black", "проста чорна"], "albă simplă": ["plain white", "проста біла"], "gri simplă": ["plain grey", "проста сіра"],
};

let LANG = (() => {
  try { const s = localStorage.getItem("fs_lang"); if (LANGS[s]) return s; } catch (_) { /* */ }
  const l = (navigator.language || "ro").toLowerCase().slice(0, 2);
  return LANGS[l] ? l : l === "mo" ? "ro" : "en";
})();

function t(key, ...args) {
  const x = TR[key], s = LANG === "ro" || !x ? key : x[LANG === "en" ? 0 : 1];
  return s.replace(/\{(\d)\}/g, (_, i) => args[i]);
}
function translatePage() {
  document.documentElement.lang = LANG;
  document.querySelectorAll("[data-t]").forEach((e) => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll("[data-label]").forEach((e) => { e.setAttribute("aria-label", t(e.dataset.label)); });
}
function langButtons(host, after) {
  const draw = () => host.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.l === LANG));
  host.replaceChildren(...Object.entries(LANGS).map(([l, x]) => {
    const b = document.createElement("button"); b.dataset.l = l; b.textContent = x.name;
    b.onclick = () => { LANG = l; try { localStorage.setItem("fs_lang", l); } catch (_) { /* */ } draw(); translatePage(); after(); };
    return b;
  }));
  draw(); translatePage();
}
