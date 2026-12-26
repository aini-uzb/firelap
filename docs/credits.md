# Откуда взяты звуки и картинки

Здесь только то, что добавлено вместе с поверхностями и ударами. Чужих записей и текстур в этой части нет.

| Что | Где | Источник |
|---|---|---|
| Качение по асфальту, брусчатке, траве, гравию; визг и шорох шин; ветки изгороди | `game/foley.js`, имена `L_...` | Считается формулами при запуске игры. Записей нет |
| Удары: отбойник, щит из листа, бетон, дерево, изгородь, витрина, посадка, стыки моста | `game/foley.js` | Считается формулами. Поверх звучат прежние слои из `game/assets/sfx.json` |
| Эхо тоннеля и улицы | `game/foley.js`, `space()` | Считается формулами |
| Голоса моторов | `game/sound.js`, таблица `ENG` | Считается формулами: порядок вспышек, длина труб, турбины |
| Способности, взрывы, дождь, стекло, кнопки и награды | `game/assets/sfx.json` | Свои, считает `tools/sound/sfx.mjs`: толчки, шум, дуги, пламя, звон тел. Чужих записей нет |
| Музыка: меню, мастерская, гонка в городе и в лесу, итоги | `game/assets/music` | Сочинена для этой игры и сыграна программой `tools/sound/music.mjs`, инструменты тоже из формул. Чужих записей, семплов и нот нет, разрешений ни у кого спрашивать не нужно |
| Трещины, битум и масло на дороге | `game/assets/road_d.jpg` | Рисует `tools/models/road_detail.py`, рисунок свой |

Если понадобится живая запись, брать только с лицензией CC0 (например, kenney.nl или раздел CC0 на freesound.org) и дописывать сюда автора и ссылку.

# Эффекты

