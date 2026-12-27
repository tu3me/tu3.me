/**
 * The ready-made set the catalogue gives a pair of languages, and the words the
 * piggy bank offers after it (see calendar.js).
 *
 * Composed rather than written out. A file holding a set for every ordered pair of
 * the languages offered would be 2,352 sets and 235,200 cards: not a file anybody
 * could write, and not one a popup could load. One column of 100 entries per language
 * gives the same pairs for 100 × N entries, because a pair is two columns read side by
 * side.
 *
 * So what is kept here is a table and not a catalogue: a hundred things, named once in
 * each language. Forty-nine columns is 4,900 entries and 2,352 pairs, and each language
 * added is one more column — 100 entries for 96 more pairs.
 *
 * Which forty-nine: the ones the extension itself is translated into, which is
 * what `_locales` holds. Those are the languages the app can be read in, so they
 * are the languages somebody is likely to be reading a translation in. Regional
 * pairs there are one column here — es and es_419, the two Portuguese, the two
 * Chinese — written in the more widely used of the two, which for Portuguese is
 * the Brazilian wording and for Chinese is simplified characters. A traveller
 * reading the other variant will be understood.
 *
 * The rows are the same hundred in every column, in the same order, and that is what
 * makes a pair possible: row three is "excuse me" whichever two columns are being
 * read.
 */
