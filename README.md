# 🚗 CarPool Manager

Gestione equipaggi car-sharing intelligente con fattore G, suggerimento guidatore automatico e storico equipaggi.

## Stack

| Layer    | Tecnologia                            |
|----------|---------------------------------------|
| Backend  | Python 3.10+ · FastAPI · SQLite       |
| Frontend | Next.js 14 · TypeScript · Tailwind CSS|
| Auth     | JWT Bearer token                      |

---

## Avvio rapido

### Prerequisiti

- **Python 3.10+** → https://python.org
- **Node.js 18+** → https://nodejs.org
- (opzionale) **pnpm** → `npm install -g pnpm`

### Mac / Linux

```bash
chmod +x start.sh
./start.sh
```

### Windows

Doppio click su `start.bat`; lo script apre automaticamente l'app nel browser appena il frontend è pronto.

### Manuale (passo per passo)

**Backend:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend (altra finestra):**
```bash
cd frontend
npm install                        # oppure: pnpm install
npm run dev
```

**Apri:** http://localhost:3000

---

## Account demo

| Email                | Password   | Note              |
|----------------------|------------|-------------------|
| admin@carpool.it     | admin1234  | Admin             |
| anna@example.com     | demo1234   | Ha auto, VB       |
| marco@example.com    | demo1234   | Ha auto, VB       |
| elena@example.com    | demo1234   | **No auto**, TR   |
| luca@example.com     | demo1234   | Ha auto (4 pax), TR|
| sara@example.com     | demo1234   | Ha auto, IS       |
| paolo@example.com    | demo1234   | Ha auto, IS       |
| giulia@example.com   | demo1234   | **No auto**, VB   |

---

## Funzionalità

### 📅 Disponibilità
- Griglia settimanale con codice colore per luogo di partenza
- 3 settimane lavorative navigabili
- Ogni utente modifica solo le proprie celle
- **G** in grassetto = proposto come guidatore volontario
- 🟡 pallino arancione = uscita tardiva (con orario)
- Selezione sede ARC / TRI in alto a destra

### 👥 Equipaggi
- Generazione automatica per giorno e sede
- Max 5 persone per auto (configurabile a 4)
- Divisione automatica se >max persone per lo stesso luogo
- Suggerimento guidatore via Fattore G
- Override manuale del guidatore (click sulla G)
- Salvataggio con registrazione nel log guida

### 📊 Fattore G
- Formula: `G = Σ(peso_guida) / giorni_disponibili × 100`
- Pesi per dimensione equipaggio: 5pax=1.0×, 4pax=0.8×, 3pax=0.6×, 2pax=0.4×
- Barra visiva con colore (verde → rosso)
- Chi non ha auto è escluso dal calcolo guidatori

### 📋 Storico
- Tutti gli equipaggi salvati con data, luogo, guidatore
- Filtro per sede
- Base dati per analisi future

### ⚙️ Profilo
- Nome, auto sì/no, capienza max (4 o 5), luogo abituale
- Sede di lavoro predefinita selezionabile e salvata nel profilo
- Gli amministratori possono aggiungere luoghi di partenza e sedi di arrivo e modificarne i nomi

### 🛠️ Gestione utenti (solo admin)
- Aggiunta, disattivazione e modifica dei dati carpool degli utenti
- Storico delle modifiche con amministratore, data e valori precedenti/nuovi
- Reset password con password temporanea mostrata una sola volta; al successivo accesso l'utente deve impostarne una personale
- Il reset invalida le sessioni già attive; gli account disattivati possono essere riattivati e conservano disponibilità e storico

---

## API Docs

Con il backend avviato: http://localhost:8000/docs (Swagger UI)

---

## Struttura progetto

```
carpool/
├── backend/
│   ├── main.py            # Entry point FastAPI
│   ├── models.py          # Modelli SQLAlchemy
│   ├── schemas.py         # Schemi Pydantic
│   ├── database.py        # Config DB SQLite asincrono
│   ├── auth.py            # JWT + password hashing
│   ├── carpool_logic.py   # Algoritmo equipaggi + Fattore G
│   ├── seed.py            # Dati demo iniziali
│   ├── requirements.txt
│   └── routers/
│       ├── auth.py
│       ├── users.py
│       ├── availability.py
│       ├── crews.py
│       └── stats.py
└── frontend/
    ├── next.config.ts     # Proxy → backend :8000
    ├── app/
    │   ├── layout.tsx
    │   ├── page.tsx           # Disponibilità
    │   ├── equipaggi/page.tsx
    │   ├── fattore-g/page.tsx
    │   ├── storico/page.tsx
    │   ├── impostazioni/page.tsx
    │   ├── utenti/page.tsx
    │   ├── cambia-password/page.tsx
    │   ├── login/page.tsx
    │   ├── components/
    │   │   ├── Nav.tsx
    │   │   ├── AvailCell.tsx
    │   │   ├── AvailModal.tsx
    │   │   └── LocationBadge.tsx
    │   └── lib/
    │       ├── api.ts     # Client API + tipi TypeScript
    │       ├── store.ts   # Zustand auth store
    │       └── dates.ts   # Utility date in italiano
    └── package.json
```

---


## Prossimi sviluppi possibili

- [ ] Notifiche email/push quando un equipaggio viene confermato
- [ ] Esportazione CSV storico guida
- [ ] Admin panel per gestire utenti e luoghi
- [ ] Registrazione autonoma nuovi utenti
- [ ] PWA (installabile su smartphone)
- [ ] Dark mode

---

*Credit: EF e GPT-5 Plus*
