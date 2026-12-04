# ThreatScope DnD: Voice Script

Lines to record (or feed to a TTS voice) for the game. Three languages: EN, RU, KK.
Kazakh is a draft: **a native speaker must read it before recording** (same rule as `src/i18n/kk.todo-review.md`).
Terms match the game UI: weak spot = әлсіз жер, bad hacker = жаман хакер, hero = қаһарман, AI = ЖИ, curse = қарғыс.

## Voices

| Tag | Who | How it sounds | Lines |
|---|---|---|---|
| **ORC** | The Oracle, mentor and narrator | Dry, warm, campy. A tired wizard who has seen every bad password. Slow on the punchline. | most of them |
| **BH** | The Bad Hacker, boss | Smug, low, quiet. Never shouts. Likes his own jokes. | boss fight |
| **BRK** | Auction Broker | Fast, oily, friendly like a used-spell salesman. | auction |
| **LENS** | ThreatScope Lens | Calm, clean, a little robotic. Short. Can be a TTS voice on purpose. | Lens |

Rules for every line: plain words, one idea, **under 8 seconds** (most under 4). No real exploit steps. 16+ humor only.
Do not name real companies, people or products (except ThreatScope in the last two lines).

## Recording and file notes

- Mono, 44.1 kHz WAV while recording, export to `.ogg` (small, plays in Chrome, Edge and Electron).
- Same room and mic distance for all lines of one voice. Leave 0.3 s of silence at the start and end.
- File name: `<id>.<lang>.ogg`, for example `orc_welcome.ru.ogg`, in `public/audio/<lang>/`.
- Give each line 2 takes (neutral, then more energetic). Pick the best later.
- Priority: **P1** = needed for the 3-minute pitch and Quick Mission. **P2** = full game. **P3** = extra variety.
- Suggestion: record all of P1 first (about 35 lines, 20 minutes), then P2.

---

## 1. Title and intro (ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| orc_welcome | 1 | Welcome, hero. Companies are dungeons, and weak spots are the cracks. Find them before the bad hackers do. | Добро пожаловать, герой. Компании это подземелья, а слабые места это трещины. Найди их раньше плохих хакеров. | Қош келдің, қаһарман. Компаниялар зындан, ал әлсіз жерлер жарықтар. Оларды жаман хакерлерден бұрын тап. |
| orc_intro_find | 1 | Find. Walk in, roll the dice, spot the weak places. | Найди. Зайди, брось кубик, отыщи слабые места. | Тап. Кір, кубикті лақтыр, әлсіз жерлерді тап. |
| orc_intro_fix | 1 | Fix. Tell the company. Good hackers earn trust, experience and skills. | Исправь. Расскажи компании. Хорошие хакеры получают доверие, опыт и навыки. | Түзе. Компанияға хабарла. Жақсы хакерлер сенім, тәжірибе және дағды алады. |
| orc_intro_level | 1 | Level up. AI magic is powerful, but every spell comes with a curse. | Расти. Магия ИИ сильна, но у каждого заклинания есть проклятье. | Өс. ЖИ сиқыры күшті, бірақ әр сиқырдың қарғысы бар. |
| orc_class_guardian | 2 | A Guardian. You fix what others only find. | Страж. Ты чинишь то, что другие только находят. | Қорғаушы. Басқалар тек тапқанды сен түзейсің. |
| orc_class_scout | 2 | A Scout. Nothing hides from sharp eyes. | Разведчик. От зоркого глаза ничего не скроется. | Барлаушы. Өткір көзден ештеңе жасырынбайды. |
| orc_class_analyst | 2 | An Analyst. You tame the AI magic. Mostly. | Аналитик. Ты приручаешь магию ИИ. Почти всегда. | Талдаушы. Сен ЖИ сиқырын бағындырасың. Көбіне. |
| orc_hero_ready | 2 | Good name. Now go earn the title of Dungeon Master. | Хорошее имя. Теперь заработай титул Мастера подземелий. | Жақсы есім. Енді Зындан шебері атағын жеңіп ал. |

