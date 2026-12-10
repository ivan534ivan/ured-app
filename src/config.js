// Firebase web konfiguracija (nije tajna: podatke štite pravila u firestore.rules).
export const firebaseConfig = {
  apiKey: 'AIzaSyDWIv5ReqZXG7yfRuLuBcAkRkheNLbz3Pg',
  authDomain: 'vodjenje-projekta---cloude.firebaseapp.com',
  projectId: 'vodjenje-projekta---cloude',
  storageBucket: 'vodjenje-projekta---cloude.firebasestorage.app',
  messagingSenderId: '791956253843',
  appId: '1:791956253843:web:07536ca9fdce5f429db166'
};

// E-mail adrese koje smiju koristiti aplikaciju. Ista lista mora biti u firestore.rules.
export const DOZVOLJENI = [
  // 'ivan@primjer.hr',
  // 'kolega@primjer.hr'
];

export const UREDI = ['Aksilap534', 'Studio Bokalab'];
