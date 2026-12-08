/**
 * Static photo manifest for city gallery sections.
 *
 * To add photos for a city:
 *   1. Drop image files into /public/city-photos/{slug}/  (e.g. 1.jpg, 2.jpg …)
 *   2. Add an entry below mapping the slug to an array of public paths.
 *
 * Example:
 *   "redding-ca": [
 *     "/city-photos/redding-ca/1.jpg",
 *     "/city-photos/redding-ca/2.jpg",
 *   ],
 */
const CITY_PHOTOS = {
  "santa-barbara-ca": [
    "/city-photos/santa-barbara-ca/gerson-repreza-88_Wt6-3PA8-unsplash.webp",
    "/city-photos/santa-barbara-ca/sean-mullowney-3BgUBmDKwiI-unsplash.webp",
    "/city-photos/santa-barbara-ca/clay-banks-b6Bs19onFtY-unsplash.webp",
    "/city-photos/santa-barbara-ca/harrison-lin-2OajIB8ustA-unsplash.webp",
    "/city-photos/santa-barbara-ca/land-o-lakes-inc-iVINr8-ZFmY-unsplash.webp",
  ],
};

/**
 * Lead photos (one per city) for tiles, the home page and the city page banner.
 * Wikimedia Commons photos are stored as commons-1600.webp / commons-640.webp and MUST keep
 * their credit: artist, license and a link to the source page (CC BY / BY-SA require attribution).
 * To add one, drop the two files in /public/city-photos/{slug}/ and add a credit entry here.
 * Cities without a photo show <CityArt> instead (components/city/CityArt.jsx).
 */
