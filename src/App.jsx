import { useState, useEffect, useCallback, useRef } from "react";
import * as XLSX from "xlsx";
import { loadInventoryData, saveInventoryData, loadSupplierNames } from "./storage";
import { pickUpFromFor, pickUpOptions, pickUpSource, storePickUp, migrateItemPickUp } from "./pickUp";
import { shouldAdopt, setStorePresence, isStoreOn } from "./sync";
import {
  needToOrder, needToOrderUnit, orderUnitLabel, countUnitLabel, storeUnit, storeOrderUnit,
  storeCountPerOrderUnit, convertsForStore, hasStoreUnits, hasStoreOrderUnit,
  setStoreUnits,
} from "./units";

// ── DEFAULT REFERENCE LISTS (seeded from your spreadsheet) ───────────────────
const DEFAULT_LOCATIONS = [
  { name: "Corner Far",           code: 1    },
  { name: "Corner",               code: 1.2  },
  { name: "Corner Under Fountain",code: 1.5  },
  { name: "Cabinets",             code: 2    },
  { name: "Coke Shelve",          code: 2.5  },
  { name: "Next to chip warmer",  code: 2.6  },
  { name: "Top Shelves",          code: 2.7  },
  { name: "Mueble 2",             code: 3    },
  { name: "Cashier area",         code: 3.3  },
  { name: "Cajon",                code: 3.4  },
  { name: "Can area",             code: 3.5  },
  { name: "Bar",                  code: 3.55 },
  { name: "Under Hand Sink",      code: 3.7  },
  { name: "Dish Washer Area",     code: 4    },
  { name: "Freezer",              code: 5    },
  { name: "Line Area",            code: 6    },
  { name: "Walk In",              code: 7    },
  { name: "Bathroom",             code: 8    },
];
const DEFAULT_CATEGORIES = ["Beverages","Canned Goods","Cleaning","Dairy","Dry Goods","Frozen","Paper Goods","Produce","Proteins","Supplies","Other"];
const DEFAULT_UNITS       = ["each","case","lbs","bags","boxes","gallons","oz","flats","bunches","cans","dozen","packs"];
const DEFAULT_VENDORS     = ["Restaurant Depot","Scotts"];
const STORE_LOCATIONS     = ["Rio Bravito","Rio Bravo","Scott's"];
const DEFAULT_STORE_LOCATION_LISTS = {
  "Rio Bravito": DEFAULT_LOCATIONS,
  "Rio Bravo":   [{ name: "General", code: 1 }],
  "Scott's":     [{ name: "General", code: 1 }],
};