## 2. Contract (ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| orc_contract_new | 1 | A company needs you. They hired you, so this is a fully legal quest. | Компании нужна твоя помощь. Они наняли тебя, так что квест вполне законный. | Бір компанияға сен керексің. Олар сені жалдады, сондықтан бұл толық заңды тапсырма. |
| orc_contract_accept | 2 | Contract signed. Into the dungeon. | Контракт подписан. В подземелье. | Келісімшарт қол қойылды. Зынданға кірдік. |
| orc_contract_rules | 2 | Remember: we show what is wrong and how to fix it. Never how to break in. | Помни: мы показываем, что не так и как это исправить. Не как взломать. | Есіңде болсын: біз не бұзық екенін және қалай түзеуді көрсетеміз. Қалай бұзуды емес. |

## 3. Rooms (ORC), when the hero enters

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| orc_room_reception | 1 | The Castle Gate. Where everyone logs in, and everyone forgets something. | Врата замка. Здесь все входят, и все что-нибудь забывают. | Қамал қақпасы. Мұнда бәрі кіреді, бәрі бірдеңені ұмытады. |
| orc_room_server | 1 | The Rune Server Tower. Old stones, old software. Careful. | Башня рунных серверов. Старые камни, старый софт. Осторожно. | Руна сервер мұнарасы. Ескі тастар, ескі бағдарлама. Абайла. |
| orc_room_vault | 1 | The Treasure Vault. The door is locked with a cipher. Decrypt it. | Хранилище сокровищ. Дверь закрыта шифром. Расшифруй его. | Қазына қоймасы. Есік шифрмен жабық. Шифрды аш. |
| orc_room_network | 1 | The Drawbridge Network. Everything connects here. That is the problem. | Подъёмный мост сети. Здесь всё соединено. В этом и проблема. | Көпір желісі. Мұнда бәрі байланысқан. Мәселе де сонда. |

## 4. Dice and search (ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| orc_roll_prompt | 2 | Roll the dice. Let fate decide. | Бросай кубик. Пусть решит судьба. | Кубикті лақтыр. Тағдыр шешсін. |
| orc_found | 1 | A weak spot! Look at it glow. | Слабое место! Смотри, как светится. | Әлсіз жер! Қара, қалай жарқырап тұр. |
| orc_found_alt | 3 | There it is. The crack in the wall. | Вот оно. Трещина в стене. | Міне. Қабырғадағы жарық. |
| orc_nothing | 2 | Nothing here. Try again. | Здесь ничего. Попробуй ещё. | Мұнда ештеңе жоқ. Қайта көр. |
| orc_crit_success | 1 | A perfect roll! Even I am impressed. | Идеальный бросок! Даже я впечатлён. | Тамаша лақтыру! Тіпті мен таң қалдым. |
| orc_crit_fail | 1 | A natural one. The dice have a sense of humor. | Единица. У кубиков есть чувство юмора. | Бір ғана ұпай. Кубиктердің әзіл сезімі бар. |
| orc_room_clear | 3 | Nothing more to find here. On to the next room. | Больше здесь ничего нет. Идём дальше. | Мұнда енді ештеңе жоқ. Келесі бөлмеге. |
| orc_tokens_refill | 3 | Tokens refilled. A good rest is also a skill. | Токены восстановлены. Хороший отдых тоже навык. | Токендер қалпына келді. Жақсы демалу да дағды. |
| orc_no_tokens | 2 | Out of Tokens. Even magic needs a nap. | Токены кончились. Даже магии нужен сон. | Токендер таусылды. Сиқырға да ұйқы керек. |

## 5. Report or sell (ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| orc_decide | 1 | Report it, or sell it? Choose wisely. | Сообщить или продать? Выбирай мудро. | Хабарлайсың ба, әлде сатасың ба? Ақылмен таңда. |
| orc_reported | 1 | Reported. The company is safer, and your name means something. | Сообщено. Компания в безопасности, а твоё имя чего-то стоит. | Хабарланды. Компания қауіпсіз, сенің атың бағалы. |
| orc_sold | 1 | Sold. Enjoy the gold. Somebody else is enjoying your weak spot. | Продано. Наслаждайся золотом. Кто-то другой наслаждается твоим слабым местом. | Сатылды. Алтынға қуан. Ал сенің әлсіз жеріңе басқа біреу қуанып жатыр. |
| orc_trust_up | 3 | Trust goes up. Better contracts are coming. | Доверие растёт. Скоро будут лучшие контракты. | Сенім өсті. Жақсырақ келісімшарттар келеді. |
| orc_greed_up | 3 | Greed is rising. Gold feels good, but it is not free. | Жадность растёт. Золото приятно, но оно не бесплатно. | Ашкөздік өсіп жатыр. Алтын жақсы, бірақ тегін емес. |

