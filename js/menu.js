/* Menyu: bo‘limlar va taomlar. Narxlar so‘mda. */
window.QD_MENU = {
  categories: [
    { id: 'combo',    name: { uz: 'Kombo',        ru: 'Комбо',   en: 'Combos' } },
    { id: 'lavash',   name: { uz: 'Lavash',       ru: 'Лаваш',   en: 'Lavash' } },
    { id: 'burger',   name: { uz: 'Burgerlar',    ru: 'Бургеры', en: 'Burgers' } },
    { id: 'hotdog',   name: { uz: 'Hot-doglar',   ru: 'Хот-доги', en: 'Hot dogs' } },
    { id: 'shawarma', name: { uz: 'Shaurma',      ru: 'Шаурма',  en: 'Shawarma' } },
    { id: 'pizza',    name: { uz: 'Pitsa',        ru: 'Пицца',   en: 'Pizza' } },
    { id: 'sides',    name: { uz: 'Garnirlar',    ru: 'Гарниры', en: 'Sides' } },
    { id: 'drinks',   name: { uz: 'Ichimliklar',  ru: 'Напитки', en: 'Drinks' } },
    { id: 'desserts', name: { uz: 'Shirinliklar', ru: 'Десерты', en: 'Desserts' } }
  ],

  items: [
    // Kombo
    { id: 'combo-lavash', cat: 'combo', price: 52000, emoji: ['🌯', '🍟', '🥤'], tags: ['hit'],
      name: { uz: 'Lavash kombo', ru: 'Комбо с лавашом', en: 'Lavash combo' },
      desc: { uz: 'Klassik lavash, kartoshka fri va kola 0,5 l', ru: 'Классический лаваш, картофель фри и кола 0,5 л', en: 'Classic lavash, fries and a 0.5 L cola' } },
    { id: 'combo-burger', cat: 'combo', price: 55000, emoji: ['🍔', '🍟', '🥤'],
      name: { uz: 'Burger kombo', ru: 'Комбо с бургером', en: 'Burger combo' },
      desc: { uz: 'Chizburger, kartoshka fri va kola 0,5 l', ru: 'Чизбургер, картофель фри и кола 0,5 л', en: 'Cheeseburger, fries and a 0.5 L cola' } },
    { id: 'combo-family', cat: 'combo', price: 219000, emoji: ['🍕', '🌯', '🍟'], tags: ['new'],
      name: { uz: 'Oilaviy kombo', ru: 'Семейное комбо', en: 'Family combo' },
      desc: { uz: '4 ta klassik lavash, pepperoni pitsa, 2 ta fri va kola 1,5 l', ru: '4 классических лаваша, пицца пепперони, 2 фри и кола 1,5 л', en: '4 classic lavash, a pepperoni pizza, 2 fries and a 1.5 L cola' } },

    // Lavash
    { id: 'lavash-classic', cat: 'lavash', price: 32000, emoji: '🌯', tags: ['hit'],
      name: { uz: 'Klassik lavash', ru: 'Классический лаваш', en: 'Classic lavash' },
      desc: { uz: 'Mol go‘shti, pomidor, bodring, chips va maxsus sous', ru: 'Говядина, помидоры, огурцы, чипсы и фирменный соус', en: 'Beef, tomato, cucumber, crisps and house sauce' } },
    { id: 'lavash-cheese', cat: 'lavash', price: 36000, emoji: '🌯',
      name: { uz: 'Pishloqli lavash', ru: 'Лаваш с сыром', en: 'Cheese lavash' },
      desc: { uz: 'Mol go‘shti, eritilgan pishloq, pomidor va sous', ru: 'Говядина, плавленый сыр, помидоры и соус', en: 'Beef, melted cheese, tomato and sauce' } },
    { id: 'lavash-spicy', cat: 'lavash', price: 34000, emoji: '🌯', tags: ['spicy'],
      name: { uz: 'Achchiq lavash', ru: 'Острый лаваш', en: 'Spicy lavash' },
      desc: { uz: 'Mol go‘shti, xalapenyo va achchiq qalampir sousi', ru: 'Говядина, халапеньо и острый перечный соус', en: 'Beef, jalapeño and hot pepper sauce' } },
    { id: 'lavash-chicken', cat: 'lavash', price: 30000, emoji: '🌯',
      name: { uz: 'Tovuqli lavash', ru: 'Лаваш с курицей', en: 'Chicken lavash' },
      desc: { uz: 'Grilda pishgan tovuq, salat bargi, sarimsoqli sous', ru: 'Курица гриль, листья салата, чесночный соус', en: 'Grilled chicken, lettuce, garlic sauce' } },
    { id: 'lavash-tandir', cat: 'lavash', price: 38000, emoji: '🌯', tags: ['new'],
      name: { uz: 'Tandir lavash', ru: 'Тандыр-лаваш', en: 'Tandoor lavash' },
      desc: { uz: 'Tandirda qizdirilgan, ikki hissa go‘sht va pishloq', ru: 'Подрумянен в тандыре, двойная порция мяса и сыра', en: 'Crisped in the tandoor, double meat and cheese' } },

    // Burger
    { id: 'hamburger', cat: 'burger', price: 28000, emoji: '🍔',
      name: { uz: 'Gamburger', ru: 'Гамбургер', en: 'Hamburger' },
      desc: { uz: 'Mol go‘shti kotleti, piyoz, tuzlangan bodring, ketchup', ru: 'Говяжья котлета, лук, маринованный огурец, кетчуп', en: 'Beef patty, onion, pickles, ketchup' } },
    { id: 'cheeseburger', cat: 'burger', price: 32000, emoji: '🍔', tags: ['hit'],
      name: { uz: 'Chizburger', ru: 'Чизбургер', en: 'Cheeseburger' },
      desc: { uz: 'Kotlet, cheddar pishlog‘i, piyoz va xantal', ru: 'Котлета, сыр чеддер, лук и горчица', en: 'Patty, cheddar, onion and mustard' } },
    { id: 'double-burger', cat: 'burger', price: 45000, emoji: '🍔',
      name: { uz: 'Dabl burger', ru: 'Дабл бургер', en: 'Double burger' },
      desc: { uz: 'Ikki kotlet, ikki qavat pishloq, BBQ sousi', ru: 'Две котлеты, два слоя сыра, соус барбекю', en: 'Two patties, two layers of cheese, BBQ sauce' } },
    { id: 'crispy-burger', cat: 'burger', price: 30000, emoji: '🍔', tags: ['new'],
      name: { uz: 'Qarsildoq tovuq burger', ru: 'Хрустящий куриный бургер', en: 'Crispy chicken burger' },
      desc: { uz: 'Qarsildoq tovuq filesi, salat bargi, mayonez', ru: 'Хрустящее куриное филе, салат, майонез', en: 'Crispy chicken fillet, lettuce, mayo' } },

    // Hot-dog
    { id: 'hotdog-classic', cat: 'hotdog', price: 18000, emoji: '🌭',
      name: { uz: 'Klassik hot-dog', ru: 'Классический хот-дог', en: 'Classic hot dog' },
      desc: { uz: 'Mol go‘shtidan sosiska, ketchup, xantal, qovurilgan piyoz', ru: 'Говяжья сосиска, кетчуп, горчица, жареный лук', en: 'Beef sausage, ketchup, mustard, fried onion' } },
    { id: 'hotdog-xl', cat: 'hotdog', price: 24000, emoji: '🌭',
      name: { uz: 'Hot-dog XL', ru: 'Хот-дог XL', en: 'Hot dog XL' },
      desc: { uz: 'Uzun sosiska, pishloq sousi, tuzlangan bodring', ru: 'Длинная сосиска, сырный соус, маринованный огурец', en: 'Long sausage, cheese sauce, pickles' } },
    { id: 'hotdog-french', cat: 'hotdog', price: 22000, emoji: '🌭', tags: ['spicy'],
      name: { uz: 'Fransuzcha hot-dog', ru: 'Французский хот-дог', en: 'French hot dog' },
      desc: { uz: 'Bulka ichida sosiska, achchiq sarimsoqli sous', ru: 'Сосиска в булке, острый чесночный соус', en: 'Sausage tucked into a baguette, hot garlic sauce' } },

    // Shaurma
    { id: 'shawarma-beef', cat: 'shawarma', price: 30000, emoji: '🥙', tags: ['hit'],
      name: { uz: 'Shaurma', ru: 'Шаурма', en: 'Shawarma' },
      desc: { uz: 'Pita nonida mol go‘shti, karam salati va sous', ru: 'Говядина в пите, капустный салат и соус', en: 'Beef in pita, cabbage slaw and sauce' } },
    { id: 'shawarma-chicken', cat: 'shawarma', price: 28000, emoji: '🥙',
      name: { uz: 'Tovuqli shaurma', ru: 'Шаурма с курицей', en: 'Chicken shawarma' },
      desc: { uz: 'Pita nonida tovuq, sabzi salati, sarimsoqli sous', ru: 'Курица в пите, морковный салат, чесночный соус', en: 'Chicken in pita, carrot salad, garlic sauce' } },
    { id: 'doner-plate', cat: 'shawarma', price: 42000, emoji: ['🥙', '🍟'],
      name: { uz: 'Donar tarelka', ru: 'Донер на тарелке', en: 'Doner plate' },
      desc: { uz: 'Go‘sht, kartoshka fri, salat va ikki xil sous', ru: 'Мясо, картофель фри, салат и два соуса', en: 'Meat, fries, salad and two sauces' } },

    // Pitsa
    { id: 'margherita', cat: 'pizza', price: 65000, emoji: '🍕',
      name: { uz: 'Margarita', ru: 'Маргарита', en: 'Margherita' },
      desc: { uz: 'Pomidor sousi, motsarella, rayhon. 30 sm', ru: 'Томатный соус, моцарелла, базилик. 30 см', en: 'Tomato sauce, mozzarella, basil. 30 cm' } },
    { id: 'pepperoni', cat: 'pizza', price: 75000, emoji: '🍕', tags: ['hit'],
      name: { uz: 'Pepperoni', ru: 'Пепперони', en: 'Pepperoni' },
      desc: { uz: 'Pepperoni kolbasasi, motsarella, pomidor sousi. 30 sm', ru: 'Колбаса пепперони, моцарелла, томатный соус. 30 см', en: 'Pepperoni, mozzarella, tomato sauce. 30 cm' } },
    { id: 'qazi-pizza', cat: 'pizza', price: 85000, emoji: '🍕', tags: ['new'],
      name: { uz: 'Qazili pitsa', ru: 'Пицца с казы', en: 'Qazi pizza' },
      desc: { uz: 'Qazi, qovurilgan piyoz, motsarella va ko‘katlar. 30 sm', ru: 'Казы, жареный лук, моцарелла и зелень. 30 см', en: 'Qazi horse sausage, fried onion, mozzarella, herbs. 30 cm' } },

    // Garnir
    { id: 'fries', cat: 'sides', price: 15000, emoji: '🍟', tags: ['hit'],
      name: { uz: 'Kartoshka fri', ru: 'Картофель фри', en: 'French fries' },
      desc: { uz: 'Qarsildoq va tuzli, 120 g', ru: 'Хрустящий, подсоленный, 120 г', en: 'Crispy and salted, 120 g' } },
    { id: 'country-fries', cat: 'sides', price: 18000, emoji: '🥔',
      name: { uz: 'Dehqoncha kartoshka', ru: 'Картофель по-деревенски', en: 'Country potatoes' },
      desc: { uz: 'Po‘sti bilan, ziravorlarda qovurilgan', ru: 'С кожурой, обжарен со специями', en: 'Skin-on wedges fried with spices' } },
    { id: 'nuggets', cat: 'sides', price: 25000, emoji: '🍗',
      name: { uz: 'Naggetslar, 9 dona', ru: 'Наггетсы, 9 шт.', en: 'Nuggets, 9 pcs' },
      desc: { uz: 'Tovuq naggetslari va bitta sous', ru: 'Куриные наггетсы и один соус на выбор', en: 'Chicken nuggets with a dip of your choice' } },
    { id: 'onion-rings', cat: 'sides', price: 17000, emoji: '🧅',
      name: { uz: 'Piyoz halqalari', ru: 'Луковые кольца', en: 'Onion rings' },
      desc: { uz: 'Xamirda qovurilgan, 8 dona', ru: 'Обжарены в кляре, 8 шт.', en: 'Battered and fried, 8 pcs' } },

    // Ichimliklar
    { id: 'cola', cat: 'drinks', price: 9000, emoji: '🥤',
      name: { uz: 'Kola 0,5 l', ru: 'Кола 0,5 л', en: 'Cola 0.5 L' },
      desc: { uz: 'Muzdek gazli ichimlik', ru: 'Ледяной газированный напиток', en: 'Ice-cold soda' } },
    { id: 'ayran', cat: 'drinks', price: 8000, emoji: '🥛',
      name: { uz: 'Ayron', ru: 'Айран', en: 'Ayran' },
      desc: { uz: 'Uy usulida, biroz tuzli', ru: 'Домашний, слегка солёный', en: 'Homemade, lightly salted yogurt drink' } },
    { id: 'green-tea', cat: 'drinks', price: 5000, emoji: '🍵',
      name: { uz: 'Ko‘k choy', ru: 'Зелёный чай', en: 'Green tea' },
      desc: { uz: 'Choynakda, 0,7 l', ru: 'В чайнике, 0,7 л', en: 'A pot, 0.7 L' } },
    { id: 'lemonade', cat: 'drinks', price: 14000, emoji: '🍋', tags: ['new'],
      name: { uz: 'Limonad', ru: 'Лимонад', en: 'Lemonade' },
      desc: { uz: 'Limon, yalpiz va muz, 0,4 l', ru: 'Лимон, мята и лёд, 0,4 л', en: 'Lemon, mint and ice, 0.4 L' } },
    { id: 'water', cat: 'drinks', price: 4000, emoji: '💧',
      name: { uz: 'Suv 0,5 l', ru: 'Вода 0,5 л', en: 'Water 0.5 L' },
      desc: { uz: 'Gazsiz', ru: 'Без газа', en: 'Still' } },

    // Shirinliklar
    { id: 'ice-cream', cat: 'desserts', price: 12000, emoji: '🍦',
      name: { uz: 'Muzqaymoq', ru: 'Мороженое', en: 'Ice cream' },
      desc: { uz: 'Vanilli, shokoladli yoki qulupnayli', ru: 'Ванильное, шоколадное или клубничное', en: 'Vanilla, chocolate or strawberry' } },
    { id: 'donut', cat: 'desserts', price: 10000, emoji: '🍩',
      name: { uz: 'Ponchik', ru: 'Пончик', en: 'Donut' },
      desc: { uz: 'Shokolad glazuri bilan', ru: 'В шоколадной глазури', en: 'Chocolate-glazed' } },
    { id: 'medovik', cat: 'desserts', price: 18000, emoji: '🍰',
      name: { uz: 'Medovik', ru: 'Медовик', en: 'Honey cake' },
      desc: { uz: 'Asalli tortdan bir bo‘lak', ru: 'Кусочек медового торта', en: 'A slice of layered honey cake' } }
  ]
};
