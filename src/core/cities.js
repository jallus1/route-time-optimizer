// Indian cities and towns with the names people type for them, so an address is searched in the right city.
// The first name is the one the map services use. Positions are rough: they only say where to look.
// A town that is not listed still works, it just takes one more search. Add yours here if you use it often.
import { sound, STATES } from './address.js';

const LIST = `
Hyderabad|hyd,hydrabad,bhagyanagar 17.385 78.487
Secunderabad 17.440 78.498
Warangal|hanamkonda,hanumakonda 17.978 79.594
Karimnagar 18.438 79.129
Nizamabad 18.672 78.094
Khammam 17.247 80.151
Nalgonda 17.057 79.268
Mahbubnagar|mahabubnagar,palamoor 16.743 77.993
Adilabad 19.664 78.532
Siddipet 18.102 78.852
Suryapet 17.140 79.623
Visakhapatnam|vizag,vishakhapatnam,visakapatnam 17.704 83.298
Vijayawada|bezawada 16.508 80.648
Guntur 16.306 80.437
Srikakulam|srikakulum,sikakulam 18.298 83.897
Vizianagaram|vijayanagaram,vizayanagaram 18.107 83.396
Rajamahendravaram|rajahmundry,rajamundry,rajamahendri 17.000 81.804
Kakinada 16.989 82.247
Amalapuram 16.579 82.006
Eluru 16.711 81.095
Bhimavaram 16.545 81.521
Machilipatnam 16.187 81.139
Ongole 15.505 80.049
Nellore 14.443 79.986
Tirupati|tirupathi 13.629 79.419
Tirumala 13.683 79.347
Chittoor 13.217 79.100
Kadapa|cuddapah 14.467 78.824
Kurnool 15.828 78.037
Anantapur|anantapuramu,ananthapur 14.682 77.601
Palasa 18.772 84.410
Tekkali 18.606 84.232
Amadalavalasa 18.410 83.903
Anakapalli|anakapalle 17.691 83.004
Tuni 17.359 82.546
Chennai|madras,chenai 13.083 80.270
Coimbatore|kovai 11.017 76.956
Madurai 9.925 78.120
Tiruchirappalli|trichy,tiruchi 10.790 78.705
Salem 11.664 78.146
Tirunelveli 8.714 77.757
Vellore 12.917 79.133
Kanchipuram 12.834 79.704
Hosur 12.740 77.825
Puducherry|pondicherry,pondy 11.941 79.808
Bengaluru|bangalore,banglore,bangaluru,bengalore,blr 12.972 77.594
Mysuru|mysore 12.296 76.639
Mangaluru|mangalore 12.914 74.856
Hubballi|hubli 15.365 75.124
Belagavi|belgaum 15.850 74.498
Kalaburagi|gulbarga 17.330 76.834
Ballari|bellary 15.139 76.921
Raichur 16.208 77.356
Bidar 17.914 77.520
Tumakuru|tumkur 13.340 77.101
Kochi|cochin,ernakulam 9.970 76.285
Thiruvananthapuram|trivandrum 8.524 76.937
Kozhikode|calicut 11.259 75.780
Thrissur|trichur 10.527 76.214
Mumbai|bombay 19.076 72.878
Navi Mumbai 19.033 73.030
Thane 19.218 72.978
Pune|poona 18.520 73.857
Nagpur 21.146 79.088
Nashik|nasik 19.998 73.790
Chhatrapati Sambhajinagar|aurangabad 19.876 75.343
Solapur 17.660 75.906
Kolhapur 16.705 74.243
Panaji|panjim 15.491 73.828
Ahmedabad|amdavad 23.023 72.571
Surat 21.170 72.831
Vadodara|baroda 22.307 73.181
Rajkot 22.304 70.802
New Delhi|delhi 28.614 77.209
Gurugram|gurgaon 28.459 77.027
Noida 28.535 77.391
Ghaziabad 28.669 77.454
Faridabad 28.409 77.318
Chandigarh 30.733 76.779
Amritsar 31.634 74.872
Ludhiana 30.901 75.857
Jaipur 26.912 75.787
Jodhpur 26.239 73.024
Udaipur 24.585 73.713
Kota 25.214 75.865
Lucknow 26.847 80.946
Kanpur 26.450 80.332
Agra 27.177 78.008
Varanasi|banaras,benares,kashi 25.318 82.974
Prayagraj|allahabad 25.436 81.846
Dehradun 30.316 78.032
Haridwar 29.946 78.164
Bhopal 23.260 77.413
Indore 22.720 75.858
Raipur 21.251 81.630
Jagdalpur 19.074 82.008
Bhubaneswar|bhubaneshwar 20.296 85.825
Cuttack 20.463 85.883
Puri 19.813 85.831
Berhampur|brahmapur 19.315 84.794
Kolkata|calcutta 22.573 88.364
Howrah 22.596 88.264
Siliguri 26.727 88.395
Patna 25.594 85.138
Ranchi 23.344 85.310
Jamshedpur|tatanagar 22.805 86.203
Guwahati 26.145 91.736
Shillong 25.579 91.893
Srinagar 34.084 74.797
Jammu 32.727 74.857
Shimla 31.105 77.173`.trim().split('\n').map((line) => {
  const [, names, lat, lon] = line.match(/^(.+) ([\d.]+) ([\d.]+)$/);
  const [name, others = ''] = names.split('|');
  return { name, at: [Number(lon), Number(lat)], sounds: [name, ...others.split(',')].filter(Boolean).map(sound) };
});

const byName = new Map(LIST.flatMap((city) => city.sounds.map((name) => [name, city])));

// Every name of the city, as single words. They say where to look, not what to look for.
export const cityWords = (city) => new Set(city.sounds.flatMap((name) => name.split(' ')));

// "T Nagar, Madras, Tamil Nadu 600017" gives Chennai, and "T Nagar" as the rest.
export function cityAtEnd(text) {
  let rest = text.replace(/\b\d{3}\s?\d{3}\b/g, ' ').replace(/[\s,.-]+$/, '');
  for (;;) { // take the state and country off the end
    const shorter = rest.replace(/[\s,-]+([a-z]+(?:\s+[a-z]+)?)$/i, (whole, tail) => STATES.test(tail) ? '' : STATES.test(tail.split(/\s+/).at(-1)) ? whole.replace(/\s*\S+$/, '') : whole);
    if (shorter === rest) break;
    rest = shorter.replace(/[\s,.-]+$/, '');
  }
  for (const count of [2, 1]) {
    const match = rest.match(new RegExp(`(^|[\\s,-])([^\\s,]+(?:\\s+[^\\s,]+){${count - 1}})$`));
    const city = match && byName.get(sound(match[2]));
    if (city) return { city, rest: rest.slice(0, match.index).replace(/[\s,.-]+$/, '').trim() };
  }
  return null;
}

// "Srikakulam RTC Complex". Less certain, because "Chennai Shopping Mall" is also a shop in Hyderabad.
export function cityAtStart(text) {
  const [first, ...others] = text.trim().split(/[\s,]+/);
  const city = others.length && byName.get(sound(first));
  return city ? { city, rest: others.join(' ') } : null;
}
