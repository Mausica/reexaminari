# AFAHC Secretariat — Facultatea de Sisteme și Securitate Aeriană

Platformă web pentru automatizarea secretariatului din cadrul **Academiei Forțelor Aeriene „Henri Coandă” (AFAHC)**, **Facultatea de Sisteme și Securitate Aeriană**, dedicată solicitării, aprobării și eliberării adeverințelor de student în format PDF A4.

## Autentificare și control acces
- Autentificare exclusivă prin **Google Sign-In** (Firebase Authentication).
- **Secretariat (`secretary`)**: exclusiv contul `secretariat_FSSA@afahc.ro`.
- **Studenți (`student`)**: conturi instituționale AFAHC care conțin `.std` (ex. `prenume.nume.std@afahc.ro` sau `prenume.nume@std.afahc.ro`).
- Reguli de securitate Firestore (`firestore.rules`) cu validare strictă de rol, proprietate și schemă.

## Tipuri de adeverințe active
- **Scutire taxă de salubrizare**
- **Calitatea de student**

## Rulare locală

```bash
npm install
npm run dev
```

`VITE_ACADEMY_URL` (vezi `.env.example`) este adresa la care duce stema de pe pagina de intrare.

## Fotografii
- `public/assets/f16.webp`, pe pagina de intrare: foto Laurențiu Turoi, arhiva MApN. Este nevoie de acordul autorului sau al MApN înainte de publicare.