function vocab() {
    /*
     * A hundred rows since 27 December 2026 (the owner): the first twenty are the set a
     * pair is given (STARTER), and the eighty after them the words the piggy bank offers,
     * three at a time and in their order here (see vocab.reserve). Before that the bank
     * was filled by hand for each player, on the server -- a source a new player did not
     * have. The ninety rows added were shuffled once, the same way in every column (a
     * row is one thing in all of them), so that neither the set nor the bank comes in
     * groups of a kind -- the owner: prepared in a random order, not by topic. The first
     * ten kept their places.
     *
     * Until then one set of ten, the owner's call, 5 November 2026. It was three, in one run of
     * thirty rows: what is said on arrival, what gets you across a city, and ten pairs
     * of words past the travelling. The rows nobody is handed any more have left the
     * table. A set holds its own words, so the sets already built from them in
     * somebody's database have no need of it.
     *
     * Ten and no fewer, because a session of snake is ten words at the most and deals a
     * heart after every one but the last, and nine hearts are what fill its goblet --
     * see GOBLET_HEARTS in snake.js. With eight, the goblet could not be won on the
     * first set there is.
     *
     * "Hello" and "thank you" come first, and took the place of "street" and "key".
     * "Excuse me", "how much is it" and "goodbye" took the place of the three ways to
     * walk, "to the left", "to the right" and "straight ahead" (the owner, 6 November
     * 2026).
     *
     * "Excuse me" is the one that gets somebody's attention, and not the apology, where
     * a language tells the two apart: Korean 저기요, Chinese 打扰一下, Arabic لو سمحت.
     * "Goodbye" is what people say on leaving, which is not always the dictionary's
     * word: Hindi अलविदा and Brazilian adeus are for parting for good.
     *
     * Many of the ten are two or three words rather than one. "How much is it" is what
     * a traveller actually needs, and it is not a word; a table of bare nouns teaches
     * somebody to name things they cannot ask for.
     */

    /*
     * The table. Every column is the same hundred rows in the same order, the first
     * ten of them:
     *
     *     hello thank-you excuse-me how-much-is-it goodbye
     *     open closed entrance exit the-bill
     *
     * and the rest, in English, in the en column. "Table", "train", "water", "help",
     * "salt", "egg", "hand", "wind", "bed", "man", "school", "week" and "no" were
     * left out of them, and "moon" too: each made a card with the same word on both
     * sides for English and a big language (French table and train, Dutch water and
     * help, Spanish no, Norwegian egg...), or one word for two rows of a column, as
     * the Czech month and moon. A word that two rows of a column share all the same
     * (Korean 눈, eye and snow; Romanian mare, sea and big) is offered once: the
     * bank passes over a word the player has already.
     *
     * Chosen so that the two sides of a card differ. A set of travel nouns walks
     * straight into the international ones, and "passport → passport" is a card
     * that teaches nothing and reads as a bug: a first pass of this table had
     * passport, hotel, menu, pharmacy, police, hospital, ticket and airport in
     * it, and those eight rows alone put 182 identical cards into the catalogue.
     *
     * What is left are the sibling languages: Czech and Slovak, Danish and
     * Norwegian, Indonesian and Malay, Spanish and Catalan. Those two columns
     * agree on a word because the languages do, and no choice of travel
     * vocabulary changes that. Only a word nobody packs would avoid it.
     *
     * German keeps its capitals and nothing else takes one. A noun is capitalised
     * in German wherever it stands, and the other forty-eight capitalise none of
     * these — squaring them up would put a spelling mistake on nearly every card.
     * The rows that are phrases rather than nouns stay lower case in German too.
     *
     * The columns are in tag order rather than in any order of importance: a
     * table where one language comes first is a table somebody has to justify,
     * and this one is only ever read by its keys.
     */
    const WORDS = {
        am: [
            'ሰላም', 'አመሰግናለሁ', 'ይቅርታ', 'ስንት ነው', 'ደህና ሁኑ', 'ክፍት', 'ዝግ', 'መግቢያ', 'መውጫ', 'ሂሳብ',
            'ደህና እደሩ', 'ዳቦ', 'አልገባኝም', 'እንደምን አደሩ', 'እባክዎ', 'የት ነው', 'አዎ', 'እንደምን ኖት', 'ነገ እንገናኝ', 'ምናልባት',
            'ጠዋት', 'እናት', 'ራስ', 'ትልቅ', 'ዛፍ', 'ዝናብ', 'መስኮት', 'ልብ', 'ወንድ ልጅ', 'ድመት',
            'ሾርባ', 'ወተት', 'ተራራ', 'ኮከብ', 'ሴት ልጅ', 'አይብ', 'ትንሽ', 'ምሽት', 'መጥፎ', 'ውሻ',
            'በር', 'ወፍ', 'ማየት', 'ድልድይ', 'መጽሐፍ', 'ማንበብ', 'መሄድ', 'ጓደኛ', 'ስጋ', 'መናገር',
            'ቀዝቃዛ', 'ፀሐይ', 'ሰማያዊ', 'ዓሣ', 'ኩባያ', 'ዓመት', 'ፖም', 'መንገድ', 'ጥርስ', 'ስኳር',
            'መብላት', 'ሱቅ', 'አዲስ', 'ወንድም', 'ቢጫ', 'እግር', 'ክፍል', 'ጥሩ', 'አበባ', 'አረንጓዴ',
            'አሮጌ', 'መርከብ', 'ደመና', 'ልጅ', 'ሰማይ', 'ቀይ', 'ወጥ ቤት', 'አፍ', 'ሩዝ', 'መጻፍ',
            'ባሕር', 'መተኛት', 'ፈረስ', 'ወንበር', 'ሙቅ', 'ቤት', 'ወንዝ', 'ጥቁር', 'ነጭ', 'ዓይን',
            'መኪና', 'በረዶ', 'አባት', 'ቁልፍ', 'ገበያ', 'መጠጣት', 'ሌሊት', 'ገንዘብ', 'እህት', 'ወር'
        ],
        ar: [
            'مرحبا', 'شكرا', 'لو سمحت', 'بكم هذا', 'مع السلامة', 'مفتوح', 'مغلق', 'مدخل', 'مخرج', 'الحساب',
            'ليلة سعيدة', 'خبز', 'لا أفهم', 'صباح الخير', 'من فضلك', 'أين هو', 'نعم', 'كيف حالك', 'أراك غدا', 'ربما',
            'صباح', 'أم', 'رأس', 'كبير', 'شجرة', 'مطر', 'نافذة', 'قلب', 'ولد', 'قطة',
            'حساء', 'حليب', 'جبل', 'نجمة', 'بنت', 'جبن', 'صغير', 'مساء', 'سيئ', 'كلب',
            'باب', 'طائر', 'يرى', 'جسر', 'كتاب', 'يقرأ', 'يذهب', 'صديق', 'لحم', 'يتكلم',
            'بارد', 'شمس', 'أزرق', 'سمك', 'كوب', 'سنة', 'تفاحة', 'شارع', 'سن', 'سكر',
            'يأكل', 'متجر', 'جديد', 'أخ', 'أصفر', 'ساق', 'غرفة', 'جيد', 'زهرة', 'أخضر',
            'قديم', 'سفينة', 'سحابة', 'طفل', 'سماء', 'أحمر', 'مطبخ', 'فم', 'أرز', 'يكتب',
            'بحر', 'ينام', 'حصان', 'كرسي', 'حار', 'بيت', 'نهر', 'أسود', 'أبيض', 'عين',
            'سيارة', 'ثلج', 'أب', 'مفتاح', 'سوق', 'يشرب', 'ليل', 'مال', 'أخت', 'شهر'
        ],
        bg: [
            'здравейте', 'благодаря', 'извинете', 'колко струва', 'довиждане', 'отворено', 'затворено', 'вход', 'изход', 'сметката',
            'лека нощ', 'хляб', 'не разбирам', 'добро утро', 'моля', 'къде е', 'да', 'как си', 'до утре', 'може би',
            'сутрин', 'майка', 'глава', 'голям', 'дърво', 'дъжд', 'прозорец', 'сърце', 'момче', 'котка',
            'супа', 'мляко', 'планина', 'звезда', 'момиче', 'сирене', 'малък', 'вечер', 'лош', 'куче',
            'врата', 'птица', 'виждам', 'мост', 'книга', 'чета', 'отивам', 'приятел', 'месо', 'говоря',
            'студен', 'слънце', 'син', 'риба', 'чаша', 'година', 'ябълка', 'улица', 'зъб', 'захар',
            'ям', 'магазин', 'нов', 'брат', 'жълт', 'крак', 'стая', 'добър', 'цвете', 'зелен',
            'стар', 'кораб', 'облак', 'дете', 'небе', 'червен', 'кухня', 'уста', 'ориз', 'пиша',
            'море', 'спя', 'кон', 'стол', 'горещ', 'къща', 'река', 'черен', 'бял', 'око',
            'кола', 'сняг', 'баща', 'ключ', 'пазар', 'пия', 'нощ', 'пари', 'сестра', 'месец'
        ],
        bn: [
            'নমস্কার', 'ধন্যবাদ', 'মাফ করবেন', 'কত দাম', 'বিদায়', 'খোলা', 'বন্ধ', 'প্রবেশপথ', 'প্রস্থান', 'বিল',
            'শুভ রাত্রি', 'রুটি', 'আমি বুঝতে পারছি না', 'সুপ্রভাত', 'দয়া করে', 'এটা কোথায়', 'হ্যাঁ', 'আপনি কেমন আছেন', 'কাল দেখা হবে', 'হয়তো',
            'সকাল', 'মা', 'মাথা', 'বড়', 'গাছ', 'বৃষ্টি', 'জানালা', 'হৃদয়', 'ছেলে', 'বিড়াল',
            'স্যুপ', 'দুধ', 'পাহাড়', 'তারা', 'মেয়ে', 'পনির', 'ছোট', 'সন্ধ্যা', 'খারাপ', 'কুকুর',
            'দরজা', 'পাখি', 'দেখা', 'সেতু', 'বই', 'পড়া', 'যাওয়া', 'বন্ধু', 'মাংস', 'কথা বলা',
            'ঠান্ডা', 'সূর্য', 'নীল', 'মাছ', 'কাপ', 'বছর', 'আপেল', 'রাস্তা', 'দাঁত', 'চিনি',
            'খাওয়া', 'দোকান', 'নতুন', 'ভাই', 'হলুদ', 'পা', 'ঘর', 'ভালো', 'ফুল', 'সবুজ',
            'পুরনো', 'জাহাজ', 'মেঘ', 'শিশু', 'আকাশ', 'লাল', 'রান্নাঘর', 'মুখ', 'ভাত', 'লেখা',
            'সমুদ্র', 'ঘুমানো', 'ঘোড়া', 'চেয়ার', 'গরম', 'বাড়ি', 'নদী', 'কালো', 'সাদা', 'চোখ',
            'গাড়ি', 'তুষার', 'বাবা', 'চাবি', 'বাজার', 'পান করা', 'রাত', 'টাকা', 'বোন', 'মাস'
        ],
        ca: [
            'hola', 'gràcies', 'perdoni', 'quant costa', 'adéu', 'obert', 'tancat', 'entrada', 'sortida', 'el compte',
            'bona nit', 'pa', 'no ho entenc', 'bon dia', 'si us plau', 'on és', 'sí', 'com estàs', 'fins demà', 'potser',
            'matí', 'mare', 'cap', 'gran', 'arbre', 'pluja', 'finestra', 'cor', 'noi', 'gat',
            'sopa', 'llet', 'muntanya', 'estrella', 'noia', 'formatge', 'petit', 'vespre', 'dolent', 'gos',
            'porta', 'ocell', 'veure', 'pont', 'llibre', 'llegir', 'anar', 'amic', 'carn', 'parlar',
            'fred', 'sol', 'blau', 'peix', 'tassa', 'any', 'poma', 'carrer', 'dent', 'sucre',
            'menjar', 'botiga', 'nou', 'germà', 'groc', 'cama', 'habitació', 'bo', 'flor', 'verd',
            'vell', 'vaixell', 'núvol', 'nen', 'cel', 'vermell', 'cuina', 'boca', 'arròs', 'escriure',
            'mar', 'dormir', 'cavall', 'cadira', 'calent', 'casa', 'riu', 'negre', 'blanc', 'ull',
            'cotxe', 'neu', 'pare', 'clau', 'mercat', 'beure', 'nit', 'diners', 'germana', 'mes'
        ],
        cs: [
            'dobrý den', 'děkuji', 'promiňte', 'kolik to stojí', 'na shledanou', 'otevřeno', 'zavřeno', 'vchod', 'východ', 'účet',
            'dobrou noc', 'chléb', 'nerozumím', 'dobré ráno', 'prosím', 'kde to je', 'ano', 'jak se máš', 'uvidíme se zítra', 'možná',
            'ráno', 'matka', 'hlava', 'velký', 'strom', 'déšť', 'okno', 'srdce', 'chlapec', 'kočka',
            'polévka', 'mléko', 'hora', 'hvězda', 'dívka', 'sýr', 'malý', 'večer', 'špatný', 'pes',
            'dveře', 'pták', 'vidět', 'most', 'kniha', 'číst', 'jít', 'přítel', 'maso', 'mluvit',
            'studený', 'slunce', 'modrý', 'ryba', 'hrnek', 'rok', 'jablko', 'ulice', 'zub', 'cukr',
            'jíst', 'obchod', 'nový', 'bratr', 'žlutý', 'noha', 'pokoj', 'dobrý', 'květina', 'zelený',
            'starý', 'loď', 'mrak', 'dítě', 'nebe', 'červený', 'kuchyně', 'ústa', 'rýže', 'psát',
            'moře', 'spát', 'kůň', 'židle', 'horký', 'dům', 'řeka', 'černý', 'bílý', 'oko',
            'auto', 'sníh', 'otec', 'klíč', 'trh', 'pít', 'noc', 'peníze', 'sestra', 'měsíc'
        ],
        da: [
            'hej', 'tak', 'undskyld', 'hvad koster det', 'farvel', 'åbent', 'lukket', 'indgang', 'udgang', 'regningen',
            'godnat', 'brød', 'jeg forstår ikke', 'godmorgen', 'vær så venlig', 'hvor er det', 'ja', 'hvordan har du det', 'vi ses i morgen', 'måske',
            'morgen', 'mor', 'hoved', 'stor', 'træ', 'regn', 'vindue', 'hjerte', 'dreng', 'kat',
            'suppe', 'mælk', 'bjerg', 'stjerne', 'pige', 'ost', 'lille', 'aften', 'dårlig', 'hund',
            'dør', 'fugl', 'at se', 'bro', 'bog', 'at læse', 'at gå', 'ven', 'kød', 'at tale',
            'kold', 'sol', 'blå', 'fisk', 'kop', 'år', 'æble', 'gade', 'tand', 'sukker',
            'at spise', 'butik', 'ny', 'bror', 'gul', 'ben', 'værelse', 'god', 'blomst', 'grøn',
            'gammel', 'skib', 'sky', 'barn', 'himmel', 'rød', 'køkken', 'mund', 'ris', 'at skrive',
            'hav', 'at sove', 'hest', 'stol', 'varm', 'hus', 'flod', 'sort', 'hvid', 'øje',
            'bil', 'sne', 'far', 'nøgle', 'marked', 'at drikke', 'nat', 'penge', 'søster', 'måned'
        ],
        de: [
            'hallo', 'danke', 'Entschuldigung', 'wie viel kostet das', 'auf Wiedersehen', 'geöffnet', 'geschlossen', 'Eingang', 'Ausgang', 'die Rechnung',
            'gute Nacht', 'Brot', 'ich verstehe nicht', 'guten Morgen', 'bitte', 'wo ist es', 'ja', 'wie geht\'s', 'bis morgen', 'vielleicht',
            'Morgen', 'Mutter', 'Kopf', 'groß', 'Baum', 'Regen', 'Fenster', 'Herz', 'Junge', 'Katze',
            'Suppe', 'Milch', 'Berg', 'Stern', 'Mädchen', 'Käse', 'klein', 'Abend', 'schlecht', 'Hund',
            'Tür', 'Vogel', 'sehen', 'Brücke', 'Buch', 'lesen', 'gehen', 'Freund', 'Fleisch', 'sprechen',
            'kalt', 'Sonne', 'blau', 'Fisch', 'Tasse', 'Jahr', 'Apfel', 'Straße', 'Zahn', 'Zucker',
            'essen', 'Geschäft', 'neu', 'Bruder', 'gelb', 'Bein', 'Zimmer', 'gut', 'Blume', 'grün',
            'alt', 'Schiff', 'Wolke', 'Kind', 'Himmel', 'rot', 'Küche', 'Mund', 'Reis', 'schreiben',
            'Meer', 'schlafen', 'Pferd', 'Stuhl', 'heiß', 'Haus', 'Fluss', 'schwarz', 'weiß', 'Auge',
            'Auto', 'Schnee', 'Vater', 'Schlüssel', 'Markt', 'trinken', 'Nacht', 'Geld', 'Schwester', 'Monat'
        ],
        el: [
            'γεια σας', 'ευχαριστώ', 'συγγνώμη', 'πόσο κάνει', 'αντίο', 'ανοιχτά', 'κλειστά', 'είσοδος', 'έξοδος', 'ο λογαριασμός',
            'καληνύχτα', 'ψωμί', 'δεν καταλαβαίνω', 'καλημέρα', 'παρακαλώ', 'πού είναι', 'ναι', 'τι κάνεις', 'τα λέμε αύριο', 'ίσως',
            'πρωί', 'μητέρα', 'κεφάλι', 'μεγάλος', 'δέντρο', 'βροχή', 'παράθυρο', 'καρδιά', 'αγόρι', 'γάτα',
            'σούπα', 'γάλα', 'βουνό', 'αστέρι', 'κορίτσι', 'τυρί', 'μικρός', 'βράδυ', 'κακός', 'σκύλος',
            'πόρτα', 'πουλί', 'βλέπω', 'γέφυρα', 'βιβλίο', 'διαβάζω', 'πηγαίνω', 'φίλος', 'κρέας', 'μιλάω',
            'κρύος', 'ήλιος', 'μπλε', 'ψάρι', 'φλιτζάνι', 'χρόνος', 'μήλο', 'δρόμος', 'δόντι', 'ζάχαρη',
            'τρώω', 'μαγαζί', 'καινούργιος', 'αδελφός', 'κίτρινος', 'πόδι', 'δωμάτιο', 'καλός', 'λουλούδι', 'πράσινος',
            'παλιός', 'πλοίο', 'σύννεφο', 'παιδί', 'ουρανός', 'κόκκινος', 'κουζίνα', 'στόμα', 'ρύζι', 'γράφω',
            'θάλασσα', 'κοιμάμαι', 'άλογο', 'καρέκλα', 'ζεστός', 'σπίτι', 'ποτάμι', 'μαύρος', 'άσπρος', 'μάτι',
            'αυτοκίνητο', 'χιόνι', 'πατέρας', 'κλειδί', 'αγορά', 'πίνω', 'νύχτα', 'χρήματα', 'αδελφή', 'μήνας'
        ],
        en: [
            'hello', 'thank you', 'excuse me', 'how much is it', 'goodbye', 'open', 'closed', 'entrance', 'exit', 'the bill',
            'good night', 'bread', 'I don\'t understand', 'good morning', 'please', 'where is it', 'yes', 'how are you', 'see you tomorrow', 'maybe',
            'morning', 'mother', 'head', 'big', 'tree', 'rain', 'window', 'heart', 'boy', 'cat',
            'soup', 'milk', 'mountain', 'star', 'girl', 'cheese', 'small', 'evening', 'bad', 'dog',
            'door', 'bird', 'to see', 'bridge', 'book', 'to read', 'to go', 'friend', 'meat', 'to speak',
            'cold', 'sun', 'blue', 'fish', 'cup', 'year', 'apple', 'street', 'tooth', 'sugar',
            'to eat', 'shop', 'new', 'brother', 'yellow', 'leg', 'room', 'good', 'flower', 'green',
            'old', 'ship', 'cloud', 'child', 'sky', 'red', 'kitchen', 'mouth', 'rice', 'to write',
            'sea', 'to sleep', 'horse', 'chair', 'hot', 'house', 'river', 'black', 'white', 'eye',
            'car', 'snow', 'father', 'key', 'market', 'to drink', 'night', 'money', 'sister', 'month'
        ],
        es: [
            'hola', 'gracias', 'disculpe', 'cuánto cuesta', 'adiós', 'abierto', 'cerrado', 'entrada', 'salida', 'la cuenta',
            'buenas noches', 'pan', 'no entiendo', 'buenos días', 'por favor', 'dónde está', 'sí', 'cómo estás', 'hasta mañana', 'quizás',
            'mañana', 'madre', 'cabeza', 'grande', 'árbol', 'lluvia', 'ventana', 'corazón', 'chico', 'gato',
            'sopa', 'leche', 'montaña', 'estrella', 'chica', 'queso', 'pequeño', 'tarde', 'malo', 'perro',
            'puerta', 'pájaro', 'ver', 'puente', 'libro', 'leer', 'ir', 'amigo', 'carne', 'hablar',
            'frío', 'sol', 'azul', 'pescado', 'taza', 'año', 'manzana', 'calle', 'diente', 'azúcar',
            'comer', 'tienda', 'nuevo', 'hermano', 'amarillo', 'pierna', 'habitación', 'bueno', 'flor', 'verde',
            'viejo', 'barco', 'nube', 'niño', 'cielo', 'rojo', 'cocina', 'boca', 'arroz', 'escribir',
            'mar', 'dormir', 'caballo', 'silla', 'caliente', 'casa', 'río', 'negro', 'blanco', 'ojo',
            'coche', 'nieve', 'padre', 'llave', 'mercado', 'beber', 'noche', 'dinero', 'hermana', 'mes'
        ],
        et: [
            'tere', 'aitäh', 'vabandage', 'kui palju see maksab', 'head aega', 'avatud', 'suletud', 'sissepääs', 'väljapääs', 'arve',
            'head ööd', 'leib', 'ma ei saa aru', 'tere hommikust', 'palun', 'kus see on', 'jah', 'kuidas läheb', 'homseni', 'võib-olla',
            'hommik', 'ema', 'pea', 'suur', 'puu', 'vihm', 'aken', 'süda', 'poiss', 'kass',
            'supp', 'piim', 'mägi', 'täht', 'tüdruk', 'juust', 'väike', 'õhtu', 'halb', 'koer',
            'uks', 'lind', 'nägema', 'sild', 'raamat', 'lugema', 'minema', 'sõber', 'liha', 'rääkima',
            'külm', 'päike', 'sinine', 'kala', 'tass', 'aasta', 'õun', 'tänav', 'hammas', 'suhkur',
            'sööma', 'pood', 'uus', 'vend', 'kollane', 'jalg', 'tuba', 'hea', 'lill', 'roheline',
            'vana', 'laev', 'pilv', 'laps', 'taevas', 'punane', 'köök', 'suu', 'riis', 'kirjutama',
            'meri', 'magama', 'hobune', 'tool', 'kuum', 'maja', 'jõgi', 'must', 'valge', 'silm',
            'auto', 'lumi', 'isa', 'võti', 'turg', 'jooma', 'öö', 'raha', 'õde', 'kuu'
        ],
        fa: [
            'سلام', 'متشکرم', 'ببخشید', 'قیمتش چند است', 'خداحافظ', 'باز', 'بسته', 'ورودی', 'خروجی', 'صورتحساب',
            'شب بخیر', 'نان', 'نمی‌فهمم', 'صبح بخیر', 'لطفاً', 'کجاست', 'بله', 'حالتان چطور است', 'فردا می‌بینمت', 'شاید',
            'صبح', 'مادر', 'سر', 'بزرگ', 'درخت', 'باران', 'پنجره', 'قلب', 'پسر', 'گربه',
            'سوپ', 'شیر', 'کوه', 'ستاره', 'دختر', 'پنیر', 'کوچک', 'عصر', 'بد', 'سگ',
            'در', 'پرنده', 'دیدن', 'پل', 'کتاب', 'خواندن', 'رفتن', 'دوست', 'گوشت', 'صحبت کردن',
            'سرد', 'خورشید', 'آبی', 'ماهی', 'فنجان', 'سال', 'سیب', 'خیابان', 'دندان', 'شکر',
            'خوردن', 'مغازه', 'نو', 'برادر', 'زرد', 'پا', 'اتاق', 'خوب', 'گل', 'سبز',
            'قدیمی', 'کشتی', 'ابر', 'کودک', 'آسمان', 'قرمز', 'آشپزخانه', 'دهان', 'برنج', 'نوشتن',
            'دریا', 'خوابیدن', 'اسب', 'صندلی', 'داغ', 'خانه', 'رودخانه', 'سیاه', 'سفید', 'چشم',
            'ماشین', 'برف', 'پدر', 'کلید', 'بازار', 'نوشیدن', 'شب', 'پول', 'خواهر', 'ماه'
        ],
        fi: [
            'hei', 'kiitos', 'anteeksi', 'paljonko se maksaa', 'näkemiin', 'avoinna', 'suljettu', 'sisäänkäynti', 'uloskäynti', 'lasku',
            'hyvää yötä', 'leipä', 'en ymmärrä', 'hyvää huomenta', 'ole hyvä', 'missä se on', 'kyllä', 'mitä kuuluu', 'nähdään huomenna', 'ehkä',
            'aamu', 'äiti', 'pää', 'iso', 'puu', 'sade', 'ikkuna', 'sydän', 'poika', 'kissa',
            'keitto', 'maito', 'vuori', 'tähti', 'tyttö', 'juusto', 'pieni', 'ilta', 'huono', 'koira',
            'ovi', 'lintu', 'nähdä', 'silta', 'kirja', 'lukea', 'mennä', 'ystävä', 'liha', 'puhua',
            'kylmä', 'aurinko', 'sininen', 'kala', 'kuppi', 'vuosi', 'omena', 'katu', 'hammas', 'sokeri',
            'syödä', 'kauppa', 'uusi', 'veli', 'keltainen', 'jalka', 'huone', 'hyvä', 'kukka', 'vihreä',
            'vanha', 'laiva', 'pilvi', 'lapsi', 'taivas', 'punainen', 'keittiö', 'suu', 'riisi', 'kirjoittaa',
            'meri', 'nukkua', 'hevonen', 'tuoli', 'kuuma', 'talo', 'joki', 'musta', 'valkoinen', 'silmä',
            'auto', 'lumi', 'isä', 'avain', 'tori', 'juoda', 'yö', 'raha', 'sisko', 'kuukausi'
        ],
        fr: [
            'salut', 'merci', 'excusez-moi', 'combien ça coûte', 'au revoir', 'ouvert', 'fermé', 'entrée', 'sortie', 'l\'addition',
            'bonne nuit', 'pain', 'je ne comprends pas', 'bonjour', 's\'il vous plaît', 'c\'est où', 'oui', 'comment ça va', 'à demain', 'peut-être',
            'matin', 'mère', 'tête', 'grand', 'arbre', 'pluie', 'fenêtre', 'cœur', 'garçon', 'chat',
            'soupe', 'lait', 'montagne', 'étoile', 'fille', 'fromage', 'petit', 'soir', 'mauvais', 'chien',
            'porte', 'oiseau', 'voir', 'pont', 'livre', 'lire', 'aller', 'ami', 'viande', 'parler',
            'froid', 'soleil', 'bleu', 'poisson', 'tasse', 'année', 'pomme', 'rue', 'dent', 'sucre',
            'manger', 'magasin', 'nouveau', 'frère', 'jaune', 'jambe', 'chambre', 'bon', 'fleur', 'vert',
            'vieux', 'bateau', 'nuage', 'enfant', 'ciel', 'rouge', 'cuisine', 'bouche', 'riz', 'écrire',
            'mer', 'dormir', 'cheval', 'chaise', 'chaud', 'maison', 'rivière', 'noir', 'blanc', 'œil',
            'voiture', 'neige', 'père', 'clé', 'marché', 'boire', 'nuit', 'argent', 'sœur', 'mois'
        ],
        gu: [
            'નમસ્તે', 'આભાર', 'માફ કરશો', 'આ કેટલાનું છે', 'આવજો', 'ખુલ્લું', 'બંધ', 'પ્રવેશ', 'નિર્ગમન', 'બિલ',
            'શુભ રાત્રિ', 'રોટલી', 'મને સમજાતું નથી', 'સુપ્રભાત', 'કૃપા કરીને', 'તે ક્યાં છે', 'હા', 'તમે કેમ છો', 'કાલે મળીએ', 'કદાચ',
            'સવાર', 'માતા', 'માથું', 'મોટું', 'વૃક્ષ', 'વરસાદ', 'બારી', 'હૃદય', 'છોકરો', 'બિલાડી',
            'સૂપ', 'દૂધ', 'પર્વત', 'તારો', 'છોકરી', 'પનીર', 'નાનું', 'સાંજ', 'ખરાબ', 'કૂતરો',
            'દરવાજો', 'પક્ષી', 'જોવું', 'પુલ', 'પુસ્તક', 'વાંચવું', 'જવું', 'મિત્ર', 'માંસ', 'બોલવું',
            'ઠંડું', 'સૂર્ય', 'વાદળી', 'માછલી', 'કપ', 'વર્ષ', 'સફરજન', 'શેરી', 'દાંત', 'ખાંડ',
            'ખાવું', 'દુકાન', 'નવું', 'ભાઈ', 'પીળો', 'પગ', 'ઓરડો', 'સારું', 'ફૂલ', 'લીલો',
            'જૂનું', 'વહાણ', 'વાદળ', 'બાળક', 'આકાશ', 'લાલ', 'રસોડું', 'મોં', 'ભાત', 'લખવું',
            'સમુદ્ર', 'સૂવું', 'ઘોડો', 'ખુરશી', 'ગરમ', 'ઘર', 'નદી', 'કાળો', 'સફેદ', 'આંખ',
            'ગાડી', 'બરફ', 'પિતા', 'ચાવી', 'બજાર', 'પીવું', 'રાત', 'પૈસા', 'બહેન', 'મહિનો'
        ],
        he: [
            'שלום', 'תודה', 'סליחה', 'כמה זה עולה', 'להתראות', 'פתוח', 'סגור', 'כניסה', 'יציאה', 'החשבון',
            'לילה טוב', 'לחם', 'לא הבנתי', 'בוקר טוב', 'בבקשה', 'איפה זה', 'כן', 'מה שלומך', 'נתראה מחר', 'אולי',
            'בוקר', 'אמא', 'ראש', 'גדול', 'עץ', 'גשם', 'חלון', 'לב', 'נער', 'חתול',
            'מרק', 'חלב', 'הר', 'כוכב', 'נערה', 'גבינה', 'קטן', 'ערב', 'רע', 'כלב',
            'דלת', 'ציפור', 'לראות', 'גשר', 'ספר', 'לקרוא', 'ללכת', 'חבר', 'בשר', 'לדבר',
            'קר', 'שמש', 'כחול', 'דג', 'ספל', 'שנה', 'תפוח', 'רחוב', 'שן', 'סוכר',
            'לאכול', 'חנות', 'חדש', 'אח', 'צהוב', 'רגל', 'חדר', 'טוב', 'פרח', 'ירוק',
            'ישן', 'ספינה', 'ענן', 'ילד', 'שמיים', 'אדום', 'מטבח', 'פה', 'אורז', 'לכתוב',
            'ים', 'לישון', 'סוס', 'כיסא', 'חם', 'בית', 'נהר', 'שחור', 'לבן', 'עין',
            'מכונית', 'שלג', 'אבא', 'מפתח', 'שוק', 'לשתות', 'לילה', 'כסף', 'אחות', 'חודש'
        ],
        hi: [
            'नमस्ते', 'धन्यवाद', 'माफ़ कीजिए', 'कितने का है', 'फिर मिलेंगे', 'खुला', 'बंद', 'प्रवेश', 'निकास', 'बिल',
            'शुभ रात्रि', 'रोटी', 'मुझे समझ नहीं आया', 'सुप्रभात', 'कृपया', 'यह कहाँ है', 'हाँ', 'आप कैसे हैं', 'कल मिलते हैं', 'शायद',
            'सुबह', 'माँ', 'सिर', 'बड़ा', 'पेड़', 'बारिश', 'खिड़की', 'दिल', 'लड़का', 'बिल्ली',
            'सूप', 'दूध', 'पहाड़', 'तारा', 'लड़की', 'पनीर', 'छोटा', 'शाम', 'बुरा', 'कुत्ता',
            'दरवाज़ा', 'चिड़िया', 'देखना', 'पुल', 'किताब', 'पढ़ना', 'जाना', 'दोस्त', 'मांस', 'बोलना',
            'ठंडा', 'सूरज', 'नीला', 'मछली', 'प्याला', 'साल', 'सेब', 'सड़क', 'दाँत', 'चीनी',
            'खाना', 'दुकान', 'नया', 'भाई', 'पीला', 'पैर', 'कमरा', 'अच्छा', 'फूल', 'हरा',
            'पुराना', 'जहाज़', 'बादल', 'बच्चा', 'आसमान', 'लाल', 'रसोई', 'मुँह', 'चावल', 'लिखना',
            'समुद्र', 'सोना', 'घोड़ा', 'कुर्सी', 'गरम', 'घर', 'नदी', 'काला', 'सफ़ेद', 'आँख',
            'गाड़ी', 'बर्फ़', 'पिता', 'चाबी', 'बाज़ार', 'पीना', 'रात', 'पैसा', 'बहन', 'महीना'
        ],
        hr: [
            'dobar dan', 'hvala', 'oprostite', 'koliko to košta', 'doviđenja', 'otvoreno', 'zatvoreno', 'ulaz', 'izlaz', 'račun',
            'laku noć', 'kruh', 'ne razumijem', 'dobro jutro', 'molim', 'gdje je to', 'da', 'kako si', 'vidimo se sutra', 'možda',
            'jutro', 'majka', 'glava', 'velik', 'stablo', 'kiša', 'prozor', 'srce', 'dječak', 'mačka',
            'juha', 'mlijeko', 'planina', 'zvijezda', 'djevojčica', 'sir', 'malen', 'večer', 'loš', 'pas',
            'vrata', 'ptica', 'vidjeti', 'most', 'knjiga', 'čitati', 'ići', 'prijatelj', 'meso', 'govoriti',
            'hladan', 'sunce', 'plav', 'riba', 'šalica', 'godina', 'jabuka', 'ulica', 'zub', 'šećer',
            'jesti', 'trgovina', 'nov', 'brat', 'žut', 'noga', 'soba', 'dobar', 'cvijet', 'zelen',
            'star', 'brod', 'oblak', 'dijete', 'nebo', 'crven', 'kuhinja', 'usta', 'riža', 'pisati',
            'more', 'spavati', 'konj', 'stolica', 'vruć', 'kuća', 'rijeka', 'crn', 'bijel', 'oko',
            'auto', 'snijeg', 'otac', 'ključ', 'tržnica', 'piti', 'noć', 'novac', 'sestra', 'mjesec'
        ],
        hu: [
            'jó napot', 'köszönöm', 'elnézést', 'mennyibe kerül', 'viszontlátásra', 'nyitva', 'zárva', 'bejárat', 'kijárat', 'a számla',
            'jó éjszakát', 'kenyér', 'nem értem', 'jó reggelt', 'kérem', 'hol van', 'igen', 'hogy vagy', 'holnap találkozunk', 'talán',
            'reggel', 'anya', 'fej', 'nagy', 'fa', 'eső', 'ablak', 'szív', 'fiú', 'macska',
            'leves', 'tej', 'hegy', 'csillag', 'lány', 'sajt', 'kicsi', 'este', 'rossz', 'kutya',
            'ajtó', 'madár', 'látni', 'híd', 'könyv', 'olvasni', 'menni', 'barát', 'hús', 'beszélni',
            'hideg', 'nap', 'kék', 'hal', 'csésze', 'év', 'alma', 'utca', 'fog', 'cukor',
            'enni', 'bolt', 'új', 'fiútestvér', 'sárga', 'láb', 'szoba', 'jó', 'virág', 'zöld',
            'régi', 'hajó', 'felhő', 'gyerek', 'ég', 'piros', 'konyha', 'száj', 'rizs', 'írni',
            'tenger', 'aludni', 'ló', 'szék', 'forró', 'ház', 'folyó', 'fekete', 'fehér', 'szem',
            'autó', 'hó', 'apa', 'kulcs', 'piac', 'inni', 'éjszaka', 'pénz', 'lánytestvér', 'hónap'
        ],
        id: [
            'halo', 'terima kasih', 'permisi', 'berapa harganya', 'sampai jumpa', 'buka', 'tutup', 'pintu masuk', 'pintu keluar', 'tagihan',
            'selamat malam', 'roti', 'saya tidak mengerti', 'selamat pagi', 'tolong', 'di mana itu', 'ya', 'apa kabar', 'sampai jumpa besok', 'mungkin',
            'pagi', 'ibu', 'kepala', 'besar', 'pohon', 'hujan', 'jendela', 'jantung', 'anak laki-laki', 'kucing',
            'sup', 'susu', 'gunung', 'bintang', 'anak perempuan', 'keju', 'kecil', 'sore', 'buruk', 'anjing',
            'pintu', 'burung', 'melihat', 'jembatan', 'buku', 'membaca', 'pergi', 'teman', 'daging', 'berbicara',
            'dingin', 'matahari', 'biru', 'ikan', 'cangkir', 'tahun', 'apel', 'jalan', 'gigi', 'gula',
            'makan', 'toko', 'baru', 'saudara laki-laki', 'kuning', 'kaki', 'kamar', 'baik', 'bunga', 'hijau',
            'lama', 'kapal', 'awan', 'anak', 'langit', 'merah', 'dapur', 'mulut', 'nasi', 'menulis',
            'laut', 'tidur', 'kuda', 'kursi', 'panas', 'rumah', 'sungai', 'hitam', 'putih', 'mata',
            'mobil', 'salju', 'ayah', 'kunci', 'pasar', 'minum', 'malam', 'uang', 'saudara perempuan', 'bulan'
        ],
        it: [
            'ciao', 'grazie', 'mi scusi', 'quanto costa', 'arrivederci', 'aperto', 'chiuso', 'ingresso', 'uscita', 'il conto',
            'buonanotte', 'pane', 'non capisco', 'buongiorno', 'per favore', 'dov\'è', 'sì', 'come stai', 'a domani', 'forse',
            'mattina', 'madre', 'testa', 'grande', 'albero', 'pioggia', 'finestra', 'cuore', 'ragazzo', 'gatto',
            'zuppa', 'latte', 'montagna', 'stella', 'ragazza', 'formaggio', 'piccolo', 'sera', 'cattivo', 'cane',
            'porta', 'uccello', 'vedere', 'ponte', 'libro', 'leggere', 'andare', 'amico', 'carne', 'parlare',
            'freddo', 'sole', 'blu', 'pesce', 'tazza', 'anno', 'mela', 'strada', 'dente', 'zucchero',
            'mangiare', 'negozio', 'nuovo', 'fratello', 'giallo', 'gamba', 'stanza', 'buono', 'fiore', 'verde',
            'vecchio', 'nave', 'nuvola', 'bambino', 'cielo', 'rosso', 'cucina', 'bocca', 'riso', 'scrivere',
            'mare', 'dormire', 'cavallo', 'sedia', 'caldo', 'casa', 'fiume', 'nero', 'bianco', 'occhio',
            'macchina', 'neve', 'padre', 'chiave', 'mercato', 'bere', 'notte', 'soldi', 'sorella', 'mese'
        ],
        ja: [
            'こんにちは', 'ありがとうございます', 'すみません', 'いくらですか', 'さようなら', '営業中', '閉店', '入口', '出口', 'お会計',
            'おやすみなさい', 'パン', 'わかりません', 'おはようございます', 'お願いします', 'どこですか', 'はい', 'お元気ですか', 'また明日', 'たぶん',
            '朝', '母', '頭', '大きい', '木', '雨', '窓', '心', '男の子', '猫',
            'スープ', '牛乳', '山', '星', '女の子', 'チーズ', '小さい', '夕方', '悪い', '犬',
            'ドア', '鳥', '見る', '橋', '本', '読む', '行く', '友達', '肉', '話す',
            '冷たい', '太陽', '青', '魚', 'カップ', '年', 'りんご', '通り', '歯', '砂糖',
            '食べる', '店', '新しい', '兄弟', '黄色', '足', '部屋', 'いい', '花', '緑',
            '古い', '船', '雲', '子供', '空', '赤', '台所', '口', 'ご飯', '書く',
            '海', '寝る', '馬', '椅子', '熱い', '家', '川', '黒', '白', '目',
            '車', '雪', '父', '鍵', '市場', '飲む', '夜', 'お金', '姉妹', '月'
        ],
        kn: [
            'ನಮಸ್ಕಾರ', 'ಧನ್ಯವಾದ', 'ಕ್ಷಮಿಸಿ', 'ಇದರ ಬೆಲೆ ಎಷ್ಟು', 'ಹೋಗಿ ಬರುತ್ತೇನೆ', 'ತೆರೆದಿದೆ', 'ಮುಚ್ಚಿದೆ', 'ಪ್ರವೇಶ', 'ನಿರ್ಗಮನ', 'ಬಿಲ್',
            'ಶುಭ ರಾತ್ರಿ', 'ಬ್ರೆಡ್', 'ನನಗೆ ಅರ್ಥವಾಗುತ್ತಿಲ್ಲ', 'ಶುಭೋದಯ', 'ದಯವಿಟ್ಟು', 'ಅದು ಎಲ್ಲಿದೆ', 'ಹೌದು', 'ಹೇಗಿದ್ದೀರಿ', 'ನಾಳೆ ಸಿಗೋಣ', 'ಬಹುಶಃ',
            'ಬೆಳಿಗ್ಗೆ', 'ತಾಯಿ', 'ತಲೆ', 'ದೊಡ್ಡ', 'ಮರ', 'ಮಳೆ', 'ಕಿಟಕಿ', 'ಹೃದಯ', 'ಹುಡುಗ', 'ಬೆಕ್ಕು',
            'ಸೂಪ್', 'ಹಾಲು', 'ಬೆಟ್ಟ', 'ನಕ್ಷತ್ರ', 'ಹುಡುಗಿ', 'ಚೀಸ್', 'ಸಣ್ಣ', 'ಸಂಜೆ', 'ಕೆಟ್ಟ', 'ನಾಯಿ',
            'ಬಾಗಿಲು', 'ಹಕ್ಕಿ', 'ನೋಡು', 'ಸೇತುವೆ', 'ಪುಸ್ತಕ', 'ಓದು', 'ಹೋಗು', 'ಸ್ನೇಹಿತ', 'ಮಾಂಸ', 'ಮಾತನಾಡು',
            'ತಣ್ಣನೆಯ', 'ಸೂರ್ಯ', 'ನೀಲಿ', 'ಮೀನು', 'ಕಪ್', 'ವರ್ಷ', 'ಸೇಬು', 'ಬೀದಿ', 'ಹಲ್ಲು', 'ಸಕ್ಕರೆ',
            'ತಿನ್ನು', 'ಅಂಗಡಿ', 'ಹೊಸ', 'ಸಹೋದರ', 'ಹಳದಿ', 'ಕಾಲು', 'ಕೋಣೆ', 'ಒಳ್ಳೆಯ', 'ಹೂವು', 'ಹಸಿರು',
            'ಹಳೆಯ', 'ಹಡಗು', 'ಮೋಡ', 'ಮಗು', 'ಆಕಾಶ', 'ಕೆಂಪು', 'ಅಡುಗೆಮನೆ', 'ಬಾಯಿ', 'ಅನ್ನ', 'ಬರೆ',
            'ಸಮುದ್ರ', 'ಮಲಗು', 'ಕುದುರೆ', 'ಕುರ್ಚಿ', 'ಬಿಸಿ', 'ಮನೆ', 'ನದಿ', 'ಕಪ್ಪು', 'ಬಿಳಿ', 'ಕಣ್ಣು',
            'ಕಾರು', 'ಹಿಮ', 'ತಂದೆ', 'ಬೀಗದ ಕೈ', 'ಮಾರುಕಟ್ಟೆ', 'ಕುಡಿ', 'ರಾತ್ರಿ', 'ಹಣ', 'ಸಹೋದರಿ', 'ತಿಂಗಳು'
        ],
        ko: [
            '안녕하세요', '감사합니다', '저기요', '얼마예요', '안녕히 계세요', '영업 중', '닫힘', '입구', '출구', '계산서',
            '안녕히 주무세요', '빵', '이해가 안 돼요', '좋은 아침이에요', '부탁합니다', '어디에 있어요', '네', '어떻게 지내세요', '내일 봐요', '아마',
            '아침', '어머니', '머리', '큰', '나무', '비', '창문', '심장', '소년', '고양이',
            '수프', '우유', '산', '별', '소녀', '치즈', '작은', '저녁', '나쁜', '개',
            '문', '새', '보다', '다리', '책', '읽다', '가다', '친구', '고기', '말하다',
            '차가운', '태양', '파란색', '생선', '컵', '해', '사과', '거리', '치아', '설탕',
            '먹다', '가게', '새로운', '남자 형제', '노란색', '다리', '방', '좋은', '꽃', '초록색',
            '오래된', '배', '구름', '아이', '하늘', '빨간색', '부엌', '입', '밥', '쓰다',
            '바다', '자다', '말', '의자', '뜨거운', '집', '강', '검은색', '흰색', '눈',
            '자동차', '눈', '아버지', '열쇠', '시장', '마시다', '밤', '돈', '여자 형제', '달'
        ],
        lt: [
            'labas', 'ačiū', 'atsiprašau', 'kiek kainuoja', 'viso gero', 'atidaryta', 'uždaryta', 'įėjimas', 'išėjimas', 'sąskaita',
            'labanakt', 'duona', 'nesuprantu', 'labas rytas', 'prašau', 'kur tai yra', 'taip', 'kaip sekasi', 'iki rytojaus', 'galbūt',
            'rytas', 'motina', 'galva', 'didelis', 'medis', 'lietus', 'langas', 'širdis', 'berniukas', 'katė',
            'sriuba', 'pienas', 'kalnas', 'žvaigždė', 'mergaitė', 'sūris', 'mažas', 'vakaras', 'blogas', 'šuo',
            'durys', 'paukštis', 'matyti', 'tiltas', 'knyga', 'skaityti', 'eiti', 'draugas', 'mėsa', 'kalbėti',
            'šaltas', 'saulė', 'mėlynas', 'žuvis', 'puodelis', 'metai', 'obuolys', 'gatvė', 'dantis', 'cukrus',
            'valgyti', 'parduotuvė', 'naujas', 'brolis', 'geltonas', 'koja', 'kambarys', 'geras', 'gėlė', 'žalias',
            'senas', 'laivas', 'debesis', 'vaikas', 'dangus', 'raudonas', 'virtuvė', 'burna', 'ryžiai', 'rašyti',
            'jūra', 'miegoti', 'arklys', 'kėdė', 'karštas', 'namas', 'upė', 'juodas', 'baltas', 'akis',
            'automobilis', 'sniegas', 'tėvas', 'raktas', 'turgus', 'gerti', 'naktis', 'pinigai', 'sesuo', 'mėnuo'
        ],
        lv: [
            'sveiki', 'paldies', 'atvainojiet', 'cik tas maksā', 'uz redzēšanos', 'atvērts', 'slēgts', 'ieeja', 'izeja', 'rēķins',
            'ar labu nakti', 'maize', 'es nesaprotu', 'labrīt', 'lūdzu', 'kur tas ir', 'jā', 'kā tev iet', 'līdz rītam', 'varbūt',
            'rīts', 'māte', 'galva', 'liels', 'koks', 'lietus', 'logs', 'sirds', 'zēns', 'kaķis',
            'zupa', 'piens', 'kalns', 'zvaigzne', 'meitene', 'siers', 'mazs', 'vakars', 'slikts', 'suns',
            'durvis', 'putns', 'redzēt', 'tilts', 'grāmata', 'lasīt', 'iet', 'draugs', 'gaļa', 'runāt',
            'auksts', 'saule', 'zils', 'zivs', 'tase', 'gads', 'ābols', 'iela', 'zobs', 'cukurs',
            'ēst', 'veikals', 'jauns', 'brālis', 'dzeltens', 'kāja', 'istaba', 'labs', 'zieds', 'zaļš',
            'vecs', 'kuģis', 'mākonis', 'bērns', 'debesis', 'sarkans', 'virtuve', 'mute', 'rīsi', 'rakstīt',
            'jūra', 'gulēt', 'zirgs', 'krēsls', 'karsts', 'māja', 'upe', 'melns', 'balts', 'acs',
            'automašīna', 'sniegs', 'tēvs', 'atslēga', 'tirgus', 'dzert', 'nakts', 'nauda', 'māsa', 'mēnesis'
        ],
        ml: [
            'നമസ്കാരം', 'നന്ദി', 'ക്ഷമിക്കണം', 'എത്രയാണ് വില', 'പോയി വരാം', 'തുറന്നിരിക്കുന്നു', 'അടച്ചിരിക്കുന്നു', 'പ്രവേശനം', 'പുറത്തേക്ക്', 'ബിൽ',
            'ശുഭരാത്രി', 'റൊട്ടി', 'എനിക്ക് മനസ്സിലാകുന്നില്ല', 'സുപ്രഭാതം', 'ദയവായി', 'അത് എവിടെയാണ്', 'അതെ', 'സുഖമാണോ', 'നാളെ കാണാം', 'ഒരുപക്ഷേ',
            'രാവിലെ', 'അമ്മ', 'തല', 'വലിയ', 'മരം', 'മഴ', 'ജനൽ', 'ഹൃദയം', 'ആൺകുട്ടി', 'പൂച്ച',
            'സൂപ്പ്', 'പാൽ', 'മല', 'നക്ഷത്രം', 'പെൺകുട്ടി', 'ചീസ്', 'ചെറിയ', 'വൈകുന്നേരം', 'മോശം', 'നായ',
            'വാതിൽ', 'പക്ഷി', 'കാണുക', 'പാലം', 'പുസ്തകം', 'വായിക്കുക', 'പോകുക', 'സുഹൃത്ത്', 'മാംസം', 'സംസാരിക്കുക',
            'തണുത്ത', 'സൂര്യൻ', 'നീല', 'മീൻ', 'കപ്പ്', 'വർഷം', 'ആപ്പിൾ', 'തെരുവ്', 'പല്ല്', 'പഞ്ചസാര',
            'കഴിക്കുക', 'കട', 'പുതിയ', 'സഹോദരൻ', 'മഞ്ഞ', 'കാൽ', 'മുറി', 'നല്ല', 'പൂവ്', 'പച്ച',
            'പഴയ', 'കപ്പൽ', 'മേഘം', 'കുട്ടി', 'ആകാശം', 'ചുവപ്പ്', 'അടുക്കള', 'വായ', 'ചോറ്', 'എഴുതുക',
            'കടൽ', 'ഉറങ്ങുക', 'കുതിര', 'കസേര', 'ചൂടുള്ള', 'വീട്', 'നദി', 'കറുപ്പ്', 'വെള്ള', 'കണ്ണ്',
            'കാർ', 'മഞ്ഞ്', 'അച്ഛൻ', 'താക്കോൽ', 'ചന്ത', 'കുടിക്കുക', 'രാത്രി', 'പണം', 'സഹോദരി', 'മാസം'
        ],
        mr: [
            'नमस्कार', 'धन्यवाद', 'माफ करा', 'किती किंमत आहे', 'पुन्हा भेटू', 'उघडे', 'बंद', 'प्रवेश', 'निर्गमन', 'बिल',
            'शुभ रात्री', 'पाव', 'मला समजले नाही', 'सुप्रभात', 'कृपया', 'ते कुठे आहे', 'हो', 'तुम्ही कसे आहात', 'उद्या भेटू', 'कदाचित',
            'सकाळ', 'आई', 'डोके', 'मोठा', 'झाड', 'पाऊस', 'खिडकी', 'हृदय', 'मुलगा', 'मांजर',
            'सूप', 'दूध', 'डोंगर', 'तारा', 'मुलगी', 'चीज', 'लहान', 'संध्याकाळ', 'वाईट', 'कुत्रा',
            'दार', 'पक्षी', 'पाहणे', 'पूल', 'पुस्तक', 'वाचणे', 'जाणे', 'मित्र', 'मांस', 'बोलणे',
            'थंड', 'सूर्य', 'निळा', 'मासा', 'कप', 'वर्ष', 'सफरचंद', 'रस्ता', 'दात', 'साखर',
            'खाणे', 'दुकान', 'नवीन', 'भाऊ', 'पिवळा', 'पाय', 'खोली', 'चांगला', 'फूल', 'हिरवा',
            'जुना', 'जहाज', 'ढग', 'मूल', 'आकाश', 'लाल', 'स्वयंपाकघर', 'तोंड', 'भात', 'लिहिणे',
            'समुद्र', 'झोपणे', 'घोडा', 'खुर्ची', 'गरम', 'घर', 'नदी', 'काळा', 'पांढरा', 'डोळा',
            'गाडी', 'बर्फ', 'वडील', 'किल्ली', 'बाजार', 'पिणे', 'रात्र', 'पैसे', 'बहीण', 'महिना'
        ],
        ms: [
            'helo', 'terima kasih', 'tumpang tanya', 'berapa harganya', 'selamat tinggal', 'buka', 'tutup', 'pintu masuk', 'pintu keluar', 'bil',
            'selamat malam', 'roti', 'saya tidak faham', 'selamat pagi', 'tolong', 'di mana ia', 'ya', 'apa khabar', 'jumpa esok', 'mungkin',
            'pagi', 'ibu', 'kepala', 'besar', 'pokok', 'hujan', 'tingkap', 'jantung', 'budak lelaki', 'kucing',
            'sup', 'susu', 'gunung', 'bintang', 'budak perempuan', 'keju', 'kecil', 'petang', 'buruk', 'anjing',
            'pintu', 'burung', 'melihat', 'jambatan', 'buku', 'membaca', 'pergi', 'kawan', 'daging', 'bercakap',
            'sejuk', 'matahari', 'biru', 'ikan', 'cawan', 'tahun', 'epal', 'jalan', 'gigi', 'gula',
            'makan', 'kedai', 'baru', 'saudara lelaki', 'kuning', 'kaki', 'bilik', 'baik', 'bunga', 'hijau',
            'lama', 'kapal', 'awan', 'kanak-kanak', 'langit', 'merah', 'dapur', 'mulut', 'nasi', 'menulis',
            'laut', 'tidur', 'kuda', 'kerusi', 'panas', 'rumah', 'sungai', 'hitam', 'putih', 'mata',
            'kereta', 'salji', 'bapa', 'kunci', 'pasar', 'minum', 'malam', 'wang', 'saudara perempuan', 'bulan'
        ],
        nl: [
            'hallo', 'dank u', 'pardon', 'hoeveel kost het', 'tot ziens', 'open', 'gesloten', 'ingang', 'uitgang', 'de rekening',
            'goedenacht', 'brood', 'ik begrijp het niet', 'goedemorgen', 'alstublieft', 'waar is het', 'ja', 'hoe gaat het', 'tot morgen', 'misschien',
            'ochtend', 'moeder', 'hoofd', 'groot', 'boom', 'regen', 'raam', 'hart', 'jongen', 'kat',
            'soep', 'melk', 'berg', 'ster', 'meisje', 'kaas', 'klein', 'avond', 'slecht', 'hond',
            'deur', 'vogel', 'zien', 'brug', 'boek', 'lezen', 'gaan', 'vriend', 'vlees', 'spreken',
            'koud', 'zon', 'blauw', 'vis', 'kopje', 'jaar', 'appel', 'straat', 'tand', 'suiker',
            'eten', 'winkel', 'nieuw', 'broer', 'geel', 'been', 'kamer', 'goed', 'bloem', 'groen',
            'oud', 'schip', 'wolk', 'kind', 'lucht', 'rood', 'keuken', 'mond', 'rijst', 'schrijven',
            'zee', 'slapen', 'paard', 'stoel', 'heet', 'huis', 'rivier', 'zwart', 'wit', 'oog',
            'auto', 'sneeuw', 'vader', 'sleutel', 'markt', 'drinken', 'nacht', 'geld', 'zus', 'maand'
        ],
        no: [
            'hei', 'takk', 'unnskyld', 'hva koster det', 'ha det', 'åpent', 'stengt', 'inngang', 'utgang', 'regningen',
            'god natt', 'brød', 'jeg forstår ikke', 'god morgen', 'vær så snill', 'hvor er det', 'ja', 'hvordan har du det', 'vi ses i morgen', 'kanskje',
            'morgen', 'mor', 'hode', 'stor', 'tre', 'regn', 'vindu', 'hjerte', 'gutt', 'katt',
            'suppe', 'melk', 'fjell', 'stjerne', 'jente', 'ost', 'liten', 'kveld', 'dårlig', 'hund',
            'dør', 'fugl', 'å se', 'bro', 'bok', 'å lese', 'å gå', 'venn', 'kjøtt', 'å snakke',
            'kald', 'sol', 'blå', 'fisk', 'kopp', 'år', 'eple', 'gate', 'tann', 'sukker',
            'å spise', 'butikk', 'ny', 'bror', 'gul', 'bein', 'rom', 'god', 'blomst', 'grønn',
            'gammel', 'skip', 'sky', 'barn', 'himmel', 'rød', 'kjøkken', 'munn', 'ris', 'å skrive',
            'hav', 'å sove', 'hest', 'stol', 'varm', 'hus', 'elv', 'svart', 'hvit', 'øye',
            'bil', 'snø', 'far', 'nøkkel', 'marked', 'å drikke', 'natt', 'penger', 'søster', 'måned'
        ],
        pl: [
            'cześć', 'dziękuję', 'przepraszam', 'ile to kosztuje', 'do widzenia', 'otwarte', 'zamknięte', 'wejście', 'wyjście', 'rachunek',
            'dobranoc', 'chleb', 'nie rozumiem', 'dzień dobry', 'proszę', 'gdzie to jest', 'tak', 'jak się masz', 'do jutra', 'może',
            'rano', 'matka', 'głowa', 'duży', 'drzewo', 'deszcz', 'okno', 'serce', 'chłopiec', 'kot',
            'zupa', 'mleko', 'góra', 'gwiazda', 'dziewczynka', 'ser', 'mały', 'wieczór', 'zły', 'pies',
            'drzwi', 'ptak', 'widzieć', 'most', 'książka', 'czytać', 'iść', 'przyjaciel', 'mięso', 'mówić',
            'zimny', 'słońce', 'niebieski', 'ryba', 'filiżanka', 'rok', 'jabłko', 'ulica', 'ząb', 'cukier',
            'jeść', 'sklep', 'nowy', 'brat', 'żółty', 'noga', 'pokój', 'dobry', 'kwiat', 'zielony',
            'stary', 'statek', 'chmura', 'dziecko', 'niebo', 'czerwony', 'kuchnia', 'usta', 'ryż', 'pisać',
            'morze', 'spać', 'koń', 'krzesło', 'gorący', 'dom', 'rzeka', 'czarny', 'biały', 'oko',
            'samochód', 'śnieg', 'ojciec', 'klucz', 'targ', 'pić', 'noc', 'pieniądze', 'siostra', 'miesiąc'
        ],
        pt: [
            'olá', 'obrigado', 'com licença', 'quanto custa', 'até logo', 'aberto', 'fechado', 'entrada', 'saída', 'a conta',
            'boa noite', 'pão', 'não entendo', 'bom dia', 'por favor', 'onde fica', 'sim', 'como vai', 'até amanhã', 'talvez',
            'manhã', 'mãe', 'cabeça', 'grande', 'árvore', 'chuva', 'janela', 'coração', 'menino', 'gato',
            'sopa', 'leite', 'montanha', 'estrela', 'menina', 'queijo', 'pequeno', 'fim de tarde', 'ruim', 'cachorro',
            'porta', 'pássaro', 'ver', 'ponte', 'livro', 'ler', 'ir', 'amigo', 'carne', 'falar',
            'frio', 'sol', 'azul', 'peixe', 'xícara', 'ano', 'maçã', 'rua', 'dente', 'açúcar',
            'comer', 'loja', 'novo', 'irmão', 'amarelo', 'perna', 'quarto', 'bom', 'flor', 'verde',
            'velho', 'navio', 'nuvem', 'criança', 'céu', 'vermelho', 'cozinha', 'boca', 'arroz', 'escrever',
            'mar', 'dormir', 'cavalo', 'cadeira', 'quente', 'casa', 'rio', 'preto', 'branco', 'olho',
            'carro', 'neve', 'pai', 'chave', 'mercado', 'beber', 'noite', 'dinheiro', 'irmã', 'mês'
        ],
        ro: [
            'bună ziua', 'mulțumesc', 'scuzați-mă', 'cât costă', 'la revedere', 'deschis', 'închis', 'intrare', 'ieșire', 'nota de plată',
            'noapte bună', 'pâine', 'nu înțeleg', 'bună dimineața', 'vă rog', 'unde este', 'da', 'ce mai faci', 'pe mâine', 'poate',
            'dimineață', 'mamă', 'cap', 'mare', 'copac', 'ploaie', 'fereastră', 'inimă', 'băiat', 'pisică',
            'supă', 'lapte', 'munte', 'stea', 'fată', 'brânză', 'mic', 'seară', 'rău', 'câine',
            'ușă', 'pasăre', 'a vedea', 'pod', 'carte', 'a citi', 'a merge', 'prieten', 'carne', 'a vorbi',
            'rece', 'soare', 'albastru', 'pește', 'ceașcă', 'an', 'măr', 'stradă', 'dinte', 'zahăr',
            'a mânca', 'magazin', 'nou', 'frate', 'galben', 'picior', 'cameră', 'bun', 'floare', 'verde',
            'vechi', 'navă', 'nor', 'copil', 'cer', 'roșu', 'bucătărie', 'gură', 'orez', 'a scrie',
            'mare', 'a dormi', 'cal', 'scaun', 'fierbinte', 'casă', 'râu', 'negru', 'alb', 'ochi',
            'mașină', 'zăpadă', 'tată', 'cheie', 'piață', 'a bea', 'noapte', 'bani', 'soră', 'lună'
        ],
        ru: [
            'привет', 'спасибо', 'извините', 'сколько стоит', 'до свидания', 'открыто', 'закрыто', 'вход', 'выход', 'счёт',
            'спокойной ночи', 'хлеб', 'я не понимаю', 'доброе утро', 'пожалуйста', 'где это', 'да', 'как дела', 'до завтра', 'может быть',
            'утро', 'мать', 'голова', 'большой', 'дерево', 'дождь', 'окно', 'сердце', 'мальчик', 'кошка',
            'суп', 'молоко', 'гора', 'звезда', 'девочка', 'сыр', 'маленький', 'вечер', 'плохой', 'собака',
            'дверь', 'птица', 'видеть', 'мост', 'книга', 'читать', 'идти', 'друг', 'мясо', 'говорить',
            'холодный', 'солнце', 'синий', 'рыба', 'чашка', 'год', 'яблоко', 'улица', 'зуб', 'сахар',
            'есть', 'магазин', 'новый', 'брат', 'жёлтый', 'нога', 'комната', 'хороший', 'цветок', 'зелёный',
            'старый', 'корабль', 'облако', 'ребёнок', 'небо', 'красный', 'кухня', 'рот', 'рис', 'писать',
            'море', 'спать', 'лошадь', 'стул', 'горячий', 'дом', 'река', 'чёрный', 'белый', 'глаз',
            'машина', 'снег', 'отец', 'ключ', 'рынок', 'пить', 'ночь', 'деньги', 'сестра', 'месяц'
        ],
        sk: [
            'dobrý deň', 'ďakujem', 'prepáčte', 'koľko to stojí', 'dovidenia', 'otvorené', 'zatvorené', 'vchod', 'východ', 'účet',
            'dobrú noc', 'chlieb', 'nerozumiem', 'dobré ráno', 'prosím', 'kde to je', 'áno', 'ako sa máš', 'uvidíme sa zajtra', 'možno',
            'ráno', 'matka', 'hlava', 'veľký', 'strom', 'dážď', 'okno', 'srdce', 'chlapec', 'mačka',
            'polievka', 'mlieko', 'hora', 'hviezda', 'dievča', 'syr', 'malý', 'večer', 'zlý', 'pes',
            'dvere', 'vták', 'vidieť', 'most', 'kniha', 'čítať', 'ísť', 'priateľ', 'mäso', 'hovoriť',
            'studený', 'slnko', 'modrý', 'ryba', 'šálka', 'rok', 'jablko', 'ulica', 'zub', 'cukor',
            'jesť', 'obchod', 'nový', 'brat', 'žltý', 'noha', 'izba', 'dobrý', 'kvet', 'zelený',
            'starý', 'loď', 'mrak', 'dieťa', 'nebo', 'červený', 'kuchyňa', 'ústa', 'ryža', 'písať',
            'more', 'spať', 'kôň', 'stolička', 'horúci', 'dom', 'rieka', 'čierny', 'biely', 'oko',
            'auto', 'sneh', 'otec', 'kľúč', 'trh', 'piť', 'noc', 'peniaze', 'sestra', 'mesiac'
        ],
        sl: [
            'dober dan', 'hvala', 'oprostite', 'koliko stane', 'nasvidenje', 'odprto', 'zaprto', 'vhod', 'izhod', 'račun',
            'lahko noč', 'kruh', 'ne razumem', 'dobro jutro', 'prosim', 'kje je to', 'ja', 'kako si', 'se vidimo jutri', 'mogoče',
            'jutro', 'mati', 'glava', 'velik', 'drevo', 'dež', 'okno', 'srce', 'deček', 'mačka',
            'juha', 'mleko', 'gora', 'zvezda', 'deklica', 'sir', 'majhen', 'večer', 'slab', 'pes',
            'vrata', 'ptica', 'videti', 'most', 'knjiga', 'brati', 'iti', 'prijatelj', 'meso', 'govoriti',
            'mrzel', 'sonce', 'moder', 'riba', 'skodelica', 'leto', 'jabolko', 'ulica', 'zob', 'sladkor',
            'jesti', 'trgovina', 'nov', 'brat', 'rumen', 'noga', 'soba', 'dober', 'cvet', 'zelen',
            'star', 'ladja', 'oblak', 'otrok', 'nebo', 'rdeč', 'kuhinja', 'usta', 'riž', 'pisati',
            'morje', 'spati', 'konj', 'stol', 'vroč', 'hiša', 'reka', 'črn', 'bel', 'oko',
            'avto', 'sneg', 'oče', 'ključ', 'tržnica', 'piti', 'noč', 'denar', 'sestra', 'mesec'
        ],
        sr: [
            'здраво', 'хвала', 'извините', 'колико кошта', 'довиђења', 'отворено', 'затворено', 'улаз', 'излаз', 'рачун',
            'лаку ноћ', 'хлеб', 'не разумем', 'добро јутро', 'молим', 'где је то', 'да', 'како си', 'видимо се сутра', 'можда',
            'јутро', 'мајка', 'глава', 'велик', 'дрво', 'киша', 'прозор', 'срце', 'дечак', 'мачка',
            'супа', 'млеко', 'планина', 'звезда', 'девојчица', 'сир', 'мали', 'вече', 'лош', 'пас',
            'врата', 'птица', 'видети', 'мост', 'књига', 'читати', 'ићи', 'пријатељ', 'месо', 'говорити',
            'хладан', 'сунце', 'плав', 'риба', 'шоља', 'година', 'јабука', 'улица', 'зуб', 'шећер',
            'јести', 'продавница', 'нов', 'брат', 'жут', 'нога', 'соба', 'добар', 'цвет', 'зелен',
            'стар', 'брод', 'облак', 'дете', 'небо', 'црвен', 'кухиња', 'уста', 'пиринач', 'писати',
            'море', 'спавати', 'коњ', 'столица', 'врућ', 'кућа', 'река', 'црн', 'бео', 'око',
            'аутомобил', 'снег', 'отац', 'кључ', 'пијаца', 'пити', 'ноћ', 'новац', 'сестра', 'месец'
        ],
        sv: [
            'hej', 'tack', 'ursäkta', 'vad kostar det', 'hej då', 'öppet', 'stängt', 'ingång', 'utgång', 'notan',
            'god natt', 'bröd', 'jag förstår inte', 'god morgon', 'snälla', 'var är det', 'ja', 'hur mår du', 'vi ses i morgon', 'kanske',
            'morgon', 'mor', 'huvud', 'stor', 'träd', 'regn', 'fönster', 'hjärta', 'pojke', 'katt',
            'soppa', 'mjölk', 'berg', 'stjärna', 'flicka', 'ost', 'liten', 'kväll', 'dålig', 'hund',
            'dörr', 'fågel', 'att se', 'bro', 'bok', 'att läsa', 'att gå', 'vän', 'kött', 'att tala',
            'kall', 'sol', 'blå', 'fisk', 'kopp', 'år', 'äpple', 'gata', 'tand', 'socker',
            'att äta', 'affär', 'ny', 'bror', 'gul', 'ben', 'rum', 'bra', 'blomma', 'grön',
            'gammal', 'fartyg', 'moln', 'barn', 'himmel', 'röd', 'kök', 'mun', 'ris', 'att skriva',
            'hav', 'att sova', 'häst', 'stol', 'het', 'hus', 'flod', 'svart', 'vit', 'öga',
            'bil', 'snö', 'far', 'nyckel', 'marknad', 'att dricka', 'natt', 'pengar', 'syster', 'månad'
        ],
        sw: [
            'habari', 'asante', 'samahani', 'bei gani', 'kwaheri', 'wazi', 'imefungwa', 'mlango wa kuingia', 'njia ya kutoka', 'bili',
            'usiku mwema', 'mkate', 'sielewi', 'habari za asubuhi', 'tafadhali', 'iko wapi', 'ndiyo', 'hujambo', 'tuonane kesho', 'labda',
            'asubuhi', 'mama', 'kichwa', 'kubwa', 'mti', 'mvua', 'dirisha', 'moyo', 'mvulana', 'paka',
            'supu', 'maziwa', 'mlima', 'nyota', 'msichana', 'jibini', 'ndogo', 'jioni', 'mbaya', 'mbwa',
            'mlango', 'ndege', 'kuona', 'daraja', 'kitabu', 'kusoma', 'kwenda', 'rafiki', 'nyama', 'kuzungumza',
            'baridi', 'jua', 'bluu', 'samaki', 'kikombe', 'mwaka', 'tufaha', 'mtaa', 'jino', 'sukari',
            'kula', 'duka', 'mpya', 'kaka', 'manjano', 'mguu', 'chumba', 'nzuri', 'ua', 'kijani',
            'kuukuu', 'meli', 'wingu', 'mtoto', 'anga', 'nyekundu', 'jiko', 'mdomo', 'wali', 'kuandika',
            'bahari', 'kulala', 'farasi', 'kiti', 'moto', 'nyumba', 'mto', 'nyeusi', 'nyeupe', 'jicho',
            'gari', 'theluji', 'baba', 'ufunguo', 'soko', 'kunywa', 'usiku', 'pesa', 'dada', 'mwezi'
        ],
        ta: [
            'வணக்கம்', 'நன்றி', 'மன்னிக்கவும்', 'என்ன விலை', 'போய் வருகிறேன்', 'திறந்துள்ளது', 'மூடப்பட்டுள்ளது', 'நுழைவு', 'வெளியேறு', 'பில்',
            'இனிய இரவு', 'ரொட்டி', 'எனக்குப் புரியவில்லை', 'காலை வணக்கம்', 'தயவுசெய்து', 'அது எங்கே இருக்கிறது', 'ஆம்', 'எப்படி இருக்கிறீர்கள்', 'நாளை சந்திப்போம்', 'ஒருவேளை',
            'காலை', 'அம்மா', 'தலை', 'பெரிய', 'மரம்', 'மழை', 'ஜன்னல்', 'இதயம்', 'சிறுவன்', 'பூனை',
            'சூப்', 'பால்', 'மலை', 'நட்சத்திரம்', 'சிறுமி', 'பாலாடைக்கட்டி', 'சிறிய', 'மாலை', 'கெட்ட', 'நாய்',
            'கதவு', 'பறவை', 'பார்', 'பாலம்', 'புத்தகம்', 'படி', 'போ', 'நண்பன்', 'இறைச்சி', 'பேசு',
            'குளிர்ந்த', 'சூரியன்', 'நீலம்', 'மீன்', 'கோப்பை', 'ஆண்டு', 'ஆப்பிள்', 'தெரு', 'பல்', 'சர்க்கரை',
            'சாப்பிடு', 'கடை', 'புதிய', 'சகோதரன்', 'மஞ்சள்', 'கால்', 'அறை', 'நல்ல', 'பூ', 'பச்சை',
            'பழைய', 'கப்பல்', 'மேகம்', 'குழந்தை', 'வானம்', 'சிவப்பு', 'சமையலறை', 'வாய்', 'சோறு', 'எழுது',
            'கடல்', 'தூங்கு', 'குதிரை', 'நாற்காலி', 'சூடான', 'வீடு', 'ஆறு', 'கருப்பு', 'வெள்ளை', 'கண்',
            'கார்', 'பனி', 'அப்பா', 'சாவி', 'சந்தை', 'குடி', 'இரவு', 'பணம்', 'சகோதரி', 'மாதம்'
        ],
        te: [
            'నమస్కారం', 'ధన్యవాదాలు', 'క్షమించండి', 'దీని ధర ఎంత', 'వెళ్ళొస్తాను', 'తెరిచి ఉంది', 'మూసి ఉంది', 'ప్రవేశం', 'నిష్క్రమణ', 'బిల్లు',
            'శుభ రాత్రి', 'రొట్టె', 'నాకు అర్థం కావడం లేదు', 'శుభోదయం', 'దయచేసి', 'అది ఎక్కడ ఉంది', 'అవును', 'ఎలా ఉన్నారు', 'రేపు కలుద్దాం', 'బహుశా',
            'ఉదయం', 'తల్లి', 'తల', 'పెద్ద', 'చెట్టు', 'వర్షం', 'కిటికీ', 'గుండె', 'అబ్బాయి', 'పిల్లి',
            'సూప్', 'పాలు', 'కొండ', 'నక్షత్రం', 'అమ్మాయి', 'జున్ను', 'చిన్న', 'సాయంత్రం', 'చెడు', 'కుక్క',
            'తలుపు', 'పక్షి', 'చూడటం', 'వంతెన', 'పుస్తకం', 'చదవడం', 'వెళ్ళడం', 'స్నేహితుడు', 'మాంసం', 'మాట్లాడటం',
            'చల్లని', 'సూర్యుడు', 'నీలం', 'చేప', 'కప్పు', 'సంవత్సరం', 'ఆపిల్', 'వీధి', 'పన్ను', 'చక్కెర',
            'తినడం', 'దుకాణం', 'కొత్త', 'సోదరుడు', 'పసుపు', 'కాలు', 'గది', 'మంచి', 'పువ్వు', 'ఆకుపచ్చ',
            'పాత', 'ఓడ', 'మేఘం', 'బిడ్డ', 'ఆకాశం', 'ఎరుపు', 'వంటగది', 'నోరు', 'అన్నం', 'రాయడం',
            'సముద్రం', 'నిద్రపోవడం', 'గుర్రం', 'కుర్చీ', 'వేడి', 'ఇల్లు', 'నది', 'నలుపు', 'తెలుపు', 'కన్ను',
            'కారు', 'మంచు', 'తండ్రి', 'తాళం చెవి', 'సంత', 'తాగడం', 'రాత్రి', 'డబ్బు', 'సోదరి', 'నెల'
        ],
        th: [
            'สวัสดี', 'ขอบคุณ', 'ขอโทษ', 'ราคาเท่าไหร่', 'ลาก่อน', 'เปิด', 'ปิด', 'ทางเข้า', 'ทางออก', 'บิล',
            'ราตรีสวัสดิ์', 'ขนมปัง', 'ไม่เข้าใจ', 'อรุณสวัสดิ์', 'กรุณา', 'อยู่ที่ไหน', 'ใช่', 'สบายดีไหม', 'เจอกันพรุ่งนี้', 'บางที',
            'ตอนเช้า', 'แม่', 'หัว', 'ใหญ่', 'ต้นไม้', 'ฝน', 'หน้าต่าง', 'หัวใจ', 'เด็กผู้ชาย', 'แมว',
            'ซุป', 'นม', 'ภูเขา', 'ดาว', 'เด็กผู้หญิง', 'ชีส', 'เล็ก', 'ตอนเย็น', 'ไม่ดี', 'หมา',
            'ประตู', 'นก', 'เห็น', 'สะพาน', 'หนังสือ', 'อ่าน', 'ไป', 'เพื่อน', 'เนื้อ', 'พูด',
            'หนาว', 'ดวงอาทิตย์', 'สีน้ำเงิน', 'ปลา', 'ถ้วย', 'ปี', 'แอปเปิล', 'ถนน', 'ฟัน', 'น้ำตาล',
            'กิน', 'ร้านค้า', 'ใหม่', 'พี่ชาย', 'สีเหลือง', 'ขา', 'ห้อง', 'ดี', 'ดอกไม้', 'สีเขียว',
            'เก่า', 'เรือ', 'เมฆ', 'เด็ก', 'ท้องฟ้า', 'สีแดง', 'ห้องครัว', 'ปาก', 'ข้าว', 'เขียน',
            'ทะเล', 'นอน', 'ม้า', 'เก้าอี้', 'ร้อน', 'บ้าน', 'แม่น้ำ', 'สีดำ', 'สีขาว', 'ตา',
            'รถยนต์', 'หิมะ', 'พ่อ', 'กุญแจ', 'ตลาด', 'ดื่ม', 'กลางคืน', 'เงิน', 'พี่สาว', 'เดือน'
        ],
        tl: [
            'kumusta', 'salamat', 'paumanhin', 'magkano ito', 'paalam', 'bukas', 'sarado', 'pasukan', 'labasan', 'ang bayarin',
            'magandang gabi', 'tinapay', 'hindi ko maintindihan', 'magandang umaga', 'pakiusap', 'nasaan ito', 'oo', 'kumusta ka', 'kita tayo bukas', 'siguro',
            'umaga', 'nanay', 'ulo', 'malaki', 'puno', 'ulan', 'bintana', 'puso', 'batang lalaki', 'pusa',
            'sopas', 'gatas', 'bundok', 'bituin', 'batang babae', 'keso', 'maliit', 'dapit-hapon', 'masama', 'aso',
            'pinto', 'ibon', 'makita', 'tulay', 'aklat', 'magbasa', 'pumunta', 'kaibigan', 'karne', 'magsalita',
            'malamig', 'araw', 'asul', 'isda', 'tasa', 'taon', 'mansanas', 'kalye', 'ngipin', 'asukal',
            'kumain', 'tindahan', 'bago', 'kapatid na lalaki', 'dilaw', 'binti', 'kuwarto', 'mabuti', 'bulaklak', 'berde',
            'luma', 'barko', 'ulap', 'bata', 'langit', 'pula', 'kusina', 'bibig', 'kanin', 'sumulat',
            'dagat', 'matulog', 'kabayo', 'upuan', 'mainit', 'bahay', 'ilog', 'itim', 'puti', 'mata',
            'kotse', 'niyebe', 'tatay', 'susi', 'palengke', 'uminom', 'gabi', 'pera', 'kapatid na babae', 'buwan'
        ],
        tr: [
            'merhaba', 'teşekkürler', 'affedersiniz', 'bu ne kadar', 'hoşça kalın', 'açık', 'kapalı', 'giriş', 'çıkış', 'hesap',
            'iyi geceler', 'ekmek', 'anlamıyorum', 'günaydın', 'lütfen', 'o nerede', 'evet', 'nasılsın', 'yarın görüşürüz', 'belki',
            'sabah', 'anne', 'baş', 'büyük', 'ağaç', 'yağmur', 'pencere', 'kalp', 'erkek çocuk', 'kedi',
            'çorba', 'süt', 'dağ', 'yıldız', 'kız', 'peynir', 'küçük', 'akşam', 'kötü', 'köpek',
            'kapı', 'kuş', 'görmek', 'köprü', 'kitap', 'okumak', 'gitmek', 'arkadaş', 'et', 'konuşmak',
            'soğuk', 'güneş', 'mavi', 'balık', 'fincan', 'yıl', 'elma', 'sokak', 'diş', 'şeker',
            'yemek', 'dükkân', 'yeni', 'erkek kardeş', 'sarı', 'bacak', 'oda', 'iyi', 'çiçek', 'yeşil',
            'eski', 'gemi', 'bulut', 'çocuk', 'gökyüzü', 'kırmızı', 'mutfak', 'ağız', 'pirinç', 'yazmak',
            'deniz', 'uyumak', 'at', 'sandalye', 'sıcak', 'ev', 'nehir', 'siyah', 'beyaz', 'göz',
            'araba', 'kar', 'baba', 'anahtar', 'pazar', 'içmek', 'gece', 'para', 'kız kardeş', 'ay'
        ],
        uk: [
            'привіт', 'дякую', 'вибачте', 'скільки коштує', 'до побачення', 'відчинено', 'зачинено', 'вхід', 'вихід', 'рахунок',
            'на добраніч', 'хліб', 'я не розумію', 'доброго ранку', 'будь ласка', 'де це', 'так', 'як справи', 'до завтра', 'можливо',
            'ранок', 'мати', 'голова', 'великий', 'дерево', 'дощ', 'вікно', 'серце', 'хлопчик', 'кіт',
            'суп', 'молоко', 'гора', 'зірка', 'дівчинка', 'сир', 'маленький', 'вечір', 'поганий', 'собака',
            'двері', 'птах', 'бачити', 'міст', 'книга', 'читати', 'йти', 'друг', 'м\'ясо', 'говорити',
            'холодний', 'сонце', 'синій', 'риба', 'чашка', 'рік', 'яблуко', 'вулиця', 'зуб', 'цукор',
            'їсти', 'магазин', 'новий', 'брат', 'жовтий', 'нога', 'кімната', 'добрий', 'квітка', 'зелений',
            'старий', 'корабель', 'хмара', 'дитина', 'небо', 'червоний', 'кухня', 'рот', 'рис', 'писати',
            'море', 'спати', 'кінь', 'стілець', 'гарячий', 'будинок', 'річка', 'чорний', 'білий', 'око',
            'машина', 'сніг', 'батько', 'ключ', 'ринок', 'пити', 'ніч', 'гроші', 'сестра', 'місяць'
        ],
        vi: [
            'xin chào', 'cảm ơn', 'xin lỗi', 'bao nhiêu tiền', 'tạm biệt', 'mở cửa', 'đóng cửa', 'lối vào', 'lối ra', 'hóa đơn',
            'chúc ngủ ngon', 'bánh mì', 'tôi không hiểu', 'chào buổi sáng', 'làm ơn', 'nó ở đâu', 'vâng', 'bạn khỏe không', 'hẹn gặp lại ngày mai', 'có lẽ',
            'buổi sáng', 'mẹ', 'đầu', 'lớn', 'cây', 'mưa', 'cửa sổ', 'trái tim', 'cậu bé', 'mèo',
            'súp', 'sữa', 'núi', 'ngôi sao', 'cô bé', 'phô mai', 'nhỏ', 'buổi tối', 'xấu', 'chó',
            'cửa', 'chim', 'nhìn thấy', 'cây cầu', 'sách', 'đọc', 'đi', 'bạn', 'thịt', 'nói',
            'lạnh', 'mặt trời', 'màu xanh dương', 'cá', 'cốc', 'năm', 'táo', 'đường phố', 'răng', 'đường',
            'ăn', 'cửa hàng', 'mới', 'anh trai', 'màu vàng', 'chân', 'phòng', 'tốt', 'hoa', 'màu xanh lá',
            'cũ', 'tàu thủy', 'mây', 'đứa trẻ', 'bầu trời', 'màu đỏ', 'nhà bếp', 'miệng', 'cơm', 'viết',
            'biển', 'ngủ', 'ngựa', 'ghế', 'nóng', 'nhà', 'sông', 'màu đen', 'màu trắng', 'mắt',
            'xe hơi', 'tuyết', 'bố', 'chìa khóa', 'chợ', 'uống', 'ban đêm', 'tiền', 'chị gái', 'tháng'
        ],
        zh: [
            '你好', '谢谢', '打扰一下', '多少钱', '再见', '营业中', '已关门', '入口', '出口', '账单',
            '晚安', '面包', '我不明白', '早上好', '请', '在哪里', '是', '你好吗', '明天见', '也许',
            '早上', '妈妈', '头', '大', '树', '雨', '窗户', '心', '男孩', '猫',
            '汤', '牛奶', '山', '星星', '女孩', '奶酪', '小', '傍晚', '坏', '狗',
            '门', '鸟', '看见', '桥', '书', '读', '去', '朋友', '肉', '说',
            '冷', '太阳', '蓝色', '鱼', '杯子', '年', '苹果', '街道', '牙齿', '糖',
            '吃', '商店', '新', '哥哥', '黄色', '腿', '房间', '好', '花', '绿色',
            '旧', '船', '云', '孩子', '天空', '红色', '厨房', '嘴', '米饭', '写',
            '海', '睡觉', '马', '椅子', '热', '房子', '河', '黑色', '白色', '眼睛',
            '汽车', '雪', '爸爸', '钥匙', '市场', '喝', '夜晚', '钱', '姐姐', '月份'
        ]
    };

    /*
     * Two names for one column.
     *
     * The dropdowns list whatever tags the browser knows, and some of those are
     * two ways of saying the same thing: Norwegian is offered as both `no` and
     * `nb`, and the entries above are the same under either. Somebody who
     * picked the one spelled differently should not be told there is nothing
     * written for their language.
     *
     * Only for tags that read the same. Nynorsk is not here, because it is not
     * Bokmål spelled another way.
     */
    const SAME_AS = { nb: 'no' };

    const column = (tag) => SAME_AS[tag] || tag;

    // The rows of the set a pair is given; the rest are the bank's
    const STARTER = 20;

    // The words of a pair as cards, rows `from` to `to`, fresh on every call -- see starter
    const cards = (learn, translation, from, to) => {
        const a = column(learn);
        const b = column(translation);

        if (!vocab.has(a) || !vocab.has(b) || a === b) return null;

        return WORDS[a].slice(from, to).map((word, row) => ({
            original: word,
            translation: WORDS[b][from + row],
            repetitions: []
        }));
    };

    vocab.has = (tag) => Object.prototype.hasOwnProperty.call(WORDS, column(tag));

    vocab.languages = () => Object.keys(WORDS);

    /*
     * The words of the one set a pair gets, built fresh on every call.
     *
     * Fresh because what comes out of here can end up in the store — a set that
     * is played becomes one of yours — and the store writes into what it is
     * given: languages onto words, repetitions as they are answered. One shared
     * array would hand the next reader somebody else's progress.
     *
     * An unknown language, or the same one twice, gives nothing rather than an
     * empty set: there is no set to show, and a card with no words in it says
     * there is one.
     */
    vocab.starter = (learn, translation) => cards(learn, translation, 0, STARTER);

    /*
     * The words the piggy bank offers a pair, in the order they are offered -- see
     * calendar.js, which passes over the ones the player has already.
     */
    vocab.reserve = (learn, translation) => cards(learn, translation, STARTER, Infinity);
}
vocab();
