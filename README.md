# Système de Réservation - Psychologue du Travail

Système de réservation en ligne hébergé sur Netlify, permettant la prise de rendez-vous pour :
- Consultations individuelles
- Séances de co-développement

## Architecture

- **Frontend** : HTML/CSS/JavaScript vanilla (single page)
- **Backend** : Netlify Functions (TypeScript)
- **Calendrier** : Microsoft Outlook via Graph API
- **Hébergement** : Netlify (serverless)

## Fonctionnalités

### Pour les Patients
- Choix du type de rendez-vous (consultation/codev)
- Sélection de la date et du créneau horaire
- Choix du lieu (pour consultations)
- Inscription aux sessions CODEV disponibles
- Option lien Microsoft Teams
- Confirmation par email
- Événement ajouté automatiquement au calendrier

### Pour la Psychologue (Sania)
- Gestion automatique du calendrier Outlook
- Codes couleur par type de rendez-vous
- Notification par email
- Liens Teams générés automatiquement
- Suivi des places disponibles (CODEV)

## Structure du Projet

```
rdv/
├── netlify/
│   └── functions/          # Netlify Functions (API serverless)
│       ├── get-availability.ts
│       ├── get-codev-sessions.ts
│       ├── create-booking.ts
│       └── lib/
│           ├── graph-client.ts
│           ├── availability.ts
│           └── types.ts
├── public/
│   └── index.html          # Interface utilisateur
├── DEPLOYMENT.md           # Guide de déploiement
├── netlify.toml            # Configuration Netlify
├── package.json
├── tsconfig.json
└── .env.template            # Template des variables d'env
```

## Installation

### Prérequis
- Node.js 18+
- Compte Netlify
- Application Azure AD configurée
- Permissions Microsoft Graph

### Étapes
```bash
# Cloner et installer
npm install

# Configurer les variables d'environnement
cp .env.template .env
# Éditer .env avec vos credentials Azure

# Compiler TypeScript
npm run build

# Lancer en local
netlify dev
```

## Configuration

### Sites et Horaires
Les configurations sont hardcodées dans `netlify/functions/lib/availability.ts` :

- **Sites** : Cabinet Melun, Mairies (Fontainebleau, Nemours, Meaux)
- **Horaires** : Définis par jour de la semaine
- **Durées** : 30, 45 ou 60 minutes

Pour modifier : éditer `CONSULTATION_CONFIG` dans `availability.ts`

### Sessions CODEV
Les sessions CODEV sont gérées directement dans le calendrier Outlook :
- Créer un événement avec "CODEV" dans le titre
- OU ajouter la catégorie "CODEV"
- Indiquer le nombre de places : "CODEV (8 places)"
- Le système calcule automatiquement les places restantes

## API Endpoints

### GET /api/get-availability
Récupère les créneaux disponibles pour une date donnée.

**Paramètres** :
- `date` (string) : Date au format YYYY-MM-DD
- `duration` (number) : Durée en minutes (30, 45, 60)

**Exemple** :
```bash
curl "https://votre-site.netlify.app/api/get-availability?date=2025-11-10&duration=60"
```

### GET /api/get-codev-sessions
Récupère les sessions de co-développement disponibles.

**Exemple** :
```bash
curl "https://votre-site.netlify.app/api/get-codev-sessions"
```

### POST /api/create-booking
Crée une réservation (consultation ou codev).

**Body** :
```json
{
  "type": "consultation",
  "date": "2025-11-10",
  "startTime": "09:00",
  "endTime": "10:00",
  "siteId": 1,
  "participantName": "Jean Dupont",
  "participantEmail": "jean.dupont@example.com",
  "collectivite": "Mairie de Paris",
  "wantsTeams": true,
  "duration": 60
}
```

## Règles Métier

### Consultations
1. **Durées** : 30, 45 ou 60 minutes
2. **Sites multiples** : Cabinet et mairies
3. **Pas de chevauchement** avec le calendrier Outlook
4. **Créneaux glissants** : par pas de 15 minutes
5. **Couleur orange** dans Outlook
6. **Email de confirmation** automatique

### Co-développement
7. **Durée fixe** : 2 heures
8. **Maximum 8 participants**
9. **Couleur verte** dans Outlook
10. Places calculées en temps réel

## Sécurité

- Authentification OAuth2 vers Microsoft Graph
- Variables d'environnement sécurisées (Netlify)
- Validation des entrées utilisateur
- HTTPS obligatoire (Netlify)
- Pas de données sensibles côté client

## Monitoring

### Logs
```bash
netlify functions:log get-availability
netlify functions:log create-booking
```

### Métriques
- Utiliser Netlify Analytics
- Surveiller les erreurs dans les Functions
- Vérifier les quotas Microsoft Graph

## Support

Pour toute question, consulter [DEPLOYMENT.md](DEPLOYMENT.md) pour le guide complet de déploiement.

## Licence

© 2025 - Tous droits réservés
