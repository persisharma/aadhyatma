import { monthlyReadings } from './monthly';
import type { KathaContentEntry } from '../types';
import vaikunthaChaturdashi from './entries/vaikuntha-chaturdashi-katha';
import e0 from './entries/ahoi-ashtami-vrat-katha';
import e1 from './entries/aja-ekadashi-katha';
import e2 from './entries/akshaya-navami-katha';
import e3 from './entries/akshaya-tritiya-vrat-katha';
import e4 from './entries/amalaki-ekadashi-katha';
import e5 from './entries/amavasya-vrat-katha';
import e6 from './entries/anant-chaturdashi-vrat-katha';
import e7 from './entries/apara-ekadashi-katha';
import e8 from './entries/ashoka-ashtami-vrat-katha';
import e9 from './entries/bachh-baras-vrat-katha';
import e10 from './entries/bhai-dooj-katha';
import e11 from './entries/buddha-purnima-vrat-katha';
import e12 from './entries/chhath-puja-katha';
import e13 from './entries/dattatreya-jayanti-katha';
import e14 from './entries/dev-uthani-ekadashi-katha';
import e15 from './entries/devshayani-ekadashi-katha';
import e16 from './entries/dhanteras-legends';
import e17 from './entries/diwali-legends';
import e18 from './entries/durva-ashtami-vrat-katha';
import e19 from './entries/dussehra-katha';
import e20 from './entries/dwadashi-vrat-katha';
import e21 from './entries/ekadashi-vrat-katha';
import e22 from './entries/ganesha-chaturthi-vrat-katha';
import e23 from './entries/ganga-dussehra-katha';
import e24 from './entries/ganga-saptami-vrat-katha';
import e25 from './entries/gangaur-vrat-katha';
import e26 from './entries/gita-jayanti-katha';
import e27 from './entries/govardhan-puja-katha';
import e28 from './entries/guru-purnima-katha';
import e29 from './entries/hanuman-jayanti-vrat-katha';
import e30 from './entries/hartalika-teej-katha';
import e31 from './entries/holi-legends';
import e32 from './entries/indira-ekadashi-katha';
import e33 from './entries/janmashtami-katha';
import e34 from './entries/jaya-ekadashi-katha';
import e35 from './entries/jayaparvati-vrat-katha';
import e36 from './entries/jivitputrika-vrat-katha';
import e37 from './entries/kamada-ekadashi-katha';
import e38 from './entries/kamika-ekadashi-katha';
import e39 from './entries/kartika-mahatmya';
import e40 from './entries/karwa-chauth-vrat-katha';
import e41 from './entries/kojagara-puja-katha';
import e42 from './entries/maha-shivaratri-vrat-katha';
import e43 from './entries/mahalakshmi-vrat-katha';
import e44 from './entries/mangala-gauri-vrat-katha';
import e45 from './entries/masik-durgashtami-katha';
import e46 from './entries/masik-kalashtami-katha';
import e47 from './entries/masik-krishna-janmashtami-katha';
import e48 from './entries/mohini-ekadashi-katha';
import e49 from './entries/mokshada-ekadashi-katha';
import e50 from './entries/nag-panchami-vrat-katha';
import e51 from './entries/narada-jayanti-vrat-katha';
import e52 from './entries/narasimha-jayanti-vrat-katha';
import e53 from './entries/navratri-start-katha';
import e54 from './entries/nirjala-ekadashi-katha';
import e55 from './entries/papankusha-ekadashi-katha';
import e56 from './entries/papmochani-ekadashi-katha';
import e57 from './entries/parashurama-jayanti-vrat-katha';
import e58 from './entries/parivartini-ekadashi-katha';
import e59 from './entries/pradosha-vrat-katha';
import e60 from './entries/putrada-ekadashi-katha';
import e61 from './entries/raksha-bandhan-legends';
import e62 from './entries/rama-ekadashi-katha';
import e63 from './entries/rama-navami-vrat-katha';
import e64 from './entries/rishi-panchami-vrat-katha';
import e65 from './entries/sakat-chauth-vrat-katha';
import e66 from './entries/sankashti-chaturthi-vrat-katha';
import e67 from './entries/saphala-ekadashi-katha';
import e68 from './entries/satyanarayana-vrat-katha';
import e69 from './entries/sharad-purnima-vrat-katha';
import e70 from './entries/shattila-ekadashi-katha';
import e71 from './entries/sheetala-saptami-vrat-katha';
import e72 from './entries/shravana-mahatmya';
import e73 from './entries/sita-navami-vrat-katha';
import e74 from './entries/skanda-sashti-katha';
import e75 from './entries/teja-dashami-katha';
import e76 from './entries/utpanna-ekadashi-katha';
import e77 from './entries/varalakshmi-vrat-katha';
import e78 from './entries/varuthini-ekadashi-katha';
import e79 from './entries/vasant-panchami-katha';
import e80 from './entries/vat-savitri-vrat-katha';
import e81 from './entries/vijaya-ekadashi-katha';
import e82 from './entries/vivah-panchami-katha';
import e83 from './entries/weekday-vrat-katha';
import e84 from './entries/yogini-ekadashi-katha';
import e85 from './entries/ganesh-jayanti-katha';
import e86 from './entries/narak-chaturdashi-katha';
import e87 from './entries/mauni-amavasya-katha';
import e88 from './entries/varaha-jayanti-katha';
import e89 from './entries/vamana-jayanti-katha';

export const KATHA_CONTENT: KathaContentEntry[] = [
  e0,
  e1,
  e2,
  e3,
  e4,
  e5,
  e6,
  e7,
  e8,
  e9,
  e10,
  e11,
  e12,
  e13,
  e14,
  e15,
  e16,
  e17,
  e18,
  e19,
  e20,
  e21,
  e22,
  e23,
  e24,
  e25,
  e26,
  e27,
  e28,
  e29,
  e30,
  e31,
  e32,
  e33,
  e34,
  e35,
  e36,
  e37,
  e38,
  e39,
  e40,
  e41,
  e42,
  e43,
  e44,
  e45,
  e46,
  e47,
  e48,
  e49,
  e50,
  e51,
  e52,
  e53,
  e54,
  e55,
  e56,
  e57,
  e58,
  e59,
  e60,
  e61,
  e62,
  e63,
  e64,
  e65,
  e66,
  e67,
  e68,
  e69,
  e70,
  e71,
  e72,
  e73,
  e74,
  e75,
  e76,
  e77,
  e78,
  e79,
  e80,
  e81,
  e82,
  e83,
  e84,
  e85,
  e86,
  e87,
  e88,
  e89,
  ...monthlyReadings,
  vaikunthaChaturdashi,
];