## 6. Auction (BRK and ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| brk_hello | 1 | Welcome to the Auction, friend. No questions, only offers. | Добро пожаловать на Аукцион, друг. Никаких вопросов, только предложения. | Аукционға қош келдің, дос. Сұрақ жоқ, тек ұсыныс бар. |
| brk_offer | 1 | I will pay good gold for that little weak spot. Very good gold. | Я заплачу хорошее золото за это маленькое слабое место. Очень хорошее. | Мен сол кішкентай әлсіз жер үшін жақсы алтын төлеймін. Өте жақсы алтын. |
| brk_raise | 2 | Fine, fine. You drive a hard bargain. I go higher. | Ладно, ладно. Ты умеешь торговаться. Поднимаю цену. | Жарайды, жарайды. Саудаласа білесің. Бағаны көтеремін. |
| brk_deal | 1 | A pleasure doing business. You will not see me again. You will see my friend. | Приятно иметь дело. Меня ты больше не увидишь. Увидишь моего друга. | Саудаңа рақмет. Мені енді көрмейсің. Менің досымды көресің. |
| brk_refused | 2 | You refuse? Everyone says that. Until they see the price. | Отказываешься? Все так говорят. Пока не увидят цену. | Бас тартасың ба? Бәрі солай дейді. Бағаны көргенше. |
| orc_auction_warn | 1 | Selling helps the bad hacker. Remember that when the boss arrives. | Продажа помогает плохому хакеру. Вспомни об этом, когда придёт босс. | Сату жаман хакерге көмектеседі. Бас жау келгенде осыны ұмытпа. |

## 7. Skills and curses (ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| orc_levelup | 1 | Level up! You get a skill point. Spend it well. | Новый уровень! Ты получаешь очко навыка. Потрать с умом. | Деңгей өсті! Саған дағды ұпайы берілді. Ақылмен жұмса. |
| orc_skill_learned | 2 | A new skill learned. Power is nice. Now find its curse. | Новый навык изучен. Сила это хорошо. Теперь найди его проклятье. | Жаңа дағды үйренілді. Күш жақсы. Енді оның қарғысын тап. |
| orc_scroll_found | 2 | A skill scroll! Chests are generous to the curious. | Свиток навыка! Сундуки щедры к любопытным. | Дағды шиыршығы! Сандықтар қызығушыларға жомарт. |
| orc_spell_rune | 2 | A spell without a rune is a gamble. Learn both. | Заклинание без руны это азартная игра. Учи и то, и другое. | Рунасыз сиқыр бұл құмар ойын. Екеуін де үйрен. |
| orc_curse_hallucination | 1 | Hallucination. The AI made that up. It sounded so sure, too. | Галлюцинация. ИИ это выдумал. И звучал так уверенно. | Галлюцинация. ЖИ мұны ойдан шығарды. Қайта сенімді естілді. |
| orc_curse_overtrust | 1 | Over-trust. You let the AI fix it alone, and it broke something that worked. | Слепое доверие. Ты дал ИИ всё починить самому, и он сломал то, что работало. | Артық сенім. ЖИ-ге жалғыз түзетуге рұқсат бердің, ол жұмыс істеп тұрғанды бұзды. |
| orc_curse_prompt_trick | 1 | A prompt trick. Bad words steered the Oracle. Yes, even me. | Подмена запроса. Плохие слова увели Оракула в сторону. Да, даже меня. | Сұранысты алдау. Жаман сөздер Оракулды бұрып әкетті. Иә, мені де. |
| orc_curse_data_leak | 1 | Data leak. A secret slipped into the spell. Never feed secrets to a spell. | Утечка данных. Секрет попал в заклинание. Никогда не скармливай секреты заклинаниям. | Деректер ағып кетті. Құпия сиқырға түсіп кетті. Сиқырға ешқашан құпия берме. |
| orc_curse_deepfake | 1 | Deepfake. A fake voice fooled you. Call back on a number you know. | Дипфейк. Тебя обманул поддельный голос. Перезвони на номер, который знаешь. | Дипфейк. Жалған дауыс сені алдады. Өзің білетін нөмірге қайта қоңырау шал. |
| orc_curse_cured | 1 | Cured. The right rune breaks the curse. | Излечено. Правильная руна снимает проклятье. | Емделді. Дұрыс руна қарғысты бұзады. |
| orc_curse_cost | 3 | That curse cost you. Learn the cure rune and it will not happen again. | Проклятье тебе дорого обошлось. Выучи руну-противоядие, и этого не повторится. | Қарғыс саған қымбатқа түсті. Қарсы руна үйрен, енді қайталанбайды. |
| orc_combo | 3 | A combo! Two skills, one stronger result. | Комбо! Два навыка, результат сильнее. | Комбо! Екі дағды, нәтиже күштірек. |