| Что | Где | Источник |
|---|---|---|
| Огненные шары, `fx_fire.webp`, `fx_fire2.webp` | `game/assets` | [Explosion02HD и Explosion01](https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks), Unity Labs, статья Thomas Iché, лицензия CC0. Разложены на жар, плотность и свет, движение между кадрами посчитано отдельно (`*_v.webp`), сборка `docs/fx_tex.py` |
| Клубы дыма, `fx_smoke.webp` | `game/assets` | WispySmoke01 и WispySmoke03, там же, CC0 |
| Пламя, `flame.webp` | `game/assets` | было в игре раньше |
| Молнии, ленты, искры, щит, волна, гроза, воронка, заслон, комета, свет, преломление воздуха, значки на дороге | `game/fxl.js`, `vfx.js`, `bfx.js`, `arms.js` | Считается формулами, код свой. Приёмы подсмотрены в разборах: слоистый взрыв [Battlefront II](https://simonschreibt.de/gat/battlefront-ii-layered-explosion/), поток между кадрами [Lorenzo HS](https://loronsodev.github.io/posts/explosion-fx), следы снарядов [Returnal](https://housemarque.com/news/2021/9/15/returnal-vfx-breakdown). Код оттуда не брали |

# Машины

Кузова и диски шести машин сделаны из чужих моделей со свободной лицензией. Все переработаны: собраны заново по панелям, упрощены, добавлены подкрылки, пол, салон, затенение, обвес (`tools/blender/real.py`, `rims.py`, `kit_real.py`). Копии взяты из открытого каталога [Objaverse](https://huggingface.co/datasets/allenai/objaverse), там у каждой указана лицензия CC BY 4.0.

| В игре | Модель | Автор | Лицензия сейчас на Sketchfab |
|---|---|---|---|
| Lamborghini Countach | [2021 Lamborghini Countach LPI 800-4](https://sketchfab.com/3d-models/2021-lamborghini-countach-lpi-800-4-d76b94884432422b966d1a7f8815afb5) | Lexyc16 | CC BY-NC: **только не для продажи** (в каталоге была CC BY) |
| Bugatti Veyron | [Bugatti Veyron 16.4](https://sketchfab.com/3d-models/bugatti-veyron-164-f5e9b76a11604276aacd468c8332f4ea) | Abdul.Hannan | CC BY |
| McLaren 570S | [Mclaren 570S Coupè](https://sketchfab.com/3d-models/mclaren-570s-coupe-869feee8011d4803894318f6f0ddf2c6) | MMC Works | CC BY |
| Koenigsegg Regera | [Koenigsegg Regera](https://sketchfab.com/3d-models/koenigsegg-regera-c4046d3ecd34406e91ce7b883076cc8d) | Savelliy 07 | CC BY |
| Corvette Stingray | [Corvette Stingray](https://sketchfab.com/3d-models/corvette-stingray-edabade6d6074197ba73a52809e398a4) | Harri3D (harrisondorn) | CC BY |
| Ferrari LaFerrari | LaFerrari 2013 | Ciasny | автор убрал страницу; в каталоге CC BY |

Диск LaFerrari, шина, тормоза, водитель и весь обвес сделаны здесь. Моторы, багажники, подвеска, выпуск и днища всех шести машин (`game/assets/bay.json`) тоже свои: их строит формулами `tools/blender/bay.py`, чужих моделей там нет. У Bugatti сверху мотора остались детали самой модели Abdul.Hannan.

Остальные машины сделаны из архива готовых моделей, который собрал владелец. Каждая упрощена, разложена на детали игры, получила ниши колёс, пол, изнанку крышек и свои ступени для дали (`tools/blender/blink.py`).

<!-- новые машины: пишет blink_pack.py -->
| В игре | Модель | Автор | Лицензия |
|---|---|---|---|
| BMW M3 E30 | [BMW M3 E30](https://sketchfab.com/3d-models/6d67d12a2abe4e119842f65e46fa2f67) | Artem P | CC BY 4.0 |
| Ferrari F40 | [Ferrari F40 SDC](https://sketchfab.com/3d-models/eb4aaa86c5224f58b3c2123860edc107) | SDC PERFORMANCE™️ | CC BY 4.0 |
| Nissan Skyline R34 | [Nissan Skyline](https://sketchfab.com/3d-models/aeed89c97d8e4c95b115875064aaa1fd) | soujagah | CC BY 4.0 |
| BMW 1M | [BMW 1M (BMW benchmark)](https://www.blender.org/download/demo-files/) | Mike Pan | CC0 |
| BMW M4 | [BMW G82 M4](https://sketchfab.com/3d-models/bmw-g82-m4-with-adro-kit-2022-wwwvecarzcom-bdea1df6c22e4efd9b01a52034789fd7) | vecarz | CC BY 4.0 |
| BMW M6 | [BMW M6](https://www.blendswap.com/blend/3557) | tyrant monkey | CC0 |
| BMW M8 | [Bmw 8 3D model](https://sketchfab.com/3d-models/b22f72e755ec4f3b8327c81c1fa24f05) | RADEONGAMER | CC BY 4.0 |
| Audi RS5 | [Audi RS5](https://sketchfab.com/3d-models/75d636ab26b1423ca61ffd0fd758fd0a) | WillisChiejina | CC BY 4.0 |
| Audi R8 | [Audi R8](https://sketchfab.com/3d-models/audi-r8-e17e438f076f4427a58d93aa779edaed) | wallon | CC BY 4.0 |
| Dodge Challenger | [Dodge Challenger SRT](https://sketchfab.com/3d-models/free-dodge-challenger-srt-38a1fd572beb433fa2d26d8c1070c8fa) | SDC PERFORMANCE™️ | CC BY 4.0 |
| Ferrari 348 TB | [Ferrari 348TB](https://sketchfab.com/3d-models/6dacb03f644d49dcb86735b8a080ea6c) | Artem P | CC BY 4.0 |
| Ford Mustang Roush | [Ford Mustang ROUSH 2019](https://sketchfab.com/3d-models/ford-mustang-roush-2019-stage-3-c3be292e50774be98bac9de749579d80) | _the.render.box_ | CC BY 4.0 |
| Honda Civic Type R | [Honda Civic Type R -98 (Free Asset)](https://sketchfab.com/3d-models/b9604dd71c6546ec842702682019492a) | tiedtke | CC BY 4.0 |
| Honda NSX | [Honda NSX 1990](https://sketchfab.com/3d-models/1cc15628a00a4739a6b6c01128927c8d) | Lexyc16 | CC BY 4.0 |
| Mazda RX-7 | [Mazda RX-7](https://sketchfab.com/3d-models/45cb02e634ed477a9a04bb19813443f2) | wallon | CC BY 4.0 |
| Lancia Delta Integrale | [Lancia Delta HF Integrale evo 2](https://sketchfab.com/3d-models/85614131e0dc4613a948472aaa935fc7) | TARANTULA | CC BY 4.0 |
| Lamborghini Urus | [( FREE ) Lamborghini Urus - SDC Carbone Edition](https://sketchfab.com/3d-models/free-lamborghini-urus-sdc-carbone-edition-647849f2b10e42a39365a0f572968f5e) | SDC PERFORMANCE™️ | CC BY 4.0 |
| Mercedes SL65 AMG Black | [Mercedes Benz SL65 Amg](https://sketchfab.com/3d-models/bbdbdbd140314d17a4177fd0dcad157c) | All-Wide | CC BY 4.0 |
| Nissan GT-R R35 | [Nissan Skyline GTR r35](https://sketchfab.com/3d-models/nissan-skyline-gtr-r35-7b142ea3376e4811a326256c59bbc7a2) | Black Snow | CC BY 4.0 |
| Nissan Silvia S15 | [Nissan Silvia S15 Custom](https://sketchfab.com/3d-models/nissan-silvia-s15-custom-2c3481e502c24d818d23a5eb2be8dac9) | Socksthecat | CC BY 4.0 |
| Nissan 240Z Rocket Bunny | [Nissan 240z Rocket Bunny](https://sketchfab.com/3d-models/nissan-240z-rocket-bunny-2e8630e7c085464cb332cec0f5faaef0) | danok98 | CC BY 4.0 |
| Porsche 911 GT3 RS | [Porsche 911 GT3](https://sketchfab.com/3d-models/porsche-911-gt3-78d5c47ab2554c2592b7e499179a0792) | ChevroletSS | CC BY 4.0 |
| Porsche 911 Turbo 1975 | [Porsche 911 (930) Turbo 1975](https://sketchfab.com/3d-models/8568d9d14a994b9cae59499f0dbed21e) | Karol Miklas | CC BY 4.0 |
| Subaru Impreza WRX STI | [Subaru Impreza WRX STi 2004 Custom](https://sketchfab.com/3d-models/subaru-impreza-wrx-sti-2004-custom-08296bc950364621b6174a3078bb19e0) | MAC ULT ARTS | CC BY 4.0 |
| Dodge Challenger 1970 | [Dodge Challenger 1970](https://sketchfab.com/3d-models/915d29c2e6af4ef8a48a93337835f3c8) | Artem P | CC BY 4.0 |
| Tesla Roadster | [Tesla Roadster](https://sketchfab.com/3d-models/tesla-roadster-6ad8555df20f4f56985de23a587998cb) | Mona x Supercars | CC BY 4.0 |
| Rolls-Royce Ghost | [Rolls Royce Ghost](https://sketchfab.com/3d-models/1f614e803fc24946b83bdc2dd9926d62) | kurojishi | CC BY 4.0 |
| McLaren P1 GTR | [Free McLaren P1 GTR](https://sketchfab.com/3d-models/free-mclaren-p1-gtr-d805bec04cf5407fa7c036c20c726d39) | ALIEEEN | CC BY 4.0 |
| Nissan Skyline R32 | [Nissan Skyline R32 GT-R](https://sketchfab.com/3d-models/8810e677eca543a6b840cf67dd064aa4) | Lexyc16 | CC BY 4.0 |
| Porsche 911 RWB | [[FREE] Porsche 911 RWB (993)](https://sketchfab.com/3d-models/free-porsche-911-rwb-993-523206619f5f4234aea72dc9305bb11a) | GORDEYKOMARK | CC BY 4.0 |
| Lamborghini Gallardo | [Lamborghini Gallardo 2010](https://sketchfab.com/3d-models/ff0eb2242d0e42eb8b7034b4db639e56) | Artem P | CC BY 4.0 |
| Nissan Skyline Kenmeri | [Nissan Skyline GT-R C110 Kenmeri '73](https://sketchfab.com/3d-models/1a950b81ee274a0eb8014bd84ba047f5) | Martin Trafas | CC BY 4.0 |
| Nissan 300ZX | [Nissan Fairlady 300ZX (Z32) 1989](https://sketchfab.com/3d-models/8c04336a4ed84f6f836760db8256f9f0) | Lexyc16 | CC BY 4.0 |
| Mercedes A45 AMG | [Mercedes-Benz A45 AMG 2018](https://sketchfab.com/3d-models/9482f251f9c34a6e91d7777db5934cfc) | Lexyc16 | CC BY 4.0 |
| Chevrolet Camaro 1970 | [1970 Chevrolet Camaro Pro Touring](https://sketchfab.com/3d-models/dfad2dbf7db0401bb4cad60f657ff765) | everhard | CC BY 4.0 |
| Lamborghini Centenario | [Lamborghini Centenario LP-770](https://sketchfab.com/3d-models/free-lamborghini-centenario-lp-770-f70732dbd53c4c9daef0b9904d51dd5a) | SDC PERFORMANCE™️ | CC BY 4.0 |
| Nissan Silvia S14 | [Silvia TOKYO™️](https://sketchfab.com/3d-models/dfd2d5191b444f8789df3df18c6134c5) | SDC PERFORMANCE™️ | CC BY 4.0 |
| Nissan GT-R Liberty Walk | [Nissan GTR Liberty Walk 2019](https://sketchfab.com/3d-models/nissan-gtr-liberty-walk-2019-c13c252fe1204eb7be06afc703c3e678) | David_Holiday | CC BY 4.0 |
| Lamborghini Huracan Falcon | [Huracan Falcon™️](https://sketchfab.com/3d-models/ac4bfe9c5e8d42fda5691f78e8931b95) | SDC PERFORMANCE™️ | CC BY 4.0 |
| Mercedes-AMG GT | [Mercedes Benz AMG GT](https://sketchfab.com/3d-models/mercedes-benz-amg-gt-661dcab94455463784651a3ebc63cfb9) | Yan Carvalho | CC BY 4.0 |
| Dodge Charger Widebody | [Dodge Charger Scatpack Widebody](https://sketchfab.com/3d-models/dodge-charger-scatpack-widebody-1c24796a8a0f4e5baa8e9e349e9a2f6b) | fvrenbld | CC BY 4.0 |
| Land Rover Defender 110 | [Land Rover Defender 110](https://sketchfab.com/3d-models/5773ec04488b46148816b5f7a9f3f44f) | meeww | CC BY 4.0 |
| Dodge Challenger SRT Demon | [Dodge Challenger SRT DEMON SDC](https://sketchfab.com/3d-models/54d229c2c0ff4eac8bc872f50b25e36c) | SDC PERFORMANCE™️ | CC BY 4.0 |
| Ford Capri Zakspeed | [Ford Capri Group B](https://sketchfab.com/3d-models/a8821371a98a4ccbad0beee12fd4f3e9) | Tiaan.Pretorius | CC BY 4.0 |
| Chevrolet Camaro Widebody | [Camaro LS-DC™️](https://sketchfab.com/3d-models/e9c677d1c6a3454ebb4746a160129386) | SDC PERFORMANCE™️ | CC BY 4.0 |
| Ferrari 488 Pista | [2019 Ferrari 488 Pista](https://sketchfab.com/3d-models/2019-ferrari-488-pista-1d1344847d8540e9a6a7f21184ab7769) | Ddiaz Design | CC BY 4.0 |
| Hoonicorn V2 | [Hoonicorn V2 Rigged Blender](https://sketchfab.com/3d-models/hoonicorn-v2-rigged-blender-6d357b4c3fec4cee932d94de83333b40) | Speed12 | CC BY 4.0 |
| Audi e-tron GT | [Audi e-Tron GT - made with Blender](https://sketchfab.com/3d-models/a48a8c4ac4474c47b8ddf5bba754db40) | gbarzu | CC BY 4.0 |
| Koenigsegg Agera RS | [Koenigsegg Agera RS](https://sketchfab.com/3d-models/a30e098257254fcfa1323f2841e26d13) | RongstadJ | CC BY 4.0 |
| Afsona EV | [Afsona, Modern Electric Hyper Car](https://sketchfab.com/3d-models/9fa46080fb204b3ba0c4de40255c57e1) | gbarzu | CC BY 4.0 |
| DeLorean DMC-12 | [Delorean (highpoly)](https://sketchfab.com/3d-models/18ecd0636aaa4373a903b76f9050c291) | Cristianolop | CC BY 4.0 |
| Tesla Cybertruck | [The Tesla Cybertruck](https://sketchfab.com/3d-models/fb9ac6229f6d4b2aae553b141668ba2f) | The Exceptionist | CC BY 4.0 |
<!-- конец новых машин -->

**Важно.** Названия и облик машин принадлежат их производителям. Для себя и друзей играть можно, а чтобы продавать игру или выкладывать её в магазин, нужно согласие марок, либо придётся вернуть свои названия и формы. Для продажи также надо заменить Countach.

# Картинка

Чужих картинок и библиотек в обработке кадра нет, всё считают свои шейдеры (`game/gfx.js`, `game/sky.js`).

| Что | Откуда |
|---|---|
| Раскладка весов для края тени 3 на 3 | по образцу [Shadows](https://github.com/TheRealMJP/Shadows), Matt Pettineo, лицензия MIT (`docs/mjp-shadows-LICENSE.txt`); способ описал [Ignacio Castaño](https://www.ludicon.com/castano/blog/articles/shadow-mapping-summary-part-1/) |
| Затенение углов | своя запись по статье GTAO (Jorge Jimenez и др., 2016) |
| Облака | своя запись по докладам Andrew Schneider (Guerrilla Games) о Horizon Zero Dawn |
| Мокрый асфальт, лужи, круги от капель, водяная пыль, капли на объективе (`rain.js`) | своя запись. Приёмы описаны у Sébastien Lagarde ([Water drop](https://seblagarde.wordpress.com/2012/12/10/observe-rainy-world/)) и Lucas Bebber ([Rain & Water Effect](https://tympanus.net/codrops/2015/11/04/rain-water-effect-experiments/)), код и картинки оттуда не брали |
| Рисунок брызг `fx_water.webp` | считает `tools/env/water.py`, свой |
| Осколки и трещины (`shard.js`) | своя запись: осколок-пятиугольник со случайными углами, трещины лучами и кольцами от места удара |
| Кривая яркости | своя запись по докладу Timothy Lottes (AMD, GDC 2016) |

# Город и лес

Чужих моделей, картинок и кода здесь нет.

| Что | Где | Источник |
|---|---|---|
| Комнаты, лавки, товар у стекла, шторы | `game/assets/rooms.webp`, `front.webp` | Собраны и сняты в Blender: `tools/env/rooms.py`, фигуры и расстановка свои |
| Вывески, афиши, двери, граффити | `game/assets/street.webp` | Рисует `tools/env/street.py`. Все названия выдуманы. Шрифты игры (OFL) и системные Georgia, Constantia, Palatino, Impact: в картинке только готовые буквы, сами шрифты не прикладываются |
| Глубина комнат за окном | `game/facade.js` | Своя запись известного приёма: луч взгляда идёт сквозь коробку комнаты (Joost van Dongen, Interior Mapping, 2008). Три слоя «рама, шторы, комната» подсмотрены в [разборе Forza Horizon 4](https://www.gamedeveloper.com/design/game-tech-deep-dive-a-window-into-playground-games-latest-shader-development), код оттуда не брали |
| Дома, крыши, скалы, горы, озёра | `houses.js`, `around.js`, `wild.js`, `block.js` | Считаются при загрузке, код свой |

# Эмблемы способностей

`game/assets/arms.webp` и `arms_big.webp` сняты в Blender: `bash tools/emblems/run.sh`. Формы, материалы, огонь и молнии свои, кроме двух моделей. Обе взяты из каталога [Objaverse](https://huggingface.co/datasets/allenai/objaverse), упрощены (`tools/emblems/src/pack.py`) и перекрашены.

| Где | Модель | Автор | Лицензия |
|---|---|---|---|
| 15 Дракон, голова и челюсть | [Steel Dragon's head](https://sketchfab.com/3d-models/31ee92d9f2534808bb20fc45bf56f107) | Wawann | CC BY |
| 9 Фантом, череп | [Human Male Skull](https://sketchfab.com/3d-models/f1eaaef50e5845c796d6834fd1b702e5) | Ruslan Gadzhiev | CC BY |

# Знак, экран загрузки, значок программы

Чужих картинок и шрифтов здесь нет.

| Что | Где | Источник |
|---|---|---|
| Знак FIRELAP RACING | `game/assets/logo_*.webp` | Буквы нарисованы нами (`tools/logo/glyph.py`), чужого шрифта нет. Сняты в Blender (`sign.py`), свечение и бегущий огонь считает `logo.py` |
| Обложка | `docs/cover/`, скрипты `tools/cover/` | Своя сцена в Blender, огонь своя симуляция. Машины Ferrari F40 и Nissan Skyline R34 из архива моделей, авторы указаны выше вместе с машинами; значок марки на решётке убран |
| Экран загрузки | `game/assets/load_*.webp` | Та же сцена, разложена на слои `tools/logo/load.py`. Дождь и капли считает `wet.py` |
| Снимки карточек меню | `game/assets/tiles/*.webp` | Кадры самой игры: `check/shots.js`, цвет `tools/shots.py` |
| Буквы меню Sofia Sans Extra Condensed | `game/assets/fonts/fire*.woff2` | [Google Fonts](https://fonts.google.com/specimen/Sofia+Sans+Extra+Condensed), OFL, `OFL-sofia-extra.txt` |
| Буквы меню Onest | `game/assets/fonts/onest.woff2` | [Google Fonts](https://fonts.google.com/specimen/Onest), OFL, `OFL-onest.txt` |
| Значок и окно установки | `installer/icon.ico`, `side.bmp`, `small.bmp` | `installer/icon.py` и `installer/art.py` из знака и обложки |