const COMMONS_CREDITS = {
  "los-angeles-ca": { artist: "Junkyardsparkle", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Dodger_Stadium_field_from_upper_deck_2015-10-04.jpg" },
  "san-diego-ca": { artist: "Visitor7", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Gaslamp_Quarter,_San_Diego-1.jpg" },
  "san-jose-ca": { artist: "XAtsukex", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:Downtown_san_jose_south_market_st.jpg" },
  "san-francisco-ca": { artist: "Christian Mehlf\u00fchrer, User:Chmehl", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:GoldenGateBridge_BakerBeach_MC.jpg" },
  "fresno-ca": { artist: "Bobak Ha'Eri", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:2009-0725-CA-FresnoSantaFeStation_(cropped).jpg" },
  "sacramento-ca": { artist: "Coolcaesar", license: "CC BY-SA 3.0", licenseUrl: "http://creativecommons.org/licenses/by-sa/3.0/", source: "https://commons.wikimedia.org/wiki/File:Californiastatecapitol.jpg" },
  "long-beach-ca": { artist: "Geographer (en.wikipedia)", license: "CC BY 2.5", licenseUrl: "https://creativecommons.org/licenses/by/2.5", source: "https://commons.wikimedia.org/wiki/File:Downtown_Long_Beach.jpg" },
  "oakland-ca": { artist: "Dllu", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Eastern_Span_of_the_San_Francisco-Oakland_Bay_Bridge_at_night,_seen_from_Yerba_Buena_Island.jpg" },
  "bakersfield-ca": { artist: "Bobak Ha'Eri", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:2009-0726-CA-Bakersfield-FoxTheater.jpg" },
  "anaheim-ca": { artist: "mtungate", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:AnaheimPanorama.jpg" },
  "stockton-ca": { artist: "LPS.1", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Downtown_Stockton_California_(cropped).jpg" },
  "riverside-ca": { artist: "Qwerty510 (en.wikipedia)", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:RiversideCA_VictoriaAve.jpg" },
  "santa-ana-ca": { artist: "Charlie Nguyen", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Santa_Ana_Station_(cropped).jpg" },
  "irvine-ca": { artist: "Ganeshk", license: "CC BY-SA 2.5", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.5", source: "https://commons.wikimedia.org/wiki/File:OC_Great_Park_Balloon_Ride_070714.jpg" },
  "chula-vista-ca": { artist: "Roman Eugeniusz", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Chula_Vista,_CA,_USA_-_panoramio_(77).jpg" },
  "santa-clarita-ca": { artist: "Jkinsocal", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Santa_Clarita_Overlook.jpg" },
  "fremont-ca": { artist: "King of Hearts", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Mission_San_Jose_April_2011_001.jpg" },
  "san-bernardino-ca": { artist: "Amerique", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Pfau_Library.JPG" },
  "modesto-ca": { artist: "Carl Skaggs", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Modesto_Arch_(cropped).JPG" },
  "fontana-ca": { artist: "Nandaro", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Fontana_CA_(2013)_03_(cropped).JPG" },
  "moreno-valley-ca": { artist: "Livingdead90", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:%27M%27_from_RCC_(cropped).JPG" },
  "oxnard-ca": { artist: "Fettlemap", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Strawberry_field.jpg" },
  "huntington-beach-ca": { artist: "Don Ramey Logan", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:HB_Pier_Photo_Don_Ramey_Logan.jpg" },
  "glendale-ca": { artist: "Unknown", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Glendale_California_From_Forest_Lawn.jpg" },
  "alhambra-ca": { artist: "Jey0h", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:Alhambra,_CA.jpg" },
  "antioch-ca": { artist: "Pi.1415926535", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Antioch_aerial_view,_August_2018_(cropped).JPG" },
  "berkeley-ca": { artist: "pedrik", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Berkeley_cityscape.jpg" },
  "buena-park-ca": { artist: "Sony 1992", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Buena_Park_City_Hall.jpg" },
  "burbank-ca": { artist: "Junkyardsparkle", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Burbank_media_district_from_Griffith_Park_2015-11-07.jpg" },
  "camarillo-ca": { artist: "Frantik (en.wikipedia)", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:CamarilloCalifornia.jpg" },
  "carlsbad-ca": { artist: "Bobak Ha'Eri", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:2010-1026-CarlsbadSFDepot.jpg" },
  "chico-ca": { artist: "Frank Schulenburg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Bidwell_Mansion,_May_2021.jpg" },
  "citrus-heights-ca": { artist: "J.smith (en.wikipedia)", license: "CC BY-SA 2.5", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.5", source: "https://commons.wikimedia.org/wiki/File:Citrus_Heights_-_City_Hall.jpg" },
  "clovis-ca": { artist: "Aaron T Harris", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Old_Town_Clovis,_California,_Pollasky_Ave,_2026.jpg" },
  "compton-ca": { artist: "Vanesser III", license: "CC BY-SA 2.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0", source: "https://commons.wikimedia.org/wiki/File:Dominguez_Rancho_Adobe_Museum_(cropped).jpg" },
  "concord-ca": { artist: "Geraoma", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Todos_Santos_Plaza_(Concord,_California)_Dec_2009.jpg" },
  "corona-ca": { artist: "JERRYE & ROY KLOTZ, M.D.", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:CORONA_HIGH_SCHOOL,_RIVERSIDE_COUNTY,_CA.jpg" },
  "costa-mesa-ca": { artist: "pelle68", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Diego_Sep%C3%BAlveda_Adobe_2013-11-02_17-26-03.jpg" },
  "daly-city-ca": { artist: "InvadingInvader", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:2022_Daly_City_BART.jpg" },
  "elk-grove-ca": { artist: "EG-Richard (en.wikipedia)", license: "CC BY-SA 3.0", licenseUrl: "http://creativecommons.org/licenses/by-sa/3.0/", source: "https://commons.wikimedia.org/wiki/File:OldTownElkGrove.jpg" },
  "escondido-ca": { artist: "Downtowngal", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Santa_Fe_train_station,_Grape_Day_Park.jpg" },
  "fairfield-ca": { artist: "Missvain", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0", source: "https://commons.wikimedia.org/wiki/File:Fairfield_Arch_-_April_2023_-_Sarah_Stierch_01_(cropped).jpg" },
  "folsom-ca": { artist: "Michael Hicks", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Folsom_Hotel_(10612263994).jpg" },
  "fullerton-ca": { artist: "Traveler100", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:DewellaApartments01_(cropped).jpg" },
  "garden-grove-ca": { artist: "Natureluv7", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0", source: "https://commons.wikimedia.org/wiki/File:Historic_Main_Street.jpg" },
  "hayward-ca": { artist: "Mercurywoodrose", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Hayward_City_Hall_number_3_front.jpg" },
  "hemet-ca": { artist: "Thomas", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Downtown_Hemet_-_Harvard_St_at_Florida_Ave.jpg" },
  "hesperia-ca": { artist: "Eric Shalov", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Hesperia_and_the_California_Aqueduct_from_the_air.jpg" },
  "indio-ca": { artist: "Visitor7", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:College_of_the_Desert.jpg" },
  "inglewood-ca": { artist: "Ken Lund", license: "CC BY-SA 2.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0", source: "https://commons.wikimedia.org/wiki/File:Inglewood,_California_(14331081570).jpg" },
  "jurupa-valley-ca": { artist: "Scottthezombie", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Mount_Jurupa.jpg" },
  "lakewood-ca": { artist: "Proarte", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Lakewood-City-Hall-2014.jpg" },
  "lancaster-ca": { artist: "Boris D", license: "CC BY-SA 3.0", licenseUrl: "http://creativecommons.org/licenses/by-sa/3.0/", source: "https://commons.wikimedia.org/wiki/File:California_Poppies1.jpg" },
  "livermore-ca": { artist: "LPS.1", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Downtown_Livermore_California.jpg" },
  "menifee-ca": { artist: "Z3lvs", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Menifee_Hills_-_May_2024.jpg" },
  "mission-viejo-ca": { artist: "Wikpe44", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Snow_at_Lake_Mission_Viejo_005.jpg" },
  "murrieta-ca": { artist: "Z3lvs", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Palomar_Mountain_from_Falcons_View_Park.jpg" },
  "newport-beach-ca": { artist: "Don Ramey Logan", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0", source: "https://commons.wikimedia.org/wiki/File:Newport_Beach_over_the_Newport_Jetty_by_Don_Ramey_Logan.jpg" },
  "norwalk-ca": { artist: "Northwalker", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Norwalk_City_Hall,_Norwalk,_CA.jpg" },
  "oceanside-ca": { artist: "Scotwriter21", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Oceanside_SW01_(cropped).jpg" },
  "ontario-ca": { artist: "Rockero (en.wikipedia)", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Ontario_City_Library05apr2006_(cropped).jpg" },
  "orange-ca": { artist: "Jon Zich", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Orange_Circle_Antique_Shopping_District-18.jpg" },
  "palmdale-ca": { artist: "G-BDXH", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Palmdale,_CA.jpg" },
  "pasadena-ca": { artist: "David Wakely", license: "CC BY-SA 2.5", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.5", source: "https://commons.wikimedia.org/wiki/File:Pasadena_City_Hall_David_Wakely_(cropped).jpg" },
  "petaluma-ca": { artist: "Colin Marquardt, Colin Marquardt", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Petaluma_CA_Church_(cropped).jpg" },
  "pomona-ca": { artist: "Victorrocha", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Cal_Poly_Library_Entrance.jpg" },
  "rancho-cucamonga-ca": { artist: "Cheryl", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Cucamonga_Peak_122608.jpg" },
  "redding-ca": { artist: "Chad K", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Sundial_Bridge_at_Turtle_Bay_(cropped).jpg" },
  "redlands-ca": { artist: "Don Graham", license: "CC BY-SA 2.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0", source: "https://commons.wikimedia.org/wiki/File:Chapel,_U_or_R,_Redlands,_CA_2-14_(24956331101)_(cropped).jpg" },
  "rialto-ca": { artist: "Socafalcon", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Rialto_Depot.jpg" },
  "richmond-ca": { artist: "Dicklyon", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Richmond_California_aerial_(cropped).jpg" },
  "rocklin-ca": { artist: "T71024", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Rocklin,_California_-_Amtrak_station_and_Chamber_of_Commerce_building.jpg" },
  "roseville-ca": { artist: "YankeeSpirit", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Carnegie_Museum_Exterior_2014.08.23.jpg" },
  "salinas-ca": { artist: "Sgerbic", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Monterey_County_Courthouse_2018_Salinas_CA_(1).jpg" },
  "san-leandro-ca": { artist: "Sanfranman59", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Casa_Peralta_(San_Leandro,_CA).JPG" },
  "san-luis-obispo-ca": { artist: "Rennett Stowe", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Mission_San_Luis_Obispo_(cropped).jpg" },
  "san-marcos-ca": { artist: "Taylorj661", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:SanMarcos.jpg" },
  "san-mateo-ca": { artist: "Alfred Twu", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Coyote_Point_Marina_and_Golf-Course,_San_Mateo_County.jpg" },
  "santa-clara-ca": { artist: "JaGa", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Mission_Santa_Clara.jpg" },
  "santa-maria-ca": { artist: "Motohide Miwa", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Pinot_Noir_wine_fields_in_Santa_Maria,_CA_-_Flickr_-_Moto@Club4AG.jpg" },
  "santa-monica-ca": { artist: "Joe Mabel", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Bay_Cities_Guaranty_Building,_Santa_Monica_01.jpg" },
  "santa-rosa-ca": { artist: "Frank Schulenburg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Fountaingrove_Round_Barn.jpg" },
  "simi-valley-ca": { artist: "TOLocal", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Bard_Lake.jpg" },
  "south-san-francisco-ca": { artist: "Coolcaesar at English Wikipedia", license: "CC BY-SA 3.0", licenseUrl: "http://creativecommons.org/licenses/by-sa/3.0/", source: "https://commons.wikimedia.org/wiki/File:Southsanfrancisco.jpg" },
  "sunnyvale-ca": { artist: "The Sands of Time 0", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Historic_Murphy_Avenue,_Sunnyvale_(May_2025)_(cropped).jpg" },
  "temecula-ca": { artist: "Thank You (22 Millions+) views", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Temecula_City_Hall_(9671262878).jpg" },
  "thousand-oaks-ca": { artist: "Niceley", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Mount-Clef-Ridge-Wildwood-Thousand-Oaks-Mountclef.jpg" },
  "torrance-ca": { artist: "Bobak Ha'Eri", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:2010-1101-FernAveSchool_(cropped).jpg" },
  "vacaville-ca": { artist: "UncleVinny", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:Nut_Tree_824_-_panoramio.jpg" },
  "vallejo-ca": { artist: "Quintin Soloviev", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0", source: "https://commons.wikimedia.org/wiki/File:Vallejo,_California.jpg" },
  "ventura-ca": { artist: "Don Ramey Logan", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Ventura_California_Aerial_Photo_Don_Ramey_Logan.jpg" },
  "victorville-ca": { artist: "Thomas", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Spring_Valley_Lake,_Victor_Valley,_California.jpg" },
  "visalia-ca": { artist: "Bobak Ha'Eri", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0", source: "https://commons.wikimedia.org/wiki/File:2009-0725-CA-Visalia-PO.jpg" },
  "vista-ca": { artist: "Unknown", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Vista_Gateway.jpg" },
  "west-covina-ca": { artist: "ASDFGH", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:West_Covina_Civic_Center.jpg" },
  "west-sacramento-ca": { artist: "Griffin5 (en.wikipedia)", license: "Public domain", licenseUrl: null, source: "https://commons.wikimedia.org/wiki/File:Sacramento-river-bank-pyramid-20.4.jpg" },
  "whittier-ca": { artist: "Northwalker", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Greenleaf_Street_in_Whittier_California.jpg" },
  "carson-ca": { artist: "Dave Proffer", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", source: "https://commons.wikimedia.org/wiki/File:Goodyear_blimp_Spirit_of_America_returning_to_its_base_(4361893820).jpg" },
  "el-cajon-ca": { artist: "Socalg\u0153tz", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", source: "https://commons.wikimedia.org/wiki/File:Mother_Goose_Parade_2017_El_Cajon_California_Lady_Liberty_and_Carriage.jpg" },
  "hawthorne-ca": { artist: "Spynoodle", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0", source: "https://commons.wikimedia.org/wiki/File:Chips_Diner,_April_2024.jpg" },
  "south-gate-ca": { artist: "Thomson200", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:South_Gate,_California_City_Hall_Nov_2026.jpg" },
};

const LEAD_OVERRIDES = {
  "santa-barbara-ca": {
    src: "/city-photos/santa-barbara-ca/gerson-repreza-88_Wt6-3PA8-unsplash.webp",
    small: "/city-photos/santa-barbara-ca/gerson-repreza-88_Wt6-3PA8-unsplash.webp",
    credit: { artist: "Gerson Repreza", license: "Unsplash License", licenseUrl: "https://unsplash.com/license", source: "https://unsplash.com/" },
  },
};

/**
 * The city's lead photo, or null when it has none.
 * @param {string} slug
 * @returns {{ src: string, small: string, credit: { artist: string, license: string, licenseUrl: string|null, source: string } } | null}
 */
export function getCityPhoto(slug) {
  if (LEAD_OVERRIDES[slug]) return LEAD_OVERRIDES[slug];
  const credit = COMMONS_CREDITS[slug];
  if (!credit) return null;
  return { src: `/city-photos/${slug}/commons-1600.webp`, small: `/city-photos/${slug}/commons-640.webp`, credit };
}

/** Slugs of every city with a lead photo. */
export const CITIES_WITH_PHOTOS = [...Object.keys(LEAD_OVERRIDES), ...Object.keys(COMMONS_CREDITS)];

/**
 * Returns the array of photo paths for a given city slug,
 * or an empty array if none have been configured.
 * @param {string} slug
 * @returns {string[]}
 */
export function getCityPhotos(slug) {
  return CITY_PHOTOS[slug] ?? [];
}

/** Every lead photo's credit, sorted by city, for the credits list. */
export function listPhotoCredits() {
  return CITIES_WITH_PHOTOS.map((slug) => ({ slug, credit: getCityPhoto(slug).credit })).sort((a, b) =>
    a.slug.localeCompare(b.slug),
  );
}