## 8. ThreatScope Lens (LENS and ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| orc_lens_unlock | 1 | The ThreatScope Lens. An enchanted eye. It sees the signals, and the arcs of attack. | Линза ThreatScope. Зачарованный глаз. Он видит сигналы и дуги атак. | ThreatScope линзасы. Сиқырланған көз. Ол белгілерді және шабуыл доғаларын көреді. |
| lens_ready | 1 | Lens active. Ask me anything about this company. | Линза активна. Спроси меня о чём угодно про эту компанию. | Линза қосылды. Осы компания туралы кез келген нәрсені сұра. |
| lens_thinking | 2 | Reading the signals. One moment. | Читаю сигналы. Одну секунду. | Белгілерді оқып жатырмын. Бір сәт. |
| lens_weakest_room | 2 | The weakest room is marked. Follow the red glow. | Самая слабая комната отмечена. Следуй за красным свечением. | Ең әлсіз бөлме белгіленді. Қызыл жарқылды ізде. |
| lens_arcs | 2 | Attack arcs detected. See how they bounce from room to room. | Обнаружены дуги атаки. Смотри, как они отскакивают из комнаты в комнату. | Шабуыл доғалары табылды. Олардың бөлмеден бөлмеге қалай секіретінін қара. |
| lens_no_tokens | 3 | Not enough Tokens for the Lens. | Не хватает токенов для Линзы. | Линза үшін токен жеткіліксіз. |
| orc_lens_decoy | 1 | The Lens was fooled by a fake signal. Never trust one eye. Double-check. | Линзу обманул фальшивый сигнал. Не верь одному глазу. Проверяй дважды. | Линзаны жалған белгі алдады. Бір көзге сенбе. Қос тексеріс жаса. |

## 9. Vault cipher (ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| orc_cipher_start | 1 | The vault door is sealed with a cipher. Decode the word to open it. | Дверь хранилища запечатана шифром. Расшифруй слово, чтобы открыть. | Қойма есігі шифрмен бекітілген. Ашу үшін сөзді шеш. |
| orc_cipher_hint | 2 | Look at the pattern. Each letter moves the same way. | Посмотри на закономерность. Каждая буква сдвигается одинаково. | Заңдылыққа қара. Әр әріп бірдей жылжиды. |
| orc_cipher_wrong | 2 | Not quite. Try again. | Не совсем. Попробуй ещё. | Дәл емес. Қайта көр. |
| orc_cipher_open | 1 | The door opens! Decryption is a hero's skill. | Дверь открыта! Расшифровка это навык героя. | Есік ашылды! Шифрды ашу ол қаһарманның дағдысы. |

