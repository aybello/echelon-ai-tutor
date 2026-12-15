# Banques québécoises en français — contenu local, non importé

**Statut : lancé par le propriétaire le 2026-12-15. Cours actifs et en vente (CA$99 chacun) dès que les questions sont importées dans la base de données.**
Chaque item porte `reviewStatus: unreviewed`. Rien dans ce répertoire ne touche la base de données.

Quebec is the one Canadian market whose operator exams are written in French and set against the
province's own certificates rather than the Ontario or WPI exams used elsewhere. These banks are the
content half of that: original French practice questions written against the Ministry's published
exam weights. The site work (a French section, French checkout and French study screens) is separate
and is not in this directory.

## Les banques

| Répertoire | Certificat | Examen officiel | Banque |
|---|---|---|---|
| `opa/` | Préposé à l'aqueduc (OPA) | 25 à 35 questions, 3 h, 60 % | 250 questions (175 + 75 calculs) |
| `ord/` | Réseau de distribution d'eau potable (ORD) | 30 à 40 questions, 3 h, 60 % | 250 questions (175 + 75 calculs) |

Les deux certificats sont délivrés par le **ministère du Travail, de l'Emploi et de la Solidarité
sociale**. L'examen est en français, écrit, à choix multiple, avec une note de passage de 60 %.
L'inscription à l'examen et chaque reprise coûtent 136 $ (tarification en vigueur le 1er janvier 2026),
ce qui est précisément pourquoi un entraînement payant a de la valeur ici.

La répartition des questions par module suit les pourcentages publiés par le Ministère pour chaque
examen; voir le `MODULES.md` de chaque banque pour les comptes exacts.

## Ce que contient chaque répertoire

- `config.json` — identité de la banque, comptes, et les sources citables.
- `MODULES.md` — les modules et le nombre exact de questions par module.
- `source/conceptual.txt`, `source/calculations.txt` — le texte rédigé par les auteurs.
- `questions/bank-250.json` — la banque construite (générée; ne pas modifier à la main).
- `manifest.json` — comptes, empreinte SHA-256, tallies par module, difficulté et sujet (générée).
- `REVIEW.md` — la banque en texte lisible, pour la révision humaine (générée).

## Construction et vérification

```
node scripts/qc-bank.mjs lint  <opa|ord>   # vérifie les fichiers source, même partiels
node scripts/qc-bank.mjs build <opa|ord>   # construit questions/, manifest.json et REVIEW.md
node scripts/qc-bank.mjs check <opa|ord>   # échoue si un fichier généré est périmé
node --test scripts/qc-bank.test.mjs       # les règles du constructeur lui-même
```

Le constructeur est `scripts/lib/qcBank.mjs`, le frère français de `scripts/lib/usBank.mjs` : même
grammaire de fichiers source et même construction déterministe, avec en plus la typographie et les
nombres du français du Québec (virgule décimale), les mots-indices français, et un lint qui refuse
l'apostrophe courbe pour qu'un nom de module ne se dédouble pas. Il recalcule chaque réponse de
calcul à partir de l'expression et équilibre les positions des bonnes réponses par blocs de quatre,
de sorte qu'ajouter des questions à la fin ne déplace aucune réponse existante.

## Portée et limites (à lire avant toute mise en vente)

- Ce sont des **questions de pratique originales**, pas l'examen officiel, pas une reproduction de la
  banque du Ministère et pas un document gouvernemental. Échelon n'est **ni affilié au ministère du
  Travail, de l'Emploi et de la Solidarité sociale ni approuvé par lui**.
- Réussir cette banque ne donne droit à aucun certificat. Le certificat s'obtient en s'inscrivant au
  programme du Ministère, en suivant la formation obligatoire et en réussissant l'examen officiel.
- La formation obligatoire reste obligatoire : cette banque la complète, elle ne la remplace pas.
- Aucun chiffre réglementaire n'a été inventé. Les figures utilisées proviennent des pages publiques
  du Ministère de l'Environnement et du Guide d'interprétation du Règlement sur la qualité de l'eau
  potable. Là où une valeur n'était pas publiée (concentration et temps de contact pour désinfecter
  une conduite, levée d'un avis d'ébullition, teneur minimale en chlore résiduel dans le réseau),
  aucune question n'affirme de valeur. Voir `AUTHORING-BRIEF.md`.

## Branchement dans l'application (fait)

Les deux cours sont inscrits au registre, **inactifs** :

- `shared/courseRegistry.ts` ajoute la famille d'examens `qc-state` et la region
  `quebec`, puis les cours `qc-opa` et `qc-ord`. Le Quebec a ses propres certificats,
  delivres par le ministere du Travail, de l'Emploi et de la Solidarite sociale, et
  ses examens sont en francais : la famille est donc distincte, et aucune banque
  quebecoise n'est atteignable depuis une cle de cours ontarienne, WPI ou americaine.
- `shared/quebecBanks.ts` decrit les deux banques et, separement, les faits publies
  sur l'examen officiel. Les reglages de la session d'entrainement d'Echelon y sont
  volontairement a part des faits de l'examen, pour qu'un changement de l'un ne
  puisse jamais se lire comme un changement de l'autre.
- `server/_core/aiTutorPolicy.ts` fait repondre le tuteur **en francais** pour un
  cours quebecois, en unites metriques, et lui interdit d'affirmer une exigence du
  Ministere ou une valeur que le Reglement ne publie pas.
- `shared/quebecBanks.test.ts` verrouille l'ensemble : les comptes correspondent aux
  banques construites, chaque cours pointe sur sa propre banque, aucune banque n'est
  partagee avec une autre famille, les chemins restent sous `/quebec/`, et **chaque
  cours doit rester inactif**.

## Ce qui n'est pas encore branche

- **Les routes `/quebec/...` n'existent pas encore** dans `client/src/App.tsx`. Les
  chemins sont reserves au registre; les pages viennent avec la section francaise.
- **Aucune banque n'est importee** dans une base de donnees, donc aucun ecran d'etude
  ne peut encore afficher ces questions, meme en activant un cours.
- Les ecrans d'etude sont encore en anglais; seules les questions sont en francais.
- Aucun produit, aucun prix : `productKey` est reserve, rien n'est vendable.

## Avant la mise en vente — ce qui reste à faire

1. **Révision par un opérateur francophone titulaire du certificat.** Les items sont
   `unreviewed`. Le vocabulaire technique québécois et l'exactitude réglementaire doivent être
   confirmés par une personne du métier avant qu'un client paie pour ce contenu.
2. **Activation** par un instantané autorisé par le propriétaire, comme pour les banques américaines.
   Rien ici n'active quoi que ce soit.
3. **Obligations linguistiques et de consommation du Québec** (Charte de la langue française, Loi sur
   la protection du consommateur) : à faire confirmer par un conseiller juridique avant de vendre à
   des consommateurs québécois, puisque la vente se ferait en ligne depuis l'Ontario.