const SOURCE_ITEMS = [{"id":1,"storeOrder":1.0,"storeLocationNum":1030,"name":"Mexican Code 1/2L","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":2,"storeOrder":1.0,"storeLocationNum":800,"name":"Sauce To-Go Container 4 Oz","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":3,"storeOrder":1.0,"storeLocationNum":410,"name":"Queso Liquido","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":4,"storeOrder":1.0,"storeLocationNum":1010,"name":"Canned Coke","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":5,"storeOrder":1.0,"storeLocationNum":1000,"name":"Apple Juice","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":6,"storeOrder":1.0,"storeLocationNum":1000,"name":"Mango Juice","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":7,"storeOrder":1.0,"storeLocationNum":1000,"name":"Orange Juice","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":8,"storeOrder":1.0,"storeLocationNum":990,"name":"Bottled Water","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":9,"storeOrder":1.0,"storeLocationNum":990,"name":"Topo chico","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":10,"storeOrder":1.0,"storeLocationNum":400,"name":"Chipotel En Adobo","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":11,"storeOrder":1.0,"storeLocationNum":690,"name":"9\" Aluminum Round Containers","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":12,"storeOrder":1.0,"storeLocationNum":700,"name":"7\" Aluminum Round Containers","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":13,"storeOrder":1.0,"storeLocationNum":1150,"name":"Nopales","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":14,"storeOrder":1.0,"storeLocationNum":670,"name":"To Go Soup Containers 24Oz","location":"Corner Far","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":15,"storeOrder":1.2,"storeLocationNum":780,"name":"Straws wrapped 10\"","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":16,"storeOrder":1.2,"storeLocationNum":790,"name":"Lid for Sauce To-Go Container 4 Oz","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":17,"storeOrder":1.2,"storeLocationNum":880,"name":"Sternos","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":18,"storeOrder":1.2,"storeLocationNum":930,"name":"Serving Spoons Disposable","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":19,"storeOrder":1.2,"storeLocationNum":940,"name":"Seving Forks Disposable","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":20,"storeOrder":1.2,"storeLocationNum":950,"name":"Serving Tongs Disposable","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":21,"storeOrder":1.2,"storeLocationNum":1230,"name":"Wire Chaffing Dishes","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":22,"storeOrder":1.2,"storeLocationNum":1000,"name":"Diet Coke (can)","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":23,"storeOrder":1.2,"storeLocationNum":1020,"name":"Canned Sprite","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":24,"storeOrder":1.2,"storeLocationNum":680,"name":"Lids for 7\" Aluminum Round Containers","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":25,"storeOrder":1.2,"storeLocationNum":670,"name":"Lids for 9\" Aluminum Round Containers","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":26,"storeOrder":1.2,"storeLocationNum":850,"name":"Plastic Forks Heavy Weight","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":27,"storeOrder":1.2,"storeLocationNum":450,"name":"Togo contenedores para flan","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":28,"storeOrder":1.2,"storeLocationNum":380,"name":"Ketchup Bottles","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":29,"storeOrder":1.2,"storeLocationNum":740,"name":"Burrito Paper (food Wrap) shts 12\"x12\"","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":30,"storeOrder":1.2,"storeLocationNum":740,"name":"Burrito Paper (food Wrap) shts 9\"x12\"","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":31,"storeOrder":1.2,"storeLocationNum":660,"name":"To Go Soup Containers 16 Oz","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":32,"storeOrder":1.2,"storeLocationNum":650,"name":"To Go Cups 16 Oz for fountain TP16D","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":33,"storeOrder":1.2,"storeLocationNum":650,"name":"Cups para horchata grande","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":34,"storeOrder":1.2,"storeLocationNum":650,"name":"Lids para horchata grande","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":35,"storeOrder":1.2,"storeLocationNum":650,"name":"Lids For Fountain Cups","location":"Corner","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":36,"storeOrder":1.5,"storeLocationNum":240,"name":"Glitter Cleaner para plancha","location":"Corner Under Fountain","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":37,"storeOrder":1.5,"storeLocationNum":1060,"name":"Lime Juice","location":"Corner Under Fountain","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":38,"storeOrder":2.0,"storeLocationNum":810,"name":"Lid for Sauce To-Go Container .75 Oz","location":"Cabinets","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":39,"storeOrder":2.0,"storeLocationNum":820,"name":"Sauce To-Go Container .75 Oz","location":"Cabinets","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":40,"storeOrder":2.0,"storeLocationNum":1070,"name":"Napkins","location":"Cabinets","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":41,"storeOrder":2.0,"storeLocationNum":450,"name":"Papel Para Impresora de enfrete","location":"Cabinets","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":42,"storeOrder":2.0,"storeLocationNum":450,"name":"Papel para impresora de cocina","location":"Cabinets","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":43,"storeOrder":2.0,"storeLocationNum":1160,"name":"Masking Tape","location":"Cabinets","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":44,"storeOrder":2.0,"storeLocationNum":460,"name":"Ketchup Packets","location":"Cabinets","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":45,"storeOrder":2.0,"storeLocationNum":490,"name":"Sugar (For Flan)","location":"Cabinets","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":46,"storeOrder":2.5,"storeLocationNum":960,"name":"4# Paper Bags","location":"Coke Shelve","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":47,"storeOrder":2.5,"storeLocationNum":970,"name":"6# Geocery Brown Paper Bags","location":"Coke Shelve","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":48,"storeOrder":2.6,"storeLocationNum":450,"name":"Cooking Oil","location":"Next to chip warmer","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":49,"storeOrder":2.6,"storeLocationNum":520,"name":"Salt","location":"Next to chip warmer","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":50,"storeOrder":2.7,"storeLocationNum":890,"name":"Aluminum Full Pans Deep","location":"Top Shelves","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":51,"storeOrder":2.7,"storeLocationNum":900,"name":"Aluminum Full Pans Medium","location":"Top Shelves","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":52,"storeOrder":2.7,"storeLocationNum":900,"name":"Aluminum Full Pans Shallow","location":"Top Shelves","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":53,"storeOrder":2.7,"storeLocationNum":900,"name":"Aluminum Half Pans Medium","location":"Top Shelves","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":54,"storeOrder":2.7,"storeLocationNum":900,"name":"Aluminum Half Pans Deep","location":"Top Shelves","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":55,"storeOrder":2.7,"storeLocationNum":910,"name":"Aluminum Full Pan Lids","location":"Top Shelves","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":56,"storeOrder":2.7,"storeLocationNum":920,"name":"Aluminum Half Pan Lids","location":"Top Shelves","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":57,"storeOrder":3.0,"storeLocationNum":980,"name":"20# Paper Bags Shorties","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":58,"storeOrder":3.0,"storeLocationNum":630,"name":"Bolsas Para Churros","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":59,"storeOrder":3.0,"storeLocationNum":450,"name":"Tinta para impresora de cocina","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":60,"storeOrder":3.0,"storeLocationNum":630,"name":"Cup carrier","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":61,"storeOrder":3.0,"storeLocationNum":450,"name":"Marg Mix","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":62,"storeOrder":3.0,"storeLocationNum":450,"name":"Tripple Sec","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":63,"storeOrder":3.0,"storeLocationNum":1170,"name":"Chamoy","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":64,"storeOrder":3.0,"storeLocationNum":720,"name":"Aluminium individual Wrap para burrito","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":65,"storeOrder":3.0,"storeLocationNum":730,"name":"Aluminum Large (18\"x500ft)","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":66,"storeOrder":3.0,"storeLocationNum":750,"name":"Plastic Wrap Large (18\"x2000ft)","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":67,"storeOrder":3.0,"storeLocationNum":760,"name":"Plastic Wrap Meduim (12in x 3000\")","location":"Mueble 2","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":68,"storeOrder":3.0,"storeLocationNum":450,"name":"Mango Flavor For Margs","location":"Bar","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":69,"storeOrder":3.0,"storeLocationNum":450,"name":"Strawberry Flavor For Margs","location":"Bar","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":70,"storeOrder":3.3,"storeLocationNum":2000,"name":"Sharpies","location":"Cashier area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":71,"storeOrder":3.4,"storeLocationNum":330,"name":"Tajin","location":"Cajon","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":72,"storeOrder":3.4,"storeLocationNum":860,"name":"Plastic Knives Heavy Weight","location":"Cajon","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":73,"storeOrder":3.4,"storeLocationNum":870,"name":"Plastic Spoons Heavy Weight","location":"Cajon","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":74,"storeOrder":3.4,"storeLocationNum":710,"name":"Tooth Picks","location":"Cajon","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":75,"storeOrder":3.5,"storeLocationNum":430,"name":"Crushed Tomatillo","location":"Can area","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":76,"storeOrder":3.5,"storeLocationNum":410,"name":"Sliced Jalapeños","location":"Can area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":77,"storeOrder":3.5,"storeLocationNum":420,"name":"Sliced Olives","location":"Can area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":78,"storeOrder":3.5,"storeLocationNum":1140,"name":"Salsa Mexicana Embassa","location":"Can area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":79,"storeOrder":3.5,"storeLocationNum":1250,"name":"White towles","location":"Can area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":80,"storeOrder":3.5,"storeLocationNum":470,"name":"Condensed Milk (For Flan)","location":"Can area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":81,"storeOrder":3.5,"storeLocationNum":480,"name":"Evaporated Milk (For Flan)","location":"Can area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":82,"storeOrder":3.5,"storeLocationNum":420,"name":"Chicken Stock (Caldo De pollo)","location":"Can area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":83,"storeOrder":3.55,"storeLocationNum":450,"name":"Tequila","location":"Bar","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":84,"storeOrder":3.55,"storeLocationNum":830,"name":"Latex Disposable Gloves-L","location":"Bar","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":85,"storeOrder":3.55,"storeLocationNum":840,"name":"Latex Disposable Gloves-M","location":"Bar","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":86,"storeOrder":3.55,"storeLocationNum":1240,"name":"To Go bags Big","location":"Bar","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":87,"storeOrder":3.7,"storeLocationNum":240,"name":"Sanitizing tablets","location":"Under Hand Sink","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":88,"storeOrder":3.7,"storeLocationNum":250,"name":"Glass Cleaner","location":"Under Hand Sink","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":89,"storeOrder":3.7,"storeLocationNum":260,"name":"Hand Soap","location":"Under Hand Sink","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":90,"storeOrder":4.0,"storeLocationNum":1130,"name":"Light Chilli Powder (New Mexico)","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":91,"storeOrder":4.0,"storeLocationNum":440,"name":"Fryer Oil Filters","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":92,"storeOrder":4.0,"storeLocationNum":280,"name":"Bleach","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":93,"storeOrder":4.0,"storeLocationNum":290,"name":"Pinesol","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":94,"storeOrder":4.0,"storeLocationNum":300,"name":"Green Scotch Brite","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":95,"storeOrder":4.0,"storeLocationNum":310,"name":"Steel Wool (esponja de metal)","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":96,"storeOrder":4.0,"storeLocationNum":320,"name":"Grill Brick","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":97,"storeOrder":4.0,"storeLocationNum":340,"name":"Tomato Bouillon With Chicken (Knorr)","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":98,"storeOrder":4.0,"storeLocationNum":350,"name":"Salsa Inglesa","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":99,"storeOrder":4.0,"storeLocationNum":360,"name":"Apple Cider Vinegar","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":100,"storeOrder":4.0,"storeLocationNum":390,"name":"Vanilla (For Flan)","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":101,"storeOrder":4.0,"storeLocationNum":530,"name":"Granulated Garlic","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":102,"storeOrder":4.0,"storeLocationNum":540,"name":"Groud Cumin","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":103,"storeOrder":4.0,"storeLocationNum":550,"name":"Ground Black Pepper","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":104,"storeOrder":4.0,"storeLocationNum":540,"name":"Marjoarn","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":105,"storeOrder":4.0,"storeLocationNum":540,"name":"Thyme","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":106,"storeOrder":4.0,"storeLocationNum":560,"name":"Beef Base","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"No","vendor":"Restaurant Depot","unit":"each","category":""},{"id":107,"storeOrder":4.0,"storeLocationNum":560,"name":"Ground Cinnamon","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":108,"storeOrder":4.0,"storeLocationNum":560,"name":"Red Chilli Flakes","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":109,"storeOrder":4.0,"storeLocationNum":580,"name":"Whole Mexican Oregano","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":110,"storeOrder":4.0,"storeLocationNum":590,"name":"Whole Pepper","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":111,"storeOrder":4.0,"storeLocationNum":600,"name":"Ground Cloves","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":112,"storeOrder":4.0,"storeLocationNum":610,"name":"Whole Cloves","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":113,"storeOrder":4.0,"storeLocationNum":770,"name":"Sandwich Bags for Portioning","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":114,"storeOrder":4.0,"storeLocationNum":1090,"name":"Taco Seasoning (McCormic)","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":115,"storeOrder":4.0,"storeLocationNum":1180,"name":"Achiote","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":116,"storeOrder":4.0,"storeLocationNum":1190,"name":"Guajillo","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":117,"storeOrder":4.0,"storeLocationNum":1200,"name":"New Mexico","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":118,"storeOrder":4.0,"storeLocationNum":1210,"name":"Pasilla","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":119,"storeOrder":4.0,"storeLocationNum":1220,"name":"Chile de Arbol","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":120,"storeOrder":4.0,"storeLocationNum":1290,"name":"Mole Paste","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":121,"storeOrder":4.0,"storeLocationNum":450,"name":"Crisco (all vegy shortening)","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":122,"storeOrder":4.0,"storeLocationNum":1040,"name":"Horchata Mix","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":123,"storeOrder":4.0,"storeLocationNum":500,"name":"Harina de tamales","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":124,"storeOrder":4.0,"storeLocationNum":570,"name":"Ground Paprika","location":"Dish Washer Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":125,"storeOrder":5.0,"storeLocationNum":160,"name":"Chicken Strips","location":"Freezer","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":126,"storeOrder":5.0,"storeLocationNum":150,"name":"Fries","location":"Freezer","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":127,"storeOrder":5.0,"storeLocationNum":210,"name":"Churros","location":"Freezer","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":128,"storeOrder":5.0,"storeLocationNum":2000,"name":"Pulpa de Aguacate","location":"Freezer","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":129,"storeOrder":5.0,"storeLocationNum":2000,"name":"Carne para menudo","location":"Freezer","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":130,"storeOrder":5.0,"storeLocationNum":80,"name":"Chorizo","location":"Freezer","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":131,"storeOrder":5.0,"storeLocationNum":210,"name":"Bacon 14/16 (tiras)","location":"Freezer","par":0,"reorder":0,"notes":"","frequency":2,"active":"No","vendor":"Restaurant Depot","unit":"each","category":""},{"id":132,"storeOrder":5.0,"storeLocationNum":230,"name":"Mahi Mahi Taco pieces","location":"Freezer","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":133,"storeOrder":5.0,"storeLocationNum":1110,"name":"Bread for Tortas","location":"Freezer","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":134,"storeOrder":6.0,"storeLocationNum":510,"name":"Hoja para tamal","location":"Line Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":135,"storeOrder":6.0,"storeLocationNum":30,"name":"Potatoes","location":"Line Area","par":0,"reorder":0,"notes":"","frequency":2,"active":"No","vendor":"Restaurant Depot","unit":"each","category":""},{"id":136,"storeOrder":6.0,"storeLocationNum":40,"name":"Yellow Onions","location":"Line Area","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":137,"storeOrder":6.0,"storeLocationNum":460,"name":"Frijoles","location":"Line Area","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":138,"storeOrder":6.0,"storeLocationNum":460,"name":"Parbroiled Rice","location":"Line Area","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":139,"storeOrder":6.0,"storeLocationNum":20,"name":"Avocado","location":"Line Area","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":140,"storeOrder":6.0,"storeLocationNum":620,"name":"To Go Boxes #1","location":"Line Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":141,"storeOrder":6.0,"storeLocationNum":630,"name":"To Go Boxes #3","location":"Line Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":142,"storeOrder":6.0,"storeLocationNum":640,"name":"To Go Boxes #8","location":"Line Area","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":143,"storeOrder":7.0,"storeLocationNum":10,"name":"Roma Tomatoes","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":144,"storeOrder":7.0,"storeLocationNum":50,"name":"Pineapple","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":145,"storeOrder":7.0,"storeLocationNum":90,"name":"Cilantro","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":146,"storeOrder":7.0,"storeLocationNum":110,"name":"Green Onion","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":147,"storeOrder":7.0,"storeLocationNum":120,"name":"Red Bell Peppers","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":148,"storeOrder":7.0,"storeLocationNum":120,"name":"Green Bell Peppers","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":149,"storeOrder":7.0,"storeLocationNum":120,"name":"Zuchinni Green","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":150,"storeOrder":7.0,"storeLocationNum":120,"name":"Squash Yellow","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":151,"storeOrder":7.0,"storeLocationNum":220,"name":"Huevo Liquido","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":152,"storeOrder":7.0,"storeLocationNum":130,"name":"Serranos","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":153,"storeOrder":7.0,"storeLocationNum":140,"name":"Iceberg Lettuce","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":154,"storeOrder":7.0,"storeLocationNum":170,"name":"Fancy Shred Jack Cheese Jack Chedar","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":155,"storeOrder":7.0,"storeLocationNum":170,"name":"Mozarela cheese","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":156,"storeOrder":7.0,"storeLocationNum":190,"name":"Boneless Skinless Chicken Thighs","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":157,"storeOrder":7.0,"storeLocationNum":200,"name":"Sour Cream Mexican Style","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":158,"storeOrder":7.0,"storeLocationNum":220,"name":"Large Eggs","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":159,"storeOrder":7.0,"storeLocationNum":70,"name":"Pealed Garlic","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":160,"storeOrder":7.0,"storeLocationNum":100,"name":"Jalapeños Fresh","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":161,"storeOrder":7.0,"storeLocationNum":60,"name":"Limes","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":162,"storeOrder":7.0,"storeLocationNum":180,"name":"Grated Queso Cotija","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":163,"storeOrder":7.0,"storeLocationNum":1100,"name":"Leche Para En Caja de Carton","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":2,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":164,"storeOrder":7.0,"storeLocationNum":370,"name":"Mayonnaise","location":"Walk In","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":165,"storeOrder":8.0,"storeLocationNum":1260,"name":"Bags for Rice","location":"Bathroom","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":166,"storeOrder":8.0,"storeLocationNum":1270,"name":"White Garbage Bags 13 Gallons","location":"Bathroom","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":167,"storeOrder":8.0,"storeLocationNum":1280,"name":"Black Garbage bags","location":"Bathroom","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":168,"storeOrder":8.0,"storeLocationNum":270,"name":"Dawn Soap","location":"Bathroom","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":169,"storeOrder":8.0,"storeLocationNum":1050,"name":"Toilet Paper","location":"Bathroom","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""},{"id":170,"storeOrder":8.0,"storeLocationNum":1080,"name":"Paper Towels (GR-340)","location":"Bathroom","par":0,"reorder":0,"notes":"","frequency":1,"active":"Yes","vendor":"Restaurant Depot","unit":"each","category":""}];

const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2);

// ── MIGRATION — upgrades legacy single-location data to the per-store shape ──
// Old item shape: { location, storeOrder, storeLocationNum, par, reorder, stores? }
// New item shape: { storeLocationNum, storeInfo: { [storeName]: { location, storeOrder, par, reorder } } }
// Note: storeLocationNum (where it sits in the VENDOR's store, e.g. Restaurant Depot, for
// shopping-list order) is shared across restaurants — it stays on the item, not per-store.
// Two migrations run in order: the shape one below, then the pick-up one,
// which needs storeInfo to exist before it can give each store its own
// answer. Both are idempotent, so this is safe on every load.
function migrateItem(item){
  return migrateItemPickUp(migrateItemShape(item));
}
function migrateItemShape(item){
  if (item.storeInfo) {
    // Already migrated once. An earlier version of this migration nested storeLocationNum
    // inside each store's info instead of keeping it on the item — repair that here by
    // recovering it from wherever it landed, then stripping it out of storeInfo.
    if (item.storeLocationNum === undefined) {
      const stash = Object.values(item.storeInfo).find(info => info && info.storeLocationNum !== undefined);
      const cleanedInfo = {};
      Object.entries(item.storeInfo).forEach(([store,info])=>{
        const { storeLocationNum, ...restInfo } = info || {};
        cleanedInfo[store] = restInfo;
      });
      return { ...item, storeLocationNum: stash?.storeLocationNum ?? 0, storeInfo: cleanedInfo };
    }
    return item;
  }
  const { location, storeOrder, par, reorder, stores, ...rest } = item;
  const legacyStores = (stores && stores.length) ? stores : ["Rio Bravito"];
  const storeInfo = {};
  legacyStores.forEach(store=>{
    const isOriginalStore = store==="Rio Bravito";
    storeInfo[store] = {
      location:  isOriginalStore ? (location ?? "") : "",
      storeOrder:isOriginalStore ? (storeOrder ?? 999) : 999,
      par:       isOriginalStore ? (par ?? 0) : 0,
      reorder:   isOriginalStore ? (reorder ?? 0) : 0,
    };
  });
  return { storeLocationNum: 0, ...rest, storeInfo };
}
function migrateCounts(counts, items){
  const out = {};
  Object.entries(counts||{}).forEach(([id,val])=>{
    if (val && typeof val==="object"){ out[id]=val; return; } // already migrated
    const item = items.find(i=>i.id===id);
    const firstStore = item ? Object.keys(item.storeInfo||{})[0] : null;
    out[id] = { [firstStore||"Rio Bravito"]: val };
  });
  return out;
}
function migrateLocations(lists){
  if (lists?.locationsByStore) return lists.locationsByStore;
  const legacy = lists?.locations?.length ? lists.locations : DEFAULT_LOCATIONS;
  return { ...DEFAULT_STORE_LOCATION_LISTS, "Rio Bravito": legacy };
}

// ── UNIT HELPERS ──────────────────────────────────────────────────────────────
// needToOrder, orderUnitLabel and countUnitLabel now come from ./units and all
// three take the store, because a unit is a per-store fact: Rio Bravo counts
// bell peppers in cases while Rio Bravito counts the same item in pounds.
// A store with no units of its own follows the item, so sheets print exactly
// as they did before anybody sets an override.
const statusOf = (count,par,reorder) => {
  if (count===""||count===null||count===undefined) return "neutral";
  const n=parseFloat(count);
  if(n<=(reorder||0)) return "critical";
  if(n<(par||0)*0.6) return "low";
  return "good";
};
const SC={critical:"#ef4444",low:"#f59e0b",good:"#22c55e",neutral:"#d1d5db"};

function exportAll(items, counts, locationsByStore, categories, units, vendors){
  const wb = XLSX.utils.book_new();
  // Sheet 1: Inventory — shared columns, then a block of columns per store
  const rows=[...items].sort((a,b)=>a.name.localeCompare(b.name)).map(item=>{
    const row={
      "ID":item.id,
      "Item Name":item.name,
      "Category":item.category,
      "Unit":item.unit,
      "Order Unit":item.orderUnit||"",
      "Per Order Unit":item.countPerOrderUnit||"",
      "Frequency":item.frequency,
      "Active":item.active,
      "Vendor":item.vendor,
      // The item-level value this replaced. Still written so an older sheet
      // keeps round-tripping, but each store's own column below is what wins
      // on the way back in.
      "Pick Up From":item.pickUpFrom||"",
      "Store Loc #":item.storeLocationNum,
      "Stores":Object.keys(item.storeInfo||{}).join(", "),
    };
    STORE_LOCATIONS.forEach(store=>{
      const info=item.storeInfo?.[store];
      const c=counts[item.id]?.[store];
      row[`${store} Location #`]=info?info.storeOrder:"";
      row[`${store} Location`]=info?info.location:"";
      row[`${store} Par`]=info?(info.par||""):"";
      row[`${store} Reorder Point`]=info?(info.reorder||""):"";
      row[`${store} On Hand`]=info&&c!==undefined?c:"";
      row[`${store} Need To Order`]=info&&c!==undefined?(needToOrder(info.par,info.reorder,c,item,store)||""):"";
      // This store's own units, written as stored for the same reason as the
      // pick-up below: a blank means "follows the item", and exporting the
      // inherited value would turn a fallback into a per-store record on the
      // next import. The counting unit and the order unit are separate
      // answers, so each is written only when this store actually gave it.
      row[`${store} Unit`]=info&&hasStoreUnits(item,store)?storeUnit(item,store):"";
      row[`${store} Order Unit`]=info&&hasStoreOrderUnit(item,store)?(storeOrderUnit(item,store)||storeUnit(item,store)):"";
      row[`${store} Per Order Unit`]=info&&hasStoreOrderUnit(item,store)?(storeCountPerOrderUnit(item,store)||""):"";
      // Written as stored, not as derived: a blank is this store's real answer
      // ("I order it"), and exporting the inherited value instead would turn a
      // fallback into a record on the next import.
      row[`${store} Pick Up From`]=info?(info.pickUpFrom??""):"";
    });
    row["Notes"]=item.notes;
    return row;
  });
  const invWs=XLSX.utils.json_to_sheet(rows);
  const baseWidths=[8,32,14,8,10,10,8,6,16,12,20];
  const storeWidths=[10,20,8,10,10,12,14];
  invWs["!cols"]=[...baseWidths, ...STORE_LOCATIONS.flatMap(()=>storeWidths), 20].map(w=>({wch:w}));
  XLSX.utils.book_append_sheet(wb, invWs, "Inventory");
  // Sheet per store: that store's location list (name + sort code)
  STORE_LOCATIONS.forEach(store=>{
    const locWs=XLSX.utils.json_to_sheet((locationsByStore[store]||[]).map(l=>({ "Location": l.name, "Location #": l.code })));
    locWs["!cols"]=[{ wch: 28 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, locWs, `${store} Locations`.slice(0,31));
  });
  // Sheet: Vendor
  const vendorWs = XLSX.utils.json_to_sheet(vendors.map(v=>({ Vendor: v })));
  vendorWs["!cols"] = [{ wch: 24 }];
  XLSX.utils.book_append_sheet(wb, vendorWs, "Vendor");
  // Sheet: Category
  const catWs = XLSX.utils.json_to_sheet(categories.map(c=>({ Category: c })));
  catWs["!cols"] = [{ wch: 20 }];
  XLSX.utils.book_append_sheet(wb, catWs, "Category");
  // Sheet: Units
  const unitWs = XLSX.utils.json_to_sheet(units.map(u=>({ Unit: u })));
  unitWs["!cols"] = [{ wch: 16 }];
  XLSX.utils.book_append_sheet(wb, unitWs, "Units");
  XLSX.writeFile(wb, `inventory-${new Date().toISOString().slice(0,10)}.xlsx`);
}

function buildPOData(orderItems, date, store){
  // Group by vendor, sort within each vendor by storeOrder. Items fetched from
  // one of our own places get their own heading instead -- nobody is sending
  // that list to a supplier, it's a list of what to put in the car.
  const vendorMap = {};
  orderItems.forEach(item => {
    const place = pickUpFromFor(item, store);
    const v = place ? `Pick up — ${place}` : (item.vendor || "Other");
    if (!vendorMap[v]) vendorMap[v] = [];
    vendorMap[v].push(item);
  });
  const vendors = Object.keys(vendorMap).sort();
  vendors.forEach(v => vendorMap[v].sort((a,b) => (a.storeLocationNum||0) - (b.storeLocationNum||0)));

  // Unit abbreviations for compact plain text
  const abbr = (unit) => {
    const map = {
      each:"ea", case:"cs", lbs:"lb", bags:"bg", boxes:"bx",
      gallons:"gl", oz:"oz", flats:"fl", bunches:"bn",
      cans:"cn", dozen:"dz", packs:"pk",
    };
    return map[unit?.toLowerCase()] || unit || "ea";
  };

  // Plain text for copy
  let plain = `Purchase Order\n${date}\n`;
  vendors.forEach(vendor => {
    plain += `\n${vendor.toUpperCase()}\n`;
    vendorMap[vendor].forEach(item => {
      plain += `${item.toOrder}${abbr(item.orderUnitLabel)} ${item.name}\n`;
    });
  });

  return { vendors, vendorMap, plain, date, total: orderItems.length };
}

function escapeHtml(value){
  return String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");
}

function EditCell({value,onSave,type="text",options=null,width=100}){
  const [v,setV]=useState(String(value??""));
  const ref=useRef();
  useEffect(()=>{try{ref.current?.focus();ref.current?.select();}catch(e){}},[]);
  const commit=()=>{try{onSave(type==="number"?(parseFloat(v)||0):v);}catch(e){}};
  if(options){
    const allOptions=options.includes(v)?options:[v,...options];
    return(<select ref={ref} value={v} style={{...s.inlineInput,width}} onChange={e=>{setV(e.target.value);onSave(e.target.value);}} onBlur={commit}>{allOptions.map(o=><option key={o} value={o}>{o||"—"}</option>)}</select>);
  }
  return(<input ref={ref} value={v} type={type==="number"?"number":"text"} style={{...s.inlineInput,width}} onChange={e=>setV(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==="Enter")commit();if(e.key==="Escape")onSave(null);}}/>);
}

// ── LIST TAB HELPERS ─────────────────────────────────────────────────────────
function ListSection({ title, subtitle, onAdd, children }) {
  return (
    <div style={{marginBottom:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
        <div>
          <div style={{fontWeight:700,fontSize:14,color:"#111827"}}>{title}</div>
          {subtitle&&<div style={{fontSize:11,color:"#9ca3af",marginTop:1}}>{subtitle}</div>}
        </div>
        <button style={{background:"#1a1a2e",color:"#fff",border:"none",borderRadius:8,
          padding:"6px 14px",fontSize:12,fontWeight:600,cursor:"pointer"}}
          onClick={onAdd}>+ Add</button>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:6}}>
        {children}
      </div>
    </div>
  );
}

function InlineEdit({ value, onSave, type="text", width=160, label }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(String(value ?? ""));
  const ref = useRef();
  useEffect(() => { if (editing) { ref.current?.focus(); ref.current?.select(); } }, [editing]);
  const commit = () => { setEditing(false); if (String(v).trim() !== String(value)) onSave(type==="number" ? parseFloat(v)||0 : v.trim()); };
  if (editing) {
    return (
      <input ref={ref} value={v} type={type==="number"?"number":"text"}
        style={{fontSize:16,padding:"4px 8px",border:"2px solid #3b82f6",borderRadius:6,
          outline:"none",fontFamily:"inherit",width,boxSizing:"border-box",background:"#fff",color:"#1a1a2e"}}
        onChange={e=>setV(e.target.value)}
        onBlur={commit}
        onKeyDown={e=>{ if(e.key==="Enter") commit(); if(e.key==="Escape"){ setV(String(value??"")); setEditing(false); }}}
      />
    );
  }
  return (
    <span onClick={()=>{ setV(String(value??"")); setEditing(true); }}
      style={{fontSize:13,color:"#111827",cursor:"pointer",padding:"4px 8px",
        borderRadius:6,border:"1px dashed #d1d5db",background:"#fafafa",
        minWidth:width,display:"inline-block",boxSizing:"border-box"}}>
      {label&&<span style={{fontSize:10,color:"#9ca3af",fontWeight:700,textTransform:"uppercase",marginRight:6}}>{label}</span>}
      {value||<span style={{color:"#9ca3af",fontStyle:"italic"}}>tap to edit</span>}
    </span>
  );
}

// ── Shared editable field body for an item card — used by both the Manage list
// and the New Item modal, so both stay in sync with one implementation.
function ItemFieldsBody({item,isEd,startEdit,onField,onStoreField,onToggleStore,categories,units,vendorOptions,pickUpChoices,locationsByStore,locCode,locationNamesFor,hasStore}){
  return (
    <>
      <div style={s.mFields}>
        {/* Category */}
        <div style={s.fg}>
          <div style={s.fl}>Category</div>
          {isEd("category")?<EditCell value={item.category} options={["", ...categories]} width={120} onSave={v=>onField("category",v)}/>:<span style={s.ef} onClick={()=>startEdit("category")}>{item.category||"—"}</span>}
        </div>
        {/* Unit */}
        <div style={s.fg}>
          <div style={s.fl}>Unit</div>
          {isEd("unit")?<EditCell value={item.unit} options={units} width={90} onSave={v=>onField("unit",v)}/>:<span style={s.ef} onClick={()=>startEdit("unit")}>{item.unit||"—"}</span>}
        </div>
        {/* Order Unit */}
        <div style={s.fg}>
          <div style={s.fl}>Order Unit</div>
          {isEd("orderUnit")?<EditCell value={item.orderUnit||"(same as unit)"} options={["(same as unit)",...units]} width={110} onSave={v=>onField("orderUnit",v==="(same as unit)"?"":v)}/>:<span style={s.ef} onClick={()=>startEdit("orderUnit")}>{item.orderUnit||"(same)"}</span>}
        </div>
        {/* Vendor */}
        <div style={s.fg}>
          <div style={s.fl}>Vendor</div>
          {isEd("vendor")?<EditCell value={item.vendor} options={vendorOptions} width={140} onSave={v=>onField("vendor",v)}/>:<span style={s.ef} onClick={()=>startEdit("vendor")}>{item.vendor||"—"}</span>}
        </div>
        {/* "Pick up from" used to live here, as one value for the whole item.
            It is a per-store fact -- Scott's collects roma tomatoes from Rio
            Bravo while Rio Bravito buys them -- so it now sits inside each
            store's panel below, beside that store's par. */}
        {/* Store Loc # — position within the vendor's store (e.g. Restaurant Depot), same for every restaurant */}
        <div style={s.fg}>
          <div style={s.fl}>Store Loc #</div>
          {isEd("storeLocationNum")?<EditCell value={item.storeLocationNum} type="number" width={65} onSave={v=>onField("storeLocationNum",v)}/>:<span style={s.otag} onClick={()=>startEdit("storeLocationNum")}>{item.storeLocationNum}</span>}
        </div>
        {/* Per Order Unit / Frequency */}
        {[["countPerOrderUnit","Per Order Unit","number",60],["frequency","Frequency","number",60]].map(([field,label,type,w])=>(
          <div key={field} style={s.fg}><div style={s.fl}>{label}</div>
            {isEd(field)?<EditCell value={item[field]??""} type={type} width={w} onSave={v=>onField(field,v)}/>:<span style={s.ef} onClick={()=>startEdit(field)}>{item[field]||"—"}</span>}
          </div>
        ))}
        {/* Notes */}
        <div style={s.fg}><div style={s.fl}>Notes</div>
          {isEd("notes")?<EditCell value={item.notes??""} width={180} onSave={v=>onField("notes",v)}/>:<span style={s.ef} onClick={()=>startEdit("notes")}>{item.notes||"—"}</span>}
        </div>
      </div>
      {/* Stores — which locations use this item, each with its own location/sort/par/reorder */}
      <div style={s.storesBlock}>
        <div style={s.fl}>Stores</div>
        <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:8}}>
          {STORE_LOCATIONS.map(store=>{
            const on=hasStore(item,store);
            return (
              <button key={store} type="button"
                style={{...s.storeChip,...(on?s.storeChipOn:{})}}
                onClick={()=>onToggleStore(store)}>
                {on?"☑":"☐"} {store}
              </button>
            );
          })}
        </div>
        {STORE_LOCATIONS.filter(store=>hasStore(item,store)).map(store=>{
          const info=item.storeInfo[store];
          return (
            <div key={store} style={s.storePanel}>
              <div style={s.storePanelTitle}>{store}</div>
              <div style={s.mFields}>
                <div style={s.fg}>
                  <div style={s.fl}>Location</div>
                  {isEd("location",store)
                    ? <EditCell value={info.location} options={[...locationNamesFor(store)].sort()} width={150}
                        onSave={v=>onStoreField(store,"location",v)}/>
                    : <span style={s.ef} onClick={()=>startEdit("location",store)}>
                        {locCode(store,info.location)!==null&&<span style={{color:"#6b7280",fontSize:11}}>{locCode(store,info.location)} · </span>}{info.location||"—"}
                      </span>}
                </div>
                <div style={s.fg}>
                  <div style={s.fl}>Par</div>
                  {isEd("par",store)?<EditCell value={info.par??""} type="number" width={60} onSave={v=>onStoreField(store,"par",v)}/>:<span style={s.ef} onClick={()=>startEdit("par",store)}>{info.par||"—"}</span>}
                </div>
                <div style={s.fg}>
                  <div style={s.fl}>Reorder At</div>
                  {isEd("reorder",store)?<EditCell value={info.reorder??""} type="number" width={60} onSave={v=>onStoreField(store,"reorder",v)}/>:<span style={s.ef} onClick={()=>startEdit("reorder",store)}>{info.reorder||"—"}</span>}
                </div>
                {/* Counts in / Orders in — this restaurant's own units.
                    Two separate questions, asked separately.

                    Counts in: blank follows the item, which is right for
                    almost everything. Rio Bravo counts bell peppers in cases;
                    Rio Bravito counts the same item in pounds and collects
                    them from Bravo.

                    Orders in: the package THIS restaurant buys. Rio Bravo
                    takes a whole case of green peppers, Rio Bravito takes a
                    bag of 6, and both of them count each — so this has to be
                    settable without redefining the counting unit.

                    Neither touches the price, which is still what the case
                    cost whoever bought it. */}
                {(()=>{
                  const ownUnit=hasStoreUnits(item,store);
                  const ownOrder=hasStoreOrderUnit(item,store);
                  const u=storeUnit(item,store);
                  const ou=storeOrderUnit(item,store);
                  const mine={background:"#ecfdf5",color:"#065f46",borderColor:"#a7f3d0"};
                  const warn={background:"#fef3c7",color:"#92400e",borderColor:"#fde68a"};
                  // A conversion asked for but not yet numbered. The field
                  // below is showing "—" and this store is ordering in what
                  // it counts in until somebody fills it in.
                  const needsNum=ownOrder&&!!ou&&ou.toLowerCase()!==u.toLowerCase()
                    &&!storeCountPerOrderUnit(item,store);
                  return (
                    <>
                      <div style={s.fg}>
                        <div style={s.fl}>Counts in</div>
                        {isEd("unit",store)
                          ? <EditCell value={ownUnit?u:"(same as item)"} options={["(same as item)",...units]} width={120}
                              onSave={v=>onStoreField(store,"unit",v==="(same as item)"?"":v)}/>
                          : <span
                              style={{...s.ef, ...(ownUnit?mine:{})}}
                              title={ownUnit
                                ? `${store} counts this in ${u}, whatever the other restaurants use.`
                                : `Follows the item (${u||"—"}). Tap to give ${store} its own unit.`}
                              onClick={()=>startEdit("unit",store)}>
                              {ownUnit?u:`${u||"—"} (item)`}
                            </span>}
                      </div>
                      <div style={s.fg}>
                        <div style={s.fl}>Orders in</div>
                        {isEd("orderUnit",store)
                          ? <EditCell value={ownOrder?(ou||u):"(same as item)"} options={["(same as item)",...units]} width={120}
                              onSave={v=>{
                                const picked=v==="(same as item)"?"":v;
                                onStoreField(store,"orderUnit",picked);
                                // A package needs a size before anything can be
                                // ordered in it, so ask for it now rather than
                                // leaving a setting that looks done and isn't.
                                // Asked of the result, not of what is on screen:
                                // changing the package can clear a number that
                                // was measured against the old one.
                                const after=setStoreUnits(item,store,{orderUnit:picked});
                                if(picked&&picked.toLowerCase()!==u.toLowerCase()
                                   &&!storeCountPerOrderUnit(after,store)){
                                  startEdit("countPerOrderUnit",store);
                                }
                              }}/>
                          : <span
                              // Shows what was CHOSEN, not what is currently in
                              // effect. Those differ while the size is missing,
                              // and showing the effect made a saved choice look
                              // like it had not saved at all.
                              style={{...s.ef, ...(ownOrder?(needsNum?warn:mine):{})}}
                              title={ownOrder
                                ? (needsNum
                                    ? `${store} buys this by the ${ou}, but nothing can be ordered in ${ou} until you say how many ${u} are in one. Until then it orders in ${u}.`
                                    : `${store} buys this by the ${ou}, whatever the other restaurants buy.`)
                                : convertsForStore(item,store)
                                  ? `Follows the item (${ou}). Tap to give ${store} its own order unit.`
                                  : `Follows the item — ordered in what it is counted in (${u||"—"}). Tap to give ${store} its own order unit.`}
                              onClick={()=>startEdit("orderUnit",store)}>
                              {ownOrder?`${ou||u}${needsNum?" ⚠":""}`:`${orderUnitLabel(item,store)||"—"} (item)`}
                            </span>}
                      </div>
                      {/* How many fit in one. Only asked when this store buys
                          a package of its own that isn't what it counts in —
                          the item's own number is edited on the item, above. */}
                      {ownOrder&&!!ou&&ou.toLowerCase()!==u.toLowerCase()&&(
                        <div style={s.fg}>
                          <div style={s.fl}>{u} per {ou}</div>
                          {isEd("countPerOrderUnit",store)
                            ? <EditCell value={storeCountPerOrderUnit(item,store)||""} type="number" width={60}
                                onSave={v=>onStoreField(store,"countPerOrderUnit",v)}/>
                            : <span
                                style={{...s.ef, ...(needsNum?warn:mine)}}
                                title={needsNum
                                  ? `How many ${u} are in one ${ou}? Until this is filled in, ${store} orders in ${u}.`
                                  : `One ${ou} is ${storeCountPerOrderUnit(item,store)} ${u} for ${store}.`}
                                onClick={()=>startEdit("countPerOrderUnit",store)}>
                                {storeCountPerOrderUnit(item,store)||"—"}
                              </span>}
                        </div>
                      )}
                    </>
                  );
                })()}
                {/* Pick up from — where THIS restaurant gets it. Blank means it
                    orders the item like anything else. Choosing the store
                    itself is the same as blank: nobody collects from
                    themselves. The vendor and its price are untouched either
                    way, because that is still what the item cost. */}
                {(()=>{
                  const place=storePickUp(item,store);
                  const src=pickUpSource(item,store);
                  const self=place&&place.trim().toLowerCase()===store.trim().toLowerCase();
                  const shown=self?"":place;
                  return (
                    <div style={s.fg}>
                      <div style={s.fl}>Pick up from</div>
                      {isEd("pickUpFrom",store)
                        ? <EditCell value={place} options={pickUpChoices} width={140} onSave={v=>onStoreField(store,"pickUpFrom",v)}/>
                        : <span
                            style={{...s.ef, ...(shown?{background:"#eef2ff",color:"#3730a3",borderStyle:src==="set"?"solid":"dashed",borderColor:"#c7d2fe"}:{})}}
                            title={
                              self ? `Set to ${store} itself, which reads the same as ordering it — nobody collects from themselves.`
                              : src==="guessed" ? "Taken from the Vendor box, which used to be the only place to record this. Tap to make it this store's own answer."
                              : src==="inherited" ? "Carried over from when this was one value for the whole item. Tap to set it for this store."
                              : shown ? "" : `${store} orders this like anything else`}
                            onClick={()=>startEdit("pickUpFrom",store)}>
                            {shown ? (src==="set" ? shown : `${shown} ?`) : "— ordered"}
                          </span>}
                    </div>
                  );
                })()}
              </div>
            </div>
          );
        })}
        {Object.keys(item.storeInfo||{}).length===0&&<div style={{fontSize:12,color:"#9ca3af",fontStyle:"italic"}}>Not assigned to any store yet — check a store above.</div>}
      </div>
    </>
  );
}