## 10. Boss fight (BH and ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| bh_intro | 1 | Well, well. Another good hacker. I have been waiting. | Так, так. Ещё один хороший хакер. Я ждал. | Міне, міне. Тағы бір жақсы хакер. Мен күтіп едім. |
| bh_intro_sold | 1 | You sold me the weak spot. Thank you. It was a lovely gift. | Ты продал мне слабое место. Спасибо. Это был чудесный подарок. | Сен маған әлсіз жерді саттың. Рақмет. Керемет сыйлық болды. |
| bh_phish | 1 | Your weak password is my front door. | Твой слабый пароль это моя парадная дверь. | Сенің әлсіз құпиясөзің менің кіре берісім. |
| bh_malware | 1 | One click on my gift and your files are mine. | Один клик по моему подарку, и твои файлы мои. | Менің сыйлығыма бір басу, сонда файлдарың менікі. |
| bh_steal | 1 | Thanks for leaving the vault unlocked. | Спасибо, что оставил хранилище открытым. | Қойманы ашық қалдырғаныңа рақмет. |
| bh_spread | 1 | This weak spot leads to the next room. And the next. | Это слабое место ведёт в следующую комнату. И в следующую. | Бұл әлсіз жер келесі бөлмеге апарады. Және одан кейінгісіне. |
| bh_ricochet | 1 | Ricochet. Room to room, system to system. You cannot catch me. | Рикошет. Из комнаты в комнату, из системы в систему. Тебе меня не поймать. | Рикошет. Бөлмеден бөлмеге, жүйеден жүйеге. Мені ұстай алмайсың. |
| bh_hit | 2 | Your shield cracks. That is only the beginning. | Твой щит трещит. Это только начало. | Қалқаның жарылды. Бұл жай ғана бастамасы. |
| bh_blocked | 2 | Blocked? Hm. Lucky. | Заблокировал? Хм. Повезло. | Бөгеп тастадың ба? Хм. Бақытты екенсің. |
| bh_defeated | 1 | No. How did you stop me? I had a perfect plan. | Нет. Как ты меня остановил? У меня был идеальный план. | Жоқ. Мені қалай тоқтаттың? Менің тамаша жоспарым бар еді. |
| orc_boss_algorithm | 1 | Build your algorithm. Detect, block, fix, recover. The order matters. | Построй свой алгоритм. Обнаружь, заблокируй, исправь, восстанови. Порядок важен. | Алгоритміңді құр. Анықта, бөгет қой, түзе, қалпына келтір. Реті маңызды. |
| orc_boss_tip | 3 | Tip: detect first. You cannot fix what you cannot see. | Совет: сначала обнаружь. Нельзя чинить то, чего не видишь. | Кеңес: алдымен анықта. Көрмегенді түзей алмайсың. |
| orc_boss_won | 1 | The attack failed! The company is safe. | Атака провалилась! Компания в безопасности. | Шабуыл сәтсіз болды! Компания қауіпсіз. |
| orc_boss_no_hits | 2 | The attack never even started. You reported everything. That is how it is done. | Атака даже не началась. Ты сообщил обо всём. Вот как это делается. | Шабуыл тіпті басталмады. Бәрін хабарладың. Дұрысы осы. |
| orc_boss_lost | 1 | The company was hit hard. Learn, then try again. | Компания сильно пострадала. Учись и попробуй снова. | Компания қатты зардап шекті. Үйрен де, қайта көр. |

## 11. Ending and ranks (ORC)

