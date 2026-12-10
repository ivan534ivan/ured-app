# Ured · projekti

Web aplikacija za praćenje projekata i naplate (Aksilap534 i Studio Bokalab).
React + Vite, Firebase (Firestore + Google prijava), objava na Netlifyju.

- `npm install` pa `npm run dev` za lokalni rad
- Netlify: build `npm run build`, folder `dist` (u `netlify.toml`)
- Pravila baze: `firestore.rules` zalijepiti u Firebase konzoli (Firestore → Rules)
- Dozvoljene adrese: `src/config.js` (DOZVOLJENI) i `firestore.rules`
- Sigurnosna kopija: gumb u aplikaciji preuzima JSON sa svim podacima