export default function App(){
  const [items,setItems]=useState(()=>SOURCE_ITEMS.map(migrateItem));
  const [counts,setCounts]=useState({});
  const [locationsByStore,setLocationsByStore]=useState(()=>migrateLocations({}));
  const [categories,setCategories]=useState(DEFAULT_CATEGORIES);
  const [units,setUnits]=useState(DEFAULT_UNITS);
  const [vendors,setVendors]=useState(DEFAULT_VENDORS);
  const [supplierNames,setSupplierNames]=useState([]); // read-only, from the supplier-compare app
  // Combined list for the item vendor picker: internal sourcing spots (this app) + real suppliers (compare app)
  const vendorOptions = Array.from(new Set([...vendors, ...supplierNames])).sort();
  // Our own places, for the "Pick up from" picker. Separate list from the
  // vendors above on purpose: a place we fetch from is not a supplier, and
  // giving it a price would let it into Supplier Compare's comparison.
  const pickUpChoices = pickUpOptions(items);
  const [view,setView]=useState("count");
  // Which store is currently in focus. "All" only makes sense in Manage (no filter).
  const [selectedStore,setSelectedStore]=useState(STORE_LOCATIONS[0]);
  const [search,setSearch]=useState("");
  const [filterLoc,setFilterLoc]=useState("All");
  const [filterActive,setFilterActive]=useState("Active");
  const [countedOnly,setCountedOnly]=useState(false);
  const [editingCell,setEditingCell]=useState(null); // {itemId, field, store}
  const [saved,setSaved]=useState(false);
  const [importStatus,setImportStatus]=useState(null);
  const [poData,setPoData]=useState(null);   // when set, PO overlay is shown
  const [copyDone,setCopyDone]=useState(false);
  const [newItemDraft,setNewItemDraft]=useState(null); // when set, New Item modal is shown
  // Whether that draft started as a copy — only changes what the modal is
  // titled, but a modal that says "New Item" over a filled-in form reads like
  // something went wrong.
  const [draftFromCopy,setDraftFromCopy]=useState(false);
  const [draftEditingField,setDraftEditingField]=useState(null); // {field, store}
  // dbVersion tracks the last server version we know about, so saves can detect when
  // someone else has saved in between (see commitChange below). syncIssue surfaces
  // that state in the header when it's not a plain "everything's fine".
  const [syncIssue,setSyncIssue]=useState(null); // null | "offline" | "conflict"
  // Whether the page is far enough down to be worth offering a way back up.
  const [scrolledDown,setScrolledDown]=useState(false);
  // The same three facts as refs, because refreshFromServer and commitChange both
  // run inside async callbacks that would otherwise read whatever these were when
  // the callback was created, not what they are when it finally runs.
  //   savesInFlight — background writes not yet finished. While any is out, this
  //                   browser knows something the server doesn't.
  //   knownVersion  — the newest server version we've seen.
  //   adoptedOnce   — whether we've taken a copy from the server at all yet.
  const savesInFlight=useRef(0);
  const knownVersion=useRef(0);
  const adoptedOnce=useRef(false);
  const rememberVersion=useCallback((v)=>{
    if(typeof v!=="number") return;
    knownVersion.current=v;
  },[]);
  const importRef=useRef();
  const date=new Date().toLocaleDateString("en-US",{weekday:"long",year:"numeric",month:"long",day:"numeric"});

  // Helper: look up location code by store + name
  const locCode = (store,name) => (locationsByStore[store]||[]).find(l=>l.name===name)?.code ?? null;
  const locationNamesFor = (store) => (locationsByStore[store]||[]).map(l=>l.name);
  const hasStore = (item,store) => isStoreOn(item,store);

  // Turns a raw server payload (or nothing) into a full local state shape, falling
  // back to whatever this browser already has for any piece the server doesn't have.
  const buildState = useCallback((raw) => {
    const rawLists = raw?.lists;
    // Only re-run migration when we actually have a fresh wrapper shape from the
    // server; otherwise reuse what's already in local state as-is (it's already
    // migrated) — running it back through migrateLocations would misread it as
    // legacy data and reset it to the defaults.
    const locByStore = rawLists ? migrateLocations(rawLists) : locationsByStore;
    const baseItems = (raw?.items && raw.items.length ? raw.items : items).map(migrateItem);
    return {
      items: baseItems,
      counts: raw?.counts ? migrateCounts(raw.counts, baseItems) : counts,
      lists: locByStore,
      categories: rawLists?.categories?.length ? rawLists.categories : categories,
      units: rawLists?.units?.length ? rawLists.units : units,
      vendors: rawLists?.vendors?.length ? rawLists.vendors : vendors,
    };
  }, [items, counts, locationsByStore, categories, units, vendors]);

  const applyState = (next) => {
    setItems(next.items); setCounts(next.counts); setLocationsByStore(next.lists);
    setCategories(next.categories); setUnits(next.units); setVendors(next.vendors);
  };

  // Pulls the latest shared data and adopts it locally, without saving anything.
  // Called at natural "look before you act" moments (opening an item to edit,
  // hitting + Add, switching tabs/stores, coming back to the app) so everyone is
  // looking at current data rather than whatever was loaded when the tab was opened.
  //
  // It only ever moves forward. A refresh that landed while one of our own saves
  // was still in the air used to adopt the server's older copy and undo what was
  // on screen — tick a store, tap Location to fill it in, and that tap (a refresh)
  // unticked the store. shouldAdopt is what decides; see src/sync.js.
  const refreshFromServer = useCallback(async () => {
    try {
      const remote = await loadInventoryData();
      if (!remote) return null;
      if (!shouldAdopt({
        remoteVersion: remote.version,
        knownVersion: knownVersion.current,
        savesInFlight: savesInFlight.current,
        adoptedOnce: adoptedOnce.current,
      })) {
        setSyncIssue(null);
        return null;
      }
      const next = buildState(remote);
      applyState(next);
      adoptedOnce.current = true;
      rememberVersion(remote.version);
      setSyncIssue(null);
      return next;
    } catch {
      setSyncIssue("offline");
      return null;
    }
  }, [buildState, rememberVersion]);

  useEffect(() => {
    (async () => {
      const remote = await refreshFromServer();
      if (!remote) {
        // No server reachable / nothing saved yet — fall back to whatever's in
        // localStorage (loadInventoryData already tried that before giving up).
      }
    })();
    loadSupplierNames().then(setSupplierNames);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The lists run to hundreds of items, so once you're well down one there's a long
  // way back to the store pills and the search box. The button only appears when
  // there's something to come back from.
  useEffect(() => {
    const onScroll = () => setScrolledDown(window.scrollY > 500);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const backToTop = () => {
    // Honour a phone set to reduce motion: jump rather than glide.
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    try {
      window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    } catch {
      window.scrollTo(0, 0);
    }
  };

  // Refresh whenever the app comes back into view — switching back from another
  // app/tab, or waking the phone screen — another natural "look before you act" point.
  useEffect(() => {
    const onFocusLike = () => { if (document.visibilityState !== "hidden") refreshFromServer(); };
    document.addEventListener("visibilitychange", onFocusLike);
    window.addEventListener("focus", onFocusLike);
    return () => {
      document.removeEventListener("visibilitychange", onFocusLike);
      window.removeEventListener("focus", onFocusLike);
    };
  }, [refreshFromServer]);

  // Applies `apply(freshState) => nextState` on top of the latest server data — not
  // the possibly-stale copy already in this browser — and saves the result. If
  // someone else saved in between our read and our write, the server rejects it
  // (409) and we retry on top of THEIR latest data, up to a few times. That way two
  // people editing at the same time never silently lose each other's changes.
  // Updates the screen instantly (no waiting on the network), then saves safely in
  // the background: fetches the latest server data, re-applies this same change on
  // top of it, and retries if someone else saved in between — so nothing ever feels
  // slow to use, but a save still can't silently clobber someone else's change.
  const commitChange = useCallback((apply) => {
    const optimistic = apply(buildState(null));
    applyState(optimistic);
    setSaved(true); setTimeout(()=>setSaved(false),1500);

    // From here until the write lands, this browser is ahead of the server, and
    // a refresh that adopted the server's copy would undo what's on screen.
    savesInFlight.current += 1;

    (async () => {
     try {
      let base = optimistic;
      let expectedVersion = knownVersion.current;
      let hadConflict = false;
      try {
        const remote = await loadInventoryData();
        if (remote) {
          base = buildState(remote);
          if (typeof remote.version === "number") expectedVersion = remote.version;
        }
      } catch { /* offline — proceed with what we already have locally */ }

      for (let attempt = 0; attempt < 3; attempt++) {
        const next = attempt === 0 && base === optimistic ? optimistic : apply(base);
        const result = await saveInventoryData(
          { items: next.items, counts: next.counts, lists: { locationsByStore: next.lists, categories: next.categories, units: next.units, vendors: next.vendors } },
          expectedVersion
        );
        if (result.conflict) {
          // Someone else saved first — pull their latest data and re-apply our change on top of it,
          // then reflect that merged result on screen (it folds in their change too).
          hadConflict = true;
          base = result.current ? buildState(result.current) : base;
          expectedVersion = typeof result.current?.version === "number" ? result.current.version : expectedVersion;
          continue;
        }
        // Only re-render with the fetched-and-reapplied result when it could actually
        // differ from what's already on screen (i.e. a conflict pulled in someone
        // else's change) — otherwise this would just be a same-content re-render.
        if (hadConflict) applyState(next);
        rememberVersion(result.version);
        // A save that never reached the server must say so. "unauthorized"
        // (wrong or missing save password) used to fall through to null here
        // and show nothing at all, so the change looked saved when it wasn't.
        setSyncIssue(result.unauthorized ? "unauthorized" : result.offline ? "offline" : null);
        return;
      }
      alert("Couldn't save that change — someone else may be editing at the same time. Please try again.");
      setSyncIssue("conflict");
     } finally {
      // However this ended — saved, refused, offline, or thrown — the write is no
      // longer in the air, and refreshes may adopt the server's copy again. Missing
      // this would freeze the app on its own data for the rest of the session.
      savesInFlight.current = Math.max(0, savesInFlight.current - 1);
     }
    })();
  }, [buildState, rememberVersion]);

  // Shared (not store-specific) fields: name, category, unit, orderUnit, countPerOrderUnit, vendor, notes, frequency, active
  const updateField = (id, field, value) => {
    if (value===null) { setEditingCell(null); return; }
    commitChange(base => ({...base, items: base.items.map(i=>i.id===id?{...i,[field]:value}:i)}));
    setEditingCell(null);
  };
  // Per-store fields: location (auto-fills storeOrder from that store's location list), par, reorder
  const updateStoreField = (id, store, field, value) => {
    if (value===null) { setEditingCell(null); return; }
    commitChange(base => {
      const item = base.items.find(i=>i.id===id); if(!item) return base;
      // The unit fields go through setStoreUnits, which knows which of them
      // belong together: the order unit and its conversion are written and
      // erased as a pair, a blank hands that fact back to the item rather
      // than storing an empty one, and a changed counting unit drops a
      // number that was measured against the old one. Only the edited field
      // is passed — everything else is left exactly as it was.
      if (field==="unit"||field==="orderUnit"||field==="countPerOrderUnit") {
        const next = setStoreUnits(item, store, {[field]: value});
        return {...base, items: base.items.map(i=>i.id===id?next:i)};
      }
      const cur = item.storeInfo?.[store] || {};
      let extra = {};
      if (field==="location") {
        const code = (base.lists[store]||[]).find(l=>l.name===value)?.code ?? null;
        if (code !== null) extra = { storeOrder: code };
      }
      const nextInfo = { ...(item.storeInfo||{}), [store]: { ...cur, [field]: value, ...extra } };
      return {...base, items: base.items.map(i=>i.id===id?{...i,storeInfo:nextInfo}:i)};
    });
    setEditingCell(null);
  };
  // Count entry happens on every keystroke, so we update the visible number instantly
  // but debounce the actual save/merge — otherwise every digit typed would trigger its
  // own fetch-merge-save round trip. Pending saves are flushed on blur and whenever the
  // app is about to leave view, so nothing typed gets lost.
  const countPending = useRef({});
  const commitCountNow = (id, store) => {
    const key = `${id}::${store}`;
    const pending = countPending.current[key];
    if (!pending) return;
    clearTimeout(pending.timer);
    delete countPending.current[key];
    commitChange(base => ({...base, counts: {...base.counts,[id]:{...(base.counts[id]||{}),[store]:pending.val}}}));
  };
  const flushPendingCounts = () => { Object.keys(countPending.current).forEach(key=>{
    const [id,store] = key.split("::"); commitCountNow(id,store);
  }); };
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") flushPendingCounts(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", flushPendingCounts);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", flushPendingCounts);
    };
  }, []);
  const updateCount=(id,store,val)=>{
    setCounts(c=>({...c,[id]:{...(c[id]||{}),[store]:val}}));
    const key = `${id}::${store}`;
    if (countPending.current[key]) clearTimeout(countPending.current[key].timer);
    countPending.current[key] = { val, timer: setTimeout(()=>commitCountNow(id,store), 600) };
  };
  // Decide ticked-or-unticked once, here, from what's on screen — then say that,
  // rather than "the other one". The change is applied twice (once to the screen,
  // again on top of whatever the server turns out to hold), and "flip it" applied
  // twice flips back: the box stayed ticked while the opposite reached the server,
  // and it came back unticked on the next refresh. See src/sync.js.
  const toggleStore=(id,store)=>{
    const current=items.find(i=>i.id===id);
    if(!current) return;
    const on=!isStoreOn(current,store);
    commitChange(base => {
      const item=base.items.find(i=>i.id===id); if(!item) return base;
      const next=setStorePresence(item,store,on,base.lists[store]||[]);
      if(next===item) return base;
      return {...base, items: base.items.map(i=>i.id===id?next:i)};
    });
  };
  const deleteItem=(id)=>{
    if(!confirm("Delete this item?"))return;
    commitChange(base => ({...base, items: base.items.filter(i=>i.id!==id)}));
  };
  // Opens a copy in the New Item modal rather than inserting it straight away,
  // the same as "+ Add" — a duplicate is nearly always one or two edits away
  // from what you wanted (the next size, the next flavour), and this way you
  // make them before it lands and jumps into the alphabetical list.
  //
  // Copies the fields and the per-store setup; not the id, and not the counts.
  // A count is how many are on the shelf right now, and the new item has none
  // of itself on any shelf.
  const duplicateItem=(id)=>{
    refreshFromServer();
    const src=items.find(i=>i.id===id);
    if(!src) return;
    const storeInfo={};
    Object.entries(src.storeInfo||{}).forEach(([store,info])=>{ storeInfo[store]={...info}; });
    setNewItemDraft({...src, id:uid(), name:`${src.name} (copy)`, storeInfo});
    setDraftFromCopy(true);
    setDraftEditingField({field:"name"});
  };
  // "+ Add" refreshes from the server first (a natural point to pick up anyone else's
  // recent changes), then opens a draft in the New Item modal instead of inserting
  // straight into the (alphabetically-sorted) list — so you can fill everything in
  // before it jumps into place.
  const addItem=()=>{
    // Opens the draft immediately with what we already have locally — refreshing in
    // the background (not awaited) so a slow connection never delays the modal.
    refreshFromServer();
    const seedStore = selectedStore!=="All" ? selectedStore : STORE_LOCATIONS[0];
    const defaultLoc = (locationsByStore[seedStore]||[])[0];
    const item={id:uid(),name:"New Item",category:"",unit:units[0]??"each",storeLocationNum:0,
      notes:"",frequency:1,active:"Yes",vendor:supplierNames[0]??vendors[0]??"Restaurant Depot",pickUpFrom:"",
      storeInfo:{ [seedStore]: { location:defaultLoc?.name??"Other", storeOrder:defaultLoc?.code??1, par:0, reorder:0 } }};
    setNewItemDraft(item);
    setDraftFromCopy(false);
    setDraftEditingField(null);
  };
  const updateDraftField=(field,value)=>{
    if(value===null){ setDraftEditingField(null); return; }
    setNewItemDraft(d=>d?{...d,[field]:value}:d);
    setDraftEditingField(null);
  };
  const updateDraftStoreField=(store,field,value)=>{
    if(value===null){ setDraftEditingField(null); return; }
    setNewItemDraft(d=>{
      if(!d) return d;
      const cur=d.storeInfo?.[store]||{};
      let extra={};
      if(field==="location"){
        const code=locCode(store,value);
        if(code!==null) extra={storeOrder:code};
      }
      return {...d,storeInfo:{...(d.storeInfo||{}),[store]:{...cur,[field]:value,...extra}}};
    });
    setDraftEditingField(null);
  };
  // The draft isn't saved until you hit Save, so nothing can refresh it out from
  // under you — but it goes through the same function so both read alike.
  const toggleDraftStore=(store)=>{
    setNewItemDraft(d=>d?setStorePresence(d,store,!isStoreOn(d,store),locationsByStore[store]||[]):d);
  };
  const saveNewItem=()=>{
    if(!newItemDraft) return;
    commitChange(base => ({...base, items: [...base.items, newItemDraft]}));
    setNewItemDraft(null);
    setDraftFromCopy(false);
    setDraftEditingField(null);
  };
  const cancelNewItem=()=>{
    setNewItemDraft(null);
    setDraftFromCopy(false);
    setDraftEditingField(null);
  };

  // ── IMPORT (single file — reads Inventory sheet + per-store location sheets) ────────
  function handleImport(e){
    const file=e.target.files?.[0]; if(!file)return; e.target.value="";
    const reader=new FileReader();
    reader.onload=(evt)=>{
      try{
        const wb=XLSX.read(evt.target.result,{type:"array"});

        // ── List sheets (optional — only update if sheet is present) ──────
        let newLocByStore={...locationsByStore}, newCat=categories, newUnit=units, newVend=vendors;
        STORE_LOCATIONS.forEach(store=>{
          const sheet=wb.Sheets[`${store} Locations`.slice(0,31)];
          if(sheet){
            const rows2=XLSX.utils.sheet_to_json(sheet);
            const parsed=rows2.map(r=>({name:String(r["Location"]||"").trim(),code:Number(r["Location #"])||0})).filter(r=>r.name);
            if(parsed.length) newLocByStore[store]=parsed;
          }
        });
        const vendSheet=wb.Sheets["Vendor"];
        if(vendSheet){
          const rows=XLSX.utils.sheet_to_json(vendSheet);
          const parsed=rows.map(r=>String(r["Vendor"]||"").trim()).filter(Boolean);
          if(parsed.length) newVend=parsed;
        }
        const catSheet=wb.Sheets["Category"];
        if(catSheet){
          const rows=XLSX.utils.sheet_to_json(catSheet);
          const parsed=rows.map(r=>String(r["Category"]||"").trim()).filter(Boolean);
          if(parsed.length) newCat=parsed;
        }
        const unitSheet=wb.Sheets["Units"];
        if(unitSheet){
          const rows=XLSX.utils.sheet_to_json(unitSheet);
          const parsed=rows.map(r=>String(r["Unit"]||r["Count Unit"]||"").trim()).filter(Boolean);
          if(parsed.length) newUnit=parsed;
        }

        // ── Inventory sheet — full replace ────────────────────────────────
        const invSheet=wb.Sheets["Inventory"]||wb.Sheets[wb.SheetNames[0]];
        const rows=XLSX.utils.sheet_to_json(invSheet);
        // Which columns the sheet actually has. Needed because a blank cell is
        // simply absent from a parsed row, and for "Pick Up From" a blank is a
        // real answer -- "this store orders it" -- not a missing one. Read off
        // the header so the two can be told apart.
        const header=new Set((XLSX.utils.sheet_to_json(invSheet,{header:1})[0]||[]).map(h=>String(h).trim()));
        // Build name→id fallback for items that have no ID column yet
        const idByName={};
        items.forEach(i=>{idByName[i.name.toLowerCase().trim()]=i.id;});
        const newItems=[];
        rows.forEach(row=>{
          const name=String(row["Item Name"]||"").trim(); if(!name)return;
          const str=(k)=>{const v=row[k];return v!==undefined&&v!==""?String(v).trim():undefined;};
          const num=(k)=>{const v=row[k],n=Number(v);return v!==undefined&&v!==""&&!isNaN(n)?n:undefined;};
          // Prefer ID from spreadsheet, then existing name-matched ID, then generate new
          const resolvedId = str("ID") || idByName[name.toLowerCase()] || uid();
          const explicitStores = str("Stores")?str("Stores").split(",").map(x=>x.trim()).filter(Boolean):[];
          const storeInfo={};
          STORE_LOCATIONS.forEach(store=>{
            const locName=str(`${store} Location`);
            if(!explicitStores.includes(store) && !locName) return;
            storeInfo[store]={
              location:  locName ?? "",
              storeOrder:num(`${store} Location #`) ?? 999,
              par:       num(`${store} Par`) ?? 0,
              reorder:   num(`${store} Reorder Point`) ?? 0,
            };
            // Only when the sheet carries the column. An older export has no
            // per-store answers, so leaving the key off lets the migration
            // derive them again rather than writing a blank over every one.
            if(header.has(`${store} Pick Up From`)){
              storeInfo[store].pickUpFrom=str(`${store} Pick Up From`)??"";
            }
            // Per-store units, same rule: only when the sheet carries the
            // column, and only when it carries a value. A blank cell means
            // "follows the item", so the keys stay off rather than being
            // written as empty — which is what every other reader takes to
            // mean "this store has its own unit, and it is nothing".
            //
            // The two are read independently, because they are set
            // independently: a store can name its package without naming a
            // counting unit, which is the common case.
            if(header.has(`${store} Unit`) && str(`${store} Unit`)){
              storeInfo[store].unit=str(`${store} Unit`);
            }
            if(header.has(`${store} Order Unit`) && str(`${store} Order Unit`)){
              storeInfo[store].orderUnit=str(`${store} Order Unit`);
              // The number only comes along when it has a package to measure
              // and that package isn't what the store counts in.
              const cu=storeInfo[store].unit ?? str("Unit") ?? "";
              const per=num(`${store} Per Order Unit`);
              if(per>0 && storeInfo[store].orderUnit.toLowerCase()!==String(cu).toLowerCase()){
                storeInfo[store].countPerOrderUnit=per;
              }
            }
          });
          newItems.push({
            id: resolvedId,
            name,
            category:        str("Category")??"",
            unit:            str("Unit")??newUnit[0]??"each",
            orderUnit:       str("Order Unit"),
            countPerOrderUnit:num("Per Order Unit"),
            storeLocationNum:num("Store Loc #") ?? 0,
            active:          str("Active")??"Yes",
            vendor:          str("Vendor")??newVend[0]??"Restaurant Depot",
            // Import is a full replace, so this has to be read back or every
            // pick-up place would be wiped by the next round-trip.
            pickUpFrom:      str("Pick Up From")??"",
            notes:           str("Notes")??"",
            frequency:       num("Frequency")??1,
            storeInfo,
          });
        });

        // Build counts from "{Store} On Hand" columns, then merge with existing
        const newIds=new Set(newItems.map(i=>i.id));
        const cleanedCounts={};
        Object.entries(counts).forEach(([id,val])=>{ if(newIds.has(id)) cleanedCounts[id]=val; });
        const importedCounts={};
        rows.forEach(row=>{
          const name=String(row["Item Name"]||"").trim(); if(!name)return;
          const newItem=newItems.find(i=>i.name.toLowerCase()===name.toLowerCase());
          if(!newItem) return;
          STORE_LOCATIONS.forEach(store=>{
            const onHand=row[`${store} On Hand`];
            if(onHand===undefined||onHand==="") return;
            importedCounts[newItem.id]={...(importedCounts[newItem.id]||{}),[store]:String(onHand)};
          });
        });
        // Imported counts take priority over existing session counts, merged per store
        const finalCounts={...cleanedCounts};
        Object.entries(importedCounts).forEach(([id,byStore])=>{
          finalCounts[id]={...(finalCounts[id]||{}),...byStore};
        });

        // Import is a deliberate, full replace — it intentionally ignores whatever
        // else is on the server rather than merging with it (see decisions doc).
        commitChange(() => ({ items:newItems, counts:finalCounts, lists:newLocByStore, categories:newCat, units:newUnit, vendors:newVend }));
        setImportStatus({total:newItems.length});
        setTimeout(()=>setImportStatus(null),4000);
      }catch(err){alert("Import failed: "+err.message);}
    };
    reader.readAsArrayBuffer(file);
  }

  // ── Store-scoped derived data (Count / Order tabs) ──────────────────────
  const storeChosen = selectedStore!=="All";
  const storeItems = storeChosen ? items.filter(i=>hasStore(i,selectedStore)) : items;
  const sorted=[...storeItems].sort((a,b)=> storeChosen
    ? (a.storeInfo[selectedStore].storeOrder-b.storeInfo[selectedStore].storeOrder)
    : a.name.localeCompare(b.name));
  const filtered=sorted.filter(item=>{
    if(search&&!item.name.toLowerCase().includes(search.toLowerCase()))return false;
    if(storeChosen && filterLoc!=="All" && item.storeInfo[selectedStore].location!==filterLoc)return false;
    if(countedOnly&&(counts[item.id]?.[selectedStore]===undefined||counts[item.id]?.[selectedStore]===""))return false;
    return true;
  });
  // Manage tab has its own store filter (defaults to "All") — reuse selectedStore for consistency
  const filteredManage=[...items].filter(item=>{
    if(search&&!item.name.toLowerCase().includes(search.toLowerCase()))return false;
    if(selectedStore!=="All"&&!hasStore(item,selectedStore))return false;
    if(filterActive==="Active"&&item.active!=="Yes")return false;
    if(filterActive==="Inactive"&&item.active==="Yes")return false;
    return true;
  }).sort((a,b)=>a.name.localeCompare(b.name));
  const countedCount = storeChosen
    ? storeItems.filter(i=>counts[i.id]?.[selectedStore]!==undefined&&counts[i.id]?.[selectedStore]!=="").length
    : 0;
  const orderItems = storeChosen ? sorted
    .filter(i=>i.active==="Yes" && counts[i.id]?.[selectedStore]!=="" && counts[i.id]?.[selectedStore]!==undefined)
    .map(i=>{
      const info=i.storeInfo[selectedStore];
      const count=counts[i.id][selectedStore];
      // needToOrderUnit, not orderUnitLabel: toOrder just above is a computed
      // quantity, so it has to be labelled in the unit it is actually in. A
      // store that buys cases but has not said how many fit in one gets a
      // number in counting units, and this says so rather than calling it
      // cases. Resolved here, while the store is still known. The
      // purchase order and its copy text are built from these rows after the
      // store has gone out of scope, and a unit read without a store would
      // silently fall back to the item's -- which is the whole bug this
      // change exists to fix.
      return {...i,...info,count,
        toOrder:needToOrder(info.par,info.reorder,count,i,selectedStore),
        orderUnitLabel:needToOrderUnit(i,selectedStore)};
    })
    .filter(i=>parseFloat(i.count) <= parseFloat(i.reorder||0))
    .sort((a,b)=>a.storeOrder-b.storeOrder) : [];
  const isEditing=(id,field,store=null)=>editingCell?.itemId===id&&editingCell?.field===field&&(editingCell?.store??null)===store;

  function handlePO(){ setPoData(buildPOData(orderItems, date, selectedStore)); }
  function clearCounts(){
    if(!storeChosen) return;
    if(!confirm(`Clear all counts for ${selectedStore}? This cannot be undone.`)) return;
    // Cancel any not-yet-saved keystrokes for this store so they don't reappear after the clear.
    Object.keys(countPending.current).forEach(key=>{
      if (key.endsWith(`::${selectedStore}`)) { clearTimeout(countPending.current[key].timer); delete countPending.current[key]; }
    });
    commitChange(base => {
      const nc={...base.counts};
      Object.keys(nc).forEach(id=>{ if(nc[id]&&selectedStore in nc[id]){ nc[id]={...nc[id]}; delete nc[id][selectedStore]; } });
      return {...base, counts: nc};
    });
  }

  return(
    <div style={s.app}>
      <input ref={importRef} type="file" accept=".xlsx,.xls" style={{display:"none"}} onChange={handleImport}/>

      <div style={s.header}>
        <div style={s.hL}><span style={{fontSize:24}}>🍽️</span><div><div style={s.title}>Rio Bravito Inventory</div><div style={s.sub}>{date}</div></div></div>
        <div style={s.hR}>
          {saved&&<span style={s.savedBadge}>✓ Saved</span>}
          {syncIssue==="offline"&&<span style={s.syncWarnBadge}>⚠️ Offline — saving on this device only</span>}
          {syncIssue==="conflict"&&<span style={s.syncWarnBadge}>⚠️ Couldn't save last change — try again</span>}
          {syncIssue==="unauthorized"&&<span style={s.syncWarnBadge}>⚠️ NOT SAVED — wrong save password</span>}
          {importStatus&&<span style={s.importBadge}>{importStatus.total!==undefined?`✓ ${importStatus.total} items loaded`:"✓ Lists updated"}</span>}
          {storeChosen
            ? <div style={s.prog}><div style={s.progBar}><div style={{...s.progFill,width:`${storeItems.length?(countedCount/storeItems.length)*100:0}%`}}/></div><span style={s.progLbl}>{countedCount}/{storeItems.length}</span></div>
            : <span style={s.progLbl}>{items.length} items</span>}
        </div>
      </div>

      <div style={s.storeRow}>
        {["All",...STORE_LOCATIONS].map(store=>(
          <button key={store} style={{...s.storePill,...(selectedStore===store?s.storePillOn:{})}} onClick={()=>{setSelectedStore(store);setFilterLoc("All");refreshFromServer();}}>{store}</button>
        ))}
      </div>

      <div style={s.nav}>
        {[["count","📋 Count"],["manage","⚙️ Manage"],["order",`🛒 Order${orderItems.length?` (${orderItems.length})`:""}`],["lists","📂 Lists"]].map(([v,l])=>(
          <button key={v} style={{...s.navBtn,...(view===v?s.navA:{})}} onClick={()=>{setView(v);refreshFromServer();}}>{l}</button>
        ))}
      </div>

      {/* ── COUNT TAB ── */}
      {view==="count"&&(
        <div style={s.content}>
          {!storeChosen?(
            <div style={s.empty}>👆 Pick a store above to start counting.</div>
          ):(
          <>
          <div style={s.toolbar}>
            <input style={s.search} placeholder="🔍 Search items..." value={search} onChange={e=>setSearch(e.target.value)}/>
            <div style={s.fRow}>
              <div style={s.fGroup}>
                <label style={s.fl} htmlFor="locFilter">Location filter</label>
                <select id="locFilter" style={s.sel} value={filterLoc} onChange={e=>setFilterLoc(e.target.value)}>
                  <option value="All">All Locations</option>
                  {[...(locationsByStore[selectedStore]||[])].sort((a,b)=>a.code-b.code).map(l=><option key={l.name} value={l.name}>{l.code} · {l.name}</option>)}
                </select>
              </div>
              <label style={{...s.chk,paddingBottom:8}}><input type="checkbox" checked={countedOnly} onChange={e=>setCountedOnly(e.target.checked)}/> Counted</label>
              <button style={{...s.clearBtn,marginBottom:2}} onClick={clearCounts}>🗑 Clear Counts</button>
            </div>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {filtered.map(item=>{
              const info=item.storeInfo[selectedStore];
              const val=counts[item.id]?.[selectedStore]??"";
              const st=statusOf(val,info.par,info.reorder);
              const cLabel=countUnitLabel(item,selectedStore), oLabel=orderUnitLabel(item,selectedStore);
              // What a computed shortage is in, which is not always the package.
              const nLabel=needToOrderUnit(item,selectedStore);
              const code=locCode(selectedStore,info.location);
              return(
                <div key={item.id} style={{...s.card,borderLeft:`4px solid ${SC[st]}`,opacity:item.active==="No"?0.55:1}}>
                  <div style={s.iName}>{item.name}{item.active==="No"&&<span style={s.inactBadge}>INACTIVE</span>}</div>
                  <div style={s.metaRow}>
                    <span style={s.locBadge}>📍 {code!==null&&<b>{code} · </b>}{info.location||"—"}</span>
                    {item.category&&<span style={s.catBadge}>{item.category}</span>}
                    <span style={s.mTxt}>Par: <b>{info.par||"—"} {cLabel}</b></span>
                    <span style={s.mTxt}>Reorder at: <b>{info.reorder||"—"}</b></span>
                    {convertsForStore(item,selectedStore)&&<span style={s.mTxt}>Orders by: <b>{storeCountPerOrderUnit(item,selectedStore)} {cLabel} = 1 {oLabel}</b></span>}
                    {/* One chip either way — what matters on a count sheet is
                        that this line is this restaurant's, not which of the
                        two facts was the one somebody set. */}
                    {(hasStoreUnits(item,selectedStore)||hasStoreOrderUnit(item,selectedStore))&&(
                      <span style={s.mTxt} title={[
                        hasStoreUnits(item,selectedStore)&&`${selectedStore} counts this in ${cLabel}`,
                        hasStoreOrderUnit(item,selectedStore)&&`${selectedStore} orders this by the ${oLabel}`,
                      ].filter(Boolean).join(" · ")+". Other restaurants use the item's."}>
                        📏 {selectedStore} unit
                      </span>
                    )}
                    {item.notes&&<span style={s.noteTxt}>📝 {item.notes}</span>}
                  </div>
                  <div style={s.qtyLbl}>📥 QTY ON HAND ({cLabel}):</div>
                  <div style={s.cRow}>
                    <button style={s.nudge} onClick={()=>updateCount(item.id,selectedStore,Math.max(0,(parseFloat(val)||0)-1))}>−</button>
                    <input style={{...s.cIn,background:st==="critical"?"#fff0f0":st==="low"?"#fffbf0":val!==""?"#f0fff4":"#fff",borderColor:val===""?"#f59e0b":SC[st]}} type="number" min="0" placeholder="—" value={val} onChange={e=>updateCount(item.id,selectedStore,e.target.value)} onBlur={()=>commitCountNow(item.id,selectedStore)}/>
                    <button style={s.nudge} onClick={()=>updateCount(item.id,selectedStore,(parseFloat(val)||0)+1)}>+</button>
                    <span style={s.uLbl}>{cLabel}</span>
                  </div>
                  {val===""&&<div style={s.uncounted}>👆 Tap box above to enter how many you have</div>}
                  {val!==""&&parseFloat(val)<=(info.reorder||0)&&<div style={s.alertB}>⚠️ Below reorder point — need to order {needToOrder(info.par,info.reorder,val,item,selectedStore)} {nLabel}</div>}
                </div>
              );
            })}
            {filtered.length===0&&<div style={s.empty}>No items match your filters.</div>}
          </div>
          <div style={s.fab}>
            <button style={s.fabBtn} onClick={handlePO} disabled={orderItems.length===0}>
              {orderItems.length===0?"✅ All Stocked — Nothing to Order":`📄 Generate Purchase Order (${orderItems.length} items)`}
            </button>
          </div>
          </>
          )}
        </div>
      )}

      {/* ── MANAGE TAB ── */}
      {view==="manage"&&(
        <div style={s.content}>
          <div style={s.mHeader}>
            <div><div style={{fontWeight:700,fontSize:15}}>Item Management</div><div style={{fontSize:11,color:"#6b7280"}}>{filteredManage.length} of {items.length} items · Tap any field to edit</div></div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",justifyContent:"flex-end"}}>
              <button style={s.importBtn} onClick={()=>importRef.current.click()}>⬆️ Import</button>
              <button style={s.xlsBtn}    onClick={()=>exportAll(items,counts,locationsByStore,categories,units,vendors)}>⬇️ Export</button>
              <button style={s.addBtn}    onClick={addItem}>+ Add</button>
            </div>
          </div>
          <div style={s.importHint}>
            💡 <b>Workflow:</b> Export → edit in Excel → Import. The Inventory sheet fully replaces the current list — items not in the file are removed. List sheets (locations per store, vendors, etc.) update only what's present.
          </div>
          <div style={s.toolbar}>
            <input style={s.search} placeholder="🔍 Search..." value={search} onChange={e=>setSearch(e.target.value)}/>
            <div style={s.fRow}>
              {/* Named, because "Active / All / Inactive" sitting unlabelled next to a
                  line about the store filter read as if it belonged to the store. */}
              <div style={s.fGroup}>
                <label style={s.fl} htmlFor="activeFilter">Active filter</label>
                <select id="activeFilter" style={s.sel} value={filterActive} onChange={e=>setFilterActive(e.target.value)}>
                  <option value="Active">Active only</option><option value="All">Active + inactive</option><option value="Inactive">Inactive only</option>
                </select>
              </div>
              <span style={{fontSize:12,color:"#6b7280",paddingBottom:8}}>Store filter (above): <b>{selectedStore}</b></span>
            </div>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:8,paddingBottom:20}}>
            {filteredManage.map(item=>(
              <div key={item.id} style={{...s.mCard,
                  ...(editingCell?.itemId===item.id?s.mCardOn:{}),
                  opacity:item.active==="No"?0.6:1}}>
                <div style={s.mTop}>
                  <div style={{...s.fg,flex:1}}>
                    <div style={s.fl}>Item Name</div>
                    {isEditing(item.id,"name")?<EditCell value={item.name} width={190} onSave={v=>updateField(item.id,"name",v)}/>:<span style={s.ef} onClick={()=>{refreshFromServer();setEditingCell({itemId:item.id,field:"name"});}}>{item.name}</span>}
                  </div>
                  <button style={{...s.actBtn,background:item.active==="Yes"?"#dcfce7":"#fee2e2",color:item.active==="Yes"?"#166534":"#991b1b"}} onClick={()=>updateField(item.id,"active",item.active==="Yes"?"No":"Yes")}>{item.active==="Yes"?"Active":"Inactive"}</button>
                  <button style={s.dupBtn} title="Make a copy of this item" onClick={()=>duplicateItem(item.id)}>⧉</button>
                  <button style={s.delBtn} onClick={()=>deleteItem(item.id)}>✕</button>
                </div>
                <ItemFieldsBody
                  item={item}
                  isEd={(field,store=null)=>isEditing(item.id,field,store)}
                  startEdit={(field,store=null)=>{refreshFromServer();setEditingCell({itemId:item.id,field,store});}}
                  onField={(field,value)=>updateField(item.id,field,value)}
                  onStoreField={(store,field,value)=>updateStoreField(item.id,store,field,value)}
                  onToggleStore={(store)=>toggleStore(item.id,store)}
                  categories={categories}
                  units={units}
                  vendorOptions={vendorOptions}
                  pickUpChoices={pickUpChoices}
                  locationsByStore={locationsByStore}
                  locCode={locCode}
                  locationNamesFor={locationNamesFor}
                  hasStore={hasStore}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── ORDER TAB ── */}
      {view==="order"&&(
        <div style={s.content}>
          {!storeChosen?(
            <div style={s.empty}>👆 Pick a store above to see what needs ordering.</div>
          ):orderItems.length===0?(
            <div style={s.oPrompt}>
              <div style={{fontSize:52,marginBottom:12}}>✅</div>
              <p style={{color:"#6b7280",fontSize:15,marginBottom:8}}>All counted items are at or above par.</p>
              <p style={{color:"#9ca3af",fontSize:13}}>Count items on the Count tab to see what needs ordering.</p>
            </div>
          ):(
            <div style={{paddingBottom:100}}>
              {/* Summary cards by vendor */}
              {[...new Set(orderItems.map(i=>{const p=pickUpFromFor(i,selectedStore);return p?`Pick up — ${p}`:(i.vendor||"Other");}))].sort().map(vendor=>{
                const vendorItems=orderItems.filter(i=>{const p=pickUpFromFor(i,selectedStore);return (p?`Pick up — ${p}`:(i.vendor||"Other"))===vendor;});
                return(
                  <div key={vendor} style={{marginBottom:16}}>
                    <div style={s.vendorHeader}>{vendor}</div>
                    {vendorItems.map(item=>(
                      <div key={item.id} style={{...s.poRow,background:parseFloat(item.count)<=(item.reorder||0)?"#fff5f5":"#fff"}}>
                        <div>
                          <span style={{fontWeight:700,fontSize:15,color:"#1a1a2e",marginRight:8}}>{item.toOrder}</span>
                          <span style={{fontSize:13,color:"#6b7280",marginRight:10}}>{item.orderUnitLabel}</span>
                          <span style={{fontSize:14,color:"#111827"}}>{item.name}</span>
                        </div>
                        {parseFloat(item.count)<=(item.reorder||0)&&<span style={{fontSize:10,color:"#b91c1c",fontWeight:700,background:"#fee2e2",padding:"2px 6px",borderRadius:6}}>CRITICAL</span>}
                      </div>
                    ))}
                  </div>
                );
              })}
              <div style={s.fab}>
                <button style={s.fabBtn} onClick={handlePO}>
                  📄 Open Purchase Order ({orderItems.length} items)
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {/* ── LISTS TAB ── */}
      {view==="lists"&&(
        <div style={{...s.content,paddingBottom:40}}>
          <div style={{fontSize:12,color:"#6b7280",marginBottom:12,textAlign:"left"}}>
            Tap any value to edit it inline. Changes save immediately and update all dropdowns.
          </div>

          {/* ── PER-STORE LOCATIONS ── */}
          {STORE_LOCATIONS.map(store=>(
            <ListSection
              key={store}
              title={`${store} Locations`}
              subtitle="Each location has a sort code — items sort by this in the Count tab"
              onAdd={()=>{
                commitChange(base => ({...base, lists: {...base.lists,[store]:[...(base.lists[store]||[]),{name:"New Location",code:9}]}}));
              }}
            >
              {[...(locationsByStore[store]||[])].sort((a,b)=>a.code-b.code).map((loc,i)=>{
                return (
                <div key={i} style={s.listRow}>
                  <div style={{display:"flex",alignItems:"center",gap:8,flex:1,flexWrap:"wrap"}}>
                    <InlineEdit
                      value={loc.code}
                      type="number"
                      width={55}
                      label="Code"
                      onSave={v=>{
                        const targetName=loc.name;
                        commitChange(base => {
                          const nl=(base.lists[store]||[]).map(l=>l.name===targetName?{...l,code:Number(v)||0}:l).sort((a,b)=>a.code-b.code);
                          return {...base, lists: {...base.lists,[store]:nl}};
                        });
                      }}
                    />
                    <InlineEdit
                      value={loc.name}
                      width={180}
                      label="Name"
                      onSave={v=>{
                        const oldName=loc.name;
                        commitChange(base => {
                          const nl=(base.lists[store]||[]).map(l=>l.name===oldName?{...l,name:v}:l);
                          // Update any items that used the old location name at this store
                          const ni=base.items.map(item=>{
                            if(item.storeInfo?.[store]?.location!==oldName) return item;
                            return {...item,storeInfo:{...item.storeInfo,[store]:{...item.storeInfo[store],location:v}}};
                          });
                          return {...base, items: ni, lists: {...base.lists,[store]:nl}};
                        });
                      }}
                    />
                  </div>
                  <button style={s.rowDel} onClick={()=>{
                    if(!confirm(`Delete "${loc.name}"?`))return;
                    const targetName=loc.name;
                    commitChange(base => ({...base, lists: {...base.lists,[store]:(base.lists[store]||[]).filter(l=>l.name!==targetName)}}));
                  }}>✕</button>
                </div>
              );})}
            </ListSection>
          ))}

          {/* ── VENDORS (internal sourcing spots only — real suppliers live in the Supplier Compare app) ── */}
          <ListSection
            title="Vendors"
            subtitle="For places like Scotts where you'd pull from existing stock. Suppliers with pricing (Restaurant Depot, Costco, etc.) are managed in the Supplier Compare app and show up in the vendor picker automatically — no need to add them here."
            onAdd={()=>commitChange(base => ({...base, vendors: [...base.vendors,"New Vendor"]}))}
          >
            {vendors.map((v,i)=>(
              <div key={i} style={s.listRow}>
                <InlineEdit value={v} width={200} onSave={nv=>{
                  const target=v;
                  commitChange(base => ({...base, vendors: base.vendors.map(x=>x===target?nv:x)}));
                }}/>
                <button style={s.rowDel} onClick={()=>{
                  if(vendors.length<=1){alert("Must keep at least one vendor.");return;}
                  const target=v;
                  commitChange(base => base.vendors.length<=1 ? base : ({...base, vendors: base.vendors.filter(x=>x!==target)}));
                }}>✕</button>
              </div>
            ))}
          </ListSection>

          {/* ── CATEGORIES ── */}
          <ListSection
            title="Categories"
            onAdd={()=>commitChange(base => ({...base, categories: [...base.categories,"New Category"]}))}
          >
            {categories.map((c,i)=>(
              <div key={i} style={s.listRow}>
                <InlineEdit value={c} width={200} onSave={nv=>{
                  const target=c;
                  commitChange(base => ({...base, categories: base.categories.map(x=>x===target?nv:x)}));
                }}/>
                <button style={s.rowDel} onClick={()=>{
                  if(categories.length<=1){alert("Must keep at least one category.");return;}
                  const target=c;
                  commitChange(base => base.categories.length<=1 ? base : ({...base, categories: base.categories.filter(x=>x!==target)}));
                }}>✕</button>
              </div>
            ))}
          </ListSection>

          {/* ── UNITS ── */}
          <ListSection
            title="Units"
            onAdd={()=>commitChange(base => ({...base, units: [...base.units,"New Unit"]}))}
          >
            {units.map((u,i)=>(
              <div key={i} style={s.listRow}>
                <InlineEdit value={u} width={200} onSave={nv=>{
                  const target=u;
                  commitChange(base => ({...base, units: base.units.map(x=>x===target?nv:x)}));
                }}/>
                <button style={s.rowDel} onClick={()=>{
                  if(units.length<=1){alert("Must keep at least one unit.");return;}
                  const target=u;
                  commitChange(base => base.units.length<=1 ? base : ({...base, units: base.units.filter(x=>x!==target)}));
                }}>✕</button>
              </div>
            ))}
          </ListSection>
        </div>
      )}

      {/* ── NEW ITEM MODAL ── */}
      {/* Not while an overlay is up: those scroll inside themselves, so a button
          that scrolls the page behind them would do nothing visible. */}
      {scrolledDown&&!newItemDraft&&!poData&&(
        <button
          style={{...s.topBtn,bottom:(view==="count"||view==="order")?92:22}}
          onClick={backToTop}
          title="Back to top"
          aria-label="Back to top">↑</button>
      )}

      {newItemDraft&&(
        <div style={s.poOverlay}>
          <div style={s.poOverlayHeader}>
            <button style={s.newItemCancelBtn} onClick={cancelNewItem}>Cancel</button>
            <div style={{textAlign:"center"}}>
              <div style={{fontWeight:700,fontSize:16,color:"#fff"}}>{draftFromCopy?"Duplicate Item":"New Item"}</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.6)"}}>{draftFromCopy?"Change what's different, then save":"Fill in the details, then save"}</div>
            </div>
            <button style={s.newItemSaveBtn} onClick={saveNewItem}>Save</button>
          </div>
          <div style={s.poOverlayBody}>
            <div style={s.mCard}>
              <div style={s.mTop}>
                <div style={{...s.fg,flex:1}}>
                  <div style={s.fl}>Item Name</div>
                  {draftEditingField?.field==="name"?<EditCell value={newItemDraft.name} width={220} onSave={v=>updateDraftField("name",v)}/>:<span style={s.ef} onClick={()=>setDraftEditingField({field:"name"})}>{newItemDraft.name}</span>}
                </div>
                <button style={{...s.actBtn,background:newItemDraft.active==="Yes"?"#dcfce7":"#fee2e2",color:newItemDraft.active==="Yes"?"#166534":"#991b1b"}} onClick={()=>updateDraftField("active",newItemDraft.active==="Yes"?"No":"Yes")}>{newItemDraft.active==="Yes"?"Active":"Inactive"}</button>
              </div>
              <ItemFieldsBody
                item={newItemDraft}
                isEd={(field,store=null)=>draftEditingField?.field===field&&(draftEditingField?.store??null)===store}
                startEdit={(field,store=null)=>setDraftEditingField({field,store})}
                onField={updateDraftField}
                onStoreField={updateDraftStoreField}
                onToggleStore={toggleDraftStore}
                categories={categories}
                units={units}
                vendorOptions={vendorOptions}
                pickUpChoices={pickUpChoices}
                locationsByStore={locationsByStore}
                locCode={locCode}
                locationNamesFor={locationNamesFor}
                hasStore={hasStore}
              />
            </div>
          </div>
          <div style={s.poOverlayFooter}>
            <button style={s.fabBtn} onClick={saveNewItem}>✓ Add to Inventory List</button>
          </div>
        </div>
      )}

      {/* ── PO OVERLAY ── */}
      {poData&&(
        <div style={s.poOverlay}>
          <div style={s.poOverlayHeader}>
            <button style={s.backBtn} onClick={()=>{setPoData(null);setCopyDone(false);}}>← Back</button>
            <div style={{textAlign:"center"}}>
              <div style={{fontWeight:700,fontSize:16,color:"#fff"}}>Purchase Order — {selectedStore}</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.6)"}}>{poData.total} items · {poData.vendors.length} vendor{poData.vendors.length!==1?"s":""}</div>
            </div>
            <div style={{width:60}}/>
          </div>
          <div style={s.poOverlayBody}>
            <div style={{fontSize:12,color:"#6b7280",marginBottom:16}}>{poData.date}</div>
            {poData.vendors.map(vendor=>(
              <div key={vendor} style={{marginBottom:16}}>
                <div style={s.vendorHeader}>{vendor}</div>
                {poData.vendorMap[vendor].map(item=>(
                  <div key={item.id} style={{...s.poRow,background:parseFloat(item.count)<=(item.reorder||0)?"#fff5f5":"#fff"}}>
                    <div>
                      <span style={{fontWeight:700,fontSize:17,color:"#1a1a2e",marginRight:6}}>{item.toOrder}</span>
                      <span style={{fontSize:13,color:"#6b7280",marginRight:10}}>{item.orderUnitLabel}</span>
                      <span style={{fontSize:14,color:"#111827"}}>{item.name}</span>
                    </div>
                    {parseFloat(item.count)<=(item.reorder||0)&&<span style={{fontSize:10,color:"#b91c1c",fontWeight:700,background:"#fee2e2",padding:"2px 6px",borderRadius:6,flexShrink:0}}>LOW</span>}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div style={s.poOverlayFooter}>
            <button style={{...s.fabBtn,background:copyDone?"#16a34a":"#1a1a2e"}} onClick={()=>{
              navigator.clipboard.writeText(poData.plain).then(()=>{
                setCopyDone(true); setTimeout(()=>setCopyDone(false),2500);
              }).catch(()=>{
                const ta=document.createElement("textarea");
                ta.value=poData.plain; ta.style.position="fixed"; ta.style.opacity="0";
                document.body.appendChild(ta); ta.select(); document.execCommand("copy");
                document.body.removeChild(ta);
                setCopyDone(true); setTimeout(()=>setCopyDone(false),2500);
              });
            }}>
              {copyDone?"✓ Copied!":"📋 Copy as Plain Text"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const s={
  app:{fontFamily:"system-ui,sans-serif",background:"#f7f5f0",minHeight:"100vh",maxWidth:720,margin:"0 auto",paddingBottom:100},
  header:{background:"#1a1a2e",color:"#fff",padding:"12px 14px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:50},
  hL:{display:"flex",alignItems:"center",gap:10},hR:{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",justifyContent:"flex-end"},
  title:{fontSize:19,fontWeight:700},sub:{fontSize:10,opacity:0.6,marginTop:1},
  savedBadge:{background:"#22c55e",color:"#fff",borderRadius:12,padding:"2px 10px",fontSize:11,fontWeight:700},
  syncWarnBadge:{background:"#f59e0b",color:"#fff",borderRadius:12,padding:"2px 10px",fontSize:11,fontWeight:700},
  importBadge:{background:"#3b82f6",color:"#fff",borderRadius:12,padding:"2px 10px",fontSize:11,fontWeight:700},
  prog:{display:"flex",alignItems:"center",gap:6},
  progBar:{width:70,height:6,background:"rgba(255,255,255,0.2)",borderRadius:3,overflow:"hidden"},
  progFill:{height:"100%",background:"#22c55e",borderRadius:3,transition:"width 0.3s"},
  progLbl:{fontSize:12,opacity:0.75},
  storeRow:{display:"flex",gap:6,padding:"8px 10px",background:"#fff",borderBottom:"1px solid #e5e7eb",overflowX:"auto",position:"sticky",top:53,zIndex:41},
  storePill:{flexShrink:0,padding:"6px 14px",borderRadius:20,border:"1px solid #d1d5db",background:"#f9fafb",color:"#374151",fontSize:13,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap"},
  storePillOn:{background:"#1a1a2e",color:"#fff",borderColor:"#1a1a2e"},
  nav:{display:"flex",background:"#fff",borderBottom:"1px solid #e5e7eb",position:"sticky",top:101,zIndex:40},
  navBtn:{flex:1,padding:"11px 4px",border:"none",background:"transparent",fontSize:13,fontWeight:500,cursor:"pointer",color:"#6b7280",borderBottom:"3px solid transparent"},
  navA:{color:"#1a1a2e",borderBottom:"3px solid #1a1a2e",fontWeight:700},
  content:{padding:"10px 10px 0"},
  toolbar:{display:"flex",flexDirection:"column",gap:7,marginBottom:10},
  fRow:{display:"flex",gap:9,flexWrap:"wrap",alignItems:"flex-end"},
  // A labelled control: the label sits above its box, like the field labels on
  // the item cards, so a dropdown isn't left to be guessed at from its options.
  fGroup:{display:"flex",flexDirection:"column",gap:2},
  search:{width:"100%",padding:"8px 12px",borderRadius:8,border:"1px solid #d1d5db",fontSize:16,boxSizing:"border-box",background:"#fff",color:"#1a1a2e"},
  // Text colour stated, not left to the browser: a control that sets its own
  // background has to set its own foreground, or the two can end up the same.
  sel:{padding:"7px 10px",borderRadius:8,border:"1px solid #d1d5db",fontSize:13,background:"#fff",color:"#1a1a2e"},
  chk:{fontSize:13,display:"flex",alignItems:"center",gap:5,cursor:"pointer"},
  card:{background:"#fff",borderRadius:10,padding:"12px 14px",boxShadow:"0 1px 3px rgba(0,0,0,0.06)",border:"1px solid #cbd2dc"},
  iName:{fontSize:15,fontWeight:700,color:"#111827",marginBottom:5},
  inactBadge:{marginLeft:8,background:"#fee2e2",color:"#991b1b",borderRadius:8,padding:"1px 7px",fontSize:10,fontWeight:700},
  metaRow:{display:"flex",flexWrap:"wrap",gap:5,alignItems:"center",marginBottom:8},
  locBadge:{background:"#e0f2fe",color:"#0369a1",borderRadius:10,padding:"2px 8px",fontSize:11,fontWeight:600,border:"1px solid #bae6fd"},
  catBadge:{background:"#1a1a2e",color:"#fff",borderRadius:10,padding:"2px 8px",fontSize:11,fontWeight:600},
  mTxt:{fontSize:12,color:"#6b7280"},noteTxt:{fontSize:12,color:"#92400e",fontStyle:"italic"},
  qtyLbl:{fontSize:11,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:0.5,marginBottom:5},
  cRow:{display:"flex",alignItems:"center",gap:8},
  nudge:{width:36,height:36,borderRadius:8,border:"1px solid #d1d5db",background:"#f9fafb",fontSize:18,cursor:"pointer",fontWeight:700,color:"#374151",display:"flex",alignItems:"center",justifyContent:"center"},
  cIn:{width:72,textAlign:"center",padding:"7px 4px",borderRadius:8,border:"2px solid #d1d5db",fontSize:22,fontWeight:700,color:"#111827",transition:"all 0.2s"},
  uLbl:{fontSize:20,fontWeight:700,color:"#1a1a2e",minWidth:36},
  uncounted:{marginTop:7,background:"#fffbeb",border:"1px dashed #f59e0b",borderRadius:6,padding:"5px 10px",fontSize:12,color:"#92400e"},
  alertB:{marginTop:7,background:"#fef2f2",border:"1px solid #fecaca",borderRadius:6,padding:"5px 10px",fontSize:12,color:"#b91c1c",fontWeight:500},
  empty:{textAlign:"center",padding:48,color:"#9ca3af",fontSize:14},
  fab:{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:720,background:"linear-gradient(transparent,#f7f5f0 55%)",padding:"18px 14px 14px",boxSizing:"border-box"},
  fabBtn:{width:"100%",padding:14,background:"#1a1a2e",color:"#fff",border:"none",borderRadius:12,fontSize:15,fontWeight:700,cursor:"pointer",letterSpacing:0.3},
  mHeader:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8},
  importHint:{background:"#eff6ff",border:"1px solid #bfdbfe",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#1e40af",marginBottom:10,textAlign:"left",lineHeight:1.6},
  addBtn:{background:"#1a1a2e",color:"#fff",border:"none",borderRadius:8,padding:"7px 12px",fontSize:12,fontWeight:600,cursor:"pointer"},
  xlsBtn:{background:"#16a34a",color:"#fff",border:"none",borderRadius:8,padding:"7px 12px",fontSize:12,fontWeight:600,cursor:"pointer"},
  importBtn:{background:"#2563eb",color:"#fff",border:"none",borderRadius:8,padding:"7px 12px",fontSize:12,fontWeight:600,cursor:"pointer"},
  // One card, one item. The border carries that, so it has to be visible against
  // the page — the old #e5e7eb was close enough to the background that a long
  // scroll read as one continuous sheet.
  mCard:{background:"#fff",borderRadius:10,padding:"10px 12px",border:"1px solid #cbd2dc",boxShadow:"0 1px 2px rgba(0,0,0,0.04)"},
  // The one you're working in. A ring rather than a thicker border, so nothing
  // shifts by a pixel when it comes and goes.
  mCardOn:{borderColor:"#2563eb",boxShadow:"0 0 0 3px rgba(37,99,235,0.18)"},
  // Back to top. Sits clear of the Generate Purchase Order bar on the tabs that
  // have one, and bottom-right everywhere else.
  topBtn:{position:"fixed",right:14,width:44,height:44,borderRadius:22,border:"1px solid #cbd2dc",
    background:"#fff",color:"#1a1a2e",fontSize:19,fontWeight:700,cursor:"pointer",zIndex:60,
    boxShadow:"0 2px 10px rgba(0,0,0,0.18)",display:"flex",alignItems:"center",justifyContent:"center",
    padding:0,lineHeight:1},
  mTop:{display:"flex",alignItems:"center",gap:8,marginBottom:8},
  mFields:{display:"flex",flexWrap:"wrap",gap:10},
  fg:{display:"flex",flexDirection:"column",gap:2},
  fl:{fontSize:10,fontWeight:700,color:"#9ca3af",textTransform:"uppercase",letterSpacing:0.4},
  ef:{fontSize:13,color:"#111827",cursor:"pointer",borderBottom:"1px dashed #d1d5db",padding:"2px 0",minWidth:30,display:"inline-block"},
  inlineInput:{fontSize:16,padding:"2px 6px",border:"2px solid #3b82f6",borderRadius:6,outline:"none",fontFamily:"inherit",background:"#fff",color:"#1a1a2e"},
  otag:{background:"#e5e7eb",color:"#374151",borderRadius:6,padding:"2px 8px",fontSize:12,fontWeight:700,whiteSpace:"nowrap"},
  actBtn:{border:"none",borderRadius:8,padding:"4px 10px",fontSize:11,fontWeight:700,cursor:"pointer"},
  delBtn:{background:"#fef2f2",color:"#b91c1c",border:"1px solid #fecaca",borderRadius:7,padding:"4px 10px",fontSize:13,cursor:"pointer"},
  // Quiet next to Delete — duplicating is harmless, deleting isn't, and they
  // sit side by side.
  dupBtn:{background:"#f3f4f6",color:"#4b5563",border:"1px solid #e5e7eb",borderRadius:7,padding:"4px 10px",fontSize:13,cursor:"pointer"},
  storeChip:{background:"#f9fafb",color:"#6b7280",border:"1px solid #d1d5db",borderRadius:14,padding:"4px 9px",fontSize:12,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap"},
  storeChipOn:{background:"#1a1a2e",color:"#fff",borderColor:"#1a1a2e"},
  storesBlock:{marginTop:10,paddingTop:10,borderTop:"1px dashed #e5e7eb"},
  storePanel:{background:"#f9fafb",border:"1px solid #e5e7eb",borderRadius:8,padding:"8px 10px",marginTop:6},
  storePanelTitle:{fontSize:11,fontWeight:700,color:"#1a1a2e",marginBottom:6,textTransform:"uppercase",letterSpacing:0.3},
  oPrompt:{textAlign:"center",padding:"60px 20px"},
  vendorHeader:{background:"#1a1a2e",color:"#fff",fontWeight:700,fontSize:12,letterSpacing:"0.5px",
    textTransform:"uppercase",padding:"7px 14px",borderRadius:"8px 8px 0 0",marginTop:4},
  poRow:{padding:"10px 14px",display:"flex",justifyContent:"space-between",alignItems:"center",
    background:"#fff",borderLeft:"1px solid #e5e7eb",borderRight:"1px solid #e5e7eb",
    borderBottom:"1px solid #e5e7eb"},
  listRow:{display:"flex",alignItems:"center",gap:8,background:"#fff",borderRadius:8,padding:"8px 10px",border:"1px solid #e5e7eb"},
  rowDel:{background:"#fef2f2",color:"#b91c1c",border:"1px solid #fecaca",borderRadius:6,padding:"3px 9px",fontSize:12,cursor:"pointer",flexShrink:0},
  clearBtn:{background:"#fef2f2",color:"#b91c1c",border:"1px solid #fecaca",borderRadius:8,padding:"7px 12px",fontSize:13,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap"},
  poOverlay:{position:"fixed",inset:0,background:"#f7f5f0",zIndex:100,display:"flex",flexDirection:"column",maxWidth:720,margin:"0 auto"},
  poOverlayHeader:{background:"#1a1a2e",padding:"12px 14px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0},
  poOverlayBody:{flex:1,overflowY:"auto",padding:"14px 10px 20px"},
  poOverlayFooter:{padding:"12px 14px 28px",background:"#f7f5f0",borderTop:"1px solid #e5e7eb",flexShrink:0},
  backBtn:{background:"transparent",color:"#fff",border:"1px solid rgba(255,255,255,0.3)",borderRadius:8,padding:"6px 14px",fontSize:14,fontWeight:600,cursor:"pointer",width:60},
  newItemCancelBtn:{background:"transparent",color:"#fff",border:"1px solid rgba(255,255,255,0.3)",borderRadius:8,padding:"6px 10px",fontSize:13,fontWeight:600,cursor:"pointer",width:70},
  newItemSaveBtn:{background:"#16a34a",color:"#fff",border:"none",borderRadius:8,padding:"6px 10px",fontSize:13,fontWeight:700,cursor:"pointer",width:70},
};