| ID | P | EN | RU | KK |
|---|---|---|---|---|
| orc_end_won | 1 | Well done, hero. Another company sleeps safely tonight. | Отлично, герой. Ещё одна компания спит спокойно. | Жарайсың, қаһарман. Тағы бір компания бүгін тыныш ұйықтайды. |
| orc_rank_apprentice | 3 | Apprentice. Everyone starts somewhere. | Ученик. Все с чего-то начинают. | Шәкірт. Бәрі бір жерден бастайды. |
| orc_rank_scout | 3 | Scout. You are starting to see the cracks. | Разведчик. Ты начинаешь видеть трещины. | Барлаушы. Жарықтарды көре бастадың. |
| orc_rank_warden | 3 | Warden. The company trusts you now. | Страж. Теперь компания тебе доверяет. | Күзетші. Енді компания саған сенеді. |
| orc_rank_dm | 1 | Dungeon Master. You did it. The title is yours. | Мастер подземелий. Ты сделал это. Титул твой. | Зындан шебері. Сен жасадың. Атақ сенікі. |
| orc_habits_intro | 1 | Five habits for tomorrow. Take them out of the game. | Пять привычек на завтра. Забери их из игры с собой. | Ертеңге бес әдет. Оларды ойыннан өзіңмен ала кет. |
| orc_habit_1 | 2 | Use strong, different passwords. | Используй сильные, разные пароли. | Күшті, әртүрлі құпиясөздерді қолдан. |
| orc_habit_2 | 2 | Turn on two-step login. | Включи двухэтапный вход. | Екі қадамды кіруді қос. |
| orc_habit_3 | 2 | Install updates quickly. | Быстро ставь обновления. | Жаңартуларды тез орнат. |
| orc_habit_4 | 2 | Keep backups you can restore. | Храни резервные копии, которые можно восстановить. | Қалпына келетін сақтық көшірмелерді сақта. |
| orc_habit_5 | 2 | Double-check what AI tells you. | Перепроверяй то, что говорит ИИ. | ЖИ айтқанды қайта тексер. |
| orc_outro_threatscope | 1 | You learned these habits. ThreatScope shows them live. | Ты выучил эти привычки. ThreatScope показывает их вживую. | Сен бұл әдеттерді үйрендің. ThreatScope оларды тікелей көрсетеді. |
| orc_outro_retry | 3 | Care for another contract? The companies keep calling. | Возьмёшь ещё один контракт? Компании продолжают звонить. | Тағы бір келісімшарт аласың ба? Компаниялар қоңырау шалып тұр. |

## 12. Idle hints (ORC, random pick, P3)

These reuse the Oracle lines already in `src/content/cache/en.json`, so the text and the audio stay in sync.

| ID | EN | RU | KK |
|---|---|---|---|
| orc_idle_01 | The logs never lie. People do. | Логи не лгут. Люди лгут. | Логтар өтірік айтпайды. Адамдар айтады. |
| orc_idle_02 | Double-check the answer. Even good magic makes things up. | Перепроверь ответ. Даже хорошая магия выдумывает. | Жауапты қайта тексер. Жақсы сиқыр да ойдан шығарады. |
| orc_idle_03 | Report first, brag later. Trust is worth more than gold. | Сначала сообщи, хвастайся потом. Доверие дороже золота. | Алдымен хабарла, мақтан кейін. Сенім алтыннан қымбат. |
| orc_idle_04 | Weak spots are like cracks in ice. Better to find them on a calm day. | Слабые места как трещины во льду. Лучше найти их в спокойный день. | Әлсіз жерлер мұздағы жарық сияқты. Оларды тыныш күні тапқан жөн. |
| orc_idle_05 | Small habits beat big heroes: updates, backups, two-step login. | Маленькие привычки сильнее больших героев: обновления, копии, двухэтапный вход. | Кішкентай әдеттер үлкен қаһармандардан күшті: жаңарту, көшірме, екі қадамды кіру. |
| orc_idle_06 | The Auction pays fast, but the bill comes with the boss. | Аукцион платит быстро, но счёт приходит вместе с боссом. | Аукцион тез төлейді, бірақ шот босспен бірге келеді. |
| orc_idle_07 | Ask the Lens before you move. Then ask it again. | Спроси Линзу, прежде чем идти. А потом спроси ещё раз. | Жүрмес бұрын линзадан сұра. Сосын қайта сұра. |

---

## Counts and suggestions

- 93 lines per language. **P1 is 46 lines**, which covers a full Quick Mission and the pitch demo.
- Casting: one actor can do ORC and BRK with a pitch change; BH needs a clearly different voice. LENS can be TTS or a processed voice (light vocoder, a little reverb).
- Kazakh: no good free TTS voice exists for it, so real recording is the better path. For Russian and English, a TTS fallback is possible if time runs out.
- Game code: key each clip by `id` and play it when the matching event fires (for example `dice.found` plays `orc_found`). A mute button and volume slider belong in Settings.
- When a line changes text, update `src/i18n/*.json` and the cache in the same commit so subtitles and audio never differ.
