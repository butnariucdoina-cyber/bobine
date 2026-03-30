# Bobina Spire Counter

Aplicație React + Vite + Tailwind pentru estimarea numărului de spire vizibile ale unei bobine dintr-o fotografie.

## Ce face

- încarcă o imagine locală
- permite trasarea unei linii peste zona cu spire
- analizează intensitatea pe linie și detectează vârfurile
- afișează numărul estimat de spire și un grafic al semnalului
- include manifest și service worker pentru instalare ca PWA

## Cerințe

- Node.js 18+ recomandat

## Rulare locală

```bash
npm install
npm run dev
```

## Build pentru producție

```bash
npm install
npm run build
npm run preview
```

## Publicare pe Vercel

1. Creezi un cont pe Vercel.
2. Încarci proiectul într-un repository GitHub.
3. Importi repository-ul în Vercel.
4. Vercel detectează automat proiectul Vite.
5. După deploy, deschizi linkul pe telefon și alegi Add to Home Screen.

## Publicare pe Netlify

- Build command: `npm run build`
- Publish directory: `dist`

## Instalare pe telefon

### Android

- deschide linkul în Chrome
- apasă pe meniul browserului
- alege **Add to Home Screen** sau **Install app**

### iPhone

- deschide linkul în Safari
- apasă Share
- alege **Add to Home Screen**

## Observații

- funcționează cel mai bine pentru imagini clare și făcute din lateral
- pentru reflexii puternice sau perspective dificile poate fi necesară reglarea sliderelor
- această aplicație oferă o estimare bazată pe semnalul vizibil din imagine
